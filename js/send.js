/* Lapis: getting a job out of Lapis and back in, through the device's own Share menu and files. No accounts or connections:
   the person sharing picks where it goes (Dropbox, Mail, Files, AirDrop).

   Send to office (iPad) makes one zip, "A7001 - 12 Sample Street, North Ryde.zip":
     A7001 Dilapidation Report - DRAFT.pdf
     Photos/Photo 001 - Front elevation.jpg    (numbered as in the report, with GPS, date and comment inside)
     Photos/Not in report/...                  (photos left out of the report)
     Lapis data/lapis-job.json                 (everything else: comments, locations, GPS, plan pins, site details)
     Lapis data/Plan 1.png                     (the site plans)
     Lapis data/Originals/, Lapis data/Before/ (marked-up photos as taken; a post-construction survey's before photos)
   It's saved to Dropbox from the Share menu (named with the person's initials: "… - ST.zip"); the PDF can be shared on its own to email.
   The computer opens the zip (Open project) to review the job. Nothing on the computer is ever replaced: a zip of a project
   that's already here adds just the photos that aren't here yet (the iPad shared again), and other people's zips of the same
   project (the same project number, set up on their own iPads, or any zips opened together, whatever their numbers) are combined
   into it: just their photos come in, locations with the same name become one, and the photo and item numbers are worked out again
   for the whole project. The project's details stay as the zip that opened it had them (opened together, the one ticked as the
   setup to use: it gives just the details, and every zip's photos come in, a photo in more than one zip once, as its newest share
   has it). Open project takes several
   zips at once and says what each brings before anything changes; Add more photos (the project's Photos tab) does the same for
   one zip, or the folder it unzips to. Finish and archive saves the job's folder (the final report and the Photos folder) into
   the Dropbox folder chosen on the computer, which the Dropbox app uploads, in place of the zips. */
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
  // the person's initials go on the zip ("A7001 - 12 Sample St - ST.zip"), so two people's zips of one project sit side by side in Dropbox
  SEND.initials = (name) => {
    const w = String(name || '').split(/\s+/).map((x) => (x.match(/[A-Za-z]/) || [])[0]).filter(Boolean); // first and last name
    return w.length ? (w[0] + (w.length > 1 ? w[w.length - 1] : '')).toUpperCase() : '';
  };
  SEND.zipName = (job, person) => { const i = SEND.initials(((person === undefined ? S().me() : person) || {}).full_name); return SEND.folderName(job) + (i ? ' - ' + i : '') + '.zip'; };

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
    const ids = [job.surveyor_id, job.report_by_id, job.approver_id, job.created_by, job.field_done_by].concat(job.inspector_ids || []);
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

  // ---- bringing projects in (computer): Open project and Add more photos ----
  const NOT_LAPIS = 'That isn’t a Lapis project. Use the zip the iPad shared, or the folder it unzips to.';
  SEND.dataOf = async (all) => (await readJob(all, NOT_LAPIS)).d;
  // just the job data in a zip, read without its photos (quick, even for a big zip)
  SEND.peek = async (file) => SEND.dataOf(await L.zip.read(file, (n) => /(^|\/)Lapis data\/lapis-job\.json$/i.test(n)));

  const key = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase(); // names compared without capitals or extra spaces
  const blank = (v) => v == null || (typeof v === 'string' && !v.trim());
  // the same address however it was typed: "12 Sample Street" and "12 sample st"
  const ABBR = { street: 'st', road: 'rd', avenue: 'ave', av: 'ave', drive: 'dr', parade: 'pde', highway: 'hwy', crescent: 'cres', place: 'pl', court: 'ct',
    lane: 'ln', terrace: 'tce', close: 'cl', boulevard: 'bvd', boulevarde: 'bvd', circuit: 'cct', grove: 'gr', square: 'sq' };
  const addr = (s) => key(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map((w) => ABBR[w] || w).join(' ');
  SEND.samePlace = (a, b) => (blank(a.address) || blank(b.address) || addr(a.address) === addr(b.address)) &&
    (blank(a.suburb) || blank(b.suburb) || addr(a.suburb) === addr(b.suburb));
  // who shared a zip: the name it was shared under, or else its surveyor
  SEND.sender = (d) => {
    const p = (d.people || []).find((x) => x.id === (d.job.field_done_by || d.job.surveyor_id));
    return String(d.by || (p && p.full_name) || '').trim() || 'Someone';
  };
  // Which iPad a photo came from: each iPad sets the job up as its own copy, so a photo keeps the id of the copy it was taken in
  // (photo.copy_id), and the project keeps who shared each copy and its number (job.copies), for the map's Colour by device.
  const copyOf = (d) => ({ who: SEND.sender(d), number: d.job.job_number || '' });
  // the project on this device a zip belongs to: the same project (or the one it's been combined into), or else one with the same
  // project number (another person's copy, to combine). Never a deleted one; an archived one only when nothing else matches.
  SEND.target = (d) => {
    const live = S().all('jobs');
    const same = live.find((j) => j.id === d.job.id || (j.merged_ids || []).includes(d.job.id));
    if (same) return { job: same, how: 'same' };
    const n = key(d.job.job_number);
    const match = n ? live.filter((j) => key(j.job_number) === n)
      .sort((a, b) => (a.archived_at ? 1 : 0) - (b.archived_at ? 1 : 0) || String(b.updated_at).localeCompare(String(a.updated_at)))[0] : null;
    return match ? { job: match, how: 'combine' } : null;
  };

  // What a project holds, to work out where a zip's locations go: its locations (by id and by name), the ones removed here, and
  // same: ids from zips already matched to ids here (job.same_as: another person's location joined to one here, a location joined
  // on the Locations tab, a plan that was the same drawing). stateFrom: the same for a project that's still only in a zip.
  const stateOf = (job) => {
    const rows = (S().data.locations || []).filter((l) => l.job_id === job.id), live = rows.filter((l) => !l.deleted_at);
    return { job, same: Object.assign({}, job.same_as), live: new Set(live.map((l) => l.id)), gone: new Set(rows.filter((l) => l.deleted_at).map((l) => l.id)),
      byName: new Map(live.map((l) => [key(l.name), l.id])), names: new Map(live.map((l) => [l.id, l.name])), ids: new Set() };
  };
  const stateFrom = (d) => ({ job: d.job, same: {}, live: new Set((d.locations || []).map((l) => l.id)), gone: new Set(),
    byName: new Map((d.locations || []).map((l) => [key(l.name), l.id])), names: new Map((d.locations || []).map((l) => [l.id, l.name])),
    ids: new Set((d.photos || []).map((p) => p.id)), fresh: true });
  const follow = (st, id) => { for (let i = 0; i < 8 && id && st.same[id]; i++) id = st.same[id]; return id; };
  // A photo that's already in the project: one in it (one removed from it here counts: it stays removed), or one in another
  // project on this computer (it isn't taken from there). A project still only in the zips (fresh) has just the photos of the zips
  // before it. What's left here of a project that was deleted doesn't count: its photos come in again.
  const liveJob = (id) => { const j = S().get('jobs', id); return !!(j && !j.deleted_at); };
  const known = (st, id) => st.ids.has(id) || (!st.fresh && (S().data.photos || []).some((r) => r.id === id &&
    (r.job_id === st.job.id || (!r.deleted_at && liveJob(r.job_id)))));

  // Where each of a zip's locations goes: the one it was matched to before, the same location (its id is here), one here with the
  // same name, or a new one at the end. A location removed here stays removed (its new photos have no location). A location with
  // no new photos in it isn't added: just the photos come in. Updates st, so the next zip is placed against both.
  function placeLocations(st, d, fresh) {
    const used = new Set(fresh.map((p) => p.location_id));
    const map = {}, add = [], joined = [];
    for (const l of d.locations || []) {
      const was = follow(st, l.id);
      if (st.live.has(was)) { map[l.id] = was; continue; }
      if (st.gone.has(was)) { map[l.id] = null; continue; }
      const m = st.byName.get(key(l.name));
      if (m) { map[l.id] = m; st.same[l.id] = m; if (used.has(l.id)) joined.push(st.names.get(m) || l.name); continue; }
      if (!used.has(l.id)) continue;
      map[l.id] = l.id; add.push(l); st.live.add(l.id); st.byName.set(key(l.name), l.id); st.names.set(l.id, l.name);
    }
    // a photo in a location the zip doesn't list (removed on the iPad): the location it was matched to, if that's here
    const locOf = (id) => { if (!id) return null; if (id in map) return map[id]; const w = follow(st, id); return st.live.has(w) ? w : null; };
    return { add, joined, locOf };
  }

  // What bringing a zip into a project would do, worked out before anything changes (the summary Open project shows).
  // st: the project as it will be by then (stateOf it, or stateFrom the zip that opens it). o.check: say if its address or survey
  // differs (the first time a copy is combined: its details aren't used, so a different address may mean it's the wrong zip).
  SEND.preview = (st, d, o) => {
    const fresh = (d.photos || []).filter((p) => !known(st, p.id));
    const r = placeLocations(st, d, fresh);
    fresh.forEach((p) => st.ids.add(p.id));
    const warn = [];
    if (o.check && !SEND.samePlace(st.job, d.job)) warn.push('Different address: ' + ([d.job.address, d.job.suburb].filter(Boolean).join(', ') || 'none'));
    if (o.check && (d.job.report_kind === 'post_construction') !== (st.job.report_kind === 'post_construction')) warn.push('It’s a ' + (d.job.report_kind === 'post_construction' ? 'post' : 'pre') + '-construction survey');
    return { photos: fresh.length, kept: (d.photos || []).length - fresh.length, joined: r.joined, added: r.add.map((l) => l.name), warn };
  };

  // Sorts what's being brought in by project. sources: [{ name, d, file or all }]; into: the project they all go into (Add more
  // photos), or null (Open project); lead: the zips ticked as the setup to use. Zips opened together (Open project) are one
  // project, whatever their project numbers (each iPad may have typed it its own way): the project here one of them belongs to,
  // or a new one. Only zips of two different projects that are both here already stay apart (each goes to its own).
  // Returns [{ job (null: a project new here), zips, setup (the ticked zip) }], each zip with who shared it, how it comes in
  // ('new': it opens the project; 'same': the project's own zip, or one already combined into it; 'combine': another copy of
  // it) and sum, what it brings (SEND.preview).
  SEND.arrange = (sources, into, lead) => {
    // the ticked zip's copy of the project first, then the copy set up first; each iPad's newest share before its older ones, so
    // a photo shared more than once comes in as last shared (the ticked zip, if it's an older share, gives just the details)
    const firstJobs = new Set([...(lead || [])].map((z) => z.d.job.id));
    const ticked = (z) => (firstJobs.has(z.d.job.id) ? 0 : 1);
    const list = sources.slice().sort((a, b) => ticked(a) - ticked(b) || String(a.d.job.created_at || '').localeCompare(String(b.d.job.created_at || ''))
      || String(b.d.exported_at || '').localeCompare(String(a.d.exported_at || '')));
    for (const z of list) {
      z.who = SEND.sender(z.d);
      if (into) {
        const same = z.d.job.id === into.id || (into.merged_ids || []).includes(z.d.job.id);
        if (!same && key(z.d.job.job_number) !== key(into.job_number)) {
          throw new Error('That’s ' + (z.d.job.job_number || 'another project') + (z.d.job.title ? ' (' + z.d.job.title + ')' : '') + ', not ' + into.job_number + '.');
        }
        z.t = { job: into };
      } else z.t = SEND.target(z.d);
    }
    const here = [];
    for (const z of list) if (z.t && !here.some((j) => j.id === z.t.job.id)) here.push(z.t.job);
    const one = !into && list.length > 1 && here.length <= 1;
    const groups = [];
    for (const z of list) {
      const t = one ? (here[0] ? { job: here[0] } : null) : z.t;
      let g;
      if (t) {
        g = groups.find((x) => x.job && x.job.id === t.job.id);
        if (!g) groups.push(g = { job: t.job, ids: new Set([t.job.id].concat(t.job.merged_ids || [])), zips: [], setup: null });
        z.how = g.ids.has(z.d.job.id) ? 'same' : 'combine';
      } else {
        // a project new to this device: the other zips opened with it (or with its number) are combined into it
        g = one ? groups[0] : groups.find((x) => !x.job && (x.ids.has(z.d.job.id) || (key(x.number) && key(x.number) === key(z.d.job.job_number))));
        if (!g) groups.push(g = { job: null, number: z.d.job.job_number, ids: new Set(), zips: [], setup: null });
        z.how = !g.zips.length ? 'new' : g.ids.has(z.d.job.id) ? 'same' : 'combine';
      }
      if (lead && lead.has(z)) g.setup = z;
      g.ids.add(z.d.job.id);
      g.zips.push(z);
    }
    // what each zip brings, in order: each one against the project and the zips before it
    for (const g of groups) {
      let st = g.job ? stateOf(g.job) : null;
      for (const z of g.zips) {
        if (z.how === 'new') { st = stateFrom(z.d); z.sum = { photos: (z.d.photos || []).length, kept: 0, joined: [], added: [], warn: [] }; continue; }
        z.sum = SEND.preview(st, z.d, { check: z.how === 'combine' });
      }
    }
    return groups;
  };

  // a client by name: the one already here, or a new one
  async function clientFor(job) {
    if (!job.client_name) return;
    const s = S();
    let c = s.all('clients').find((x) => x.name.toLowerCase() === job.client_name.toLowerCase());
    if (!c) c = await s.saveQuiet('clients', { org_id: job.org_id, name: job.client_name });
    job.client_id = c.id;
  }

  // A zip's plans: the same plan (its id is here, or it was matched before), the same drawing set up on the other iPad (the same
  // name and size: the pins line up, as a pin is kept as a fraction across and down the plan), or a plan of its own, added at the
  // end if new photos are pinned to it (a plan with none isn't added). Resolves to a function giving a pinned photo's plan here
  // (null: its plan was deleted here, so the pin goes).
  async function placePlans(job, all, root, d, st, fresh) {
    const pinned = new Set(fresh.map((p) => p.plan_id).filter(Boolean));
    const rows = (S().data.floor_plans || []).filter((f) => f.job_id === job.id), live = rows.filter((f) => !f.deleted_at);
    let order = live.reduce((n, f) => Math.max(n, f.sort_order || 0), 0);
    const map = {};
    for (const f of d.floor_plans || []) {
      const was = follow(st, f.id);
      if (live.some((x) => x.id === was)) { map[f.id] = was; continue; }
      if (rows.some((x) => x.id === was)) { map[f.id] = null; continue; }
      const m = live.find((x) => key(x.caption) === key(f.caption) && x.width === f.width && x.height === f.height);
      if (m) { map[f.id] = m.id; st.same[f.id] = m.id; continue; }
      if (!pinned.has(f.id)) continue;
      const row = Object.assign({}, f, { job_id: job.id, sort_order: ++order, deleted_at: null,
        image_path: job.org_id + '/' + job.id + '/' + f.id + (/\.png$/i.test(f.file || '') ? '.png' : '.jpg') });
      await putPlan(all, root, row);
      live.push(row); map[f.id] = f.id;
    }
    return (id) => { if (!id) return null; if (id in map) return map[id]; const w = follow(st, id); return live.some((x) => x.id === w) ? w : null; };
  }

  // post-construction: the project's before photos stay as they are (the pre-construction survey it was set up with); the picture
  // of any of them still missing here comes from the zip. Resolves to their ids (a new photo matched to another one loses the match).
  async function beforeFiles(job, all, root) {
    const s = S(), ids = new Set();
    for (const b of L.before.list(job)) {
      ids.add(b.id);
      const f = all[root + 'Lapis data/Before/' + b.id + '.jpg'];
      if (f && !(await s.getFile('photos', L.before.path(job, b)))) await s.putFile('photos', L.before.path(job, b), new Blob([f], { type: 'image/jpeg' }));
    }
    return ids;
  }

  // ---- a zip into a project already on this device: its own zip shared again, or another person's copy (combined) ----
  // Just the photos that aren't here yet come in, with the locations and plans they need. The project's details stay as they are
  // (as the zip that opened it had them: nothing comes from another zip's details), and so does everything else here, with the
  // comments and changes made on this computer; a photo removed here stays removed. Photos with the same comment are one defect
  // item, whoever took them; the numbers are worked out again for the whole project. Resolves to { added, kept, joined, locs, who }.
  SEND.combine = async (job, all, name, onStep) => {
    const s = S();
    const { root, d } = await readJob(all, NOT_LAPIS);
    const who = await teamFrom(d);
    const st = stateOf(job);
    const fresh = (d.photos || []).filter((p) => !known(st, p.id));
    // this zip's photos already in the project from before photos kept which iPad they came from: they're sorted now
    const ours = new Set((d.photos || []).map((p) => p.id));
    for (const r of s.data.photos || []) if (r.job_id === job.id && !r.copy_id && ours.has(r.id)) { r.copy_id = d.job.id; await s.saveQuiet('photos', r); }
    job.copies = Object.assign({}, job.copies, { [d.job.id]: copyOf(d) });
    const { add, joined, locOf } = placeLocations(st, d, fresh);
    let order = s.locations(job.id).reduce((n, l) => Math.max(n, l.sort_order || 0), 0);
    for (const l of add) await s.saveQuiet('locations', Object.assign({}, l, { job_id: job.id, sort_order: ++order, deleted_at: null }));
    const planOf = await placePlans(job, all, root, d, st, fresh);
    const before = await beforeFiles(job, all, root);
    for (let i = 0; i < fresh.length; i++) {
      if (onStep) onStep('Adding photo ' + (i + 1) + ' of ' + fresh.length, (i + 1) / fresh.length, i + 1, fresh.length);
      const p = fresh[i];
      const row = Object.assign({}, p, { job_id: job.id, location_id: locOf(p.location_id), created_by: who(p.created_by), copy_id: p.copy_id || d.job.id });
      delete row.file; delete row.report_no;
      if (row.plan_id) { row.plan_id = planOf(row.plan_id); if (!row.plan_id) { row.plan_x = null; row.plan_y = null; } }
      if (row.pre_id && !before.has(row.pre_id)) { row.pre_id = null; row.change = null; }
      await s.saveQuiet('photos', row);
      await putPhoto(all, root, row, p.file);
    }
    // kept out of sight: the other copies combined in (so their next zips add to this project), where their locations and plans
    // went, and the zips opened here (cleared from Dropbox at Finish and archive)
    if (d.job.id !== job.id && !(job.merged_ids || []).includes(d.job.id)) job.merged_ids = (job.merged_ids || []).concat(d.job.id);
    job.same_as = st.same;
    if (name && !(job.zip_names || []).includes(name)) job.zip_names = (job.zip_names || []).concat(name);
    // new photos for an archived project bring it back to Projects (for review, if it was finished)
    if (fresh.length && job.archived_at) { job.archived_at = null; job.archived_by = null; if (job.status === 'issued') job.status = 'in_review'; }
    if (fresh.length || add.length) job.updated_at = U.nowISO();
    await s.saveQuiet('jobs', job);
    return { added: fresh.length, kept: (d.photos || []).length - fresh.length, joined, locs: add.map((l) => l.name), who: SEND.sender(d) };
  };

  // ---- the setup ticked from another copy of a project that's here (Open project, several zips): the project takes its details ----
  // Just the project's details: its number, address and site, client, owner, survey, access, date, who inspected, the works and
  // notes, and pre- or post-construction (with the pre-construction survey it's linked to: the before photos' pictures come from the
  // zip as it's combined in). Everything else here stays: the photos and comments, the report's settings, who reports and approves.
  const SETUP_KEYS = ['job_number', 'title', 'address', 'suburb', 'state', 'postcode', 'client_name', 'property_owner', 'survey_type', 'access',
    'inspection_date', 'works_description', 'additional_notes', 'latitude', 'longitude', 'site_boundary', 'site_query', 'site_approx', 'travel_km', 'travel_min'];
  // the site on the map (Details): where the report's location pins go. A setup without one never clears the project's.
  const SITE_KEYS = ['latitude', 'longitude', 'site_boundary', 'site_query', 'site_approx', 'travel_km', 'travel_min'];
  const hasSite = (j) => !!j && j.latitude != null && j.longitude != null;
  SEND.useSetup = async (job, d) => {
    const s = S();
    const who = await teamFrom(d);
    const keepSite = !hasSite(d.job) && hasSite(job);
    SETUP_KEYS.forEach((k) => { if (!(keepSite && SITE_KEYS.includes(k))) job[k] = d.job[k] == null ? null : d.job[k]; });
    job.surveyor_id = who(d.job.surveyor_id) || job.surveyor_id;
    job.client_id = null; await clientFor(job);
    const pre = (j) => (j.pre && j.pre.job_id) || '';
    if (job.report_kind !== d.job.report_kind || pre(job) !== pre(d.job)) {
      const keep = new Set((d.job.before || []).map((b) => b.id));
      for (const b of L.before.list(job)) if (!keep.has(b.id)) await s.delFile('photos', L.before.path(job, b));
      for (const p of s.photos(job.id)) if (p.pre_id && !keep.has(p.pre_id)) { p.pre_id = null; p.change = null; await s.saveQuiet('photos', p); }
      job.report_kind = d.job.report_kind || 'pre_construction'; job.pre = d.job.pre || null; job.before = d.job.before || [];
    }
    if (d.job.id !== job.id && !(job.merged_ids || []).includes(d.job.id)) job.merged_ids = (job.merged_ids || []).concat(d.job.id);
    job.updated_at = U.nowISO();
    await s.saveQuiet('jobs', job);
  };

  // zips combined (Open project): a project left with no site on the map takes it from the first of its copies that has one
  // (the setup ticked first). list: those copies' jobs. Resolves to true if it took one.
  SEND.fillSite = async (job, list) => {
    if (hasSite(job)) return false;
    const from = (list || []).find(hasSite);
    if (!from) return false;
    SITE_KEYS.forEach((k) => { job[k] = from[k] == null ? null : from[k]; });
    job.updated_at = U.nowISO();
    await S().saveQuiet('jobs', job);
    return true;
  };

  // ---- Open project: a zip's project, new to this device (the computer opening what an iPad sent). Resolves to the job. ----
  // (A project that's already here is never replaced: its zips come in through SEND.combine.)
  // setup: the lapis-job.json of the zip ticked as the setup to use (an older share of this project): the project takes its details,
  // and its photos, locations and plans from this zip.
  SEND.create = async (all, name, onStep, setup) => {
    const s = S();
    const { root, d } = await readJob(all, NOT_LAPIS);
    const src = setup || d;
    const who = await teamFrom(src === d ? d : { people: (d.people || []).concat(src.people || []) });
    // (a project that was itself combined keeps what it was combined from, and its other inspectors)
    const job = Object.assign({}, src.job, { id: d.job.id, org_id: s.org().id, opened_at: U.nowISO(), deleted_at: null, archived_at: null, archived_by: null,
      merged_ids: src.job.merged_ids || [], same_as: src.job.same_as || {}, inspector_ids: (src.job.inspector_ids || []).map(who), zip_names: name ? [name] : [],
      copies: { [d.job.id]: copyOf(d) } });
    ['surveyor_id', 'report_by_id', 'approver_id', 'created_by', 'field_done_by'].forEach((k) => { if (job[k]) job[k] = who(job[k]); });
    if (!s.get('report_templates', job.template_id)) job.template_id = (s.all('report_templates')[0] || {}).id;
    await clientFor(job);
    await s.saveQuiet('jobs', job); // first, so the photos' storage paths can find their job
    // locations, photos and plans exactly as in the zip. A project deleted on this computer and opened again starts afresh: what
    // was left of it here goes for good, so none of it counts as already here (or removed here) when the other zips come in.
    const keepL = new Set((d.locations || []).map((l) => l.id)), keepP = new Set((d.photos || []).map((p) => p.id)), keepF = new Set((d.floor_plans || []).map((f) => f.id));
    const left = (keep) => (r) => r.job_id === job.id && !keep.has(r.id);
    for (const p of (s.data.photos || []).filter(left(keepP))) for (const v of ['original', 'thumb', 'marked']) await s.delFile('photos', s.photoPath(p, v));
    for (const f of (s.data.floor_plans || []).filter(left(keepF))) if (f.image_path) await s.delFile('floor-plans', f.image_path);
    await s.purge('photos', left(keepP));
    await s.purge('locations', left(keepL));
    await s.purge('floor_plans', left(keepF));
    for (const l of d.locations || []) await s.saveQuiet('locations', l);
    const photos = d.photos || [];
    for (let i = 0; i < photos.length; i++) {
      if (onStep) onStep('Photo ' + (i + 1) + ' of ' + photos.length, (i + 1) / photos.length, i + 1, photos.length);
      const row = Object.assign({}, photos[i], { created_by: who(photos[i].created_by), copy_id: photos[i].copy_id || d.job.id });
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
    // the iPads' zips, if they were saved beside it: Lapis's names for this project ("A7001 - … .zip", "… - ST.zip", and Dropbox's
    // "… - ST (1).zip" when one was saved twice) and the zips opened here
    const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const ours = new RegExp('^' + reEsc(SEND.folderName(job)) + '( - [A-Z]{1,2})?( \\(\\d+\\))?\\.zip$', 'i');
    const opened = new Set((job.zip_names || []).map((n) => n.toLowerCase()));
    const zips = [];
    for await (const [n, h] of parent.entries()) if (h.kind === 'file' && (ours.test(n) || opened.has(n.toLowerCase()))) zips.push(n);
    for (const n of zips) await parent.removeEntry(n).catch(() => {});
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
