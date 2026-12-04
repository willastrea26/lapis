/* Lapis: Dropbox.
   Each job lives in its own Dropbox folder, "A7001 - 12 Sample Street, North Ryde", made inside a folder the surveyor picks
   when the job is set up. Send to office puts the draft report, the photos and the job's data in it; Finish and archive puts
   the final report there instead of the draft. Lapis also keeps one small file per job in /Lapis/jobs so every device
   (iPad and desktop) can see which jobs exist and where their folders are.
   Until Lapis is connected to Astrea's Dropbox, a pretend Dropbox kept on this device stands in. It answers the same calls
   (list, mkdir, put, get, del), so the screens don't change when the real one is connected. */
(function (L) {
  'use strict';
  const U = L.U, DB = L.DB;
  const B = {};

  // ---- paths: Dropbox style, "/Astrea/Dilapidations"; "/" is the top ----
  const norm = (p) => '/' + String(p || '').split('/').map((s) => s.trim()).filter(Boolean).join('/');
  const low = (p) => p.toLowerCase(); // Dropbox paths ignore upper and lower case
  B.norm = norm;
  B.join = (...parts) => norm(parts.join('/'));
  B.parent = (p) => { p = norm(p); return p.slice(0, p.lastIndexOf('/')) || '/'; };
  B.base = (p) => { p = norm(p); return p.slice(p.lastIndexOf('/') + 1); };
  // a name Dropbox and Windows both accept: no / \ < > : " | ? * and no dots or spaces at the end
  B.safeName = (s) => String(s || '').replace(/[\\/<>:"|?*\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 180) || 'Untitled';
  B.jobFolderName = (job) => B.safeName(job.job_number + ' - ' + (job.title || [job.address, job.suburb].filter(Boolean).join(', ') || 'Untitled project'));
  B.INDEX = '/Lapis/jobs'; // one small file per job: where its folder is and how far along it is

  // ---- the pretend Dropbox: folders and files kept on this device ----
  const TREE = 'box-tree';
  let tree = null; // { '<lower-case path>': { path, folder, size, modified } }
  async function load() {
    if (tree) return tree;
    tree = await DB.get('meta', TREE);
    if (!tree) { // a few folders like a company Dropbox, so there's something to pick from
      tree = {};
      ['/Astrea', '/Astrea/Dilapidations', '/Astrea/Dilapidations/2026', '/Astrea/Dilapidations/2026/Ryde council', '/Astrea/Projects', '/Astrea/Admin']
        .forEach((p) => { tree[low(p)] = { path: p, folder: true, modified: U.nowISO() }; });
      await DB.put('meta', tree, TREE);
    }
    return tree;
  }
  const keep = () => DB.put('meta', tree, TREE);
  const pretend = {
    real: false,
    label: 'Pretend Dropbox on this device',
    async list(path) {
      await load(); path = norm(path);
      const pre = path === '/' ? '/' : path + '/';
      return Object.values(tree).filter((x) => low(x.path).startsWith(low(pre)) && x.path.length > pre.length && x.path.indexOf('/', pre.length) < 0)
        .map((x) => Object.assign({ name: B.base(x.path) }, x));
    },
    async exists(path) { await load(); return !!tree[low(norm(path))]; },
    async mkdir(path) {
      await load(); let cur = '';
      for (const seg of norm(path).split('/').filter(Boolean)) {
        cur += '/' + seg;
        if (!tree[low(cur)]) tree[low(cur)] = { path: cur, folder: true, modified: U.nowISO() };
      }
      await keep();
    },
    async put(path, blob) {
      path = norm(path);
      await this.mkdir(B.parent(path));
      await DB.put('files', blob, 'box:' + low(path));
      tree[low(path)] = { path, folder: false, size: blob.size, modified: U.nowISO() };
      await keep();
    },
    async get(path) { return (await DB.get('files', 'box:' + low(norm(path)))) || null; },
    async del(path) {
      await load(); const k = low(norm(path));
      for (const key of Object.keys(tree)) {
        if (key !== k && !key.startsWith(k + '/')) continue;
        if (!tree[key].folder) await DB.del('files', 'box:' + key);
        delete tree[key];
      }
      await keep();
    },
  };
  B.service = pretend;
  B.forget = () => { tree = null; }; // after the demo is reset
  B.online = () => navigator.onLine !== false; // the pretend one behaves the same, so 'Waiting for signal' can be tried

  // the same calls, whichever Dropbox is in use
  ['list', 'exists', 'mkdir', 'put', 'get', 'del'].forEach((k) => { B[k] = (...a) => B.service[k](...a); });
  B.putText = (path, text) => B.put(path, new Blob([text], { type: 'application/json' }));
  B.getJSON = async (path) => { const b = await B.get(path); return b ? JSON.parse(await b.text()) : null; };

  const sortList = (items) => items.sort((a, b) => (b.folder - a.folder) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const size = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB');

  // ---- choosing a folder: browse Dropbox, open folders, make a new one, choose ----
  // Resolves to the chosen folder's path, or null if closed. o.jobName shows where the job's own folder will go.
  B.pick = (o) => new Promise((resolve) => {
    o = o || {};
    const UI = L.UI;
    let at = norm(o.start || localStorage.getItem('lapis.box.last') || '/');
    let done = false;
    const s = UI.sheet({ title: o.title || 'Choose a Dropbox folder', body: '<div class="box-pick"></div>', onClose: () => { if (!done) resolve(null); } });
    s.el.closest('.sheet').classList.add('sheet-box');
    const root = s.el.querySelector('.box-pick');
    const draw = async () => {
      let items;
      try {
        if (!(await B.exists(at)) && at !== '/') at = '/';
        items = sortList((await B.list(at)).filter((x) => x.folder));
      } catch (e) {
        root.innerHTML = '<div class="notice warn">' + UI.icon.info + '<div>Can’t reach Dropbox right now. Connect to reception or Wi-Fi to choose a folder, or choose it later on the Details tab.</div></div>';
        return;
      }
      const segs = at.split('/').filter(Boolean);
      root.innerHTML =
        '<nav class="box-crumbs" aria-label="Folder path"><button type="button" data-open="/">' + UI.icon.cloud + 'Dropbox</button>' +
          segs.map((seg, i) => '<span aria-hidden="true">›</span><button type="button" data-open="' + U.esc('/' + segs.slice(0, i + 1).join('/')) + '"' + (i === segs.length - 1 ? ' aria-current="page"' : '') + '>' + U.esc(seg) + '</button>').join('') + '</nav>' +
        '<div class="box-list">' + (items.length ? items.map((x) => '<button type="button" class="box-item" data-open="' + U.esc(x.path) + '">' + UI.icon.folder +
          '<span class="grow">' + U.esc(x.name) + '</span>' + UI.icon.chevron + '</button>').join('')
          : '<p class="box-empty">No folders in here yet.</p>') + '</div>' +
        '<button type="button" class="btn btn-ghost btn-sm box-new" data-new>' + UI.icon.plus + 'New folder</button>' +
        (o.jobName && at !== '/' ? '<p class="box-will small">The project’s folder will be made here:<br><b>' + U.esc(B.join(at, o.jobName)) + '</b></p>' : '') +
        '<button type="button" class="btn btn-primary btn-block" data-choose' + (at === '/' && o.jobName ? ' disabled' : '') + '>' + UI.icon.check + (at === '/' ? 'Open a folder to choose it' : 'Choose “' + U.esc(B.base(at)) + '”') + '</button>' +
        (B.service.real ? '' : '<p class="box-pretend small muted">' + U.esc(B.service.label) + '. It becomes Astrea’s Dropbox once Lapis is connected.</p>');
    };
    root.addEventListener('click', async (e) => {
      const open = e.target.closest('[data-open]');
      if (open) { at = norm(open.getAttribute('data-open')); draw(); return; }
      if (e.target.closest('[data-new]')) {
        const name = await UI.prompt('New folder', 'Folder name', '', 'Make folder');
        if (!name) return;
        const p = B.join(at, B.safeName(name));
        try { await B.mkdir(p); at = p; } catch (err) { UI.toast('Couldn’t make the folder'); }
        draw(); return;
      }
      if (e.target.closest('[data-choose]') && at !== '/') {
        done = true; localStorage.setItem('lapis.box.last', at); s.close(); resolve(at);
      }
    });
    draw();
  });

  // ---- looking inside Dropbox (Settings): folders and the files Lapis made; tap a file to open it ----
  B.browse = (start) => {
    const UI = L.UI;
    let at = norm(start || '/');
    const s = UI.sheet({ title: 'Dropbox', body: '<div class="box-pick"></div>' });
    s.el.closest('.sheet').classList.add('sheet-box');
    const root = s.el.querySelector('.box-pick');
    const draw = async () => {
      const items = sortList(await B.list(at));
      const segs = at.split('/').filter(Boolean);
      root.innerHTML =
        '<nav class="box-crumbs" aria-label="Folder path"><button type="button" data-open="/">' + UI.icon.cloud + 'Dropbox</button>' +
          segs.map((seg, i) => '<span aria-hidden="true">›</span><button type="button" data-open="' + U.esc('/' + segs.slice(0, i + 1).join('/')) + '"' + (i === segs.length - 1 ? ' aria-current="page"' : '') + '>' + U.esc(seg) + '</button>').join('') + '</nav>' +
        '<div class="box-list">' + (items.length ? items.map((x) => x.folder
          ? '<button type="button" class="box-item" data-open="' + U.esc(x.path) + '">' + UI.icon.folder + '<span class="grow">' + U.esc(x.name) + '</span>' + UI.icon.chevron + '</button>'
          : '<button type="button" class="box-item is-file" data-file="' + U.esc(x.path) + '">' + (/\.pdf$/i.test(x.name) ? UI.icon.doc : /\.jpe?g$/i.test(x.name) ? UI.icon.image : UI.icon.copy) +
            '<span class="grow">' + U.esc(x.name) + '</span><small>' + size(x.size) + '</small></button>').join('')
          : '<p class="box-empty">This folder is empty.</p>') + '</div>' +
        (B.service.real ? '' : '<p class="box-pretend small muted">' + U.esc(B.service.label) + '.</p>');
    };
    root.addEventListener('click', async (e) => {
      const open = e.target.closest('[data-open]');
      if (open) { at = norm(open.getAttribute('data-open')); draw(); return; }
      const f = e.target.closest('[data-file]');
      if (f) {
        const blob = await B.get(f.getAttribute('data-file'));
        if (!blob) { UI.toast('That file isn’t there any more'); return; }
        B.openBlob(blob, B.base(f.getAttribute('data-file')));
      }
    });
    draw();
  };

  // open a file Lapis made (PDF, photo) in a new tab; if the browser blocks that, download it instead
  B.openBlob = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const w = window.open(url, '_blank');
    if (!w) B.download(blob, name);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  B.download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name || 'file';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  L.box = B;
})(window.Lapis);
