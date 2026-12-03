/* Lapis: site plans (drawings) and photo pins, like SiteCam's plan setup.
   - Import PDF, JPG or PNG plans into a job. A PDF becomes one plan per page.
   - Pin each photo where it was taken: the photo keeps plan_id plus plan_x / plan_y (0 to 1 across and down the plan).
   - Draw a plan with numbered pins. The numbers match the photo numbers, and photos pinned at the same spot share a pin.
   PDF pages are read with pdf.js, loaded from cdnjs the first time a PDF is imported; JPG and PNG plans work offline. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const P = {};
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const MAX = 2400; // longest side of a stored plan in pixels: sharp enough to read room names

  P.forJob = (jobId) => L.store.all('floor_plans').filter((f) => f.job_id === jobId).sort(U.byOrder);
  P.ofPhoto = (photo) => { const f = photo.plan_id ? L.store.get('floor_plans', photo.plan_id) : null; return f && !f.deleted_at ? f : null; };
  const isPdf = (f) => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name);
  P.accepts = (f) => isPdf(f) || /^image\/(jpeg|png)$/i.test(f.type) || /\.(jpe?g|png)$/i.test(f.name);

  // ---------- importing ----------
  let pdfjs = null;
  const loadPdfJs = () => pdfjs || (pdfjs = new Promise((resolve, reject) => {
    if (window.pdfjsLib) { resolve(window.pdfjsLib); return; }
    const s = document.createElement('script');
    s.src = PDFJS + 'pdf.min.js';
    s.onload = () => {
      const lib = window.pdfjsLib;
      if (!lib) { pdfjs = null; reject(new Error('the PDF reader did not load')); return; }
      lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
      resolve(lib);
    };
    s.onerror = () => { pdfjs = null; s.remove(); reject(new Error('reading a PDF needs an internet connection the first time')); };
    document.head.appendChild(s);
  }));

  async function eachPdfPage(file, onPage) {
    const lib = await loadPdfJs();
    const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        const one = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: Math.min(4, MAX / Math.max(one.width, one.height)) });
        const c = document.createElement('canvas');
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // drawings often have no background of their own
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const img = { blob: await L.images.canvasToBlob(c, 'image/jpeg', 0.9), width: c.width, height: c.height };
        c.width = c.height = 0; // let go of the memory straight away (big drawings on an iPad)
        page.cleanup();
        await onPage(img, n, doc.numPages);
      }
    } finally { doc.destroy(); }
  }

  // Add plan files to a job. onStep(text) reports progress. Returns { added, failed: ['name (why)'] }.
  P.importFiles = async (job, files, onStep) => {
    const S = L.store;
    let order = P.forJob(job.id).reduce((m, f) => Math.max(m, f.sort_order || 0), 0);
    let added = 0;
    const failed = [];
    const save = async (img, caption) => {
      const id = U.uuid(), path = job.org_id + '/' + job.id + '/' + id + '.jpg';
      await S.putFile('floor-plans', path, img.blob);
      await S.save('floor_plans', { id, job_id: job.id, caption, image_path: path, width: img.width, height: img.height, sort_order: ++order });
      added++;
    };
    for (const f of files) {
      const name = f.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim() || 'Plan';
      try {
        if (isPdf(f)) {
          if (onStep) onStep('Reading ' + f.name + '…');
          await eachPdfPage(f, async (img, n, total) => {
            if (onStep && total > 1) onStep('Adding page ' + n + ' of ' + total + '…');
            await save(img, total > 1 ? name + ' – page ' + n : name);
          });
        } else {
          const r = await L.images.resize(f, MAX, 0.9);
          const s = Math.min(1, MAX / Math.max(r.width, r.height));
          await save({ blob: r.blob, width: Math.round(r.width * s), height: Math.round(r.height * s) }, name);
        }
      } catch (e) {
        console.warn(e);
        failed.push(f.name + (e && e.message ? ' (' + e.message + ')' : ''));
      }
    }
    return { added, failed };
  };

  // Delete a plan; photos pinned on it lose their pin.
  P.remove = async (plan) => {
    const S = L.store;
    for (const p of S.all('photos').filter((x) => x.plan_id === plan.id)) { p.plan_id = null; p.plan_x = null; p.plan_y = null; await S.save('photos', p); }
    await S.remove('floor_plans', plan.id);
  };

  // ---------- pins ----------
  // The photos pinned on a plan, numbered by their place in `order` (default: the job's photo order).
  // Photos pinned within about 1% of each other share one pin.
  P.pins = (plan, order) => {
    order = order || L.store.reportOrder(plan.job_id);
    const groups = [];
    order.forEach((p, i) => {
      if (p.plan_id !== plan.id || p.plan_x == null) return;
      const g = groups.find((q) => Math.abs(q.x - p.plan_x) < 0.012 && Math.abs(q.y - p.plan_y) < 0.012);
      if (g) { g.photos.push(p); g.nums.push(i + 1); } else groups.push({ x: p.plan_x, y: p.plan_y, photos: [p], nums: [i + 1] });
    });
    groups.forEach((g) => { g.label = P.range(g.nums); });
    return groups;
  };
  // 3, 4, 5, 9 → "3–5, 9"
  P.range = (nums) => {
    const out = [];
    for (let i = 0; i < nums.length; i++) {
      let j = i;
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
      out.push(i === j ? String(nums[i]) : nums[i] + '–' + nums[j]);
      i = j;
    }
    return out.join(', ');
  };

  // A plan with its pins.
  // opts.groups: pins from P.pins; opts.active: a photo id to highlight (the others fade); opts.link: pins open their photo;
  // opts.fit: [width, height] box in px to fit the plan into (the report page)
  P.view = (plan, opts) => {
    opts = opts || {};
    const groups = opts.groups || P.pins(plan);
    let size = plan.width ? 'aspect-ratio:' + plan.width + ' / ' + plan.height : '';
    if (opts.fit && plan.width) {
      const s = Math.min(opts.fit[0] / plan.width, opts.fit[1] / plan.height);
      size = 'width:' + Math.floor(plan.width * s) + 'px;height:' + Math.floor(plan.height * s) + 'px';
    }
    const pin = (g) => {
      const on = opts.active && g.photos.some((p) => p.id === opts.active);
      const parts = g.label.split(', ');
      const short = parts.length > 2 ? parts.slice(0, 2).join(', ') + '…' : g.label;
      const tag = opts.link ? 'a' : 'span';
      return '<' + tag + (opts.link ? ' href="#/photo/' + g.photos[0].id + '"' : '') + ' class="pin' + (on ? ' on' : opts.active ? ' dim' : '') + '"' +
        ' style="left:' + (g.x * 100).toFixed(2) + '%;top:' + (g.y * 100).toFixed(2) + '%"' +
        ' title="Photo' + (g.nums.length > 1 ? 's ' : ' ') + U.esc(g.label) + '">' + U.esc(short) + '</' + tag + '>';
    };
    return '<div class="plan"' + (size ? ' style="' + size + '"' : '') + '><img data-plan="' + plan.id + '" alt="' + U.esc(plan.caption || 'Plan') + '">' +
      groups.map(pin).join('') + '</div>';
  };

  // Fill in plan images (they're kept in the floor-plans store).
  P.hydrate = async (root) => {
    for (const img of U.$$('img[data-plan]', root)) {
      const f = L.store.get('floor_plans', img.getAttribute('data-plan'));
      if (!f) continue;
      const u = await L.store.fileUrl('floor-plans', f.image_path);
      if (u && img.isConnected) img.src = u;
    }
  };

  // ---------- pinning a photo: tap the plan where it was taken ----------
  // Draws into `box` and keeps it up to date. onPin(photo) runs after each change.
  P.picker = (box, photo, onPin) => {
    const S = L.store;
    const canEdit = S.canEditJob(S.get('jobs', photo.job_id));
    let planId = (P.ofPhoto(photo) || P.forJob(photo.job_id)[0] || {}).id;
    const draw = () => {
      const plans = P.forJob(photo.job_id);
      const plan = plans.find((f) => f.id === planId) || plans[0];
      if (!plan) {
        box.innerHTML = '<p class="small muted plan-none">No plans on this project yet. Add them in the project’s Plans tab, then tap where each photo was taken.</p>';
        return;
      }
      planId = plan.id;
      const pinned = P.ofPhoto(photo);
      const hint = !canEdit ? (pinned ? '' : 'Not pinned on a plan.')
        : pinned ? (pinned.id === plan.id ? 'Tap the plan to move the pin.' : 'Pinned on ' + U.esc(pinned.caption || 'another plan') + '. Tap this one to move it here.')
        : 'Tap the plan where this photo was taken.';
      box.innerHTML = (plans.length > 1 ? '<select class="input plan-sel" aria-label="Plan">' +
          plans.map((f) => '<option value="' + f.id + '"' + (f.id === plan.id ? ' selected' : '') + '>' + U.esc(f.caption || 'Plan') + '</option>').join('') + '</select>' : '') +
        '<div class="plan-pick' + (canEdit ? '' : ' locked') + '">' + P.view(plan, { active: photo.id }) + '</div>' +
        '<div class="plan-pick-foot"><span class="small muted">' + hint + '</span>' +
        (pinned && canEdit ? '<button type="button" class="link-btn" data-unpin>Remove pin</button>' : '') + '</div>';
      P.hydrate(box);
    };
    const changed = async () => { await S.save('photos', photo); draw(); if (onPin) onPin(photo); };
    box.addEventListener('click', (e) => {
      if (!canEdit) return;
      if (e.target.closest('[data-unpin]')) { photo.plan_id = null; photo.plan_x = null; photo.plan_y = null; changed(); return; }
      const area = e.target.closest('.plan-pick .plan');
      if (!area) return;
      const r = area.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      photo.plan_id = planId; photo.plan_x = Math.round(x * 10000) / 10000; photo.plan_y = Math.round(y * 10000) / 10000;
      changed();
    });
    box.addEventListener('change', (e) => { if (e.target.closest('.plan-sel')) { planId = e.target.value; draw(); } });
    draw();
    return { redraw: draw };
  };

  // On site: a new photo starts on the same pin as the last pinned photo in its location,
  // so you only tap the plan once per location (and again when you move on).
  P.carry = async (photo) => {
    if (photo.plan_id || !photo.location_id) return false;
    const prev = L.store.photos(photo.job_id).filter((p) => p.id !== photo.id && p.location_id === photo.location_id && P.ofPhoto(p)).pop();
    if (!prev) return false;
    photo.plan_id = prev.plan_id; photo.plan_x = prev.plan_x; photo.plan_y = prev.plan_y;
    await L.store.save('photos', photo);
    return true;
  };

  // ---------- drop zone: Browse files or drag and drop ----------
  // (on a phone or iPad there's nothing to drag, so it just says to choose them)
  P.dropzone = () => '<label class="plan-drop"><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple hidden>' +
    UI.icon.map + '<span class="dz-mouse"><b>Browse files</b> or drag and drop</span><span class="dz-touch"><b>Choose plans</b> from Files or Photos</span>' +
    '<span class="small muted">PDF, JPG or PNG</span></label>';
  P.bindDrop = (root, onFiles) => {
    const z = root.querySelector('.plan-drop');
    if (!z) return;
    const take = (list) => {
      const files = Array.from(list || []);
      const ok = files.filter(P.accepts);
      if (ok.length < files.length) UI.toast('Only PDF, JPG or PNG plans can be added');
      if (ok.length) onFiles(ok);
    };
    z.querySelector('input').addEventListener('change', (e) => { take(e.target.files); e.target.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => z.addEventListener(ev, (e) => { e.preventDefault(); z.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => z.addEventListener(ev, (e) => { e.preventDefault(); z.classList.remove('over'); }));
    z.addEventListener('drop', (e) => take(e.dataTransfer && e.dataTransfer.files));
  };

  L.plans = P;
})(window.Lapis);
