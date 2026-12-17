/* Lapis: zip files, made and opened on the device (no internet needed).
   Send to office packs a job into one zip: the draft report, a Photos folder and the job's data. The computer opens that
   zip to review the job. Files go in as they are (photos and PDFs are already compressed, so squeezing them gains little and
   costs the iPad time). Zips that Windows or a Mac has re-packed (compressed) open too. */
(function (L) {
  'use strict';
  const Z = {};

  let table = null;
  function crcTable() {
    if (table) return table;
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
    return table;
  }
  function crc32(bytes) {
    const t = crcTable(); let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const enc = new TextEncoder();
  const dos = (d) => ({ time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() });

  // entries: [{ name: 'Photos/Photo 001 - Front elevation.jpg', blob }] → one zip Blob. onFile(n, of) reports progress.
  Z.make = async (entries, onFile) => {
    const parts = [], central = [];
    const { time, date } = dos(new Date());
    let offset = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const data = new Uint8Array(await e.blob.arrayBuffer());
      const name = enc.encode(e.name);
      const crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); // local file header
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); // 0x0800: names are UTF-8
      h.setUint16(8, 0, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, e.blob);
      const c = new DataView(new ArrayBuffer(46)); // its line in the list at the end
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(c.buffer, name);
      offset += 30 + name.length + data.length;
      if (onFile) onFile(i + 1, entries.length);
      if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0)); // let the screen update
    }
    const size = central.reduce((n, p) => n + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  };

  // a zip file → { 'Photos/Photo 001 - Front elevation.jpg': Blob, ... } (folders left out)
  // Only the zip's list of files (at its end) is read straight away. Each file is a slice of the zip, read when it's used, so a
  // big zip opens without loading all of it. want(name), if given, picks the files to return (Open project reads just the job
  // data of each zip first, to say what it brings before anything changes).
  Z.read = async (file, want) => {
    const size = file.size;
    const tail = new DataView(await file.slice(Math.max(0, size - 65557), size).arrayBuffer());
    let end = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('That file isn’t a zip');
    const count = tail.getUint16(end + 10, true);
    const listSize = tail.getUint32(end + 12, true), listAt = tail.getUint32(end + 16, true);
    const buf = await file.slice(listAt, listAt + listSize).arrayBuffer();
    const v = new DataView(buf), u = new Uint8Array(buf);
    let p = 0;
    const dec = new TextDecoder(), out = {};
    for (let k = 0; k < count && p + 46 <= buf.byteLength && v.getUint32(p, true) === 0x02014b50; k++) {
      const method = v.getUint16(p + 10, true), packed = v.getUint32(p + 20, true);
      const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
      const name = dec.decode(u.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (name.endsWith('/') || name.startsWith('__MACOSX/') || (want && !want(name))) continue;
      const head = new DataView(await file.slice(at, at + 30).arrayBuffer()); // the file's own header: its name and extra field come before the data
      const start = at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const raw = file.slice(start, start + packed);
      if (method === 0) out[name] = raw;
      else if (method === 8 && window.DecompressionStream) out[name] = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
      else throw new Error('This zip is packed in a way Lapis can’t open. Use the zip exactly as the iPad made it.');
    }
    return out;
  };

  L.zip = Z;
})(window.Lapis);
