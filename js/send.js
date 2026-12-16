/* Lapis: getting a job out of Lapis and back in, through the device's own Share menu and files. No accounts or connections:
   the person sharing picks where it goes (Dropbox, Mail, Files, AirDrop).

   Send to office (iPad) makes one zip, "A7001 - 12 Sample Street, North Ryde.zip":
     A7001 Dilapidation Report - DRAFT.pdf
     Photos/Photo 001 - Front elevation.jpg    (numbered as in the report, with GPS, date and comment inside)
     Photos/Not in report/...                  (photos left out of the report)
     Lapis data/lapis-job.json                 (everything else: comments, locations, GPS, plan pins, site details)
     Lapis data/Plan 1.png                     (the site plans)
     Lapis data/Originals/, Lapis data/Before/ (marked-up photos as taken; a post-construction survey's before photos)
   It's saved to Dropbox from the Share menu; the PDF can be shared on its own to email.
   The computer opens the zip (Open project) to review the job. If the iPad shares it again with more photos, Add more photos
   (the project's Photos tab) brings in just the new ones, from the zip or the folder it unzips to. Finish and archive saves the job's folder (the final report
   and the Photos folder) into the Dropbox folder chosen on the computer, which the Dropbox app uploads. */
(function (L) {
  'use strict';
  const U = L.U;
  const SEND = {};
  const S = () => L.store;
  const pad = (n, w) => String(n).padStart(w, '0');

  // a name Dropbox, Windows and a Mac all accept: no / \ < > : " | ? * and no dots or spaces at the end
  SEND.safeName = (s) => String(s || '').replace(/[\\/<>:"|?*\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 180) || 'Untitled';
  SEND.folderName = (job) => SEND.safeName(job.job_number + ' - ' + (job.title || [job.address, job.suburb].filter(Boolean).join(', ') || 'Untitled project'));
  SEND.reportName = (job, final) => SEND.safeName(job.job_number + ' Dilapidation Report' + (final ? '' : ' - DRAFT')) + '.pdf';
  SEND.zipName = (job) => SEND.folderName(job) + '.zip';

  // photo file names: the report's own photo numbers, then the location
  SEND.photoFiles = (job) => {
    const order = S().reportOrder(job.id);
    const inRep = L.items.reportPhotos(job), out = order.filter((p) => p.include_in_report === false); // numbered as the report numbers them
    const w = Math.max(3, String(inRep.length).length);
    const loc = (p) => { const l = S().get('locations', p.location_id); return SEND.safeName(l ? l.name : 'No location'); };
    const seen = {};
    return inRep.map((p, i) => ({ p, n: i + 1, file: 'Photos/Photo ' + pad(i + 1, w) + ' - ' + loc(p) + '.jpg' }))
      .concat(out.map((p) => { const k = loc(p); seen[k] = (seen[k] || 0) + 1; return { p, n: null, file: 'Photos/Not in report/' + k + ' - ' + seen[k] + '.jpg' }; }));
  };
  const planFiles = (job) => S().all('floor_plans').filter((f) => f.job_id === job.id).sort(U.byOrder)
    .map((f, i) => ({ f, file: 'Lapis data/Plan ' + (i + 1) + (/png/.test(f.image_path || '') ? '.png' : '.jpg') }));

  // everything about the job except the photos and plans themselves
  function dataFile(job, files, plans) {
    const s = S();
    const ids = [job.surveyor_id, job.report_by_id, job.approver_id, job.created_by, job.field_done_by];
    const people = [...new Set(ids.filter(Boolean))].map((id) => s.profile(id)).filter(Boolean)
      .map((p) => ({ id: p.id, full_name: p.full_name, email: p.email || '', position: p.position || '', registration_no: p.registration_no || '', qualifications: p.qualifications || '' }));
    const clean = (r) => { const o = Object.assign({}, r); ['upload', 'synced_at', 'demo', 'dropbox_parent', 'dropbox_folder', 'shared_at', 'shared_how', 'saved_to', 'saved_at'].forEach((k) => delete o[k]); return o; };
    return JSON.stringify({
      lapis: 1, exported_at: U.nowISO(), by: (s.me() || {}).full_name || '',
      job: clean(job), people,
      locations: s.locations(job.id).map(clean),
      photos: files.map((f) => Object.assign(clean(f.p), { file: f.file, report_no: f.n })),
      floor_plans: plans.map((x) => Object.assign(clean(x.f), { file: x.file })),
    }, null, 1);
  }

  // a photo as its own file: as the report shows it (marked up if it has been), with its GPS, time and comment written inside
  // (Dropbox, Windows and Maps can read them)
  async function photoBlob(x) {
    const s = S(), p = x.p;
    await s.photoUrl(p, 'original'); // makes sure the original is on this device
    const blob = (p.marked && await s.getFile('photos', s.photoPath(p, 'marked'))) || await s.getFile('photos', s.photoPath(p, 'original'));
    if (!blob) return null;
    const loc = s.get('locations', p.location_id);
    return L.images.withExif(blob, { lat: p.latitude, lng: p.longitude, time: p.taken_at,
      text: (x.n ? 'Photo ' + x.n + ' - ' : '') + (loc ? loc.name + ': ' : '') + (p.comment || '') });
  }

  // ---- Send to office: the job in one zip ----
  SEND.pack = async (job, pdf, onStep) => {
    const s = S();
    const files = SEND.photoFiles(job), plans = planFiles(job);
    const entries = [];
    if (pdf) entries.push({ name: SEND.reportName(job, false), blob: pdf });
    for (let i = 0; i < files.length; i++) {
      if (onStep) onStep('Getting photo ' + (i + 1) + ' of ' + files.length, (i / files.length) * 0.6);
      const b = await photoBlob(files[i]);
      if (b) entries.push({ name: files[i].file, blob: b });
    }
    for (const x of plans) { const b = await s.getFile('floor-plans', x.f.image_path); if (b) entries.push({ name: x.file, blob: b }); }
    // marked-up photos: the photo as taken goes too, so the marks can still be changed on the computer
    for (const x of files.filter((f) => f.p.marked)) { const b = await s.getFile('photos', s.photoPath(x.p, 'original')); if (b) entries.push({ name: 'Lapis data/Originals/' + x.p.id + '.jpg', blob: b }); }
    // post-construction: the before photos from the pre-construction survey
    for (const b of L.before.list(job)) { const f = await s.getFile('photos', L.before.path(job, b)); if (f) entries.push({ name: 'Lapis data/Before/' + b.id + '.jpg', blob: f }); }
    entries.push({ name: 'Lapis data/lapis-job.json', blob: new Blob([dataFile(job, files, plans)], { type: 'application/json' }) });
    const zip = await L.zip.make(entries, (n, of) => { if (onStep) onStep('Packing ' + n + ' of ' + of, 0.6 + (n / of) * 0.4); });
    return new File([zip], SEND.zipName(job), { type: 'application/zip' });
  };

  // ---- the Share menu (Dropbox, Mail, Files, AirDrop), or a download where there isn't one or it won't take the file ----
  SEND.canShare = (file) => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch (e) { return false; } };
  // resolves to 'shared', 'cancelled' or 'downloaded'
  SEND.share = async (file, title) => {
    if (SEND.canShare(file)) {
      try { await navigator.share({ files: [file], title: title || file.name }); return 'shared'; } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
        console.warn('Share', e); // anything else: save it instead
      }
    }
    SEND.download(file, file.name);
    return 'downloaded';
  };
  SEND.download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name || 'file';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  SEND.size = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

  // ---- reading what the iPad shared: its zip, or the folder it unzips to ----
  // all: { 'Photos/Photo 001 - Front elevation.jpg': Blob, … }, named by their path inside the zip or folder.
  // Resolves to { root, d }: root is where Lapis data sits (a zip re-packed in its own folder still opens), d is lapis-job.json.
  async function readJob(all, notLapis) {
    const key = Object.keys(all).find((k) => /(^|\/)Lapis data\/lapis-job\.json$/i.test(k));
    if (!key) throw new Error(notLapis);
    const root = key.slice(0, key.length - 'Lapis data/lapis-job.json'.length);
    const d = JSON.parse(await all[key].text());
    if (!d || !d.job || !d.job.id) throw new Error(notLapis);
    return { root, d };
  }
  // the people in it: matched to this device's team by email, then name; anyone new joins the team. Resolves to their id here.
  async function teamFrom(d) {
    const s = S(), map = {};
    for (const p of d.people || []) {
      const mine = s.all('profiles').find((x) => (p.email && (x.email || '').toLowerCase() === p.email.toLowerCase()) || x.full_name === p.full_name);
      if (mine) { map[p.id] = mine.id; continue; }
      await s.saveQuiet('profiles', { id: p.id, full_name: p.full_name, email: p.email, position: p.position, registration_no: p.registration_no, qualifications: p.qualifications || '' });
      if (!s.all('memberships').some((m) => m.user_id === p.id)) await s.saveQuiet('memberships', { id: s.org().id + ':' + p.id, org_id: s.org().id, user_id: p.id, role: 'admin', active: true });
      map[p.id] = p.id;
    }
    return (id) => (id && map[id]) || id || null;
  }
  // a photo's picture: the Photos file is the marked copy if it's been marked up, and the photo as taken is in Lapis data/Originals
  async function putPhoto(all, root, row, file) {
    const s = S(), blob = all[root + file];
    if (!blob) return;
    const jpg = new Blob([blob], { type: 'image/jpeg' });
    const orig = row.marked ? all[root + 'Lapis data/Originals/' + row.id + '.jpg'] : null;
    if (row.marked) await s.putFile('photos', s.photoPath(row, 'marked'), jpg);
    await s.putFile('photos', s.photoPath(row, 'original'), orig ? new Blob([orig], { type: 'image/jpeg' }) : jpg);
    const th = await L.images.resize(jpg, 360, 0.78);
    await s.putFile('photos', s.photoPath(row, 'thumb'), th.blob);
  }
  const putPlan = async (all, root, f) => {
    const row = Object.assign({}, f); delete row.file;
    const blob = all[root + f.file];
    if (blob) await S().putFile('floor-plans', row.image_path, new Blob([blob], { type: /\.png$/i.test(f.file) ? 'image/png' : 'image/jpeg' }));
    await S().saveQuiet('floor_plans', row);
  };

  // a folder chosen with the folder picker: each file knows its path inside it
  SEND.fromFiles = (files) => { const all = {}; Array.from(files).forEach((f) => { all[f.webkitRelativePath || f.name] = f; }); return all; };
  // a folder dragged in: walked through, its files named by their path inside it
  SEND.readDir = async (dir) => {
    const all = {};
    const walk = async (d, path) => {
      const r = d.createReader();
      for (;;) {
        const batch = await new Promise((ok, no) => r.readEntries(ok, no)); // comes in batches until an empty one
        if (!batch.length) return;
        for (const e of batch) {
          if (e.isDirectory) await walk(e, path + e.name + '/');
          else all[path + e.name] = await new Promise((ok, no) => e.file(ok, no));
        }
      }
    };
    await walk(dir, '');
    return all;
  };

  // ---- Add more photos (computer): the iPad's updated zip, or its folder, into the project already here ----
  // Only what isn't here yet comes in: new photos, and the locations and plans they need. Everything already here stays as it
  // is, with the comments and changes made on this computer; a photo removed here stays removed. Resolves to { added, kept }.
  SEND.addNew = async (job, all, onStep) => {
    const s = S();
    const { root, d } = await readJob(all, 'That isn’t a Lapis project. Use the zip the iPad shared, or the folder it unzips to.');
    if (d.job.id !== job.id) throw new Error(d.job.job_number === job.job_number
      ? 'That’s a separate ' + job.job_number + ', set up on its own on the iPad, so its photos can’t be matched to this one.'
      : 'That’s ' + (d.job.job_number || 'another project') + (d.job.title ? ' (' + d.job.title + ')' : '') + ', not ' + job.job_number + '.');
    const who = await teamFrom(d);
    const here = (t, id) => (s.data[t] || []).some((r) => r.id === id); // removed ones count: they stay removed
    for (const l of d.locations || []) if (!here('locations', l.id)) await s.saveQuiet('locations', l);
    for (const f of d.floor_plans || []) if (!here('floor_plans', f.id)) await putPlan(all, root, f);
    const fresh = (d.photos || []).filter((p) => !here('photos', p.id));
    for (let i = 0; i < fresh.length; i++) {
      if (onStep) onStep('Adding photo ' + (i + 1) + ' of ' + fresh.length, (i + 1) / fresh.length);
      const row = Object.assign({}, fresh[i], { created_by: who(fresh[i].created_by) });
      delete row.file; delete row.report_no;
      await s.saveQuiet('photos', row);
      await putPhoto(all, root, row, fresh[i].file);
    }
    // post-construction: any before photo the new ones are matched to that isn't here yet
    for (const b of L.before.list(job)) {
      const f = all[root + 'Lapis data/Before/' + b.id + '.jpg'];
      if (f && !(await s.getFile('photos', L.before.path(job, b)))) await s.putFile('photos', L.before.path(job, b), new Blob([f], { type: 'image/jpeg' }));
    }
    if (fresh.length) { job.updated_at = U.nowISO(); await s.saveQuiet('jobs', job); }
    return { added: fresh.length, kept: (d.photos || []).length - fresh.length };
  };

  // ---- Open project: a job's zip back into Lapis (the computer opening what the iPad sent) ----
  // Resolves to the job. Asks before replacing a copy already on this device.
  SEND.openZip = async (file, onStep) => {
    const s = S();
    if (onStep) onStep('Opening ' + file.name);
    const all = await L.zip.read(file);
    const { root, d } = await readJob(all, 'That zip isn’t a Lapis project. Open the zip made by Send to office.');
    const here = s.get('jobs', d.job.id);
    if (here && !here.deleted_at && !(await L.UI.confirm('Replace ' + here.job_number + '?', 'This computer already has ' + here.job_number +
      '. Opening the zip replaces it with the copy in the zip, and changes made here are lost.', 'Replace'))) return null;
    const who = await teamFrom(d);
    const job = Object.assign({}, d.job, { org_id: s.org().id, opened_at: U.nowISO(), deleted_at: null, archived_at: null, archived_by: null });
    ['surveyor_id', 'report_by_id', 'approver_id', 'created_by', 'field_done_by'].forEach((k) => { if (job[k]) job[k] = who(job[k]); });
    if (!s.get('report_templates', job.template_id)) job.template_id = (s.all('report_templates')[0] || {}).id;
    if (job.client_name) {
      let c = s.all('clients').find((x) => x.name.toLowerCase() === job.client_name.toLowerCase());
      if (!c) c = await s.saveQuiet('clients', { org_id: job.org_id, name: job.client_name });
      job.client_id = c.id;
    }
    await s.saveQuiet('jobs', job); // first, so the photos' storage paths can find their job
    // locations and photos exactly as in the zip
    const keepL = new Set((d.locations || []).map((l) => l.id)), keepP = new Set((d.photos || []).map((p) => p.id));
    for (const l of s.locations(job.id)) if (!keepL.has(l.id)) await s.remove('locations', l.id);
    for (const p of s.photos(job.id)) if (!keepP.has(p.id)) await s.remove('photos', p.id);
    for (const l of d.locations || []) await s.saveQuiet('locations', l);
    const photos = d.photos || [];
    for (let i = 0; i < photos.length; i++) {
      if (onStep) onStep('Photo ' + (i + 1) + ' of ' + photos.length, (i + 1) / photos.length);
      const row = Object.assign({}, photos[i], { created_by: who(photos[i].created_by) });
      delete row.file; delete row.report_no;
      await s.saveQuiet('photos', row);
      await putPhoto(all, root, row, photos[i].file);
    }
    // post-construction: the before photos
    for (const b of L.before.list(job)) {
      const f = all[root + 'Lapis data/Before/' + b.id + '.jpg'];
      if (f) await s.putFile('photos', L.before.path(job, b), new Blob([f], { type: 'image/jpeg' }));
    }
    for (const f of d.floor_plans || []) await putPlan(all, root, f);
    const fresh = s.get('jobs', job.id) || job;
    fresh.updated_at = U.nowISO();
    await s.saveQuiet('jobs', fresh);
    return fresh;
  };

  // ---- Finish and archive (computer): the job's folder saved into a Dropbox folder on this computer ----
  // Chrome and Edge can save into a folder you choose; the Dropbox app on the computer uploads it from there.
  SEND.canSaveToFolder = () => typeof window.showDirectoryPicker === 'function';
  SEND.pickFolder = async () => {
    const last = await L.DB.get('meta', 'save-folder').catch(() => null);
    const o = { id: 'lapis-dropbox', mode: 'readwrite' };
    if (last) o.startIn = last;
    let dir;
    try { dir = await window.showDirectoryPicker(o); } catch (e) {
      if (e && e.name === 'AbortError') return null;
      if (!last) throw e;
      delete o.startIn; dir = await window.showDirectoryPicker(o); // the folder it remembered has gone
    }
    await L.DB.put('meta', dir, 'save-folder').catch(() => {});
    return dir;
  };
  // writes "A7001 - 12 Sample Street, North Ryde/" (final report, Photos, Photos/Not in report) into parent, in place of the draft
  SEND.writeFolder = async (parent, job, pdf, onStep) => {
    const write = async (dir, name, blob) => { const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(blob); await w.close(); };
    const sub = (dir, name) => dir.getDirectoryHandle(name, { create: true });
    const name = SEND.folderName(job);
    const dir = await sub(parent, name);
    await write(dir, SEND.reportName(job, true), pdf);
    await dir.removeEntry(SEND.reportName(job, false)).catch(() => {}); // the draft, if it was put here
    await parent.removeEntry(SEND.zipName(job)).catch(() => {}); // the zip from the iPad, if it was saved beside it
    const files = SEND.photoFiles(job);
    const photos = await sub(dir, 'Photos');
    const left = files.some((f) => !f.n) ? await sub(photos, 'Not in report') : null;
    // photos Lapis named before (a report finished again after a change) that aren't in it any more
    const keep = new Set(files.map((f) => f.file.split('/').pop().toLowerCase()));
    for (const d of [photos, left].filter(Boolean)) {
      for await (const [n, h] of d.entries()) if (h.kind === 'file' && /\.jpg$/i.test(n) && !keep.has(n.toLowerCase())) await d.removeEntry(n).catch(() => {});
    }
    for (let i = 0; i < files.length; i++) {
      if (onStep) onStep('Saving photo ' + (i + 1) + ' of ' + files.length, (i + 1) / files.length);
      const b = await photoBlob(files[i]);
      if (b) await write(files[i].n ? photos : left, files[i].file.split('/').pop(), b);
    }
    return parent.name + ' › ' + name;
  };

  L.send = SEND;
})(window.Lapis);
