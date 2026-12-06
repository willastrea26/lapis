/* Lapis: marking up a photo. Arrows, circles, a pen and text labels drawn over it, to point out cracks and damage.
   The photo as taken is always kept; the marked-up copy is what the report, the zip and the final Dropbox folder use. The marks
   are kept as shapes (photo.markup, positions as fractions of the photo's width and height), so they can be changed later, on
   this device or on the computer. A crack width (mm) can go with the photo too; the report prints it under the comment. */
(function (L) {
  'use strict';
  const U = L.U;
  const M = {};
  const COLOURS = [['#FF3B30', 'Red'], ['#FFD60A', 'Yellow'], ['#FFFFFF', 'White']];
  const ic = (inner) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + inner + '</svg>';
  const ICON = {
    arrow: ic('<path d="M5 19L18 6M10 6h8v8"/>'),
    circle: ic('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>'),
    pen: ic('<path d="M4 17c2.5-5 4.5-8 6.5-8s1 6 3 6 3-3.5 6.5-7"/>'),
    text: ic('<path d="M5 6h14M12 6v13M9 19h6"/>'),
    undo: ic('<path d="M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/>'),
  };
  const TOOLS = [['arrow', 'Arrow'], ['circle', 'Circle'], ['pen', 'Pen'], ['text', 'Text']];

  // draw shapes onto ctx for a picture w × h (line widths and text scale with the picture, so the screen and the saved copy match)
  M.draw = (ctx, shapes, w, h) => {
    const base = Math.min(w, h);
    const lw = Math.max(2, base * 0.008);
    const P = (q) => [q[0] * w, q[1] * h];
    (shapes || []).forEach((s) => {
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = s.c || COLOURS[0][0];
      ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = lw * 1.4;
      if (s.t === 'arrow') {
        const [x1, y1] = P(s.a), [x2, y2] = P(s.b);
        const ang = Math.atan2(y2 - y1, x2 - x1), hl = lw * 4.6;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(ang) * hl * 0.7, y2 - Math.sin(ang) * hl * 0.7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
        ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
        ctx.closePath(); ctx.fill();
      } else if (s.t === 'circle') {
        const [x1, y1] = P(s.a), [x2, y2] = P(s.b);
        ctx.beginPath(); ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.max(1, Math.abs(x2 - x1) / 2), Math.max(1, Math.abs(y2 - y1) / 2), 0, 0, Math.PI * 2); ctx.stroke();
      } else if (s.t === 'pen' && s.pts && s.pts.length) {
        ctx.beginPath();
        s.pts.forEach((q, i) => { const [x, y] = P(q); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        if (s.pts.length === 1) { const [x, y] = P(s.pts[0]); ctx.lineTo(x + 0.1, y); }
        ctx.stroke();
      } else if (s.t === 'text' && s.text) {
        const fs = Math.round(base * 0.05);
        ctx.font = '500 ' + fs + 'px Plain, system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
        ctx.textBaseline = 'middle';
        let [x, y] = P(s.a);
        const tw = ctx.measureText(s.text).width;
        x = Math.max(fs * 0.3, Math.min(x, w - tw - fs * 0.3)); // kept on the photo
        y = Math.max(fs * 0.7, Math.min(y, h - fs * 0.7));
        ctx.shadowBlur = 0;
        ctx.lineWidth = Math.max(3, fs * 0.2); ctx.strokeStyle = 'rgba(0,0,0,.78)';
        ctx.strokeText(s.text, x, y);
        ctx.fillText(s.text, x, y);
      }
      ctx.restore();
    });
  };

  // save the marks: the marked-up copy at full size, and a new thumbnail from it (no marks: back to the original)
  M.save = async (photo, shapes, img) => {
    const S = L.store;
    if (!shapes.length) {
      if (photo.marked) {
        await S.delFile('photos', S.photoPath(photo, 'marked'));
        const orig = await S.getFile('photos', S.photoPath(photo, 'original'));
        if (orig) { const th = await L.images.resize(orig, 360, 0.78); await S.putFile('photos', S.photoPath(photo, 'thumb'), th.blob); }
      }
      photo.marked = false; photo.markup = null;
      await S.save('photos', photo);
      return;
    }
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    M.draw(x, shapes, c.width, c.height);
    const blob = await L.images.canvasToBlob(c, 'image/jpeg', 0.9);
    c.width = c.height = 0; // the iPad gets the memory back
    await S.putFile('photos', S.photoPath(photo, 'marked'), blob);
    const th = await L.images.resize(blob, 360, 0.78);
    await S.putFile('photos', S.photoPath(photo, 'thumb'), th.blob);
    photo.markup = { shapes }; photo.marked = true;
    await S.save('photos', photo);
  };

  // the editor, full screen over whatever is showing. Resolves true when marks were saved.
  M.open = (photo) => new Promise((resolve) => {
    const S = L.store, UI = L.UI;
    (async () => {
      await S.photoUrl(photo, 'original');
      const blob = await S.getFile('photos', S.photoPath(photo, 'original'));
      if (!blob) { UI.toast('The photo isn’t on this device'); resolve(false); return; }
      const img = await L.images.loadImage(blob);
      const start = JSON.stringify((photo.markup && photo.markup.shapes) || []);
      let shapes = JSON.parse(start);
      let tool = sessionStorage.getItem('lapis.mk.tool') || 'arrow';
      let colour = sessionStorage.getItem('lapis.mk.col') || COLOURS[0][0];
      const root = document.createElement('div');
      root.className = 'mk';
      root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Mark up photo');
      root.innerHTML =
        '<div class="mk-top"><button type="button" class="mk-btn" data-cancel>Cancel</button><b class="mk-title">Mark up</b>' +
          '<button type="button" class="btn btn-primary btn-sm" data-save>' + UI.icon.check + 'Save</button></div>' +
        '<div class="mk-stage"><canvas></canvas></div>' +
        '<div class="mk-bar">' +
          '<div class="mk-tools" role="group" aria-label="Draw">' + TOOLS.map((t) => '<button type="button" data-tool="' + t[0] + '" aria-label="' + t[1] + '">' + ICON[t[0]] + '<span>' + t[1] + '</span></button>').join('') + '</div>' +
          '<div class="mk-cols" role="group" aria-label="Colour">' + COLOURS.map((c) => '<button type="button" data-col="' + c[0] + '" aria-label="' + c[1] + '" style="--c:' + c[0] + '"></button>').join('') + '</div>' +
          '<div class="mk-acts"><button type="button" data-undo aria-label="Undo">' + ICON.undo + '<span>Undo</span></button>' +
            '<button type="button" data-clear aria-label="Clear all marks">' + UI.icon.trash + '<span>Clear</span></button></div>' +
        '</div>' +
        '<p class="mk-hint" data-hint></p>';
      document.body.appendChild(root);
      const cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), stage = root.querySelector('.mk-stage');
      const HINT = { arrow: 'Drag from where the arrow starts to what it points at.', circle: 'Drag across what to circle.', pen: 'Draw with your finger.', text: 'Tap where the label goes.' };
      let W = 1, H = 1;
      const paint = () => { ctx.clearRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H); M.draw(ctx, shapes, W, H); };
      const fit = () => {
        const r = stage.getBoundingClientRect();
        const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
        W = Math.max(1, Math.floor(img.naturalWidth * k)); H = Math.max(1, Math.floor(img.naturalHeight * k));
        const d = window.devicePixelRatio || 1;
        cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px';
        ctx.setTransform(d, 0, 0, d, 0, 0);
        paint();
      };
      const mark = () => {
        root.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.getAttribute('data-tool') === tool));
        root.querySelectorAll('[data-col]').forEach((b) => b.classList.toggle('on', b.getAttribute('data-col') === colour));
        root.querySelector('[data-hint]').textContent = HINT[tool];
      };
      mark();

      let cur = null;
      const pt = (e) => { const r = cv.getBoundingClientRect(); const c = (v) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000; return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)]; };
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        const q = pt(e);
        if (tool === 'text') { cur = { t: 'text', a: q, c: colour, pending: true }; return; }
        cur = tool === 'pen' ? { t: 'pen', pts: [q], c: colour } : { t: tool, a: q, b: q, c: colour };
        shapes.push(cur); paint();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!cur || cur.pending) return;
        const q = pt(e);
        if (cur.t === 'pen') { const l = cur.pts[cur.pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.003) cur.pts.push(q); } else cur.b = q;
        paint();
      });
      const up = async () => {
        const s = cur; cur = null;
        if (!s) return;
        if (s.pending) {
          const text = await UI.prompt('Label', 'Text on the photo, e.g. Crack 0.5 mm', '', 'Add');
          if (text && text.trim()) { shapes.push({ t: 'text', a: s.a, c: s.c, text: text.trim().slice(0, 60) }); paint(); }
          return;
        }
        // a tap with the arrow or circle (no drag) leaves nothing behind
        if (s.t !== 'pen' && Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 0.015) { shapes.splice(shapes.indexOf(s), 1); paint(); }
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', () => { if (cur && !cur.pending) shapes.splice(shapes.indexOf(cur), 1); cur = null; paint(); });

      const onResize = () => fit();
      const onHash = () => finish(false);
      window.addEventListener('resize', onResize);
      window.addEventListener('hashchange', onHash);
      const finish = (saved) => {
        window.removeEventListener('resize', onResize); window.removeEventListener('hashchange', onHash);
        root.remove(); resolve(saved);
      };
      root.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-tool]');
        if (t) { tool = t.getAttribute('data-tool'); sessionStorage.setItem('lapis.mk.tool', tool); mark(); return; }
        const c = e.target.closest('[data-col]');
        if (c) { colour = c.getAttribute('data-col'); sessionStorage.setItem('lapis.mk.col', colour); mark(); return; }
        if (e.target.closest('[data-undo]')) { shapes.pop(); paint(); return; }
        if (e.target.closest('[data-clear]')) {
          if (shapes.length && (await UI.confirm('Clear all the marks?', 'The photo goes back to how it was taken.', 'Clear', true))) { shapes = []; paint(); }
          return;
        }
        if (e.target.closest('[data-cancel]')) {
          if (JSON.stringify(shapes) !== start && !(await UI.confirm('Leave without saving?', 'The marks made just now are lost.', 'Leave', true))) return;
          finish(false); return;
        }
        const sv = e.target.closest('[data-save]');
        if (sv) {
          sv.disabled = true;
          try {
            if (JSON.stringify(shapes) !== start) await M.save(photo, shapes, img);
            finish(true);
            UI.toast(shapes.length ? 'Marked up. The original is kept.' : 'Marks cleared');
          } catch (err) { console.warn('Mark up', err); sv.disabled = false; UI.toast('Couldn’t save the marks: ' + (err.message || err)); }
        }
      });
      requestAnimationFrame(fit);
    })().catch((err) => { console.warn('Mark up', err); UI.toast('Couldn’t open the photo'); resolve(false); });
  });

  // under a photo (photo screen, comment queue): Mark up, and the crack width
  M.tools = (photo, edit) => {
    if (!edit && !photo.marked && photo.crack_mm == null) return '';
    return '<div class="mk-row" data-mk-row>' +
      (edit ? '<button type="button" class="btn btn-ghost btn-sm" data-markup>' + L.UI.icon.pen + (photo.marked ? 'Edit mark-up' : 'Mark up') + '</button>' : '') +
      (photo.marked ? '<span class="mk-note">Marked up. The original is kept.</span>' : '') +
      '<label class="mk-crack"><span>Crack width</span><input type="number" inputmode="decimal" step="0.1" min="0" placeholder="–" data-crack value="' +
        (photo.crack_mm != null ? photo.crack_mm : '') + '"' + (edit ? '' : ' disabled') + '><span>mm</span></label>' +
    '</div>';
  };
  M.bindTools = (root, photo) => {
    const row = root.querySelector('[data-mk-row]');
    if (!row) return;
    const b = row.querySelector('[data-markup]');
    if (b) b.onclick = async () => {
      if (!(await M.open(photo))) return;
      // the photo above shows the marks now, and the row says so
      for (const img of root.querySelectorAll('img[data-photo-src="' + photo.id + '"]')) { const u = await L.store.photoUrl(photo, img.getAttribute('data-variant') || 'thumb'); if (u) img.src = u; }
      const tmp = document.createElement('div'); tmp.innerHTML = M.tools(photo, true);
      row.replaceWith(tmp.firstChild);
      M.bindTools(root, photo);
    };
    const c = row.querySelector('[data-crack]');
    if (c) c.addEventListener('change', async () => {
      const v = parseFloat(String(c.value).replace(',', '.'));
      photo.crack_mm = isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
      c.value = photo.crack_mm != null ? photo.crack_mm : '';
      await L.store.save('photos', photo);
    });
  };

  L.markup = M;
})(window.Lapis);
