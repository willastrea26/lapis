/* Lapis: image helpers, plus generated stand-in photos for the demo jobs. */
(function (L) {
  'use strict';
  const I = {};

  // ---------- general helpers ----------
  I.canvasToBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type || 'image/jpeg', quality || 0.86));

  I.loadImage = (blob) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });

  // Where a photo was taken, from the GPS position the camera wrote into the JPEG (EXIF). Returns { lat, lng, acc: null } or null.
  I.exifGps = async (blob) => {
    try {
      const v = new DataView(await blob.slice(0, 256 * 1024).arrayBuffer());
      if (v.getUint16(0) !== 0xFFD8) return null; // not a JPEG
      for (let o = 2; o + 10 < v.byteLength;) {
        const marker = v.getUint16(o), len = v.getUint16(o + 2);
        if ((marker & 0xFF00) !== 0xFF00) return null;
        if (marker === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return gpsFromTiff(v, o + 10); // APP1 "Exif"
        o += 2 + len;
      }
    } catch (e) { /* unreadable: no position */ }
    return null;
  };
  function gpsFromTiff(v, t) {
    const le = v.getUint16(t) === 0x4949;
    const u16 = (p) => v.getUint16(t + p, le), u32 = (p) => v.getUint32(t + p, le);
    const find = (ifd, tag) => { const n = u16(ifd); for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === tag) return e; } return -1; };
    const g = find(u32(4), 0x8825); // GPS info
    if (g < 0) return null;
    const gps = u32(g + 8);
    const dms = (tag) => { const e = find(gps, tag); if (e < 0) return null; const off = u32(e + 8); const r = (k) => u32(off + k * 8) / (u32(off + k * 8 + 4) || 1); return r(0) + r(1) / 60 + r(2) / 3600; };
    const ref = (tag) => { const e = find(gps, tag); return e < 0 ? '' : String.fromCharCode(v.getUint8(t + e + 8)); };
    let lat = dms(2), lng = dms(4);
    if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng) || (lat === 0 && lng === 0)) return null;
    if (ref(1) === 'S') lat = -lat;
    if (ref(3) === 'W') lng = -lng;
    return { lat, lng, acc: null };
  }


  // The other way: write where and when a photo was taken, and its comment, into the JPEG (EXIF), so the photos in Dropbox
  // carry their own GPS position (Dropbox, Windows Photos and maps show it) and date. m = { lat, lng, time (ISO), text }.
  // A photo that already has EXIF (from a camera or the library) is left exactly as it is: it already says where it was taken.
  I.withExif = async (blob, m) => {
    try {
      const buf = new Uint8Array(await blob.arrayBuffer());
      if (buf[0] !== 0xFF || buf[1] !== 0xD8) return blob; // not a JPEG
      for (let o = 2; o + 8 < buf.length;) {
        if (buf[o] !== 0xFF) break;
        const mk = buf[o + 1];
        if (mk === 0xE1 && buf[o + 4] === 0x45 && buf[o + 5] === 0x78 && buf[o + 6] === 0x69 && buf[o + 7] === 0x66) return blob; // has EXIF
        if (mk < 0xE0 || mk > 0xEF) break; // past the header segments
        o += 2 + ((buf[o + 2] << 8) | buf[o + 3]);
      }
      const tiff = exifTiff(m || {});
      const len = 2 + 6 + (tiff ? tiff.length : 0);
      if (!tiff || len > 65535) return blob;
      const seg = new Uint8Array(len + 2);
      seg.set([0xFF, 0xE1, len >> 8, len & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]);
      seg.set(tiff, 10);
      return new Blob([buf.subarray(0, 2), seg, buf.subarray(2)], { type: 'image/jpeg' });
    } catch (e) { return blob; }
  };
  const be16 = (n) => [(n >> 8) & 255, n & 255];
  const be32 = (n) => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  const ascii = (s) => Array.from(String(s).normalize('NFKD').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\n]/g, ''), (c) => c.charCodeAt(0)).concat(0);
  const rational = (num, den) => be32(num).concat(be32(den));
  const dms = (v) => {
    const a = Math.abs(v), d = Math.floor(a), mf = (a - d) * 60, mi = Math.floor(mf), s = Math.round((mf - mi) * 60 * 1000);
    return rational(d, 1).concat(rational(mi, 1), rational(s, 1000));
  };
  const ifdSize = (es) => 2 + es.length * 12 + 4 + es.reduce((t, e) => t + (e.data.length > 4 ? e.data.length + (e.data.length & 1) : 0), 0);
  function ifdBytes(es, start) { // big-endian TIFF directory; values over 4 bytes go just after it
    let out = be16(es.length), extra = [], at = start + 2 + es.length * 12 + 4;
    for (const e of es) {
      out = out.concat(be16(e.tag), be16(e.type), be32(e.count));
      if (e.data.length <= 4) out = out.concat(e.data, [0, 0, 0, 0].slice(e.data.length));
      else { const d = e.data.length & 1 ? e.data.concat(0) : e.data; out = out.concat(be32(at)); extra = extra.concat(d); at += d.length; }
    }
    return out.concat([0, 0, 0, 0], extra);
  }
  function exifTiff(m) {
    const gps = m.lat != null && m.lng != null && isFinite(m.lat) && isFinite(m.lng);
    const t = m.time ? new Date(m.time) : null;
    const when = t && !isNaN(t) ? t.getFullYear() + ':' + String(t.getMonth() + 1).padStart(2, '0') + ':' + String(t.getDate()).padStart(2, '0') + ' ' +
      [t.getHours(), t.getMinutes(), t.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':') : '';
    const text = String(m.text || '').trim();
    if (!gps && !when && !text) return null;
    const exif = when ? [{ tag: 0x9003, type: 2, count: 20, data: ascii(when) }] : [];
    const gpsE = gps ? [
      { tag: 0x0000, type: 1, count: 4, data: [2, 3, 0, 0] },
      { tag: 0x0001, type: 2, count: 2, data: ascii(m.lat < 0 ? 'S' : 'N') },
      { tag: 0x0002, type: 5, count: 3, data: dms(m.lat) },
      { tag: 0x0003, type: 2, count: 2, data: ascii(m.lng < 0 ? 'W' : 'E') },
      { tag: 0x0004, type: 5, count: 3, data: dms(m.lng) },
    ] : [];
    const ifd0 = [];
    if (text) { const d = ascii(text); ifd0.push({ tag: 0x010E, type: 2, count: d.length, data: d }); }
    if (exif.length) ifd0.push({ tag: 0x8769, type: 4, count: 1, data: [0, 0, 0, 0] });
    if (gpsE.length) ifd0.push({ tag: 0x8825, type: 4, count: 1, data: [0, 0, 0, 0] });
    const exifAt = 8 + ifdSize(ifd0), gpsAt = exifAt + (exif.length ? ifdSize(exif) : 0);
    ifd0.forEach((e) => { if (e.tag === 0x8769) e.data = be32(exifAt); if (e.tag === 0x8825) e.data = be32(gpsAt); });
    const bytes = [0x4D, 0x4D, 0, 42, 0, 0, 0, 8].concat(ifdBytes(ifd0, 8), exif.length ? ifdBytes(exif, exifAt) : [], gpsE.length ? ifdBytes(gpsE, gpsAt) : []);
    return new Uint8Array(bytes);
  }
  // Resize to fit maxSide; returns { blob, width, height } (width/height of the source)
  I.resize = async (blob, maxSide, quality) => {
    const img = await I.loadImage(blob);
    const w = img.naturalWidth, h = img.naturalHeight;
    const s = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { blob: await I.canvasToBlob(c, 'image/jpeg', quality || 0.82), width: w, height: h };
  };

  // ---------- generated demo photos ----------
  function rng(seed) {
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  // value-noise texture in a base colour (computed at half size, then scaled up: much faster)
  function texture(W, H, base, amount, r, scale) {
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    const small = document.createElement('canvas'); small.width = w; small.height = h;
    const sctx = small.getContext('2d');
    const img = sctx.createImageData(w, h), d = img.data;
    const gs = Math.max(2, (scale || 28) / 2), gw = Math.ceil(w / gs) + 2, gh = Math.ceil(h / gs) + 2;
    const grid = new Float32Array(gw * gh);
    for (let i = 0; i < grid.length; i++) grid[i] = r() * 2 - 1;
    for (let y = 0; y < h; y++) {
      const gy = y / gs, y0 = gy | 0, fy = gy - y0, sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < w; x++) {
        const gx = x / gs, x0 = gx | 0, fx = gx - x0, sx = fx * fx * (3 - 2 * fx);
        const a = grid[y0 * gw + x0], b = grid[y0 * gw + x0 + 1], cc = grid[(y0 + 1) * gw + x0], e = grid[(y0 + 1) * gw + x0 + 1];
        const coarse = (a + (b - a) * sx) * (1 - sy) + (cc + (e - cc) * sx) * sy;
        const n = coarse * amount * 0.65 + (r() * 2 - 1) * amount * 0.45;
        const i = (y * w + x) * 4;
        d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n; d[i + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(small, 0, 0, W, H);
    return c;
  }

  function fillTex(ctx, tex, pathFn) {
    ctx.save(); ctx.beginPath(); pathFn(ctx); ctx.clip(); ctx.drawImage(tex, 0, 0); ctx.restore();
  }

  function poly(ctx, pts) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }

  function light(ctx, w, h, strength) {
    const g = ctx.createRadialGradient(w * 0.4, h * 0.35, Math.min(w, h) * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.10 * (strength || 1)) + ')');
    g.addColorStop(1, 'rgba(0,0,0,' + (0.28 * (strength || 1)) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  function crack(ctx, r, x, y, angle, len, width, color) {
    const pts = [[x, y]];
    let a = angle, cx = x, cy = y;
    const steps = Math.max(8, Math.round(len / 12));
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 1.1;
      a = a * 0.65 + angle * 0.35;
      const s = len / steps;
      cx += Math.cos(a) * s; cy += Math.sin(a) * s;
      pts.push([cx, cy]);
    }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // soft shadow edge, then the crack
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < pts.length; i++) {
        const t = i / pts.length;
        ctx.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.35)' : (color || 'rgba(38,32,28,0.88)');
        ctx.lineWidth = Math.max(0.7, width * (1 - t * 0.75)) + (pass === 0 ? 1.4 : 0);
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0] + (pass === 0 ? 1 : 0), pts[i - 1][1] + (pass === 0 ? 1 : 0));
        ctx.lineTo(pts[i][0] + (pass === 0 ? 1 : 0), pts[i][1] + (pass === 0 ? 1 : 0));
        ctx.stroke();
      }
    }
    // a couple of hairline branches
    for (let k = 0; k < 2; k++) {
      const j = 2 + Math.floor(r() * (pts.length - 4));
      let bx = pts[j][0], by = pts[j][1], ba = angle + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.6);
      ctx.strokeStyle = color || 'rgba(38,32,28,0.7)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(bx, by);
      for (let i = 0; i < 6; i++) { ba += (r() - 0.5) * 0.8; bx += Math.cos(ba) * 9; by += Math.sin(ba) * 9; ctx.lineTo(bx, by); }
      ctx.stroke();
    }
    ctx.restore();
    return pts;
  }

  function asphaltBase(ctx, w, h, r) {
    ctx.drawImage(texture(w, h, [66, 66, 68], 22, r, 4), 0, 0);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = 'rgba(200,198,190,' + (0.15 + r() * 0.3) + ')';
      ctx.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
    }
  }

  const KINDS = {
    plaster(ctx, w, h, r) {
      ctx.drawImage(texture(w, h, [229, 225, 217], 6, r, 46), 0, 0);
      const y = h * (0.16 + r() * 0.1);
      const g = ctx.createLinearGradient(0, y - 36, 0, y + 36);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.42, 'rgba(255,255,255,0.6)');
      g.addColorStop(0.58, 'rgba(110,100,90,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, y - 36, w, 72);
      crack(ctx, r, w * (0.2 + r() * 0.25), y + 28, 0.3 + r() * 0.5, w * 0.55, 2.4);
      light(ctx, w, h, 0.9);
    },
    render(ctx, w, h, r) {
      ctx.drawImage(texture(w, h, [214, 196, 165], 11, r, 18), 0, 0);
      // window edge
      const wx = w * 0.06, wy = h * 0.08, ww = w * 0.32, wh = h * 0.5;
      ctx.fillStyle = '#ECEFF2'; ctx.fillRect(wx - 10, wy - 10, ww + 20, wh + 20);
      const glass = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      glass.addColorStop(0, '#9FB8CC'); glass.addColorStop(1, '#5E7A92');
      ctx.fillStyle = glass; ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = '#ECEFF2'; ctx.fillRect(wx + ww / 2 - 4, wy, 8, wh);
      crack(ctx, r, wx + ww + 16, wy + wh + 14, 0.45 + r() * 0.4, w * 0.45, 2.2);
      light(ctx, w, h, 1);
    },
    brick(ctx, w, h, r) {
      ctx.fillStyle = '#CFC7BB'; ctx.fillRect(0, 0, w, h);
      const bw = 128, bh = 42, m = 9;
      const rows = [];
      for (let row = 0, y = 0; y < h + bh; row++, y += bh + m) {
        const off = row % 2 ? -(bw + m) / 2 : 0;
        rows.push({ y, off });
        for (let x = off; x < w; x += bw + m) {
          const t = 0.82 + r() * 0.3;
          ctx.fillStyle = 'rgb(' + Math.round(166 * t) + ',' + Math.round(84 * t) + ',' + Math.round(60 * t) + ')';
          ctx.fillRect(x, y, bw, bh);
        }
      }
      ctx.globalAlpha = 0.35; ctx.globalCompositeOperation = 'overlay';
      ctx.drawImage(texture(w, h, [128, 128, 128], 40, r, 6), 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // stepped crack following the mortar joints
      ctx.strokeStyle = 'rgba(30,24,20,0.9)'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      let x = w * (0.55 + r() * 0.15), rowIdx = 1;
      ctx.beginPath(); ctx.moveTo(x, rows[rowIdx].y - m / 2);
      for (let k = 0; k < 7 && rowIdx < rows.length - 1; k++) {
        const yb = rows[rowIdx].y + bh + m / 2;
        ctx.lineTo(x, yb);
        x -= (bw + m) / 2;
        ctx.lineTo(x, yb);
        rowIdx++;
      }
      ctx.stroke();
      light(ctx, w, h, 1.1);
    },
    tiles(ctx, w, h, r) {
      ctx.fillStyle = '#B9B4AC'; ctx.fillRect(0, 0, w, h);
      const ts = 150, gr = 5;
      for (let y = -20; y < h; y += ts + gr) for (let x = -30; x < w; x += ts + gr) {
        const t = 0.94 + r() * 0.08;
        ctx.fillStyle = 'rgb(' + Math.round(222 * t) + ',' + Math.round(218 * t) + ',' + Math.round(210 * t) + ')';
        ctx.fillRect(x, y, ts, ts);
      }
      ctx.globalAlpha = 0.25; ctx.globalCompositeOperation = 'overlay';
      ctx.drawImage(texture(w, h, [128, 128, 128], 30, r, 10), 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      const tx = -30 + (ts + gr) * (2 + Math.floor(r() * 2)), ty = -20 + (ts + gr) * (1 + Math.floor(r() * 2));
      crack(ctx, r, tx + 8, ty + 10, 0.85, ts * 1.25, 2.2);
      light(ctx, w, h, 0.9);
    },
    concrete(ctx, w, h, r) {
      ctx.drawImage(texture(w, h, [168, 166, 160], 13, r, 14), 0, 0);
      ctx.strokeStyle = 'rgba(70,70,68,0.6)'; ctx.lineWidth = 4;
      const jx = w * (0.3 + r() * 0.2);
      ctx.beginPath(); ctx.moveTo(jx, 0); ctx.lineTo(jx + w * 0.08, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, h * 0.72); ctx.lineTo(w, h * 0.64); ctx.stroke();
      crack(ctx, r, jx + 20, h * 0.1, 1.0 + r() * 0.3, h * 0.75, 3);
      if (r() < 0.6) {
        ctx.fillStyle = 'rgba(40,40,38,0.18)';
        ctx.beginPath(); ctx.ellipse(w * 0.72, h * 0.35, 90, 50, 0.3, 0, Math.PI * 2); ctx.fill();
      }
      light(ctx, w, h, 1);
    },
    kerb(ctx, w, h, r) {
      const asphalt = texture(w, h, [72, 72, 74], 18, r, 5);
      const conc = texture(w, h, [184, 181, 174], 12, r, 12);
      fillTex(ctx, asphalt, (c) => poly(c, [[0, 0], [w, 0], [w, h * 0.38], [0, h * 0.46]]));
      fillTex(ctx, conc, (c) => poly(c, [[0, h * 0.46], [w, h * 0.38], [w, h * 0.55], [0, h * 0.64]]));
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); poly(ctx, [[0, h * 0.46], [w, h * 0.38], [w, h * 0.43], [0, h * 0.51]]); ctx.fill();
      fillTex(ctx, conc, (c) => poly(c, [[0, h * 0.64], [w, h * 0.55], [w, h * 0.66], [0, h * 0.76]]));
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); poly(ctx, [[0, h * 0.64], [w, h * 0.55], [w, h * 0.58], [0, h * 0.67]]); ctx.fill();
      const path = texture(w, h, [196, 192, 184], 10, r, 16);
      fillTex(ctx, path, (c) => poly(c, [[0, h * 0.76], [w, h * 0.66], [w, h], [0, h]]));
      crack(ctx, r, w * (0.35 + r() * 0.25), h * 0.42, 1.45, h * 0.32, 3);
      ctx.fillStyle = 'rgba(70,66,60,0.7)'; // chipped edge
      ctx.beginPath(); poly(ctx, [[w * 0.7, h * 0.555], [w * 0.75, h * 0.548], [w * 0.74, h * 0.6], [w * 0.71, h * 0.6]]); ctx.fill();
      light(ctx, w, h, 0.9);
    },
    pothole(ctx, w, h, r) {
      asphaltBase(ctx, w, h, r);
      const cx = w * (0.4 + r() * 0.2), cy = h * (0.45 + r() * 0.15);
      ctx.fillStyle = 'rgba(25,24,24,0.95)';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 2; a += 0.35) {
        const rr = 120 + r() * 40;
        const px = cx + Math.cos(a) * rr * 1.3, py = cy + Math.sin(a) * rr * 0.7;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,146,138,0.5)'; ctx.lineWidth = 6; ctx.stroke();
      light(ctx, w, h, 0.8);
    },
    crocodile(ctx, w, h, r) {
      asphaltBase(ctx, w, h, r);
      ctx.strokeStyle = 'rgba(18,18,18,0.85)'; ctx.lineWidth = 2.2;
      for (let gy = h * 0.2; gy < h * 0.85; gy += 46) for (let gx = w * 0.15; gx < w * 0.85; gx += 54) {
        ctx.beginPath(); ctx.moveTo(gx + r() * 12, gy + r() * 12);
        ctx.lineTo(gx + 54 + r() * 12, gy + r() * 14);
        ctx.lineTo(gx + 50 + r() * 12, gy + 46 + r() * 12); ctx.stroke();
      }
      light(ctx, w, h, 0.8);
    },
    room(ctx, w, h, r) {
      const wall = [226 + r() * 10, 222 + r() * 6, 212], floorC = [150, 108, 72];
      const bx0 = w * 0.3, bx1 = w * 0.7, by0 = h * 0.24, by1 = h * 0.66;
      fillTex(ctx, texture(w, h, [238, 236, 232], 4, r, 40), (c) => poly(c, [[0, 0], [w, 0], [bx1, by0], [bx0, by0]]));
      fillTex(ctx, texture(w, h, wall, 4, r, 40), (c) => poly(c, [[bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1]]));
      fillTex(ctx, texture(w, h, [wall[0] - 18, wall[1] - 18, wall[2] - 18], 4, r, 40), (c) => poly(c, [[0, 0], [bx0, by0], [bx0, by1], [0, h]]));
      fillTex(ctx, texture(w, h, [wall[0] - 10, wall[1] - 10, wall[2] - 10], 4, r, 40), (c) => poly(c, [[w, 0], [bx1, by0], [bx1, by1], [w, h]]));
      fillTex(ctx, texture(w, h, floorC, 14, r, 6), (c) => poly(c, [[0, h], [bx0, by1], [bx1, by1], [w, h]]));
      ctx.strokeStyle = 'rgba(80,50,30,0.35)'; ctx.lineWidth = 2;
      for (let i = 1; i < 9; i++) { const t = i / 9; ctx.beginPath(); ctx.moveTo(bx0 + (bx1 - bx0) * t, by1); ctx.lineTo(w * t, h); ctx.stroke(); }
      // window on the back wall
      const wx = bx0 + (bx1 - bx0) * 0.22, wy = by0 + (by1 - by0) * 0.16, ww = (bx1 - bx0) * 0.56, wh = (by1 - by0) * 0.5;
      const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, '#9CC3E8'); sky.addColorStop(1, '#D8E8F4');
      ctx.fillStyle = '#F6F6F4'; ctx.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = '#F6F6F4'; ctx.fillRect(wx + ww / 2 - 3, wy, 6, wh);
      // door on the left wall
      ctx.fillStyle = '#F3F1EC'; ctx.beginPath(); poly(ctx, [[bx0 * 0.35, by0 + (h - by0) * 0.05], [bx0 * 0.75, by0 + (by1 - by0) * 0.12], [bx0 * 0.75, by1 + (h - by1) * 0.1], [bx0 * 0.35, h * 0.86]]); ctx.fill();
      light(ctx, w, h, 0.8);
    },
    facade(ctx, w, h, r) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5); sky.addColorStop(0, '#7FB1E0'); sky.addColorStop(1, '#D7E7F4');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      fillTex(ctx, texture(w, h, [92, 140, 70], 16, r, 8), (c) => c.rect(0, h * 0.74, w, h * 0.26));
      const hx0 = w * 0.14, hx1 = w * 0.86, hy0 = h * 0.34, hy1 = h * 0.76;
      fillTex(ctx, texture(w, h, [160, 86, 62], 18, r, 5), (c) => c.rect(hx0, hy0, hx1 - hx0, hy1 - hy0));
      ctx.strokeStyle = 'rgba(210,200,190,0.35)'; ctx.lineWidth = 1.2;
      for (let y = hy0; y < hy1; y += 9) { ctx.beginPath(); ctx.moveTo(hx0, y); ctx.lineTo(hx1, y); ctx.stroke(); }
      fillTex(ctx, texture(w, h, [70, 72, 78], 12, r, 6), (c) => poly(c, [[hx0 - 30, hy0], [w * 0.5, h * 0.1], [hx1 + 30, hy0]]));
      const win = (x, y, ww, wh) => {
        ctx.fillStyle = '#F2F2EE'; ctx.fillRect(x - 6, y - 6, ww + 12, wh + 12);
        const g = ctx.createLinearGradient(x, y, x + ww, y + wh); g.addColorStop(0, '#A9C3D8'); g.addColorStop(1, '#4F6A80');
        ctx.fillStyle = g; ctx.fillRect(x, y, ww, wh); ctx.fillStyle = '#F2F2EE'; ctx.fillRect(x + ww / 2 - 3, y, 6, wh);
      };
      win(hx0 + 50, hy0 + 50, 150, 110); win(hx1 - 200, hy0 + 50, 150, 110);
      ctx.fillStyle = '#3E4A57'; ctx.fillRect(w * 0.47, hy0 + 90, 70, hy1 - hy0 - 90);
      fillTex(ctx, texture(w, h, [196, 190, 180], 10, r, 12), (c) => poly(c, [[w * 0.46, hy1], [w * 0.55, hy1], [w * 0.62, h], [w * 0.4, h]]));
      light(ctx, w, h, 0.6);
    },
    street(ctx, w, h, r) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45); sky.addColorStop(0, '#6FA7DD'); sky.addColorStop(1, '#DCEAF5');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      const hz = h * 0.42, vx = w * 0.52;
      fillTex(ctx, texture(w, h, [96, 136, 76], 18, r, 9), (c) => c.rect(0, hz - 40, w, 70));
      for (let i = 0; i < 9; i++) {
        const tx = r() * w, ty = hz - 30 - r() * 70, tr = 30 + r() * 50;
        ctx.fillStyle = 'rgba(' + (50 + r() * 30) + ',' + (95 + r() * 40) + ',' + (50 + r() * 20) + ',0.95)';
        ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.fill();
      }
      fillTex(ctx, texture(w, h, [74, 74, 76], 16, r, 5), (c) => poly(c, [[vx - 8, hz], [vx + 8, hz], [w * 0.98, h], [w * 0.02, h]]));
      const conc = texture(w, h, [190, 187, 180], 10, r, 12);
      fillTex(ctx, conc, (c) => poly(c, [[vx - 10, hz], [vx - 8, hz], [w * 0.02, h], [-w * 0.3, h]]));
      fillTex(ctx, conc, (c) => poly(c, [[vx + 8, hz], [vx + 10, hz], [w * 1.3, h], [w * 0.98, h]]));
      ctx.strokeStyle = 'rgba(240,240,236,0.85)'; ctx.lineWidth = 4; ctx.setLineDash([26, 22]);
      ctx.beginPath(); ctx.moveTo(vx, hz + 4); ctx.lineTo(w * 0.5, h); ctx.stroke(); ctx.setLineDash([]);
      light(ctx, w, h, 0.5);
    },
  };

  I.demoKinds = Object.keys(KINDS);

  I.demoPhoto = async (kind, seed) => {
    const w = 960, h = 720;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    (KINDS[kind] || KINDS.plaster)(ctx, w, h, rng(seed || 1));
    return I.canvasToBlob(c, 'image/jpeg', 0.85);
  };

  L.images = I;
})(window.Lapis);
