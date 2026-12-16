/* Lapis: settings, profile and signature, report sign-off, team and roles, comment library, definitions, and this device */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  L.screens.settings = function (section) {
    if (section === 'profile') return profile();
    if (section === 'signoff') return signoff();
    if (section === 'team') return team();
    if (section === 'library') return library();
    if (section === 'definitions') return definitions();
    return home();
  };

  function home() {
    const S = L.store;
    const me = S.me(), org = S.org() || {};
    L.view.innerHTML = UI.topbar({ title: 'Settings', back: '#/jobs' }) +
      '<main class="page narrow">' +
        '<div class="card"><div class="profile-head">' + UI.avatar(me, 54) + '<div class="grow"><div class="h-micro">' + U.esc(me.full_name) + '</div>' +
          '<div class="small muted">' + U.esc(me.email) + '</div><div style="margin-top:4px">' + UI.roleBadge(S.role()) + '</div></div></div></div>' +
        '<div class="list" style="margin-top:14px">' +
          '<a class="list-item" href="#/settings/profile">' + UI.icon.user + '<span class="grow"><span class="title">Profile and signature</span><div class="meta">Your name, position and contact details</div></span>' + UI.icon.chevron + '</a>' +
          '<a class="list-item" href="#/settings/signoff">' + UI.icon.pen + '<span class="grow"><span class="title">Report sign-off</span><div class="meta">' +
            ((org.signoff_name || '').trim() ? U.esc(org.signoff_name.trim()) + ' approves the reports' : 'Who approves the reports, for 1.1 Document Control') + '</div></span>' + UI.icon.chevron + '</a>' +
          '<a class="list-item" href="#/settings/team">' + UI.icon.users + '<span class="grow"><span class="title">Team and roles</span><div class="meta">' + U.plural(S.team().length, 'person', 'people') + '</div></span>' + UI.icon.chevron + '</a>' +
          '<a class="list-item" href="#/settings/library">' + UI.icon.sliders + '<span class="grow"><span class="title">Comment library</span><div class="meta">Chips and standard comments the team shares</div></span>' + UI.icon.chevron + '</a>' +
          '<a class="list-item" href="#/settings/definitions">' + UI.icon.doc + '<span class="grow"><span class="title">Report definitions</span><div class="meta">Definitions and AS 4349 terms from the 2026 template</div></span>' + UI.icon.chevron + '</a>' +
          (UI.install.installed() ? '' : '<button class="list-item" data-install>' + UI.icon.phone + '<span class="grow"><span class="title">Install Lapis on this device</span><div class="meta">iPad, phone or computer. Opens full screen and works offline.</div></span>' + UI.icon.chevron + '</button>') +
        '</div>' +
        // field or office on this device (normally automatic: iPad and phone are Field, a computer is Office)
        '<div class="label-caps form-section">This device</div>' +
        '<div class="card"><label class="field" style="margin:0"><span>How Lapis works here</span><select data-mode>' +
          [['auto', 'Automatic (' + (UI.touchDevice() ? 'Field' : 'Office') + ' on this device)'], ['field', 'Field: my jobs, camera, Send to office'], ['office', 'Office: set up jobs, review and reports']]
            .map((o) => '<option value="' + o[0] + '"' + (UI.modeSetting() === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
          '<p class="small muted" style="margin:8px 0 0">Field is for the iPad on site. Office is for setting up jobs, reviewing and making reports on a computer.</p></div>' +
        '<div class="list" style="margin-top:12px">' +
          '<button class="list-item" data-switch>' + UI.icon.logout + '<span class="grow"><span class="title">Switch person</span><div class="meta">Someone else using this device</div></span></button>' +
        '</div>' +
        '<p class="small muted" style="text-align:center;margin-top:26px">Lapis · by Astrea</p>' +
      '</main>';
    U.$('[data-mode]').onchange = (e) => { UI.setMode(e.target.value); UI.toast(UI.field() ? 'Field mode on this device' : 'Office mode on this device'); if (L.side) L.side.render(); };
    U.$('[data-switch]').onclick = async () => { await S.signOut(); location.hash = '#/signin'; };
  }

  function profile() {
    const S = L.store;
    const me = S.me();
    L.view.innerHTML = UI.topbar({ title: 'Profile and signature', back: '#/settings', path: [['Settings', '#/settings']] }) +
      '<main class="page narrow"><form id="pf">' +
        '<label class="field"><span>Full name</span><input name="full_name" value="' + U.esc(me.full_name) + '"></label>' +
        '<label class="field"><span>Position</span><input name="position" value="' + U.esc(me.position || '') + '" placeholder="e.g. Registered Land Surveyor"></label>' +
        '<div class="two"><label class="field"><span>Registration no.</span><input name="registration_no" value="' + U.esc(me.registration_no || '') + '"></label>' +
        '<label class="field"><span>Phone</span><input name="phone" value="' + U.esc(me.phone || '') + '"></label></div>' +
        '<label class="field"><span>Qualifications (prints under your signature)</span><input name="qualifications" value="' + U.esc(me.qualifications || '') + '" placeholder="e.g. BSurv, MISNSW"></label>' +
      '</form>' +
      '<div class="label-caps form-section">Signature</div>' +
      '<div class="card"><div class="sig-current small muted">No signature yet.</div>' +
        '<canvas class="sig-pad" width="1000" height="340" style="margin-top:10px"></canvas>' +
        '<div class="row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-clear>Clear</button><span class="spacer"></span><button class="btn btn-primary btn-sm" data-savesig>' + UI.icon.pen + 'Save signature</button></div>' +
        '<p class="small muted" style="margin:10px 0 0">Sign with your finger or mouse. The signature on reports is the approver’s, set in <a href="#/settings/signoff">Report sign-off</a>.</p></div>' +
      '</main>';

    const form = U.$('#pf'); let t = null;
    form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => { Object.assign(me, Object.fromEntries(new FormData(form).entries())); await S.save('profiles', me); UI.toast('Saved'); }, 600); });

    const cur = U.$('.sig-current');
    const showCurrent = async () => {
      if (!me.signature_path) return;
      const u = await S.fileUrl('signatures', me.signature_path);
      if (u) cur.innerHTML = 'Current signature:<br><img class="sig-preview" src="' + u + '" alt="Signature">';
    };
    showCurrent();

    const c = U.$('.sig-pad'), ctx = c.getContext('2d');
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B1F3A';
    let drawing = false, drew = false, lx = 0, ly = 0;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)]; };
    c.addEventListener('pointerdown', (e) => { drawing = true; drew = true; c.setPointerCapture(e.pointerId); [lx, ly] = pos(e); });
    c.addEventListener('pointermove', (e) => { if (!drawing) return; const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke(); lx = x; ly = y; });
    ['pointerup', 'pointercancel'].forEach((ev) => c.addEventListener(ev, () => { drawing = false; }));
    U.$('[data-clear]').onclick = () => { ctx.clearRect(0, 0, c.width, c.height); drew = false; };
    U.$('[data-savesig]').onclick = async () => {
      if (!drew) { UI.toast('Sign in the box first'); return; }
      const blob = await L.images.canvasToBlob(c, 'image/png');
      const path = S.session.org_id + '/' + me.id + '.png';
      await S.putFile('signatures', path, blob);
      me.signature_path = path; await S.save('profiles', me);
      ctx.clearRect(0, 0, c.width, c.height); drew = false;
      showCurrent(); UI.toast('Signature saved');
    };
  }

  // Report sign-off: who approves the reports, their position and signature. Every report prints them in 1.1 Document Control
  // and 1.1.2 Authenticity with the report's date (js/screens/report.js). Kept on this device only: the signature isn't part of the
  // app (the app is on a public website) or of the job zip. Admins change it; empty, reports are left to sign by hand.
  function signoff() {
    const S = L.store;
    const org = S.org();
    const can = S.can('admin');
    const ro = can ? '' : ' readonly';
    L.view.innerHTML = UI.topbar({ title: 'Report sign-off', back: '#/settings', path: [['Settings', '#/settings']] }) +
      '<main class="page narrow">' +
        (can ? '' : '<div class="notice" style="margin-bottom:12px">' + UI.icon.info + '<div>Only admins can change the report sign-off.</div></div>') +
        '<form id="so">' +
          '<label class="field"><span>Approved by</span><input name="signoff_name" value="' + U.esc(org.signoff_name || '') + '" placeholder="Full name"' + ro + '></label>' +
          '<label class="field"><span>Position</span><input name="signoff_position" value="' + U.esc(org.signoff_position || '') + '" placeholder="e.g. Director"' + ro + '></label>' +
        '</form>' +
        '<div class="label-caps form-section">Signature</div>' +
        '<div class="card"><div class="sig-current small muted">No signature yet.</div>' +
          (can ? '<div class="row" style="margin-top:12px"><label class="btn btn-primary btn-sm">' + UI.icon.upload + 'Upload signature<input type="file" accept="image/*" data-sigfile hidden></label>' +
            '<span class="spacer"></span><button type="button" class="btn btn-ghost btn-sm" data-sigdel hidden>' + UI.icon.trash + 'Remove</button></div>' : '') +
          '<p class="small muted" style="margin:10px 0 0">A scan or photo of the signature on white paper is fine: the paper is taken out so only the ink prints. It’s kept on this device only.</p></div>' +
        '<p class="small muted" style="margin-top:14px">Every report prints these in 1.1 Document Control and 1.1.2 Authenticity, dated with the report’s date. Leave them empty to sign reports by hand.</p>' +
      '</main>';

    const form = U.$('#so'); let t = null;
    if (can) form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => { Object.assign(org, Object.fromEntries(new FormData(form).entries())); await S.save('organisations', org); UI.toast('Saved'); }, 600); });

    const cur = U.$('.sig-current'), del = U.$('[data-sigdel]'), file = U.$('[data-sigfile]');
    const show = async () => {
      const u = org.signoff_signature_path ? await S.fileUrl('signatures', org.signoff_signature_path) : null;
      cur.innerHTML = u ? 'Current signature:<br><img class="sig-preview" src="' + u + '" alt="Signature">' : 'No signature yet.';
      if (del) del.hidden = !u;
    };
    show();
    if (file) file.onchange = async () => {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      let blob;
      try { blob = await inkOnly(f); } catch (e) { UI.toast(e.message === 'no ink' ? 'No signature found in that picture' : 'That file couldn’t be opened as a picture'); return; }
      const path = org.id + '/signoff.png';
      await S.putFile('signatures', path, blob);
      org.signoff_signature_path = path;
      await S.save('organisations', org);
      await show();
      UI.toast('Signature saved');
    };
    if (del) del.onclick = async () => {
      if (!(await UI.confirm('Remove the signature?', 'Reports will have a blank line to sign by hand.', 'Remove', true))) return;
      await S.delFile('signatures', org.signoff_signature_path);
      org.signoff_signature_path = null;
      await S.save('organisations', org);
      show();
    };
  }

  // A signature picture made ready to print: no bigger than it needs to be, the paper made see-through (a scan or photo of a signature
  // on white paper shows only the ink), and trimmed to the ink with a little room. A picture that's already see-through is only trimmed.
  async function inkOnly(file) {
    const img = await L.images.loadImage(file);
    const k = Math.min(1, 1200 / img.naturalWidth, 600 / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h), px = d.data, n = w * h;
    let clear = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 200) clear++;
    if (clear < n * 0.05) {
      // the paper: the middle brightness (most of the picture is paper); a little darker than it still counts as paper (shadows, grain),
      // and it fades into ink from there, so the edges of the strokes stay smooth
      const lum = new Uint8ClampedArray(n), hist = new Uint32Array(256);
      for (let i = 0, j = 0; j < n; i += 4, j++) { lum[j] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000; hist[lum[j]]++; }
      let paper = 0;
      for (let v = 0, seen = 0; v < 256; v++) { seen += hist[v]; if (seen >= n / 2) { paper = v; break; } }
      for (let j = 0, i = 3; j < n; j++, i += 4) px[i] = Math.round(255 * Math.max(0, Math.min(1, (paper - 40 - lum[j]) / 80)));
    }
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) throw new Error('no ink');
    ctx.putImageData(d, 0, 0);
    const pad = 6;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return L.images.canvasToBlob(out, 'image/png');
  }

  function team() {
    const S = L.store;
    const isAdmin = S.can('admin');
    const draw = () => {
      L.view.innerHTML = UI.topbar({ title: 'Team and roles', back: '#/settings' }) +
        '<main class="page narrow">' +
          (isAdmin ? '' : '<div class="notice" style="margin-bottom:12px">' + UI.icon.info + '<div>Only admins can change roles or invite people.</div></div>') +
          '<div class="list">' + S.team().map((m) => '<div class="list-item">' + UI.avatar(m.profile, 40) +
            '<span class="grow"><span class="title">' + U.esc(m.profile.full_name) + (m.user_id === S.me().id ? ' (you)' : '') + '</span><div class="meta">' + U.esc(m.profile.email) + '</div></span>' +
            (isAdmin && m.user_id !== S.me().id ? '<select class="input role-select" data-role="' + m.id + '">' + ['admin', 'approver', 'surveyor', 'viewer'].map((r) => '<option' + (r === m.role ? ' selected' : '') + '>' + r + '</option>').join('') + '</select>' : UI.roleBadge(m.role)) +
            '</div>').join('') + '</div>' +
          (isAdmin ? '<button class="btn btn-ghost btn-block" data-invite style="margin-top:16px">' + UI.icon.plus + 'Invite someone</button>' : '') +
          '<div class="label-caps form-section">What each role can do</div>' +
          '<div class="list">' +
            '<div class="list-item"><span class="grow"><span class="title">Admin</span><div class="meta">Everything, plus the team, report wording and comment library</div></span></div>' +
            '<div class="list-item"><span class="grow"><span class="title">Approver</span><div class="meta">The same as a surveyor. Whoever finishes a report signs it</div></span></div>' +
            '<div class="list-item"><span class="grow"><span class="title">Surveyor</span><div class="meta">Set up projects, take photos, comment, review, and finish and archive reports</div></span></div>' +
            '<div class="list-item"><span class="grow"><span class="title">Viewer</span><div class="meta">Read only</div></span></div></div>' +
        '</main>';
    };
    draw();
    L.view.addEventListener('change', async (e) => {
      const sel = e.target.closest('[data-role]'); if (!sel) return;
      const m = S.get('memberships', sel.getAttribute('data-role')); m.role = sel.value; await S.save('memberships', m);
      UI.toast(S.profile(m.user_id).full_name + ' is now ' + m.role);
    });
    L.view.addEventListener('click', (e) => {
      if (!e.target.closest('[data-invite]')) return;
      const s = UI.sheet({
        title: 'Invite someone',
        body: '<form><label class="field"><span>Name</span><input name="name" required></label><label class="field"><span>Work email</span><input name="email" type="email" placeholder="name@astrea.com.au" required></label>' +
          '<label class="field"><span>Role</span><select name="role"><option>surveyor</option><option>approver</option><option>viewer</option><option>admin</option></select></label>' +
          '<button class="btn btn-primary btn-block">' + UI.icon.send + 'Send invite</button><p class="small muted">They’re added straight away. On their own device they pick their name when they open Lapis.</p></form>',
      });
      const f = s.el.querySelector('form');
      f.onsubmit = async (ev) => {
        ev.preventDefault();
        if (S.findByEmail(f.email.value)) { UI.toast('They are already on the team'); return; }
        const p = await S.save('profiles', { email: f.email.value.trim(), full_name: f.name.value.trim(), position: '', registration_no: '', qualifications: '', phone: '', signature_path: null });
        await S.save('memberships', { id: S.session.org_id + ':' + p.id, org_id: S.session.org_id, user_id: p.id, role: f.role.value, active: true });
        s.close(); UI.toast(p.full_name + ' invited'); draw();
      };
    });
  }

  function library() {
    const S = L.store;
    const KINDS = [['standard', 'Standard'], ['condition', 'Condition'], ['element', 'On'], ['detail', 'Where'], ['size', 'Size']];
    let kind = sessionStorage.getItem('lapis.libKind') || 'standard';
    const draw = () => {
      const items = S.phrases(kind);
      L.view.innerHTML = UI.topbar({ title: 'Comment library', back: '#/settings' }) +
        '<main class="page narrow">' +
          '<div class="seg">' + KINDS.map((k) => '<button data-k="' + k[0] + '"' + (k[0] === kind ? ' class="on"' : '') + '>' + k[1] + '</button>').join('') + '</div>' +
          '<p class="small muted" style="margin:12px 2px">' + ({ standard: 'One-tap whole comments. {location} becomes the photo’s location.', condition: 'What’s wrong. These match the report’s definitions.', element: 'What it’s on: “Cracking to ceiling”.', detail: 'Where on it: “…, above window”.', size: 'Approximate size: “…, approx. 300 mm long”.' })[kind] + '</p>' +
          (S.can('edit') ? '<form class="row" id="addp" style="margin-bottom:12px"><input class="input" name="t" placeholder="Add a phrase" style="flex:1" required><button class="btn btn-primary">' + UI.icon.plus + 'Add</button></form>' : '') +
          '<div class="list">' + items.map((p) => '<div class="list-item"><span class="grow">' + U.esc(p.text) + '</span>' +
            (S.can('admin') ? '<button class="icon-btn" data-del="' + p.id + '" aria-label="Remove">' + UI.icon.trash + '</button>' : '') + '</div>').join('') + '</div>' +
        '</main>';
      const f = U.$('#addp');
      if (f) f.onsubmit = async (e) => {
        e.preventDefault();
        await S.save('comment_phrases', { org_id: S.session.org_id, kind, text: f.t.value.trim(), sort_order: items.length + 1, active: true, created_by: S.me().id });
        UI.toast('Added'); draw();
      };
    };
    draw();
    L.view.addEventListener('click', async (e) => {
      const k = e.target.closest('[data-k]');
      if (k) { kind = k.getAttribute('data-k'); sessionStorage.setItem('lapis.libKind', kind); draw(); return; }
      const d = e.target.closest('[data-del]');
      if (d) { await S.remove('comment_phrases', d.getAttribute('data-del')); UI.toast('Removed'); draw(); }
    });
  }

  function definitions() {
    const S = L.store;
    L.view.innerHTML = UI.topbar({ title: 'Report definitions', back: '#/settings', path: [['Settings', '#/settings']] }) +
      '<main class="page narrow">' +
        '<div class="label-caps form-section" style="margin-top:4px">1.5.1 General definitions</div>' +
        '<div class="list">' + S.all('definitions').sort(U.byOrder).map((d) => '<div class="list-item"><span class="grow"><span class="title">' + U.esc(d.term) + '</span><div class="meta">' + U.esc(d.definition) + '</div></span></div>').join('') + '</div>' +
        '<div class="label-caps form-section">1.5.2 Australian Standards (AS 4349)</div>' +
        '<div class="list">' + S.all('classifications').sort(U.byOrder).map((c) => '<div class="list-item"><span class="grow"><span class="title">' + U.esc(c.name) + '</span><div class="meta">' + U.esc(c.definition) + '</div></span></div>').join('') + '</div>' +
      '</main>';
  }
})(window.Lapis);
