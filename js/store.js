/* Lapis: data store. Demo mode keeps everything on this device (IndexedDB).
   The functions mirror what the Supabase version will do (tables + storage buckets),
   so connecting Supabase later swaps this file's internals, not the screens. */
(function (L) {
  'use strict';
  const U = L.U, DB = L.DB;
  const TABLES = DB.TABLES;
  const S = { data: {}, session: null, mode: 'demo' };
  const urls = new Map();
  const pending = new Map();

  // what's on the device: 1 = the demo (sample people and projects), 2 = real use (starts empty)
  const DATA_VERSION = 2;
  async function seed() {
    const d = L.demo.build();
    for (const t of TABLES) await DB.putMany(t, d[t] || []);
    await DB.put('meta', true, 'seeded');
    await DB.put('meta', DATA_VERSION, 'data-version');
  }
  async function load() { for (const t of TABLES) S.data[t] = await DB.getAll(t); }

  S.init = async function () {
    // a new device, or one still holding the demo: start clean (the demo's projects, people and photos go)
    if ((await DB.get('meta', 'data-version')) !== DATA_VERSION) {
      await DB.clearAll();
      try { sessionStorage.removeItem('lapis.jobsFilter'); } catch (e) { /* not stored */ }
      await seed();
    }
    // the pretend Dropbox (v109 to v110) kept its folders and waiting uploads on the device; Lapis shares files now, so they go
    if ((await DB.get('meta', 'box-tree')) || (await DB.get('meta', 'outbox'))) {
      await DB.delPrefix('files', 'box:'); await DB.delPrefix('files', 'outbox:');
      await DB.del('meta', 'box-tree'); await DB.del('meta', 'outbox');
      try { localStorage.removeItem('lapis.box.last'); } catch (e) { /* not stored */ }
    }
    await load();
    S.session = (await DB.get('meta', 'session')) || null;
    if (S.session && !S.get('profiles', S.session.user_id)) S.session = null;
  };

  S.resetDemo = async function () {
    urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear();
    await DB.clearAll(); await seed(); await load(); S.session = null;
  };

  // ---------- rows ----------
  S.all = (t) => (S.data[t] || []).filter((r) => !r.deleted_at);
  S.get = (t, id) => (S.data[t] || []).find((r) => r.id === id) || null;
  S.save = async function (t, row) {
    const now = U.nowISO();
    if (!row.id) row.id = U.uuid();
    if (!row.created_at) row.created_at = now;
    row.updated_at = now;
    const arr = S.data[t];
    const i = arr.findIndex((r) => r.id === row.id);
    if (i >= 0) arr[i] = row; else arr.push(row);
    await DB.put(t, row);
    if (t === 'photos' || t === 'locations') touchJob(row.job_id);
    return row;
  };
  // save without counting it as an edit (upload progress, rows brought in from Dropbox keep their own times)
  S.saveQuiet = async function (t, row) {
    if (!row.id) row.id = U.uuid();
    if (!row.created_at) row.created_at = U.nowISO();
    if (!row.updated_at) row.updated_at = row.created_at;
    const arr = S.data[t];
    const i = arr.findIndex((r) => r.id === row.id);
    if (i >= 0) arr[i] = row; else arr.push(row);
    await DB.put(t, row);
    return row;
  };
  S.remove = async function (t, id) {
    const r = S.get(t, id); if (!r) return;
    r.deleted_at = U.nowISO();
    await S.save(t, r);
  };
  // gone for good, not just marked removed: the rows that pass test (what was left on this device of a project deleted here, when
  // it's opened again)
  S.purge = async function (t, test) {
    const arr = S.data[t] || [];
    for (let i = arr.length - 1; i >= 0; i--) {
      if (!test(arr[i])) continue;
      const r = arr.splice(i, 1)[0];
      await DB.del(t, r.id);
    }
  };
  function touchJob(jobId) {
    const j = S.get('jobs', jobId); if (!j) return;
    j.updated_at = U.nowISO(); DB.put('jobs', j);
  }

  // ---------- session and roles ----------
  S.signIn = async function (userId) {
    const m = S.all('memberships').find((x) => x.user_id === userId && x.active);
    if (!m) throw new Error('That person is not on the Astrea team.');
    S.session = { user_id: userId, org_id: m.org_id };
    await DB.put('meta', S.session, 'session');
  };
  S.signOut = async function () { S.session = null; await DB.del('meta', 'session'); };
  S.me = () => (S.session ? S.get('profiles', S.session.user_id) : null);
  S.org = () => (S.session ? S.get('organisations', S.session.org_id) : S.all('organisations')[0]);
  S.profile = (id) => S.get('profiles', id);
  S.findByEmail = (email) => S.all('profiles').find((p) => (p.email || '').toLowerCase() === String(email).trim().toLowerCase()) || null;
  S.role = (userId) => {
    const id = userId || (S.session && S.session.user_id);
    const m = S.all('memberships').find((x) => x.user_id === id);
    return m ? m.role : null;
  };
  S.can = function (what) {
    const r = S.role();
    if (what === 'edit') return r === 'admin' || r === 'approver' || r === 'surveyor';
    if (what === 'approve') return r === 'admin' || r === 'approver';
    if (what === 'admin') return r === 'admin';
    return false;
  };
  // An issued job is locked until someone starts a revision
  S.canEditJob = (job) => S.can('edit') && !!job && job.status !== 'issued';
  S.team = () => S.all('memberships')
    .map((m) => Object.assign({}, m, { profile: S.profile(m.user_id) }))
    .filter((x) => x.profile)
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const ROLE_ORDER = ['admin', 'approver', 'surveyor', 'viewer'];

  // ---------- jobs ----------
  // projects in use (archived ones are kept, but only listed under Archived)
  S.jobs = () => S.all('jobs').filter((j) => !j.archived_at).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  S.archivedJobs = () => S.all('jobs').filter((j) => j.archived_at).sort((a, b) => String(b.archived_at).localeCompare(String(a.archived_at)));
  S.canArchive = () => S.can('edit'); // the person who reviews the report finishes and archives it (and can reopen it)
  S.locations = (jobId) => S.all('locations').filter((l) => l.job_id === jobId).sort(U.byOrder);
  S.photos = (jobId) => S.all('photos').filter((p) => p.job_id === jobId).sort((a, b) => String(a.taken_at).localeCompare(String(b.taken_at)));
  // the report's photo order: location by location (the Locations tab's order), and within a location each person's photos
  // together in the order they took them, whoever started there first going first (two people's photos combined into one project
  // don't interleave; with one person it's simply the order they were taken)
  S.reportOrder = (jobId) => {
    const order = new Map(S.locations(jobId).map((l, i) => [l.id, i]));
    const photos = S.photos(jobId); // in the order they were taken
    const run = (p) => (p.location_id || '') + '|' + (p.created_by || '');
    const first = new Map();
    photos.forEach((p, i) => { if (!first.has(run(p))) first.set(run(p), i); });
    const at = (p) => (order.has(p.location_id) ? order.get(p.location_id) : 9999);
    return photos.slice().sort((a, b) => at(a) - at(b) || first.get(run(a)) - first.get(run(b)) || String(a.taken_at).localeCompare(String(b.taken_at)));
  };
  S.stats = (jobId) => {
    const ps = S.photos(jobId);
    const done = ps.filter((p) => (p.comment || '').trim()).length;
    return { total: ps.length, done, todo: ps.length - done };
  };
  // New project's suggested number: A01, A02 … A99, A100 …, one more than the highest A number on this device.
  // A7001 and up were the old made-up suggestions, so they don't count.
  S.nextJobNumber = () => {
    const nums = S.all('jobs').map((j) => /^A(\d+)$/i.exec(String(j.job_number || '').trim())).filter(Boolean)
      .map((m) => parseInt(m[1], 10)).filter((n) => n < 7001);
    return 'A' + String(Math.max(0, ...nums) + 1).padStart(2, '0');
  };
  S.reports = (jobId) => S.all('reports').filter((r) => r.job_id === jobId).sort((a, b) => a.revision.localeCompare(b.revision));
  S.phrases = (kind) => S.all('comment_phrases').filter((p) => p.kind === kind && p.active !== false).sort(U.byOrder);
  S.template = (job) => S.get('report_templates', job && job.template_id) || S.all('report_templates')[0];

  // ---------- files (mirrors Supabase Storage: bucket + path) ----------
  const fkey = (bucket, path) => bucket + '/' + path;
  S.putFile = async function (bucket, path, blob) {
    const k = fkey(bucket, path);
    await DB.put('files', blob, k);
    if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); }
  };
  S.getFile = async (bucket, path) => (path ? (await DB.get('files', fkey(bucket, path))) || null : null);
  S.delFile = async function (bucket, path) {
    const k = fkey(bucket, path);
    await DB.del('files', k);
    if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); }
  };
  S.fileUrl = async function (bucket, path) {
    if (!path) return null;
    const k = fkey(bucket, path);
    if (urls.has(k)) return urls.get(k);
    const blob = await DB.get('files', k);
    if (!blob) return null;
    const u = URL.createObjectURL(blob);
    urls.set(k, u);
    return u;
  };

  // ---------- photos ----------
  const orgOf = (jobId) => { const j = S.get('jobs', jobId); return j ? j.org_id : 'org'; };
  // variants: original (as taken), thumb (small, for lists), marked (with arrows and labels drawn on, if it's been marked up)
  S.photoPath = (p, variant) => orgOf(p.job_id) + '/' + p.job_id + '/' + p.id + (variant === 'thumb' ? '-thumb' : variant === 'marked' ? '-marked' : '') + '.jpg';

  // 'report' is the photo as the report shows it: marked up if it has been, otherwise the original
  S.photoUrl = async function (p, variant) {
    variant = variant || 'thumb';
    if (variant === 'report') variant = p.marked ? 'marked' : 'original';
    const path = S.photoPath(p, variant);
    const u = await S.fileUrl('photos', path);
    if (u || !p.demo) return u;
    let job = pending.get(p.id);
    if (!job) {
      job = (async () => {
        const blob = await L.images.demoPhoto(p.demo.kind, p.demo.seed);
        const thumb = await L.images.resize(blob, 360, 0.78);
        await S.putFile('photos', S.photoPath(p, 'original'), blob);
        await S.putFile('photos', S.photoPath(p, 'thumb'), thumb.blob);
      })();
      pending.set(p.id, job);
      job.finally(() => pending.delete(p.id));
    }
    await job;
    return S.fileUrl('photos', path);
  };

  // Generate the demo jobs' stand-in photos quietly in the background
  S.warmDemo = async function () {
    for (const p of S.all('photos')) {
      if (!p.demo) continue;
      try { await S.photoUrl(p, 'thumb'); } catch (e) { /* ignore */ }
      await U.sleep(30);
    }
  };

  S.addPhoto = async function (opts) {
    const p = {
      id: U.uuid(), job_id: opts.jobId, location_id: opts.locationId || null,
      seq: S.photos(opts.jobId).length + 1, taken_at: U.nowISO(),
      latitude: opts.gps ? opts.gps.lat : null, longitude: opts.gps ? opts.gps.lng : null, gps_accuracy_m: opts.gps ? opts.gps.acc : null,
      comment: '', comment_source: null, classification: null, include_in_report: true, ai_suggestion: null,
      created_by: S.session.user_id,
    };
    const thumb = await L.images.resize(opts.blob, 360, 0.78);
    p.width = thumb.width; p.height = thumb.height; p.bytes = opts.blob.size;
    await S.putFile('photos', S.photoPath(p, 'original'), opts.blob);
    await S.putFile('photos', S.photoPath(p, 'thumb'), thumb.blob);
    await S.save('photos', p);
    return p;
  };

  // Demo stand-in for the AI helper (Phase 3 will call the Supabase Edge Function)
  S.suggest = async function (p) {
    await U.sleep(650 + Math.random() * 600);
    if (p.demo && p.demo.ai) return p.demo.ai;
    const loc = S.get('locations', p.location_id);
    return 'General view of ' + U.lowerFirst(loc ? loc.name : 'area') + '.';
  };

  L.store = S;
})(window.Lapis);
