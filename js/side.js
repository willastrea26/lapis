/* Lapis: desktop and iPad-landscape chrome, laid out like Astrea DRIVE and CIVIL (in Lapis colours). CSS hides both on phones and iPad portrait.
   - the blue side panel: the big Lapis logo, the menu (Projects, Archived, Team…), recent projects, the live dilapidation scene,
     and who's signed in at the bottom (the scene is built once and kept, so its animation doesn't restart on every click)
   - the blue top bar, like DRIVE's header: "lapis | by Astrea" and a greeting with the date on the left, Sydney weather in the middle,
     faint Astrea pipes in the gaps, and at the right end what's waiting for you (Review report, Comment photos) and New project.
     The panel's logo band is the same height as the top bar, so the two line up. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const FULL_SCREEN = ['signin', 'camera', 'report'];

  function render() {
    const el = document.getElementById('side');
    const bar = document.getElementById('appbar');
    if (!el) return;
    const S = L.store;
    const show = !!(S.session && S.me()) && !UI.field() && !FULL_SCREEN.includes(document.body.dataset.screen || ''); // field mode (iPad, phone) has no side panel
    document.body.classList.toggle('has-side', show);
    if (!show) return;

    if (!el.querySelector('.side-scene')) {
      el.innerHTML = '<a class="side-logo" href="#/jobs" aria-label="Lapis home"><img src="assets/brand/lapis-mark-white.svg" alt="Lapis"></a>' +
        '<div class="side-top"></div><div class="side-scene">' + UI.scene('rail') + '</div><div class="side-me"></div>';
    }
    if (bar && !bar.querySelector('.wx')) {
      // the pipes fill the space either side of the weather; the CSS hides one when there's too little room to show it
      const pipes = (side, art) => '<span class="bar-art ' + side + '" aria-hidden="true"><img src="assets/art/' + art + '.png" alt=""></span>';
      // the logo and greeting on the left (as in DRIVE), the weather in the middle, pipes in the gaps
      bar.innerHTML = '<div class="appbar-left">' + UI.brand({ href: '#/jobs', tone: 'white', word: true, cls: 'appbar-brand' }) + '<div class="appbar-hello"></div>' + pipes('l', 'pipes-b') + '</div>' +
        '<div class="wx" hidden></div>' +
        '<div class="appbar-right">' + pipes('r', 'pipes-a') + '<div class="appbar-acts"></div></div>';
      L.weather.mount(bar.querySelector('.wx'));
    }

    const me = S.me();
    const h = location.hash || '#/jobs';
    let jobId = null;
    const m = h.match(/^#\/(job|photo)\/([^/]+)/);
    if (m && m[1] === 'job') jobId = m[2];
    if (m && m[1] === 'photo') { const p = S.get('photos', m[2]); jobId = p ? p.job_id : null; }
    const on = (test) => (test ? ' on' : '');
    const inArch = !!(jobId && (S.get('jobs', jobId) || {}).archived_at); // inside an archived project, Archived stays lit
    const link = (href, icon, label, active) => '<a class="side-link' + on(active) + '" href="' + href + '">' + UI.icon[icon] + '<span>' + label + '</span></a>';

    // the main actions sit at the right end of the top bar: what's waiting for you (with how many), then New project
    const jobs = S.jobs();
    const acts = [];
    const inReview = S.can('edit') ? jobs.filter((j) => ['field_done', 'in_review', 'approved'].includes(j.status)) : []; // sent from site, or being reviewed
    if (inReview.length) acts.push(['Review', '#/job/' + inReview[0].id, 'doc', inReview.length]);
    const toComment = S.can('edit') ? jobs.filter((j) => j.status === 'on_site' && S.stats(j.id).todo > 0) : [];
    if (toComment.length) acts.push(['Comment photos', '#/job/' + toComment[0].id + '/review', 'review', toComment.reduce((n, j) => n + S.stats(j.id).todo, 0)]);
    if (bar) {
      const box = bar.querySelector('.appbar-acts');
      box.setAttribute('data-n', acts.length + (S.can('edit') ? 1 : 0)); // the CSS shortens the buttons to icons when the bar is narrow (it needs to know how many)
      box.innerHTML = acts.map((a) => '<a class="bar-act" href="' + a[1] + '" aria-label="' + a[0] + ' (' + a[3] + ')" title="' + a[0] + '">' + UI.icon[a[2]] + '<span class="bar-lbl">' + a[0] + '</span><em>' + a[3] + '</em></a>').join('') +
        // Open project: a job's zip from the iPad (in the Dropbox folder), opened here to review
        (S.can('edit') ? '<button type="button" class="bar-act" data-open-project aria-label="Open project (a zip from the iPad)" title="Open a project zip from the iPad">' + UI.icon.folder + '<span class="bar-lbl">Open project</span></button>' +
          '<a class="btn btn-primary bar-new" href="#/jobs/new" aria-label="New project">' + UI.icon.plus + '<span class="bar-lbl">New project</span></a>' : '');
      box.onclick = (e) => { if (e.target.closest('[data-open-project]')) L.screens.openProject(); };
    }

    el.querySelector('.side-top').innerHTML =
      '<nav class="side-nav" aria-label="Main">' +
        link('#/jobs', 'grid', 'Projects', !inArch && /^#\/(jobs(\/new)?$|job\/|photo\/)/.test(h)) +
        link('#/jobs/archived', 'archive', 'Archived', inArch || /^#\/jobs\/archived/.test(h)) +
        link('#/settings/team', 'users', 'Team', /^#\/settings\/team/.test(h)) +
        link('#/settings/library', 'sliders', 'Comment library', /^#\/settings\/library/.test(h)) +
        link('#/settings', 'cog', 'Settings', /^#\/settings(\/(profile|definitions))?$/.test(h)) +
      '</nav>' +
      '<div class="side-label">Recent</div>' +
      '<div class="side-jobs">' + S.jobs().slice(0, 5).map((j) =>
        '<a class="side-job' + on(j.id === jobId) + '" href="#/job/' + j.id + '" title="' + U.esc(UI.statusLabel(j.status)) + '">' +
          '<span class="dot dot-' + U.esc(j.status) + '"></span><span class="grow"><b>' + U.esc(j.job_number) + '</b><small>' + U.esc(j.title || j.address || 'Untitled project') + '</small></span></a>').join('') +
      '</div>';

    // who's signed in: the bottom of the side panel, as in DRIVE
    el.querySelector('.side-me').innerHTML =
      '<a class="side-me-link" href="#/settings/profile">' + UI.avatar(me, 38) + '<span class="grow"><b>' + U.esc(me.full_name) + '</b><small>' + U.esc(S.role() || '') + '</small></span>' + UI.icon.cog + '</a>';
    if (!bar) return;

    // greeting, the app and today's date (like DRIVE's "Good morning, Will. / FLEET OPERATIONS / date")
    const now = new Date(), hr = now.getHours();
    const hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const today = now.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/,/g, '');
    bar.querySelector('.appbar-hello').innerHTML = '<b>' + hello + ', ' + U.esc((me.full_name || '').split(' ')[0]) + '.</b>' +
      '<span class="hello-app">Dilapidation surveys</span><span class="hello-date">' + U.esc(today) + '</span>';
  }

  L.side = { render };
})(window.Lapis);
