/* Lapis: getting jobs into and out of Dropbox.
   Everything is saved on the device first. Sending to Dropbox is a queue (the "outbox", kept on the device): each file waits
   for reception and goes up by itself, so Send to office works in a basement and finishes in the car.

   A job's Dropbox folder:
     A7001 - 12 Sample Street, North Ryde/
       A7001 Dilapidation Report - DRAFT.pdf     (from Send to office; replaced by the final report at Finish and archive)
       A7001 Dilapidation Report.pdf             (the final report)
       Photos/Photo 001 - Front elevation.jpg    (numbered as in the report, with GPS, date and comment inside)
       Photos/Not in report/...                  (photos left out of the report)
       Lapis data/lapis-job.json                 (everything else: comments, locations, GPS, plan pins, site details)
       Lapis data/Plan 1.png                     (the site plans)
   and /Lapis/jobs/<job id>.json says where each job's folder is, so every device can find every job. */
(function (L) {
  'use strict';
  const U = L.U, B = L.box;
  const SEND = {};
  const OUT = 'outbox';
  let busy = false, timer = null;

  const S = () => L.store;
  const outbox = async () => (await L.DB.get('meta', OUT)) || [];
  const setOutbox = (list) => L.DB.put('meta', list, OUT);
  const pad = (n, w) => String(n).padStart(w, '0');

  // file names: the report's own photo numbers, then the location
  SEND.reportName = (job, final) => B.safeName(job.job_number + ' Dilapidation Report' + (final ? '' : ' - DRAFT')) + '.pdf';
  SEND.photoFiles = (job) => {
    const order = S().reportOrder(job.id);
    const inRep = order.filter((p) => p.include_in_report !== false), out = order.filter((p) => p.include_in_report === false);
    const w = Math.max(3, String(inRep.length).length);
    const loc = (p) => { const l = S().get('locations', p.location_id); return B.safeName(l ? l.name : 'No location'); };
    const seen = {};
    return inRep.map((p, i) => ({ p, n: i + 1, file: 'Photos/Photo ' + pad(i + 1, w) + ' - ' + loc(p) + '.jpg' }))
      .concat(out.map((p) => { const k = loc(p); seen[k] = (seen[k] || 0) + 1; return { p, n: null, file: 'Photos/Not in report/' + k + ' - ' + seen[k] + '.jpg' }; }));
  };

  // everything about the job except the photos and plans themselves
  function dataFile(job, kind, files, plans) {
    const s = S();
    const ids = [job.surveyor_id, job.report_by_id, job.approver_id, job.created_by, job.field_done_by].filter(Boolean);
    const people = [...new Set(ids)].map((id) => s.profile(id)).filter(Boolean)
      .map((p) => ({ id: p.id, full_name: p.full_name, email: p.email || '', position: p.position || '', registration_no: p.registration_no || '' }));
    const clean = (r) => { const o = Object.assign({}, r); delete o.upload; delete o.synced_at; delete o.demo; return o; };
    return JSON.stringify({
      lapis: 1, kind, exported_at: U.nowISO(), by: (s.me() || {}).full_name || '',
      job: clean(job), people,
      locations: s.locations(job.id).map(clean),
      photos: files.map((f) => Object.assign(clean(f.p), { file: f.file, report_no: f.n })),
      floor_plans: plans.map((x) => Object.assign(clean(x.f), { file: x.file })),
    }, null, 1);
  }
  const indexEntry = (job) => JSON.stringify({ id: job.id, job_number: job.job_number, title: job.title || '', folder: job.dropbox_folder,
    status: job.status, archived_at: job.archived_at || null, updated_at: job.updated_at, sent_at: U.nowISO() });

  // ---- putting a job in the outbox ----
  // kind: 'setup' (a new job: its details and plans, so the other device gets it), 'field' (Send to office: draft report,
  // photos, data), 'final' (Finish and archive: final report in place of the draft, photos, data). pdf: the report Blob.
  SEND.queue = async (job, kind, pdf) => {
    const s = S();
    if (!job.dropbox_folder) throw new Error('Choose the project’s Dropbox folder first (Details tab).');
    const dir = job.dropbox_folder;
    // the photo list always goes in the data file (a setup send after a job is reopened mustn't make the other device drop
    // its photos); the photos themselves only go up with Send to office and Finish
    const files = SEND.photoFiles(job);
    const plans = s.all('floor_plans').filter((f) => f.job_id === job.id).sort(U.byOrder)
      .map((f, i) => ({ f, file: 'Lapis data/Plan ' + (i + 1) + (/png/.test(f.image_path || '') ? '.png' : '.jpg') }));
    const tasks = [];
    const t = (o) => tasks.push(Object.assign({ id: U.uuid(), job_id: job.id, kind }, o));
    // a newer send replaces anything of this job's still waiting
    let list = (await outbox()).filter((x) => x.job_id !== job.id);
    if (pdf) {
      const id = U.uuid();
      await L.DB.put('files', pdf, 'outbox:' + id);
      t({ id, op: 'put', path: B.join(dir, SEND.reportName(job, kind === 'final')), blob: 'outbox:' + id });
    }
    if (kind === 'final') t({ op: 'del', path: B.join(dir, SEND.reportName(job, false)) });
    if (kind !== 'setup') {
      t({ op: 'prune', path: B.join(dir, 'Photos'), keep: files.filter((f) => f.n).map((f) => f.file.slice(7)) });
      t({ op: 'prune', path: B.join(dir, 'Photos/Not in report'), keep: files.filter((f) => !f.n).map((f) => f.file.slice(21)) });
      files.forEach((f) => t({ op: 'put', path: B.join(dir, f.file), photo: f.p.id, n: f.n }));
    }
    plans.forEach((x) => t({ op: 'put', path: B.join(dir, x.file), plan: x.f.id }));
    t({ op: 'put', path: B.join(dir, 'Lapis data/lapis-job.json'), text: dataFile(job, kind, files, plans) });
    t({ op: 'put', path: B.join(B.INDEX, job.id + '.json'), text: indexEntry(job) }); // last: the job is complete in Dropbox
    await setOutbox(list.concat(tasks));
    job.upload = { kind, state: B.online() ? 'sending' : 'waiting', done: 0, total: tasks.length, at: U.nowISO() };
    await s.saveQuiet('jobs', job);
    SEND.run();
  };

  // ---- the outbox: one file at a time, while there's reception ----
  async function doTask(x) {
    const s = S();
    if (x.op === 'del') { await B.del(x.path); return; }
    if (x.op === 'prune') {
      if (!(await B.exists(x.path))) return;
      const keep = new Set(x.keep.map((k) => k.toLowerCase()));
      for (const f of await B.list(x.path)) if (!f.folder && !keep.has(f.name.toLowerCase())) await B.del(f.path);
      return;
    }
    let blob = null;
    if (x.text != null) blob = new Blob([x.text], { type: 'application/json' });
    else if (x.blob) blob = await L.DB.get('files', x.blob);
    else if (x.plan) { const f = s.get('floor_plans', x.plan); blob = f ? await s.getFile('floor-plans', f.image_path) : null; }
    else if (x.photo) {
      const p = s.get('photos', x.photo);
      if (p) { await s.photoUrl(p, 'original'); blob = await s.getFile('photos', s.photoPath(p, 'original')); }
      if (blob) {
        const loc = s.get('locations', p.location_id);
        blob = await L.images.withExif(blob, { lat: p.latitude, lng: p.longitude, time: p.taken_at,
          text: (x.n ? 'Photo ' + x.n + ' - ' : '') + (loc ? loc.name + ': ' : '') + (p.comment || '') });
      }
    }
    if (!blob) return; // gone since it was queued (deleted photo or plan): nothing to send
    await B.put(x.path, blob);
    if (x.blob) await L.DB.del('files', x.blob);
    if (!B.service.real) await U.sleep(40); // the pretend Dropbox is instant; a moment per file shows the progress as it will look
  }

  SEND.run = async () => {
    if (busy) return;
    busy = true; clearTimeout(timer);
    try {
      let list = await outbox();
      while (list.length) {
        const x = list[0];
        const job = S().get('jobs', x.job_id);
        if (!B.online()) { if (job && job.upload) { job.upload.state = 'waiting'; await S().saveQuiet('jobs', job); changed(); } break; }
        try { await doTask(x); } catch (e) {
          console.warn('Dropbox', e);
          if (job && job.upload) { job.upload.state = 'waiting'; job.upload.error = String(e.message || e); await S().saveQuiet('jobs', job); changed(); }
          timer = setTimeout(SEND.run, 20000); // try again shortly (and as soon as the device says it's back online)
          break;
        }
        list = (await outbox()).filter((y) => y.id !== x.id);
        await setOutbox(list);
        if (job && job.upload) {
          job.upload.done = Math.min(job.upload.total, job.upload.done + 1);
          job.upload.state = list.some((y) => y.job_id === job.id) ? 'sending' : 'done';
          delete job.upload.error;
          if (job.upload.state === 'done') { job.upload.at = U.nowISO(); job.synced_at = job.updated_at; }
          await S().saveQuiet('jobs', job);
          if (job.upload.state === 'done' && job.upload.kind !== 'setup') L.UI.toast(job.job_number + ' is in Dropbox');
          changed();
        }
      }
    } finally { busy = false; }
  };
  SEND.pending = async (jobId) => (await outbox()).filter((x) => !jobId || x.job_id === jobId).length;

  // a quiet nudge so the screen showing the job can redraw its upload line
  let nudge = null;
  function changed() { clearTimeout(nudge); nudge = setTimeout(() => window.dispatchEvent(new CustomEvent('lapis:upload')), 120); }

  // ---- bringing jobs in from Dropbox (made or changed on another device) ----
  let pulling = null, lastPull = 0;
  SEND.pull = (force) => {
    if (pulling) return pulling;
    if (!B.online() || (!force && Date.now() - lastPull < 60000)) return Promise.resolve(0);
    lastPull = Date.now();
    pulling = (async () => {
      let n = 0;
      try {
        if (!(await B.exists(B.INDEX))) return 0;
        const waiting = new Set((await outbox()).map((x) => x.job_id));
        for (const f of await B.list(B.INDEX)) {
          if (f.folder || !/\.json$/i.test(f.name)) continue;
          const e = await B.getJSON(f.path).catch(() => null);
          if (!e || !e.id || !e.folder || waiting.has(e.id)) continue;
          const local = S().get('jobs', e.id);
          const seen = (local && local.synced_at) || '';
          const editedHere = local && String(local.updated_at || '') > seen;
          if (local && (String(e.updated_at || '') <= seen || editedHere)) continue; // nothing newer, or changed here too (this device's copy wins)
          if (await SEND.importJob(e.folder)) n++;
        }
      } catch (err) { console.warn('Dropbox pull', err); }
      if (n) { L.UI.toast(U.plural(n, 'project') + ' updated from Dropbox'); changed(); }
      return n;
    })().finally(() => { pulling = null; });
    return pulling;
  };

  // read a job's folder back into this device: details, locations, photos (with their GPS), plans
  SEND.importJob = async (folder) => {
    const s = S();
    const d = await B.getJSON(B.join(folder, 'Lapis data/lapis-job.json'));
    if (!d || !d.job) return false;
    // people: matched by email, then name; anyone new joins this device's team as a surveyor
    const map = {};
    for (const p of d.people || []) {
      const mine = s.all('profiles').find((x) => (p.email && (x.email || '').toLowerCase() === p.email.toLowerCase()) || x.full_name === p.full_name);
      if (mine) { map[p.id] = mine.id; continue; }
      await s.saveQuiet('profiles', { id: p.id, full_name: p.full_name, email: p.email, position: p.position, registration_no: p.registration_no });
      if (!s.all('memberships').some((m) => m.user_id === p.id)) await s.saveQuiet('memberships', { org_id: s.org().id, user_id: p.id, role: 'surveyor', active: true });
      map[p.id] = p.id;
    }
    const who = (id) => (id && map[id]) || id || null;
    const job = Object.assign({}, d.job, { org_id: s.org().id, dropbox_folder: folder });
    ['surveyor_id', 'report_by_id', 'approver_id', 'created_by', 'field_done_by', 'archived_by'].forEach((k) => { if (job[k]) job[k] = who(job[k]); });
    if (job.client_name && !s.all('clients').some((c) => c.name.toLowerCase() === job.client_name.toLowerCase())) {
      const c = await s.save('clients', { org_id: job.org_id, name: job.client_name }); job.client_id = c.id;
    }
    const when = d.job.updated_at; // the job keeps its own last-changed time, so it doesn't look edited on this device
    delete job.upload;
    await s.saveQuiet('jobs', job); // first, so the photos' storage paths can find their job
    // locations and photos as they are in Dropbox; ones removed there go here too
    const keepL = new Set((d.locations || []).map((l) => l.id)), keepP = new Set((d.photos || []).map((p) => p.id));
    for (const l of s.locations(job.id)) if (!keepL.has(l.id)) await s.remove('locations', l.id);
    for (const p of s.photos(job.id)) if (!keepP.has(p.id)) await s.remove('photos', p.id);
    for (const l of d.locations || []) await s.saveQuiet('locations', l);
    for (const p of d.photos || []) {
      const row = Object.assign({}, p, { created_by: who(p.created_by) }); delete row.file; delete row.report_no;
      if (!(await s.getFile('photos', s.photoPath(row, 'original')))) {
        await s.saveQuiet('photos', row); // so photoPath can find the job
        const blob = await B.get(B.join(folder, p.file));
        if (blob) {
          await s.putFile('photos', s.photoPath(row, 'original'), blob);
          const th = await L.images.resize(blob, 360, 0.78);
          await s.putFile('photos', s.photoPath(row, 'thumb'), th.blob);
        }
      }
      await s.saveQuiet('photos', row);
    }
    for (const f of d.floor_plans || []) {
      const row = Object.assign({}, f); delete row.file;
      if (!(await s.getFile('floor-plans', row.image_path))) { const blob = await B.get(B.join(folder, f.file)); if (blob) await s.putFile('floor-plans', row.image_path, blob); }
      await s.saveQuiet('floor_plans', row);
    }
    const fresh = s.get('jobs', job.id) || job; // removing old rows above touches the job's time; put it back
    fresh.updated_at = when; fresh.synced_at = when;
    await s.saveQuiet('jobs', fresh);
    return true;
  };

  // keep trying: when the device gets reception back, now and then, and when Lapis comes back to the front
  window.addEventListener('online', () => { SEND.run(); SEND.pull(true); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { SEND.run(); SEND.pull(); } });
  setInterval(() => { SEND.run(); }, 30000);

  L.send = SEND;
})(window.Lapis);
