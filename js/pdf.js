/* Lapis: the report as a PDF file, made on the device (no internet needed once Lapis has been opened online once).
   The report's pages are laid out off screen exactly as in the preview, each page is drawn to an image (html2canvas)
   and the images go into an A4 PDF (jsPDF). The two libraries come from cdnjs and are saved with the app (sw.js),
   so the iPad can make the draft report on site with no reception. */
(function (L) {
  'use strict';
  const P = {};
  P.LIBS = [
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  ];
  const loading = {};
  const script = (src) => loading[src] || (loading[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.crossOrigin = 'anonymous'; // asked for the same way sw.js saved it, so the saved copy is used offline
    s.onload = resolve;
    s.onerror = () => { delete loading[src]; s.remove(); reject(new Error('The PDF maker isn’t on this device yet. Open Lapis once with reception, then try again.')); };
    document.head.appendChild(s);
  }));
  P.ready = () => Promise.all(P.LIBS.map(script));

  // The page drawer stretches a picture to fill its box (it doesn't do object-fit: cover), so a photo whose shape isn't its
  // box's (square or portrait boxes, a portrait photo in a landscape box) would come out squashed. Each one is cut to its box first.
  const cropToBoxes = async (stage) => {
    for (const img of stage.querySelectorAll('img')) {
      if (!img.naturalWidth || getComputedStyle(img).objectFit !== 'cover') continue;
      const w = img.clientWidth, h = img.clientHeight;
      if (!w || !h) continue;
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const sw = w / s, sh = h / s;
      const c = document.createElement('canvas');
      c.width = Math.round(w * 2); c.height = Math.round(h * 2);
      c.getContext('2d').drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      let url = null;
      try { url = c.toDataURL('image/jpeg', 0.9); } catch (e) { /* a picture the canvas can't read back: left as it is */ }
      c.width = c.height = 0;
      if (!url) continue;
      await new Promise((done) => { img.onload = img.onerror = done; img.src = url; });
      img.style.objectFit = 'fill';
    }
  };

  // Make the job's report as a PDF. onPage(n, of) reports progress. Resolves to a Blob.
  P.make = async (jobId, onPage) => {
    await P.ready();
    const r = await L.report.build(jobId);
    if (!r) throw new Error('That project isn’t on this device');
    const stage = document.createElement('div');
    stage.className = 'pdf-stage'; stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = r.pages.join('');
    document.body.appendChild(stage);
    try {
      await r.load(stage);
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await Promise.all([...stage.querySelectorAll('img')].map((img) => img.complete ? null : new Promise((done) => { img.onload = img.onerror = done; })));
      await cropToBoxes(stage);
      const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
      pdf.setProperties({ title: r.job.job_number + ' Dilapidation Report', author: 'Astrea', creator: 'Lapis' });
      const pages = stage.querySelectorAll('section.rp');
      for (let i = 0; i < pages.length; i++) {
        if (onPage) onPage(i + 1, pages.length);
        const c = await window.html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, width: 794, height: 1123, windowWidth: 794 });
        if (i) pdf.addPage();
        pdf.addImage(c.toDataURL('image/jpeg', 0.86), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        c.width = c.height = 0; // let the iPad have the memory back before the next page
        await new Promise((done) => setTimeout(done, 0));
      }
      return pdf.output('blob');
    } finally { stage.remove(); }
  };

  L.pdf = P;
})(window.Lapis);
