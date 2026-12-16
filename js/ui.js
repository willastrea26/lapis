/* Lapis: icons and shared UI pieces */
(function (L) {
  'use strict';
  const U = L.U;
  const UI = {};

  // ---------- icons (24px, rounded strokes to match the Astrea line style) ----------
  const ic = (inner) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + inner + '</svg>';
  const p = (d) => '<path d="' + d + '"/>';
  UI.icon = {
    back: ic(p('M15 5l-7 7 7 7')),
    close: ic(p('M6 6l12 12M18 6L6 18')),
    plus: ic(p('M12 5v14M5 12h14')),
    check: ic(p('M5 12.5l4.5 4.5L19 7')),
    chevron: ic(p('M9 5l7 7-7 7')),
    left: ic(p('M15 5l-7 7 7 7')),
    right: ic(p('M9 5l7 7-7 7')),
    down: ic(p('M6 9l6 6 6-6')),
    up: ic(p('M6 15l6-6 6 6')),
    camera: ic(p('M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.5-2h5L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z') + '<circle cx="12" cy="12.5" r="3.5"/>'),
    mic: ic(p('M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21')),
    sparkle: ic(p('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z')),
    pin: ic(p('M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z') + '<circle cx="12" cy="10" r="2.3"/>'),
    grid: ic(p('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')),
    layers: ic(p('M12 3l9 5-9 5-9-5zM3 13l9 5 9-5')),
    map: ic(p('M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20')),
    doc: ic(p('M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6')),
    info: ic('<circle cx="12" cy="12" r="9"/>' + p('M12 11v6M12 7.5v.01')),
    user: ic('<circle cx="12" cy="8" r="4"/>' + p('M4 21a8 8 0 0 1 16 0')),
    users: ic('<circle cx="9" cy="8" r="3.5"/>' + p('M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6')),
    sliders: ic(p('M4 7h9M17 7h3M4 17h3M11 17h9') + '<circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    trash: ic(p('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13')),
    edit: ic(p('M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4')),
    tag: ic(p('M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.3 6.3a1.4 1.4 0 0 1-2 0z') + '<circle cx="8" cy="8" r="1.6"/>'),
    copy: ic(p('M9 9h11v11H9zM5 15H4V4h11v1')),
    print: ic(p('M7 9V3h10v6M7 18H4v-7h16v7h-3M7 14h10v7H7z')),
    archive: ic(p('M3 4h18v4H3zM5 8v12h14V8M10 12h4')),
    search: ic('<circle cx="11" cy="11" r="7"/>' + p('M20 20l-4-4')),
    send: ic(p('M4 12l16-8-6 16-2.5-6.5z')),
    review: ic(p('M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4')),
    image: ic(p('M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4') + '<circle cx="15" cy="9" r="1.6"/>'),
    logout: ic(p('M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10')),
    refresh: ic(p('M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6')),
    clock: ic('<circle cx="12" cy="12" r="9"/>' + p('M12 7v5l3 2')),
    phone: ic(p('M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z')),
    mail: ic(p('M3 6h18v12H3zM3 7l9 6 9-6')),
    globe: ic('<circle cx="12" cy="12" r="9"/>' + p('M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18')),
    shield: ic(p('M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z')),
    pen: ic(p('M3 21l3.5-1 11-11-2.5-2.5-11 11zM14 6.5l2.5 2.5')),
    arrow: ic(p('M5 12h14M13 6l6 6-6 6')),
    expand: ic(p('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')),
    shrink: ic(p('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5')),
    car: ic(p('M5 17.5V20M19 17.5V20M3.5 17.5h17v-5l-2.2-5.5H5.7L3.5 12.5zM3.5 12.5h17') + '<circle cx="7.5" cy="15" r=".9"/><circle cx="16.5" cy="15" r=".9"/>'),
    shape: ic(p('M6 7.5l7-3 6 5.5-2.5 8.5H7.5z') + '<circle cx="6" cy="7.5" r="1.6"/><circle cx="13" cy="4.5" r="1.6"/><circle cx="19" cy="10" r="1.6"/><circle cx="16.5" cy="18.5" r="1.6"/><circle cx="7.5" cy="18.5" r="1.6"/>'),
    folder: ic(p('M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z')),
    cloud: ic(p('M7 18.5h10.5a4 4 0 0 0 .4-7.98A5.5 5.5 0 0 0 7.3 9.2 4.7 4.7 0 0 0 7 18.5z')),
    upload: ic(p('M12 16V4M7 9l5-5 5 5M4 15v5h16v-5')),
    download: ic(p('M12 4v12M7 11l5 5 5-5M4 15v5h16v-5')),
    cog: ic('<circle cx="12" cy="12" r="3"/>' + p('M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8') + '<circle cx="12" cy="12" r="6.6"/>'),
  };
  // the Lapis lockup: the real Lapis logo, a hairline, then "by" and the real Astrea logo (stacked: Astrea centred underneath)
  UI.brand = (o) => {
    o = o || {};
    const tone = o.tone || 'white';
    const tag = o.href ? 'a' : 'span';
    // stack: Λ above "lapis"; word: just "lapis" (used beside the big Λ in the side panel); default: Λ + "lapis" in a line
    const logo = (o.stack ? 'lapis-logo-stacked-' : o.word ? 'lapis-wordmark-' : 'lapis-logo-horizontal-no-tile-') + tone + '.svg';
    return '<' + tag + ' class="brand' + (o.stack ? ' stack' : '') + (o.word ? ' word' : '') + (o.cls ? ' ' + o.cls : '') + '"' + (o.href ? ' href="' + o.href + '"' : '') + '>' +
      '<img class="brand-logo" src="assets/brand/' + logo + '" alt="Lapis"><span class="brand-div" aria-hidden="true"></span>' +
      '<span class="brand-by"><small>by</small><img src="assets/brand/astrea-logo-' + tone + '.png" alt="Astrea"></span></' + tag + '>';
  };

  // the Astrea Λ (77.324 x 90.004 units), used for watermarks
  UI.LAMBDA = 'M38.605,0.004C35.953,0.004 34.109,1.383 32.957,4.035L0.574,81.36C0.113,82.399 0,83.321 0,84.012C0,85.739 0.461,87.121 1.613,88.274C2.766,89.426 4.148,90.004 5.879,90.004C7.031,90.004 8.066,89.774 9.105,89.082C10.027,88.391 10.832,87.582 11.41,86.317L38.836,19.246L65.801,86.317C66.145,87.469 66.953,88.391 67.988,89.082C69.027,89.774 70.062,90.004 71.332,90.004C72.945,90.004 74.441,89.426 75.594,88.274C76.746,87.121 77.324,85.739 77.324,84.125C77.324,83.434 77.094,82.629 76.746,81.59L44.25,4.031C43.211,1.383 41.371,0 38.605,0Z';

  // ---------- small pieces ----------
  // ---------- field or office: the device decides how Lapis works ----------
  // Field (iPad and phone): your jobs, the camera, comments, Send to office, and New project for a job set up on site.
  // Office (computer): set up jobs, review, make and issue reports. Settings can override it on this device ("lapis.mode").
  UI.touchDevice = () => {
    const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
    const ua = navigator.userAgent || '';
    return mm('(pointer: coarse)') || /iPad|iPhone|Android/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  };
  UI.modeSetting = () => { try { return localStorage.getItem('lapis.mode') || 'auto'; } catch (e) { return 'auto'; } };
  UI.mode = () => { const s = UI.modeSetting(); return s === 'field' || s === 'office' ? s : UI.touchDevice() ? 'field' : 'office'; };
  UI.field = () => UI.mode() === 'field';
  // directions to a site in the device's maps app (Apple Maps on an iPad; it hands over to Google Maps elsewhere)
  UI.directions = (j) => 'https://maps.apple.com/?daddr=' + encodeURIComponent(j.latitude != null && j.longitude != null ? j.latitude + ',' + j.longitude : [j.address, j.suburb, j.state, j.postcode].filter(Boolean).join(', '));
  UI.setMode = (s) => { try { if (s === 'auto') localStorage.removeItem('lapis.mode'); else localStorage.setItem('lapis.mode', s); } catch (e) { /* not remembered */ } document.body.dataset.mode = UI.mode(); };

  const STATUS = { draft: 'Ready for site', on_site: 'On site', field_done: 'Sent to office', in_review: 'In review', approved: 'In review', issued: 'Archived', archived: 'Archived' };
  UI.statusLabel = (s) => STATUS[s] || s;
  UI.badge = (s) => '<span class="badge badge-' + U.esc(s) + '">' + U.esc(UI.statusLabel(s)) + '</span>';
  // where a project lives: archived ones sit under the Archived tab on Projects, so their breadcrumbs and back arrows lead there
  UI.home = (job) => (job && job.archived_at ? ['Archived projects', '#/jobs/archived'] : ['Projects', '#/jobs']);
  UI.roleBadge = (r) => '<span class="badge badge-role">' + U.esc(r || 'guest') + '</span>';
  const AV = ['#1F68DB', '#0E4FA8', '#2B7BE5', '#174A8C', '#3B6FBF'];
  UI.avatar = (profile, size) => {
    const name = profile ? profile.full_name : '?';
    let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return '<span class="avatar" style="--s:' + (size || 36) + 'px;background:' + AV[h % AV.length] + '">' + U.esc(U.initials(name)) + '</span>';
  };

  // The header at the top of a screen.
  // Phone and iPad portrait: back arrow, title with its note under it, buttons on the right; it stays at the top as you scroll.
  // Desktop: the same header row on every page. A small path (o.path: [[label, href], ...]) sits above it, led by a small round back button, then
  // the navy title with its note beside it, and the buttons on the right. o.deskSub replaces the note there when the path already says part of it.
  // o.deskTitle replaces the title on desktop (a job: its address there, its number on a phone); o.lead is a small picture before
  // the title on desktop (a job's front photo). o.cls 'desk' = desktop only (the Jobs page has its own blue header on phones).
  UI.topbar = (o) => {
    o = o || {};
    const note = (s, cls) => (s ? '<div class="t2' + (cls ? ' ' + cls : '') + '">' + U.esc(s) + '</div>' : '');
    const title = o.deskTitle != null && o.deskTitle !== o.title
      ? '<span class="no-desk">' + U.esc(o.title || '') + '</span><span class="desk-only">' + U.esc(o.deskTitle) + '</span>' : U.esc(o.title || '');
    const path = (o.path || []).map((c) => '<a href="' + U.esc(c[1]) + '">' + U.esc(c[0]) + '</a>').join('<span class="sep" aria-hidden="true">›</span>');
    const crumbBack = o.back ? '<button type="button" class="crumb-back" data-back="' + U.esc(o.back) + '" aria-label="Back" title="Back">' + UI.icon.back + '</button>' : '';
    return (path ? '<nav class="crumbs" aria-label="Where you are">' + crumbBack + path + '</nav>' : '') +
      '<header class="topbar' + (o.cls ? ' ' + o.cls : '') + '">' +
      (o.back ? '<button class="icon-btn" data-back="' + U.esc(o.back) + '" aria-label="Back">' + UI.icon.back + '</button>' : '<span class="topbar-spacer"></span>') +
      (o.lead ? '<span class="tb-lead" aria-hidden="true">' + o.lead + '</span>' : '') +
      '<div class="topbar-title"><div class="t1">' + title + '</div>' +
        (o.deskSub != null ? note(o.sub, 'no-desk') + note(o.deskSub, 'desk-only') : note(o.sub)) + '</div>' +
      '<div class="topbar-actions">' + (o.actions || '') + '</div></header>';
  };

  // Astrea line-art illustrations (blue shapes, white line work, transparent background)
  UI.ART = { wide: ['pipes-a', 'pipes-b', 'pipes-c'], tall: ['survey-a', 'survey-b', 'bridge-deck'] };
  UI.artFor = (seed, kind) => {
    const list = UI.ART[kind || 'wide'];
    let h = 0; const s = String(seed || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return 'assets/art/' + list[h % list.length] + '.png';
  };

  // an illustration with light passing over it (the light only shows on the drawing itself)
  const maskStyle = (src) => '-webkit-mask-image:url(' + src + ');mask-image:url(' + src + ')';
  UI.artSheen = (src, cls) => '<span class="art-box' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><img src="' + src + '" alt=""><span class="sc-sheen" style="' + maskStyle(src) + '"></span></span>';

  // ---------- the animated dilapidation scene ----------
  // The corner of a brick house with a stepped crack under the window and a camera on a tripod aimed at it, in the Astrea line-art style
  // (assets/art/scene-dilap.svg, drawn in 240 x 250 units). Over it, on a 6s loop: the lens lights and a pulse runs to the wall, the crack
  // traces itself in mint, then a photo frame snaps round it with a flash and a ping, holds, and fades. With reduced motion it all stands
  // still: crack lit, frame on. Each place shows it through its own window (viewBox) in the same units, so the moving parts stay on the drawing:
  // rail = the side panel and the phone's blue header (just the drawing); signin = the wide blue sign-in panel (open blue to the left of the house).
  const CRACK = 'M144 160 L144.45 165.25 L148.35 167.5 L147.92 174.25 L151.81 176.5 L152.25 183.75 L155.71 185.75 L155.28 192.5 L159.17 194.75 L159.61 202 L162.21 207.5';
  const BEAM = 'x1="78" y1="187" x2="151.8" y2="180"';
  const dilap = (vb) => '<svg class="dl" viewBox="' + vb + '"><image href="assets/art/scene-dilap.svg" width="240" height="250"/>' +
    '<line class="dl-beam" ' + BEAM + '/><line class="dl-pulse" pathLength="100" ' + BEAM + '/>' +
    '<path class="dl-crack" pathLength="100" d="' + CRACK + '"/>' +
    '<g class="dl-frame"><rect class="dl-flash" x="123" y="157" width="58" height="54" rx="2"/>' +
      '<path class="dl-corners" d="M123 165 V157 H131 M173 157 H181 V165 M181 203 V211 H173 M131 211 H123 V203"/></g>' +
    '<circle class="dl-ping" cx="151.8" cy="180" r="5"/><circle class="dl-lens" cx="76" cy="187" r="2.6"/></svg>';
  const SCENES = {
    rail: { w: 240, h: 250, svg: dilap('0 0 240 250') },
    signin: { w: 480, h: 260, svg: dilap('-240 -10 480 260') },
  };
  UI.scene = (name, cls) => {
    const sc = SCENES[name];
    return '<div class="scene scene-' + name + (cls ? ' ' + cls : '') + '" style="aspect-ratio:' + sc.w + '/' + sc.h + '" aria-hidden="true">' + sc.svg + '</div>';
  };

  // empty state; icon can be an icon name, "art:<illustration>" or "scene:<name>" (the animated dilapidation scene, e.g. "scene:rail")
  UI.empty = (icon, title, text, action) => '<div class="empty">' +
    (String(icon).indexOf('scene:') === 0 ? UI.scene(icon.slice(6), 'empty-scene')
      : String(icon).indexOf('art:') === 0 ? UI.artSheen('assets/art/' + U.esc(icon.slice(4)) + '.png', 'empty-art') : (UI.icon[icon] || '')) +
    '<div class="h-micro">' + U.esc(title) + '</div><div>' + U.esc(text || '') + '</div>' + (action ? '<div style="margin-top:16px">' + action + '</div>' : '') + '</div>';

  // count numbers up from zero (skipped when the device asks for less motion)
  UI.still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  UI.countUp = (root) => U.$$('[data-count]', root).forEach((el) => {
    const to = Number(el.getAttribute('data-count')) || 0;
    if (UI.still() || !to) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 750;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  let toastTimer = null;
  UI.toast = (msg) => {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  };

  // bottom sheet; returns { el, close }
  UI.sheet = (o) => {
    const back = document.createElement('div');
    back.className = 'sheet-backdrop';
    back.innerHTML = '<div class="sheet' + (o.cls ? ' ' + o.cls : '') + '" role="dialog" aria-modal="true"><div class="sheet-grab"></div>' +
      '<div class="sheet-head"><div class="h-small">' + U.esc(o.title || '') + '</div><button class="icon-btn" data-close aria-label="Close">' + UI.icon.close + '</button></div>' +
      '<div class="sheet-body">' + (o.body || '') + '</div></div>';
    document.body.appendChild(back);
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); if (o.onClose) o.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) close(); });
    const api = { el: back.querySelector('.sheet-body'), close };
    if (o.onOpen) o.onOpen(api);
    return api;
  };

  // installing Lapis as an app (home screen on iPhone/iPad/Android, app window on desktop)
  UI.install = {
    prompt: null, // the browser's own install prompt, where it offers one (Chrome, Edge, Android)
    installed: () => !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone),
    open() {
      const p = UI.install.prompt;
      if (p) { UI.install.prompt = null; p.prompt(); if (p.userChoice) p.userChoice.finally(() => L.side && L.side.render()); return; }
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
      UI.sheet({
        title: 'Install Lapis',
        body: '<div class="install-steps">' +
          '<div class="install-step"><b>iPhone and iPad</b><p>Open Lapis in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.</p></div>' +
          '<div class="install-step"><b>Android</b><p>Open Lapis in Chrome, tap <b>⋮</b>, then <b>Install app</b>.</p></div>' +
          '<div class="install-step"><b>Windows and Mac</b><p>Open Lapis in Edge or Chrome and click the <b>install</b> icon at the right of the address bar.</p></div>' +
          '</div><p class="small muted" style="margin:14px 2px 0">It opens full screen like any other app and keeps working with no reception.' +
          (local ? ' Right now Lapis is only running on this computer. Once it’s online, open the same link on each device.' : '') + '</p>',
      });
    },
  };

  UI.confirm = (title, text, okLabel, danger) => new Promise((resolve) => {
    let done = false;
    const s = UI.sheet({
      title,
      body: '<p class="muted" style="margin:0 0 16px">' + U.esc(text || '') + '</p><div class="row"><button class="btn btn-ghost" data-no style="flex:1">Cancel</button>' +
        '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-yes style="flex:1">' + U.esc(okLabel || 'OK') + '</button></div>',
      onClose: () => { if (!done) resolve(false); },
    });
    s.el.querySelector('[data-yes]').onclick = () => { done = true; s.close(); resolve(true); };
    s.el.querySelector('[data-no]').onclick = () => { done = true; s.close(); resolve(false); };
  });

  UI.prompt = (title, label, value, okLabel) => new Promise((resolve) => {
    let done = false;
    const s = UI.sheet({
      title,
      body: '<form><label class="field"><span>' + U.esc(label) + '</span><input name="v" value="' + U.esc(value || '') + '" autocomplete="off"></label>' +
        '<button class="btn btn-primary btn-block">' + U.esc(okLabel || 'Save') + '</button></form>',
      onClose: () => { if (!done) resolve(null); },
    });
    const f = s.el.querySelector('form'); const inp = f.querySelector('input');
    setTimeout(() => inp.focus(), 50);
    f.onsubmit = (e) => { e.preventDefault(); done = true; s.close(); resolve(inp.value.trim()); };
  });

  // photo thumbnail button; images are filled in by UI.hydrate. The comment shows under it on iPad and desktop.
  UI.thumb = (photo, number) => {
    const c = (photo.comment || '').trim();
    return '<button class="thumb" data-photo="' + photo.id + '" aria-label="Photo ' + number + '">' +
      '<span class="timg"><img data-photo-src="' + photo.id + '" alt="">' +
        (photo.include_in_report === false ? '<span class="excluded"></span>' : '') +
        '<span class="num">' + number + '</span>' +
        (c ? '' : '<span class="todo-dot" title="Needs a comment"></span>') + '</span>' +
      '<span class="tcap' + (c ? '' : ' none') + '">' + (c ? U.esc(c) : 'No comment yet') + '</span></button>';
  };

  UI.hydrate = async (root) => {
    const imgs = U.$$('img[data-photo-src]', root);
    for (const img of imgs) {
      if (!img.isConnected) continue;
      const ph = L.store.get('photos', img.getAttribute('data-photo-src'));
      if (!ph) continue;
      try {
        const u = await L.store.photoUrl(ph, img.getAttribute('data-variant') || 'thumb');
        if (u && img.isConnected) img.src = u;
      } catch (e) { console.warn(e); }
    }
    if (L.before) await L.before.hydrate(root); // a post-construction survey's before photos
  };

  // location picker sheet; resolves with a location id (or null for none)
  UI.pickLocation = (jobId, currentId) => new Promise((resolve) => {
    let done = false;
    const S = L.store;
    const render = () => {
      const locs = S.locations(jobId);
      const areas = []; locs.forEach((l) => { if (!areas.includes(l.area || 'Other')) areas.push(l.area || 'Other'); });
      return areas.map((a) => '<div class="label-caps area-label">' + U.esc(a) + '</div><div class="list">' +
        locs.filter((l) => (l.area || 'Other') === a).map((l) => '<button class="list-item" data-loc="' + l.id + '"><span class="grow"><span class="title">' + U.esc(l.name) + '</span></span>' +
          (l.id === currentId ? UI.icon.check : '') + '</button>').join('') + '</div>').join('') +
        (S.can('edit') ? '<button class="btn btn-ghost btn-block" data-add style="margin-top:16px">' + UI.icon.plus + 'Add a location</button>' : '');
    };
    const s = UI.sheet({ title: 'Where are you?', body: render(), onClose: () => { if (!done) resolve(undefined); } });
    s.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-loc]');
      if (b) { done = true; s.close(); resolve(b.getAttribute('data-loc')); return; }
      if (e.target.closest('[data-add]')) {
        const name = await UI.prompt('New location', 'Location name (e.g. Bedroom 2, Kerb outside No. 5)', '', 'Add');
        if (!name) return;
        const locs = S.locations(jobId);
        const area = locs.length ? locs[locs.length - 1].area : 'External';
        const loc = await S.save('locations', { job_id: jobId, area, name, sort_order: locs.length + 1 });
        done = true; s.close(); resolve(loc.id);
      }
    });
  });

  // ---------- comment helpers ----------
  // Demo "tidy-up" of dictated text into report wording (Phase 3 uses AI for this)
  UI.tidy = (t) => {
    let s = ' ' + String(t).toLowerCase() + ' ';
    const rules = [
      [/\b(um+|uh+|erm+|ah+|okay|ok so|so)\b/g, ' '],
      [/\b(there'?s|there is|there are|we have|i can see|i see|looks like|it'?s got|this is)\b( an?| some)?/g, ' '],
      [/\b(approximately|about|around|roughly)\b/g, ' approx. '],
      [/\b(mil|mils|mill|millimetres?|millimeters?|mm)\b/g, ' mm '],
      [/\b(centimetres?|centimeters?)\b/g, ' cm '],
      [/\b(metres?|meters?)\b/g, ' m '],
      [/\bcracks?\b/g, 'cracking'],
      [/\b(in|on) the\b/g, ' to '],
      [/\bto the\b/g, ' to '],
      [/\s+approx\./g, ', approx.'],
      [/\s+,/g, ','], [/,\s*,/g, ','], [/\s+/g, ' '],
    ];
    rules.forEach((r) => { s = s.replace(r[0], r[1]); });
    s = s.replace(/^[\s,]+/, '').replace(/(\d)\s+(mm|cm|m)\b/g, '$1 $2').trim();
    return U.sentence(s);
  };

  // Shared comment composer used by the photo, review and camera screens, and for many photos at once on the computer.
  // o.bulk: one comment for several photos (no Suggest or Same as last, no recent comments: the sheet lists the project's defects)
  UI.composer = {
    html(photo, o) {
      o = o || {};
      const S = L.store;
      const loc = S.get('locations', photo.location_id);
      const locName = U.lowerFirst(loc ? loc.name : 'area');
      const recent = [];
      S.photos(photo.job_id).slice().reverse().forEach((x) => {
        const c = (x.comment || '').trim();
        if (x.id !== photo.id && c && !recent.includes(c) && recent.length < 5) recent.push(c);
      });
      // long rows scroll sideways on phones; on iPad and desktop they wrap, two lines at first, with "Show all"
      const chipRow = (kind, label, scroll) => '<div class="chip-group' + (scroll ? ' cap' : '') + '"><div class="chip-head"><span class="label-caps">' + label + '</span>' +
        (scroll ? '<button type="button" class="chip-more" data-more>Show all</button>' : '') + '</div><div class="chips' + (scroll ? ' scroll' : '') + '">' +
        S.phrases(kind).map((ph) => '<button type="button" class="chip" data-kind="' + kind + '" data-text="' + U.esc(ph.text) + '">' + U.esc(ph.text) + '</button>').join('') + '</div></div>';
      const editable = S.canEditJob(S.get('jobs', photo.job_id));
      const ro = editable ? '' : ' readonly';
      return '<div class="composer">' +
        '<textarea class="comment-input" rows="3" placeholder="' + (editable ? 'Tap chips below, hold the mic, or type' : 'No comment') + '"' + ro + '>' + U.esc(photo.comment || '') + '</textarea>' +
        (editable ? '<div class="tools">' +
          '<button type="button" class="tool mic" data-act="mic">' + UI.icon.mic + '<span>Hold to talk</span></button>' +
          (o.bulk ? '' : '<button type="button" class="tool" data-act="ai">' + UI.icon.sparkle + '<span>Suggest</span></button>' +
          '<button type="button" class="tool" data-act="same">' + UI.icon.copy + '<span>Same as last</span></button>') +
          '<button type="button" class="tool tool-quiet" data-act="clear" aria-label="Clear comment">' + UI.icon.close + '</button>' +
          '</div><div class="ai-card" hidden></div>' +
          '<div class="chip-group"><div class="label-caps">Standard</div><div class="chips">' +
          S.phrases('standard').map((ph) => '<button type="button" class="chip std" data-kind="standard" data-text="' + U.esc(ph.text.replace('{location}', locName)) + '">' + U.esc(ph.text.replace('{location}', locName)) + '</button>').join('') + '</div></div>' +
          (recent.length && !o.bulk ? '<div class="chip-group cap"><div class="chip-head"><span class="label-caps">Recent in this project</span><button type="button" class="chip-more" data-more>Show all</button></div><div class="chips scroll">' +
            recent.map((t) => '<button type="button" class="chip std" data-kind="recent" data-text="' + U.esc(t) + '">' + U.esc(t) + '</button>').join('') + '</div></div>' : '') +
          chipRow('condition', 'Condition', true) + chipRow('element', 'On', true) + chipRow('detail', 'Where', true) + chipRow('size', 'Size', true) : '') +
        '</div>';
    },

    // returns { flush, destroy }
    // opts.draft: photo is a stand-in that is never saved (one comment for several photos; the sheet saves them)
    bind(root, photo, opts) {
      opts = opts || {};
      const S = L.store;
      const ta = root.querySelector('.comment-input');
      const ai = root.querySelector('.ai-card');
      const micBtn = root.querySelector('[data-act="mic"]');
      const strip = (t) => String(t || '').trim().replace(/\.$/, '');
      let parts = { condition: strip(photo.comment), element: '', detail: '', size: '' };
      let timer = null;

      const persist = async () => { timer = null; if (!opts.draft) await S.save('photos', photo); if (opts.onSaved) opts.onSaved(photo); };
      const save = (source) => {
        photo.comment = ta.value.trim();
        photo.comment_source = photo.comment ? source : null;
        clearTimeout(timer); timer = setTimeout(persist, 350);
        if (opts.onChange) opts.onChange(photo);
      };
      const compose = () => {
        let s = parts.condition || '';
        if (parts.element) s += (s ? ' to ' : '') + parts.element;
        if (parts.detail) s += (s ? ', ' : '') + parts.detail;
        if (parts.size) s += (s ? ', ' : '') + parts.size;
        return U.sentence(s);
      };
      const mark = () => U.$$('.chip[data-kind]', root).forEach((c) => {
        const k = c.getAttribute('data-kind');
        c.classList.toggle('on', ['condition', 'element', 'detail', 'size'].includes(k) && parts[k] === c.getAttribute('data-text'));
      });
      const setText = (text, source) => { ta.value = text; parts = { condition: strip(text), element: '', detail: '', size: '' }; mark(); save(source); };

      ta.addEventListener('input', () => { parts = { condition: strip(ta.value), element: '', detail: '', size: '' }; mark(); save('typed'); });

      const runAI = async () => {
        ai.hidden = false;
        ai.innerHTML = '<div class="ai-head">' + UI.icon.sparkle + ' Looking at the photo…</div><div class="skel"></div><div class="skel short"></div>';
        const text = await S.suggest(photo);
        if (!ai.isConnected) return;
        photo.ai_suggestion = text;
        ai.innerHTML = '<div class="ai-head">' + UI.icon.sparkle + ' Suggested comment <span class="demo-tag">demo</span></div>' +
          '<p class="ai-text">' + U.esc(text) + '</p><div class="ai-actions"><button type="button" class="btn btn-primary btn-sm" data-ai="use">Use this</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-ai="edit">Use and edit</button><button type="button" class="btn-link" data-ai="dismiss">Dismiss</button></div>';
      };

      root.addEventListener('click', (e) => {
        const more = e.target.closest('[data-more]');
        if (more) {
          const g = more.closest('.chip-group');
          more.textContent = g.classList.toggle('open') ? 'Show less' : 'Show all';
          return;
        }
        const chip = e.target.closest('.chip[data-kind]');
        if (chip) {
          const k = chip.getAttribute('data-kind'), t = chip.getAttribute('data-text');
          if (k === 'standard' || k === 'recent') setText(t, 'standard');
          else if (k === 'condition') { parts = { condition: t, element: '', detail: '', size: '' }; ta.value = compose(); mark(); save('chip'); }
          else { parts[k] = parts[k] === t ? '' : t; ta.value = compose(); mark(); save('chip'); }
          return;
        }
        const aiBtn = e.target.closest('[data-ai]');
        if (aiBtn) {
          const a = aiBtn.getAttribute('data-ai');
          if (a !== 'dismiss') {
            setText(photo.ai_suggestion || '', 'ai');
            if (a === 'edit') { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
          }
          ai.hidden = true;
          return;
        }
        const tool = e.target.closest('.tool[data-act]');
        if (!tool) return;
        const act = tool.getAttribute('data-act');
        if (act === 'clear') setText('', null);
        if (act === 'ai') runAI();
        if (act === 'same') {
          const list = S.reportOrder(photo.job_id); // same numbering as the photo and review screens
          const idx = list.findIndex((x) => x.id === photo.id);
          const prev = list.slice(0, idx < 0 ? list.length : idx).reverse().find((x) => (x.comment || '').trim());
          if (!prev) { UI.toast('No earlier comment in this project yet'); return; }
          setText(prev.comment, 'standard');
          UI.toast('Copied from photo ' + (list.indexOf(prev) + 1));
        }
      });

      // hold-to-talk voice (browser speech recognition where available)
      // On the iPad two things used to cut it off after a second or so:
      //  - a held finger drifts a little, and if the page could scroll the iPad took that as a scroll and cancelled the press.
      //    The button now doesn't scroll the page (touch-action: none, css/app.css) and keeps hold of the finger (pointer capture)
      //    even if it slides off the button; only lifting the finger stops it.
      //  - the iPad's speech recognition stops by itself after a pause. While the button is still held it starts again,
      //    keeping what was already heard.
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      let rec = null, finalText = '', interimText = '', holding = false, blocked = false, quickEnds = 0;
      const label = micBtn ? micBtn.querySelector('span') : null;
      const resetMic = () => { if (micBtn) { micBtn.classList.remove('listening'); label.textContent = 'Hold to talk'; } rec = null; };
      const finishMic = () => {
        const t = finalText.trim(); resetMic();
        if (t) { photo.voice_transcript = t; setText(UI.tidy(t), 'voice'); UI.toast('Tidied into report wording (demo)'); }
      };
      const listen = () => {
        const r = rec = new SR(); r.lang = 'en-AU'; r.interimResults = true; r.continuous = true;
        const began = Date.now();
        r.onresult = (ev) => {
          if (r !== rec) return;
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const x = ev.results[i];
            if (x.isFinal) finalText += x[0].transcript + ' '; else interim += x[0].transcript;
          }
          interimText = interim;
          label.textContent = (finalText + interim).trim() || 'Listening…';
        };
        r.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') {
            blocked = true;
            UI.toast('The microphone or voice is turned off on this device. Allow the microphone for Lapis, and check Dictation is on in Settings.');
          } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') UI.toast('Voice problem: ' + ev.error);
        };
        r.onend = () => {
          if (r !== rec) return;
          if (interimText) { finalText += interimText + ' '; interimText = ''; } // words still being worked out when it stopped
          quickEnds = Date.now() - began < 1000 ? quickEnds + 1 : 0;
          // still held: it stopped by itself, so listen again (unless it's blocked, or keeps stopping straight away)
          if (holding && !blocked && quickEnds < 4) { try { listen(); return; } catch (e) { /* finish below */ } }
          finishMic();
        };
        r.start();
      };
      const startMic = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        if (!SR) { UI.toast("Voice isn't available in this browser. Use your keyboard's mic button instead."); ta.focus(); return; }
        if (rec) return;
        holding = true; blocked = false; quickEnds = 0; finalText = ''; interimText = '';
        try { micBtn.setPointerCapture(e.pointerId); } catch (err) { /* works without it */ }
        try { listen(); micBtn.classList.add('listening'); label.textContent = 'Listening…'; } catch (err) { holding = false; resetMic(); UI.toast('Could not start the microphone'); }
      };
      const stopMic = () => { holding = false; if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } } };
      if (micBtn) {
        micBtn.addEventListener('pointerdown', startMic);
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => micBtn.addEventListener(ev, stopMic));
        micBtn.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      // hide "Show all" where every chip already fits in two lines
      const fitMore = () => U.$$('.chip-group.cap', root).forEach((g) => {
        const c = g.querySelector('.chips'), b = g.querySelector('[data-more]');
        if (b && !g.classList.contains('open')) b.hidden = c.scrollHeight <= c.clientHeight + 4;
      });
      fitMore();
      window.addEventListener('resize', fitMore);

      mark();
      return {
        flush: () => { if (timer) { clearTimeout(timer); return persist(); } return Promise.resolve(); },
        destroy: () => { window.removeEventListener('resize', fitMore); stopMic(); if (timer) { clearTimeout(timer); persist(); } },
      };
    },
  };

  L.UI = UI;
})(window.Lapis);
