/* Lapis: a post-construction survey linked to the pre-construction survey of the same property.
   Linking copies the photos that were in the pre-construction report into the new job as its "before" photos (a smaller copy
   of each, with its photo number, location and comment), so the job carries them wherever it goes: the zip, the computer, the
   report. The pre-construction survey's locations come too. On site the camera shows the before photo for the location (and can
   lay it over the camera to line the shot up); each new photo is matched to a before photo and marked No change, New damage or
   Worse; the report shows each pair side by side. */
(function (L) {
  'use strict';
  const U = L.U;
  const B = {};
  const S = () => L.store;

  B.CHANGES = [['none', 'No change'], ['new', 'New damage'], ['worse', 'Worse']];
  B.changeLabel = (c) => { const x = B.CHANGES.find((k) => k[0] === c); return x ? x[1] : ''; };

  B.linked = (job) => !!(job && job.pre && job.report_kind === 'post_construction');
  B.list = (job) => (job && job.before) || [];
  B.get = (job, id) => (id ? B.list(job).find((b) => b.id === id) || null : null);
  B.forLoc = (job, locId) => B.list(job).filter((b) => b.location_id === locId);
  B.path = (job, b) => (job.org_id || 'org') + '/' + job.id + '/before-' + b.id + '.jpg';
  B.url = (job, b) => S().fileUrl('photos', B.path(job, b));
  B.label = (j) => j.job_number + ' · ' + (j.title || j.address || 'Untitled') + (j.inspection_date ? ' · ' + U.fmtDate(j.inspection_date) : '');

  // pre-construction surveys on this device that have photos; the same address first, then the most recent
  B.candidates = (job) => {
    const s = S();
    const addr = (j) => [j && j.address, j && j.suburb].join(' ').toLowerCase().replace(/\s+/g, ' ').trim();
    const here = job ? addr(job) : '';
    const same = (j) => (here && addr(j) === here ? 1 : 0);
    return s.all('jobs').filter((j) => j.report_kind !== 'post_construction' && (!job || j.id !== job.id) && s.photos(j.id).length)
      .sort((a, b) => same(b) - same(a) || String(b.inspection_date || '').localeCompare(String(a.inspection_date || '')));
  };

  // the next before photo to shoot again in a location: after the one just matched, the first not matched yet
  B.nextFor = (job, locId, afterId) => {
    const list = B.forLoc(job, locId);
    const used = new Set(S().photos(job.id).map((p) => p.pre_id).filter(Boolean));
    const from = afterId ? list.findIndex((b) => b.id === afterId) + 1 : 0;
    return list.slice(from).find((b) => !used.has(b.id)) || list.find((b) => !used.has(b.id)) || null;
  };

  B.counts = (photos) => {
    const c = { none: 0, new: 0, worse: 0, open: 0 };
    photos.forEach((p) => { if (c[p.change] != null && p.change !== 'open') c[p.change]++; else c.open++; });
    return c;
  };

  // link job to pre: its locations (matched by name, any missing added in the same order) and its report photos as before photos
  B.link = async (job, pre, onStep) => {
    const s = S();
    const mine = s.locations(job.id);
    const byName = new Map(mine.map((l) => [l.name.trim().toLowerCase(), l]));
    const map = {};
    let order = mine.reduce((n, l) => Math.max(n, l.sort_order || 0), 0);
    for (const l of s.locations(pre.id)) {
      const k = l.name.trim().toLowerCase();
      let m = byName.get(k);
      if (!m) { m = await s.save('locations', { job_id: job.id, area: l.area, name: l.name, sort_order: ++order, pre_location_id: l.id }); byName.set(k, m); }
      else if (!m.pre_location_id) { m.pre_location_id = l.id; await s.saveQuiet('locations', m); }
      map[l.id] = m.id;
    }
    const photos = s.reportOrder(pre.id).filter((p) => p.include_in_report !== false); // by location, the order they're shot again in
    const nOf = new Map(L.items.reportPhotos(pre).map((p, i) => [p.id, i + 1])); // each with the number that survey's report gave it
    const before = [];
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      if (onStep) onStep('Before photo ' + (i + 1) + ' of ' + photos.length, (i + 1) / photos.length);
      await s.photoUrl(p, 'report');
      const src = await s.getFile('photos', s.photoPath(p, p.marked ? 'marked' : 'original'));
      if (!src) continue;
      const small = await L.images.resize(src, 1600, 0.82);
      const loc = s.get('locations', p.location_id);
      // the before photo keeps the pre-construction photo's id, so linking the same survey again keeps the matches made
      const b = { id: p.id, n: nOf.get(p.id) || i + 1, location_id: map[p.location_id] || null, loc_name: loc ? loc.name : '', comment: p.comment || '',
        classification: p.classification || null, crack_mm: p.crack_mm || null, taken_at: p.taken_at, width: small.width, height: small.height };
      await s.putFile('photos', B.path(job, b), small.blob);
      before.push(b);
    }
    const keep = new Set(before.map((b) => b.id));
    for (const old of B.list(job)) if (!keep.has(old.id)) await s.delFile('photos', B.path(job, old));
    job.pre = { job_id: pre.id, job_number: pre.job_number, title: pre.title || '', inspection_date: pre.inspection_date || null, report_date: pre.report_date || null };
    job.before = before;
    if (job.report_kind !== 'post_construction') job.report_kind = 'post_construction';
    await s.save('jobs', job);
    for (const p of s.photos(job.id)) if (p.pre_id && !keep.has(p.pre_id)) { p.pre_id = null; await s.save('photos', p); }
    return job;
  };

  B.unlink = async (job) => {
    const s = S();
    for (const b of B.list(job)) await s.delFile('photos', B.path(job, b));
    job.pre = null; job.before = [];
    await s.save('jobs', job);
    for (const p of s.photos(job.id)) if (p.pre_id || p.change) { p.pre_id = null; p.change = null; await s.save('photos', p); }
  };

  // before photos into <img data-before-src="id" data-job="jobId"> (UI.hydrate calls this too)
  B.hydrate = async (root) => {
    for (const img of root.querySelectorAll('img[data-before-src]')) {
      const job = S().get('jobs', img.getAttribute('data-job'));
      const b = job && B.get(job, img.getAttribute('data-before-src'));
      if (!b) continue;
      const u = await B.url(job, b);
      if (u && img.isConnected) img.src = u;
    }
  };

  // ---- on the photo and comment screens: the matching before photo beside the new one, and how it compares ----
  B.block = (job, photo) => {
    if (!B.linked(job)) return '';
    const b = B.get(job, photo.pre_id);
    const edit = S().canEditJob(job);
    return '<section class="before-box" data-before-box>' +
      '<div class="before-head"><span class="label-caps">Before · ' + U.esc(job.pre.job_number) + (job.pre.inspection_date ? ', ' + U.esc(U.fmtDate(job.pre.inspection_date)) : '') + '</span>' +
        (edit && B.list(job).length ? '<button type="button" class="btn btn-ghost btn-sm" data-before-pick>' + (b ? 'Change' : 'Choose') + '</button>' : '') + '</div>' +
      '<div class="before-body' + (b ? ' has-pic' : '') + '">' +
      (b ? '<div class="before-pic"><img data-before-src="' + U.esc(b.id) + '" data-job="' + job.id + '" alt="Before: photo ' + b.n + '"><span class="before-n">Photo ' + b.n + '</span></div>' : '') +
      '<div class="before-txt">' +
      (b ? '<p class="before-cm">' + U.esc(b.comment || 'No comment') + (b.classification ? ' <span class="before-cls">' + U.esc(b.classification) + '</span>' : '') + '</p>'
        : '<p class="before-none">' + (B.list(job).length ? 'Not matched to a before photo. Choose the one taken from the same spot.' : 'The pre-construction survey had no photos in its report.') + '</p>') +
      '<div class="label-caps before-cmp">Compared with before</div>' +
      '<div class="seg change-seg" role="group" aria-label="Compared with before">' + B.CHANGES.map((c) => '<button type="button" class="c-' + c[0] + (photo.change === c[0] ? ' on' : '') + '" data-change="' + c[0] + '"' +
        (edit ? '' : ' disabled') + '>' + c[1] + '</button>').join('') + '</div>' +
      '</div></div>' +
    '</section>';
  };
  B.bind = (root, job, photo) => {
    const box = root.querySelector('[data-before-box]');
    if (!box) return;
    B.hydrate(box);
    box.addEventListener('click', async (e) => {
      const ch = e.target.closest('[data-change]');
      if (ch && !ch.disabled) {
        const v = ch.getAttribute('data-change');
        photo.change = photo.change === v ? null : v;
        box.querySelectorAll('[data-change]').forEach((x) => x.classList.toggle('on', x.getAttribute('data-change') === photo.change));
        // No change, and nothing written yet: say so in the comment (through the comment box, so it saves the usual way)
        const ta = root.querySelector('.comment-input');
        if (photo.change === 'none' && ta && !ta.value.trim()) { ta.value = 'No change from the pre-construction survey.'; ta.dispatchEvent(new Event('input', { bubbles: true })); }
        await S().save('photos', photo);
        return;
      }
      if (e.target.closest('[data-before-pick]')) {
        const id = await B.pick(job, photo);
        if (id === undefined) return;
        photo.pre_id = id; await S().save('photos', photo);
        const tmp = document.createElement('div'); tmp.innerHTML = B.block(job, photo);
        box.replaceWith(tmp.firstChild);
        B.bind(root, job, photo);
      }
    });
  };

  // choose which before photo a new photo matches: this location's first, then the rest
  B.pick = (job, photo) => new Promise((resolve) => {
    let done = false;
    const list = B.list(job);
    const here = list.filter((b) => b.location_id && b.location_id === photo.location_id), rest = list.filter((b) => !here.includes(b));
    const used = new Set(S().photos(job.id).filter((p) => p.pre_id && p.id !== photo.id).map((p) => p.pre_id));
    const tile = (b) => '<button type="button" class="before-tile' + (b.id === photo.pre_id ? ' on' : '') + '" data-pick="' + U.esc(b.id) + '">' +
      '<span class="pic"><img data-before-src="' + U.esc(b.id) + '" data-job="' + job.id + '" alt=""><span class="n">' + b.n + '</span>' + (used.has(b.id) ? '<span class="used">Matched</span>' : '') + '</span>' +
      '<small>' + U.esc(b.loc_name || 'No location') + '</small></button>';
    const s = L.UI.sheet({
      title: 'Which before photo?',
      body: (here.length ? '<div class="label-caps">This location</div><div class="before-grid">' + here.map(tile).join('') + '</div>' : '') +
        (rest.length ? '<div class="label-caps" style="margin-top:' + (here.length ? 16 : 0) + 'px">' + (here.length ? 'Other locations' : 'All before photos') + '</div><div class="before-grid">' + rest.map(tile).join('') + '</div>' : '') +
        '<button type="button" class="btn btn-ghost btn-block" data-pick="" style="margin-top:16px">No before photo</button>',
      onClose: () => { if (!done) resolve(undefined); },
    });
    B.hydrate(s.el);
    s.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-pick]');
      if (!t) return;
      done = true; resolve(t.getAttribute('data-pick') || null); s.close();
    });
  });

  // Details tab: link (or change the link to) a pre-construction survey on this device, with progress while the photos are copied
  B.linkSheet = (job) => new Promise((resolve) => {
    const UI = L.UI;
    const list = B.candidates(job);
    if (!list.length) { UI.toast('No pre-construction survey with photos on this device'); resolve(false); return; }
    let busy = false;
    const s = UI.sheet({
      title: 'Pre-construction survey',
      body: '<p class="muted" style="margin:0 0 12px">Its report photos become this survey’s before photos, and its locations are added here.</p>' +
        '<div class="list" data-list>' + list.map((j) => '<button type="button" class="list-item" data-pre="' + j.id + '">' + UI.icon.doc +
          '<span class="grow"><span class="title">' + U.esc(j.job_number + ' · ' + (j.title || j.address || 'Untitled')) + '</span><div class="meta">' +
          U.esc([j.inspection_date ? 'Inspected ' + U.fmtDate(j.inspection_date) : '', U.plural(S().photos(j.id).filter((p) => p.include_in_report !== false).length, 'photo') + ' in its report'].filter(Boolean).join(' · ')) +
          '</div></span>' + UI.icon.chevron + '</button>').join('') + '</div>' +
        '<div class="pdf-progress" data-prog hidden><span class="bar"><i style="width:0%"></i></span><p class="small muted" data-msg>Copying the before photos…</p></div>',
      onClose: () => { if (!busy) resolve(false); },
    });
    s.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pre]');
      if (!b || busy) return;
      busy = true;
      s.el.querySelector('[data-list]').hidden = true;
      const prog = s.el.querySelector('[data-prog]'); prog.hidden = false;
      const bar = prog.querySelector('.bar i'), msg = prog.querySelector('[data-msg]');
      try {
        const pre = S().get('jobs', b.getAttribute('data-pre'));
        await B.link(job, pre, (t, f) => { msg.textContent = t; bar.style.width = Math.round(f * 100) + '%'; });
        UI.toast('Linked to ' + pre.job_number);
        resolve(true);
      } catch (err) {
        console.warn('Link', err); UI.toast('Couldn’t link it: ' + (err.message || err)); resolve(false);
      }
      busy = false; s.close();
    });
  });

  L.before = B;
})(window.Lapis);
