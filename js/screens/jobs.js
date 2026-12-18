/* Lapis: jobs list and new job */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  // All lists every project, the archived ones after the rest; the last tab lists only the archived ones; the others leave them out
  const FILTERS = [['all', 'All'], ['mine', 'Mine'], ['on_site', 'On site'], ['field_done', 'Sent to office'], ['in_review', 'In review'], ['archived', 'Archived']];

  const KIND = (j) => (j.report_kind === 'post_construction' ? 'Post-construction' : 'Pre-construction');
  // desktop: faint blue survey contours behind the cards, in three layers that take turns to brighten (styled by .bg-contours)
  const CONTOURS = '<div class="bg-contours" aria-hidden="true"><i></i><i></i><i></i></div>';

  // what needs the signed-in person right now, most important first
  function needsFor(S, all) {
    const out = [];
    // sent from the iPad (opened here from its zip), ready to be checked; then the ones being reviewed
    if (S.can('edit')) {
      all.filter((j) => j.needs_setup).forEach((j) => out.push({ j, tone: 'amber', what: 'Added on site. Finish the setup.', act: 'Finish setup', href: '#/job/' + j.id + '/details' }));
      all.filter((j) => j.status === 'field_done' && !j.needs_setup).forEach((j) => out.push({ j, tone: 'green', what: 'Sent from site. The draft report is ready to check.', act: 'Review', href: '#/job/' + j.id }));
      all.filter((j) => ['in_review', 'approved'].includes(j.status)).forEach((j) => out.push({ j, tone: 'amber', what: 'In review. Finish and archive it when it’s right.', act: 'Open', href: '#/job/' + j.id }));
    }
    all.filter((j) => S.canEditJob(j) && ['draft', 'on_site'].includes(j.status)).forEach((j) => {
      const t = S.stats(j.id).todo;
      if (t) out.push({ j, tone: 'blue', what: U.plural(t, 'photo') + (t === 1 ? ' still needs' : ' still need') + ' a comment.', act: 'Comment photos', href: '#/job/' + j.id + '/review' });
    });
    return out.slice(0, 4);
  }

  // one project: a row on iPad and desktop, a photo card on a phone (archived: the last column says when it was archived; mark: an archived one says Archived, among the others under All)
  function jobRow(S, j, i, animate, archived, mark) {
    const sk = mark && j.archived_at ? 'issued' : j.status; // 'issued' reads Archived
    const st = S.stats(j.id);
    const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
    const cover = S.reportOrder(j.id)[0];
    const team = [j.surveyor_id].concat(j.inspector_ids || [], [j.approver_id]).map((id) => S.profile(id)).filter((p, k, a) => p && a.findIndex((x) => x && x.id === p.id) === k);
    return '<a class="jt-row' + (animate ? ' anim-in' : '') + '" style="--i:' + (Math.min(i, 10) + 4) + '" href="#/job/' + j.id + '">' +
      '<span class="jt-thumb">' + (cover ? '<img data-photo-src="' + cover.id + '" data-variant="original" alt="">' : UI.artSheen(UI.artFor(j.id), 'jt-art')) + '</span>' +
      '<span class="jt-main"><span class="jt-no">' + U.esc(j.job_number) + ' · ' + KIND(j) + '</span>' +
        '<span class="jt-title">' + U.esc(j.title || j.address || 'Untitled project') + '</span>' +
        '<span class="jt-sub">' + U.esc([j.client_name, j.inspection_date ? 'Inspected ' + U.fmtDate(j.inspection_date) : ''].filter(Boolean).join(' · ')) + '</span></span>' +
      '<span class="jt-status s-' + U.esc(sk) + '"><span class="dot dot-' + U.esc(sk) + '"></span>' + UI.statusLabel(sk) + '</span>' +
      '<span class="jt-prog">' + (st.total
        ? '<span class="bar' + (st.todo ? '' : ' done') + '"><i style="width:' + pct + '%"></i></span><small>' + (st.todo ? st.done + ' of ' + st.total : 'All ' + st.total) + '</small>'
        : '<small>No photos yet</small>') + '</span>' +
      '<span class="jt-team avatars">' + team.map((p) => UI.avatar(p, 30)).join('') + '</span>' +
      '<span class="jt-when">' + U.ago(archived ? j.archived_at : j.updated_at) + '</span>' +
      '<span class="jt-go">' + UI.icon.arrow + '</span></a>';
  }

  L.screens.jobs = function () {
    if (UI.field()) return fieldHome(); // iPad and phone: My jobs (below)
    const S = L.store;
    const me = S.me();
    const first = String((me && me.full_name) || '').trim().split(/\s+/)[0]; // "Needs you, Sam"
    let filter = sessionStorage.getItem('lapis.jobsFilter') || 'all';
    if (!FILTERS.some((f) => f[0] === filter)) filter = 'all';
    let q = '';
    const all = S.jobs();
    const mine = (j) => [j.surveyor_id, j.report_by_id, j.approver_id].concat(j.inspector_ids || []).includes(me.id);
    const count = (list) => all.filter((j) => list.includes(j.status)).length;
    const month = U.todayISO().slice(0, 7);
    const archived = S.archivedJobs();
    const finishedMonth = archived.filter((j) => j.status === 'issued' && String(j.archived_at || '').slice(0, 7) === month).length;
    const todoJob = all.filter((j) => S.canEditJob(j) && S.stats(j.id).todo).sort((a, b) => S.stats(b.id).todo - S.stats(a.id).todo)[0];
    const todo = all.filter((j) => j.status !== 'issued').reduce((n, j) => n + S.stats(j.id).todo, 0);
    const today = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
    const needs = needsFor(S, all);
    const heroCover = needs.length ? S.reportOrder(needs[0].j.id)[0] : null; // the photo across the top of "Needs you" on desktop
    document.body.dataset.screen = 'jobs'; // desktop gives this page a grey background with white cards
    // each number: colour, count, label, what a click does, a line under it (desktop), and whether it's waiting on you (tinted on desktop)
    const onSite = all.filter((j) => ['draft', 'on_site'].includes(j.status));
    const taken = onSite.reduce((n, j) => n + S.stats(j.id).total, 0);
    const sentIn = count(['field_done']), reviewing = count(['in_review', 'approved']);
    const todoJobs = all.filter((j) => j.status !== 'issued' && S.stats(j.id).todo).length;
    const tally = [
      ['blue', onSite.length, 'On site', 'data-f="on_site"', onSite.length ? U.plural(taken, 'photo') + ' taken so far' : 'No projects on site', false],
      ['amber', sentIn, 'Sent to office', 'data-f="field_done"', sentIn ? 'Ready to review' : reviewing ? U.plural(reviewing, 'project') + ' in review' : 'Nothing waiting', !!sentIn && S.can('edit')],
      ['green', todo, 'Photos to comment', todoJob ? 'data-go="#/job/' + todoJob.id + '/review"' : 'data-f="on_site"', todo ? 'Across ' + U.plural(todoJobs, 'project') : 'All caught up', !!todo && !!todoJob],
      ['navy', archived.length, finishedMonth ? 'Archived · ' + finishedMonth + ' this month' : 'Archived', 'data-f="archived"', 'Finished reports', false],
    ];
    const counts = { all: all.length + archived.length, mine: all.filter(mine).length, on_site: count(['on_site']), field_done: sentIn, in_review: reviewing, archived: archived.length };

    L.view.innerHTML = CONTOURS +
      '<header class="mhead"><div class="mhead-bar">' + UI.brand({ cls: 'mhead-brand' }) +
          '<a href="#/settings" aria-label="Settings and team">' + UI.avatar(me, 38) + '</a></div>' +
        '<div class="mhead-title"><h1>Projects</h1><div>' + U.esc(today) + '</div></div>' + UI.scene('rail', 'mhead-scene') + '</header>' +
      // desktop: the same header row as every other page (title, count, search on the right), like DRIVE; the big logo stays the only big blue thing
      UI.topbar({ cls: 'desk', title: 'Projects', sub: U.plural(all.length + archived.length, 'project'), // the same as All
        actions: '<div class="search">' + UI.icon.search + '<input type="search" placeholder="Search projects" aria-label="Search projects by number, address or client"></div>' }) +
      '<main class="page dash">' +
        '<div class="tally">' + tally.map((t, i) => '<button class="tally-item t-' + t[0] + (t[5] ? ' hot' : '') + ' anim-in" style="--i:' + i + '" ' + t[3] + '>' +
          '<span class="tally-num" data-count="' + t[1] + '">0</span><span class="tally-label">' + t[2] + '</span><span class="tally-sub">' + U.esc(t[4]) + '</span></button>').join('') + '</div>' +
        // desktop: the card opens with a photo from the first project waiting on you, "Needs you" written over it; phones keep the small label
        (needs.length ? '<section class="needs anim-in" style="--i:4">' +
          '<div class="needs-hero">' + (heroCover ? '<img data-photo-src="' + heroCover.id + '" data-variant="original" alt="">' : UI.artSheen(UI.artFor(needs[0].j.id), 'needs-art')) +
            '<div class="needs-hero-text"><h2>Needs you' + (first ? ', ' + U.esc(first) : '') + '<span class="n">' + needs.length + '</span></h2><p>' + (needs.length === 1 ? 'A project waiting on you' : 'Projects waiting on you') + '</p></div></div>' +
          '<div class="sec-label">Needs you' + (first ? ', ' + U.esc(first) : '') + '<span class="sec-n">' + needs.length + '</span></div><div class="needs-list">' + needs.map((n) => {
          const c = S.reportOrder(n.j.id)[0];
          return '<a class="need t-' + n.tone + '" href="' + n.href + '"><span class="need-thumb">' + (c ? '<img data-photo-src="' + c.id + '" alt="">' : '') + '</span>' +
            '<span class="need-text"><b>' + U.esc(n.j.job_number) + ' · ' + U.esc(n.j.title || n.j.address || '') + '</b><small>' + U.esc(n.what) + '</small></span>' +
            '<span class="need-act">' + U.esc(n.act) + UI.icon.arrow + '</span></a>';
        }).join('') + '</div></section>' : '') +
        // the list (a white card with its own title on desktop)
        '<section class="jobs-card"><div class="filters"><h2 class="card-title">All projects</h2><nav class="ftabs" role="tablist">' + FILTERS.map((f) => '<button data-f="' + f[0] + '"' + (f[0] === filter ? ' class="on"' : '') + '>' + f[1] +
            '<span class="n">' + counts[f[0]] + '</span></button>').join('') + '</nav>' +
          '<div class="search">' + UI.icon.search + '<input type="search" placeholder="Search projects" aria-label="Search projects by number, address or client"></div></div>' +
        '<div class="jt"><div class="jt-head"><span></span><span>Site</span><span>Status</span><span>Photos commented</span><span>Team</span><span data-when>' + (filter === 'archived' ? 'Archived' : 'Updated') + '</span><span></span></div>' +
          '<div class="jt-body"></div></div>' +
        '</section>' +
      '</main>' +
      (S.can('edit') ? '<a class="fab fab-new" href="#/jobs/new">' + UI.icon.plus + '<span>New project</span></a>' : '');

    const body = U.$('.jt-body');
    const render = (animate) => {
      const arch = filter === 'archived';
      const jobs = (arch ? archived : filter === 'all' ? all.concat(archived) : all).filter((j) => {
        if (filter === 'mine' && !mine(j)) return false;
        if (['on_site', 'field_done', 'in_review'].includes(filter) && (j.status === 'approved' ? 'in_review' : j.status) !== filter) return false;
        if (q) {
          const hay = [j.job_number, j.title, j.address, j.suburb, j.client_name].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      body.innerHTML = jobs.length ? jobs.map((j, i) => jobRow(S, j, i, animate, arch, !arch)).join('')
        : arch ? (archived.length ? UI.empty('art:pipes-a', 'No archived projects match', 'Try a different search.')
          : UI.empty('art:pipes-a', 'No archived projects', 'Projects come here when you finish and archive them. Their final report and photos stay in Dropbox.'))
        : !all.length && !archived.length ? UI.empty('art:pipes-a', 'No projects yet', 'Set one up with New project, here or on the iPad. A job sent from the iPad comes in with Open project: choose its zip in the Dropbox folder.',
          S.can('edit') ? '<button type="button" class="btn btn-blue" data-open-project>' + UI.icon.folder + 'Open project</button>' : '')
          : UI.empty('art:pipes-a', 'No projects here', q ? 'Try a different search.' : 'Nothing matches this filter yet.');
      UI.hydrate(body);
    };
    const setFilter = (f) => {
      filter = f; sessionStorage.setItem('lapis.jobsFilter', filter);
      U.$$('.ftabs button').forEach((x) => x.classList.toggle('on', x.getAttribute('data-f') === f));
      U.$$('.tally-item').forEach((x) => x.classList.toggle('on', x.getAttribute('data-f') === f && f !== 'all'));
      U.$('[data-when]').textContent = f === 'archived' ? 'Archived' : 'Updated'; // when it was archived, or last changed
      render(false);
    };
    render(true);
    U.$$('.tally-item').forEach((x) => x.classList.toggle('on', x.getAttribute('data-f') === filter && filter !== 'all'));
    UI.countUp(L.view);
    UI.hydrate(U.$('.needs') || document.createElement('div'));

    U.$('.ftabs').addEventListener('click', (e) => { const x = e.target.closest('[data-f]'); if (x) setFilter(x.getAttribute('data-f')); });
    body.addEventListener('click', (e) => { if (e.target.closest('[data-open-project]')) L.screens.openProject(); });
    U.$('.tally').addEventListener('click', (e) => {
      const t = e.target.closest('.tally-item'); if (!t) return;
      if (t.hasAttribute('data-go')) { location.hash = t.getAttribute('data-go'); return; }
      const f = t.getAttribute('data-f');
      setFilter(filter === f ? 'all' : f);
      U.$('.filters').scrollIntoView({ behavior: UI.still() ? 'auto' : 'smooth', block: 'start' });
    });
    // two search boxes (header row on desktop, above the tabs on phone and iPad); whichever is used, the other follows
    const boxes = U.$$('.search input', L.view);
    boxes.forEach((inp) => inp.addEventListener('input', (e) => {
      q = e.target.value.trim().toLowerCase();
      boxes.forEach((o) => { if (o !== e.target) o.value = e.target.value; });
      render(false);
    }));
  };

  // ---------- #/jobs/archived (older links, and the way back from an archived project): Projects, open at the Archived tab ----------
  L.screens.archived = function () {
    sessionStorage.setItem('lapis.jobsFilter', 'archived');
    location.replace('#/jobs');
  };

  // ---------- new job ----------
  const TEMPLATES = {
    house: { label: 'House (external and internal)', locs: [['External', 'Front elevation'], ['External', 'Rear elevation'], ['External', 'Left elevation'], ['External', 'Right elevation'], ['External', 'Driveway'], ['External', 'Front fence'], ['Ground floor', 'Entry'], ['Ground floor', 'Living room'], ['Ground floor', 'Kitchen'], ['Ground floor', 'Bathroom'], ['Ground floor', 'Laundry'], ['Level 1', 'Bedroom 1'], ['Level 1', 'Bedroom 2']] },
    unit: { label: 'Unit or apartment', locs: [['Common areas', 'Building entry'], ['Common areas', 'Lobby'], ['Unit', 'Entry'], ['Unit', 'Living room'], ['Unit', 'Kitchen'], ['Unit', 'Bathroom'], ['Unit', 'Bedroom 1'], ['Unit', 'Balcony']] },
    street: { label: 'Street (road assets)', locs: [['External', 'Street (general)'], ['External', 'Road surface'], ['External', 'Kerb and gutter, north side'], ['External', 'Kerb and gutter, south side'], ['External', 'Footpath, north side'], ['External', 'Footpath, south side'], ['External', 'Driveway crossovers'], ['External', 'Pits and lids']] },
    none: { label: 'Start empty', locs: [] },
  };
  L.screens.TEMPLATES = TEMPLATES;

  L.screens.newJob = function () {
    const S = L.store;
    if (!S.can('edit')) { location.replace('#/jobs'); return; }
    const team = S.team();
    const opt = (list, sel) => list.map((m) => '<option value="' + m.user_id + '"' + (m.user_id === sel ? ' selected' : '') + '>' + U.esc(m.profile.full_name) + '</option>').join('');
    const me = S.me();
    // four steps (on the iPad too); the progress is a survey laser fired from the instrument to each step's target
    const STEPS = [['job', 'Project'], ['site', 'Site'], ['plans', 'Plans'], ['locations', 'Locations']];
    const step = (body) => '<fieldset class="wiz-step" hidden>' + body + '</fieldset>';
    const pres = L.before.candidates(null); // pre-construction surveys on this device a post-construction survey can be linked to
    document.body.dataset.screen = 'newjob'; // desktop: the light blue page with moving contours, the steps and form on a white card
    L.view.innerHTML = CONTOURS + UI.topbar({ title: 'New project', back: '#/jobs', path: [['Projects', '#/jobs']] }) +
      '<main class="page wiz-page"><div class="wiz">' +
        '<div class="wiz-track" style="--at:0;--last:' + (STEPS.length - 1) + '">' +
          '<img class="wiz-inst" src="assets/art/survey-a.png" alt=""><span class="sc-dot wiz-emit"></span>' +
          '<div class="wiz-rail"><span class="wiz-line"></span><span class="wiz-beam"></span>' +
            '<ol class="wiz-stops">' + STEPS.map((s, i) => '<li class="wiz-stop" style="--i:' + i + '"><button type="button" data-step="' + i + '" aria-label="Step ' + (i + 1) + ', ' + s[1] + '">' +
              '<span class="dot"></span><span class="lbl">' + s[1] + '</span></button></li>').join('') + '</ol></div></div>' +
        '<form id="nj" class="wiz-body" novalidate>' +
          step('<div class="two"><label class="field"><span>Project number</span><input name="job_number" value="' + U.esc(S.nextJobNumber()) + '" required></label>' +
            '<label class="field"><span>Survey</span><select name="report_kind"><option value="pre_construction">Pre-construction</option><option value="post_construction">Post-construction</option></select></label></div>' +
            // post-construction: the earlier survey of the same property, whose photos become the before photos
            '<div class="wiz-pre" data-pre-field hidden>' + (pres.length
              ? '<label class="field"><span>Pre-construction survey</span><select name="pre_job"><option value="">Not linked</option>' +
                  pres.map((j) => '<option value="' + j.id + '">' + U.esc(L.before.label(j)) + '</option>').join('') + '</select></label>' +
                '<p class="small muted wiz-hint">Its address, client and locations fill in here, and its report photos come with the job as the before photos to match on site.</p>'
              : '<p class="small muted wiz-hint">No pre-construction survey with photos on this device to link. You can link one later on the Details tab.</p>') + '</div>' +
            '<label class="field"><span>Site address</span><input name="address" placeholder="e.g. 12 Sample Street" required></label>' +
            '<div class="two"><label class="field"><span>Suburb</span><input name="suburb"></label>' +
            '<div class="two" style="gap:8px"><label class="field"><span>State</span><input name="state" value="NSW"></label><label class="field"><span>Postcode</span><input name="postcode" inputmode="numeric"></label></div></div>' +
            '<div class="field"><span>Site</span><div class="smap-mount"></div></div>') +
          step('<label class="field"><span>Client</span><input name="client_name" list="clients" placeholder="Choose or type a client"><datalist id="clients">' +
              S.all('clients').map((c) => '<option value="' + U.esc(c.name) + '">').join('') + '</datalist></label>' +
            '<label class="field"><span>Property owner</span><input name="property_owner"></label>' +
            '<label class="field"><span>Survey type</span><select name="survey_type"><option>Condition Assessment (External + Internal)</option><option>Condition Assessment (External)</option><option>Condition Assessment (Internal)</option></select></label>' +
            '<label class="field"><span>Access</span><select name="access"><option>Private Property</option><option>Public areas only</option><option>Residential areas only</option></select></label>' +
            '<label class="field"><span>Construction works the survey is for</span><input name="works_description" placeholder="e.g. excavation for a new building at 14 Sample Street"></label>' +
            '<div class="two"><label class="field"><span>Date of inspection</span><input type="date" name="inspection_date" value="' + U.todayISO() + '"></label>' +
              '<label class="field"><span>Inspected by</span><select name="surveyor_id">' + opt(team.filter((m) => m.role !== 'viewer'), me.id) + '</select></label></div>') +
          step('<div class="field"><span>Site plans</span>' + L.plans.dropzone() + '</div><ul class="wiz-files"></ul>' +
            '<p class="small muted wiz-hint">Each page of a PDF becomes its own plan. On site, tap the plan to pin where each photo was taken.</p>') +
          step('<label class="field"><span>Starting locations</span><select name="template">' + Object.keys(TEMPLATES).map((k) => '<option value="' + k + '">' + TEMPLATES[k].label + '</option>').join('') + '</select></label>' +
            '<div class="wiz-locs"></div>') +
          '<div class="wiz-actions"><button type="button" class="btn btn-ghost" data-prev>Cancel</button><button class="btn btn-primary" data-next>Next</button></div>' +
        '</form></div></main>';

    const f = U.$('#nj');
    // the site box (js/map.js): once the address and suburb are in, it finds the site on a satellite map, lets you outline it,
    // and says how far it is from the office by road and how long the drive takes
    let siteInfo = {};
    const mountSite = (from) => L.siteMap.mount(U.$('.smap-mount', f), from, { editable: true, onChange: (x) => { siteInfo = x; } });
    let sm = mountSite({});
    const val = (n) => f.querySelector('[name="' + n + '"]').value;
    const findSite = () => sm.locate({ address: val('address'), suburb: val('suburb'), state: val('state'), postcode: val('postcode') });
    ['address', 'suburb', 'state', 'postcode'].forEach((n) => f.querySelector('[name="' + n + '"]').addEventListener('change', findSite));
    const track = U.$('.wiz-track'), steps = U.$$('.wiz-step', f), stops = U.$$('.wiz-stop', track);
    const prev = U.$('[data-prev]', f), next = U.$('[data-next]', f), last = STEPS.length - 1;
    let at = 0;
    let files = []; // site plans chosen on the Plans step; they're added once the job exists
    const go = (i, focus) => {
      at = i;
      track.style.setProperty('--at', i);
      stops.forEach((s, k) => {
        s.className = 'wiz-stop ' + (k < i ? 'done' : k === i ? 'now' : 'next');
        const b = s.querySelector('button'); b.disabled = k >= i; // only steps already done can be clicked to go back
        if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      steps.forEach((s, k) => { s.hidden = k !== i; });
      prev.textContent = i ? 'Back' : 'Cancel';
      next.textContent = i === last ? 'Create project' : STEPS[i][0] === 'plans' && !files.length ? 'Skip' : 'Next';
      if (focus) { const first = steps[i].querySelector('input, select'); if (first) first.focus({ preventScroll: true }); }
    };
    // a step is fine when its own fields are; if not, show that step and point at the first problem
    const valid = (k) => {
      const bad = [...steps[k].querySelectorAll('input, select')].find((x) => !x.checkValidity());
      if (!bad) return true;
      if (k !== at) go(k);
      bad.reportValidity();
      return false;
    };
    go(0);
    prev.onclick = () => { if (at) go(at - 1, true); else location.hash = '#/jobs'; };
    track.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b && !b.disabled) go(+b.getAttribute('data-step'), true); });

    // site plans: browse or drop PDF, JPG or PNG files; they're listed here and can be taken off again
    const fileList = U.$('.wiz-files', f);
    const size = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
    const showFiles = () => {
      fileList.innerHTML = files.map((x, k) => '<li>' + (/pdf$/i.test(x.type) || /\.pdf$/i.test(x.name) ? UI.icon.doc : UI.icon.image) +
        '<span class="grow">' + U.esc(x.name) + '</span><span class="small muted">' + size(x.size) + '</span>' +
        '<button type="button" class="icon-btn" data-unfile="' + k + '" aria-label="Take off ' + U.esc(x.name) + '">' + UI.icon.close + '</button></li>').join('');
      if (STEPS[at][0] === 'plans') next.textContent = files.length ? 'Next' : 'Skip';
    };
    L.plans.bindDrop(f, (list) => { files = files.concat(list); showFiles(); });
    fileList.addEventListener('click', (e) => { const b = e.target.closest('[data-unfile]'); if (b) { files.splice(+b.getAttribute('data-unfile'), 1); showFiles(); } });

    // post-construction, linked to a pre-construction survey: its site details fill in (only where nothing's been typed),
    // its site box comes across, and its locations become the starting locations
    const preField = U.$('[data-pre-field]', f), preSel = f.querySelector('[name="pre_job"]');
    const linkedPre = () => (f.report_kind.value === 'post_construction' && preSel && preSel.value ? S.get('jobs', preSel.value) : null);
    const SITE_KEYS = ['latitude', 'longitude', 'site_boundary', 'site_query', 'site_approx', 'travel_km', 'travel_min'];
    const applyPre = () => {
      const pre = linkedPre();
      let opt = f.template.querySelector('option[value="pre"]');
      if (!pre) { if (opt) { opt.remove(); if (!f.template.value) f.template.value = 'house'; } showLocs(); return; }
      ['address', 'suburb', 'state', 'postcode', 'client_name', 'property_owner', 'works_description'].forEach((k) => {
        const el = f.querySelector('[name="' + k + '"]');
        if (el && pre[k] && (!el.value.trim() || (k === 'state' && el.value === 'NSW'))) el.value = pre[k];
      });
      ['survey_type', 'access'].forEach((k) => { if (pre[k]) f[k].value = pre[k]; });
      if (pre.latitude != null) {
        siteInfo = {}; SITE_KEYS.forEach((k) => { if (pre[k] != null) siteInfo[k] = pre[k]; });
        sm.destroy(); sm = mountSite(Object.assign({}, siteInfo));
      }
      if (!opt) { opt = document.createElement('option'); opt.value = 'pre'; f.template.prepend(opt); }
      opt.textContent = 'Same as ' + pre.job_number + ' (' + U.plural(S.locations(pre.id).length, 'location') + ')';
      f.template.value = 'pre';
      showLocs();
    };
    f.report_kind.addEventListener('change', () => { preField.hidden = f.report_kind.value !== 'post_construction'; applyPre(); });
    if (preSel) preSel.addEventListener('change', applyPre);

    // starting locations: show what the chosen template adds
    const locBox = U.$('.wiz-locs', f);
    const showLocs = () => {
      const pre = f.template.value === 'pre' ? linkedPre() : null;
      const locs = pre ? S.locations(pre.id).map((l) => [l.area, l.name]) : (TEMPLATES[f.template.value] || TEMPLATES.none).locs;
      locBox.innerHTML = locs.length ? '<p class="small muted">' + U.plural(locs.length, 'location') + ' to start with. You can add more on site.</p>' +
        '<div class="wiz-loc-list">' + locs.map((l) => '<span>' + U.esc(l[1]) + '</span>').join('') + '</div>'
        : '<p class="small muted">No locations yet. Add them on site.</p>';
    };
    showLocs();
    f.template.addEventListener('change', () => {
      if (f.template.value === 'street') { f.access.value = 'Public areas only'; f.survey_type.value = 'Condition Assessment (External)'; }
      showLocs();
    });
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (at === 0) findSite(); // Enter in the address moves on; the site is still looked up (it's there when you come back)
      if (!valid(at)) return;
      if (at < last) { go(at + 1, true); return; } // Next (or Enter in a field) moves on until the last step
      for (let k = 0; k < last; k++) if (!valid(k)) return;
      next.disabled = true;
      const d = Object.fromEntries(new FormData(f).entries());
      const org = S.org();
      let client = S.all('clients').find((c) => c.name.toLowerCase() === String(d.client_name || '').trim().toLowerCase());
      if (!client && d.client_name.trim()) client = await S.save('clients', { org_id: org.id, name: d.client_name.trim() });
      const row = Object.assign({
        org_id: org.id, job_number: d.job_number.trim(), report_kind: d.report_kind,
        title: [d.address.trim(), d.suburb.trim()].filter(Boolean).join(', '),
        address: d.address.trim(), suburb: d.suburb.trim(), state: d.state.trim(), postcode: d.postcode.trim(),
        client_id: client ? client.id : null, client_name: client ? client.name : '', property_owner: d.property_owner.trim(),
        survey_type: d.survey_type, access: d.access, works_description: d.works_description.trim(),
        // the same person surveys, reviews and signs; whoever finishes the report has their name on it
        inspection_date: d.inspection_date || U.todayISO(), surveyor_id: d.surveyor_id, report_by_id: d.surveyor_id, approver_id: d.surveyor_id,
        template_id: (S.all('report_templates')[0] || {}).id, status: 'draft', ai_enabled: false, report_settings: { per_page: 4 },
        created_by: S.me().id,
      }, siteInfo); // the site's position, outline and drive from the office (siteInfo, from the site box)
      const job = await S.save('jobs', row);
      const locs = (TEMPLATES[d.template] || TEMPLATES.none).locs; // 'pre': the pre-construction survey's locations come with the link below
      for (let i = 0; i < locs.length; i++) await S.save('locations', { job_id: job.id, area: locs[i][0], name: locs[i][1], sort_order: i + 1 });
      const pre = d.report_kind === 'post_construction' && d.pre_job ? S.get('jobs', d.pre_job) : null;
      if (pre) {
        try { await L.before.link(job, pre, (t) => { next.textContent = t + '…'; }); }
        catch (err) { console.warn('Link', err); UI.toast('Couldn’t bring in the before photos. Link it again on the Details tab.'); }
      }
      let tab = '';
      if (files.length) {
        next.textContent = 'Adding plans…';
        const res = await L.plans.importFiles(job, files, (t) => UI.toast(t));
        if (res.added) tab = '/plans';
        UI.toast(res.failed.length ? 'Project ' + job.job_number + ' created, but couldn’t add ' + res.failed.join(', ')
          : 'Project ' + job.job_number + ' created with ' + U.plural(res.added, 'plan'));
      } else UI.toast('Project ' + job.job_number + ' created');
      location.hash = '#/job/' + job.id + tab;
    };
    return () => sm.destroy();
  };

  // ================= field mode (iPad and phone): My jobs =================
  // The jobs assigned to you, today's first, each with Take photos, Comment and Directions; then what's coming up, what you've
  // sent to the office, and other jobs on site. New project (top right) sets up a job here with the same steps as the computer.
  function fieldHome() {
    const S = L.store;
    const me = S.me();
    const today = U.todayISO();
    const all = S.jobs();
    const mineJ = (j) => [j.surveyor_id, j.report_by_id].includes(me.id);
    const active = (j) => ['draft', 'on_site'].includes(j.status);
    const byDate = (a, b) => String(a.inspection_date || '').localeCompare(String(b.inspection_date || ''));
    const mine = all.filter((j) => mineJ(j) && active(j)).sort(byDate);
    const now = mine.filter((j) => !j.inspection_date || j.inspection_date <= today);
    const later = mine.filter((j) => j.inspection_date && j.inspection_date > today);
    const sent = all.filter((j) => mineJ(j) && j.status === 'field_done').sort((a, b) => String(b.field_done_at || '').localeCompare(String(a.field_done_at || '')));
    const others = all.filter((j) => !mineJ(j) && active(j)).sort(byDate);
    const date = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
    let k = 0;

    const card = (j) => {
      const st = S.stats(j.id);
      const locs = S.locations(j.id), photos = S.photos(j.id);
      const shot = locs.filter((l) => photos.some((p) => p.location_id === l.id)).length;
      const cover = S.reportOrder(j.id)[0];
      const canEdit = S.canEditJob(j) && active(j);
      const when = j.inspection_date ? (j.inspection_date === today ? 'Today' : U.fmtDate(j.inspection_date)) : '';
      return '<article class="fcard anim-in" style="--i:' + Math.min(k++, 8) + '">' +
        '<a class="fcard-photo" href="#/job/' + j.id + '" aria-label="Open ' + U.esc(j.job_number) + '">' + (cover ? '<img data-photo-src="' + cover.id + '" data-variant="original" alt="">' : UI.artSheen(UI.artFor(j.id), 'fcard-art')) + '</a>' +
        '<div class="fcard-body">' +
          '<a class="fcard-link" href="#/job/' + j.id + '"><span class="fcard-no">' + U.esc(j.job_number) + ' · ' + KIND(j) + (when ? ' · ' + U.esc(when) : '') + '</span>' +
            '<span class="fcard-title">' + U.esc(j.title || j.address || 'Untitled project') + '</span>' +
            (j.client_name ? '<span class="fcard-sub">' + U.esc(j.client_name) + '</span>' : '') + '</a>' +
          '<div class="fcard-meta"><span class="jt-status s-' + U.esc(j.status) + '"><span class="dot dot-' + U.esc(j.status) + '"></span>' + UI.statusLabel(j.status) + '</span>' +
            (j.needs_setup ? '<span class="flag">Added on site</span>' : '') + '</div>' +
            // sent to the office: whether its zip has been shared yet
            (j.status === 'field_done' ? '<div class="fcard-up' + (j.shared_at ? '' : ' todo') + '">' + UI.icon.send + U.esc(L.screens.sharedText(j)) + '</div>' : '') +
          (locs.length ? '<div class="fcard-prog"><span class="bar' + (shot === locs.length && !st.todo ? ' done' : '') + '"><i style="width:' + Math.round((shot / locs.length) * 100) + '%"></i></span>' +
            '<small>' + shot + ' of ' + U.plural(locs.length, 'location') + ' · ' + (st.todo ? st.todo + ' to comment' : st.total ? 'all commented' : 'no photos yet') + '</small></div>' : '') +
          '<div class="fcard-acts">' +
            (canEdit ? '<a class="btn btn-primary" href="#/job/' + j.id + '/camera">' + UI.icon.camera + 'Take photos</a>'
              : j.status === 'field_done' && S.canEditJob(j) ? '<button type="button" class="btn ' + (j.shared_at ? 'btn-ghost' : 'btn-navy') + '" data-share="' + j.id + '">' + UI.icon.send + (j.shared_at ? 'Share again' : 'Share') + '</button>' +
                '<a class="btn btn-blue" href="#/job/' + j.id + '">Open</a>'
              : '<a class="btn btn-blue" href="#/job/' + j.id + '">Open</a>') +
            (canEdit && st.todo ? '<a class="btn btn-blue" href="#/job/' + j.id + '/review">' + UI.icon.review + 'Comment ' + st.todo + '</a>' : '') +
            '<a class="btn btn-ghost" href="' + UI.directions(j) + '" target="_blank" rel="noopener">' + UI.icon.pin + 'Directions</a>' +
          '</div></div></article>';
    };
    const section = (title, list, empty) => (list.length || empty ? '<section class="fsec"><h2 class="fsec-title">' + title + (list.length ? '<span class="n">' + list.length + '</span>' : '') + '</h2>' +
      (list.length ? '<div class="fcards">' + list.map(card).join('') + '</div>' : '<p class="fsec-empty">' + empty + '</p>') + '</section>' : '');

    document.body.dataset.screen = 'fhome';
    L.view.innerHTML =
      '<header class="mhead fhome-head"><div class="mhead-bar">' + UI.brand({ cls: 'mhead-brand' }) +
          '<span class="fhome-bar-acts">' + (S.can('edit') ? '<a class="fh-add" href="#/jobs/new">' + UI.icon.plus + '<span>New project</span></a>' : '') +
          '<a href="#/settings" aria-label="Settings">' + UI.avatar(me, 38) + '</a></span></div>' +
        '<div class="mhead-title"><h1>My jobs</h1><div>' + U.esc(date) + '</div></div>' + UI.scene('rail', 'mhead-scene') + '</header>' +
      '<main class="page fpage fhome">' +
        section('Today', now, 'Nothing for you today. Tap New project to set one up, or set it up on the computer.') +
        section('Coming up', later) +
        section('Sent to the office', sent) +
        section('Other jobs on site', others) +
      '</main>';
    UI.hydrate(L.view);
    // Share on a card sent to the office: the same sheet as the job's own Share button
    L.view.addEventListener('click', (e) => {
      const b = e.target.closest('[data-share]'); if (!b) return;
      const job = S.get('jobs', b.getAttribute('data-share'));
      if (job) L.screens.shareJob(job);
    });
  }

  // ---------- Open project: the zips the iPads shared (usually from the Dropbox folder), one or several at once ----------
  L.screens.openProject = function () {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.multiple = true; inp.accept = '.zip,application/zip,application/x-zip-compressed';
    inp.onchange = () => { const files = Array.from(inp.files || []); if (files.length) L.screens.openZips(files); };
    inp.click();
  };
  // the loading bar: the new-project wizard's survey instrument, its mint laser reaching across as the photos come in (.bar i: how far)
  const progress = (text) => '<div class="pdf-progress lz"><div class="lz-track" aria-hidden="true"><img class="lz-inst" src="assets/art/survey-a.png" alt="">' +
    '<span class="sc-dot lz-emit"></span><div class="lz-rail"><span class="lz-line"></span><span class="lz-end"></span><span class="bar"><i style="width:0%"></i></span></div></div>' +
    '<p class="small muted" data-msg>' + U.esc(text) + '</p></div>';
  // each zip's job data first (quick, without the photos), then bringIn says what each brings and brings them in
  L.screens.openZips = async function (files) {
    const s = UI.sheet({ title: files.length > 1 ? 'Opening ' + files.length + ' zips' : 'Opening ' + files[0].name, body: progress('Reading the zip…') });
    const bar = s.el.querySelector('.bar i'), msg = s.el.querySelector('[data-msg]');
    const sources = [], bad = [];
    let why = '';
    for (let i = 0; i < files.length; i++) {
      msg.textContent = 'Reading ' + files[i].name; bar.style.width = Math.round(((i + 1) / files.length) * 100) + '%';
      try { sources.push({ name: files[i].name, file: files[i], d: await L.send.peek(files[i]) }); } catch (e) { console.warn('Open project', e); bad.push(files[i].name); why = e.message; }
    }
    s.close();
    if (!sources.length) { UI.toast(files.length > 1 ? 'None of those is a Lapis project. Open the zips made by Send to office.' : why || 'Couldn’t open that file'); return; }
    await L.screens.bringIn(sources, null, bad);
  };

  // ---------- bringing in what the iPads shared: Open project, and Add more photos on a project's Photos tab ----------
  // Each zip goes to its project: the project's own zip shared again (just the photos not here yet come in), another person's copy
  // of a project here (the same project number: combined into it), or a project new here. Zips opened together are one project,
  // whatever their numbers: the one ticked gives the project's setup (a project here keeps its own unless another copy's is ticked),
  // and every zip's photos come in. Nothing else here is replaced. Unless it's simply one new project, or more of a project's own
  // photos, it first says what each zip brings; Keep separate opens the other copies as projects of their own.
  // sources: [{ name, d, file (a zip) or all (its files) }]; into: the project they go into (Add more photos); bad: zips left out.
  L.screens.bringIn = async function (sources, into, bad) {
    const SEND = L.send;
    let groups;
    try { groups = SEND.arrange(sources, into); } catch (e) { UI.toast(e.message); return; }
    const plain = into ? groups.every((g) => g.zips.every((z) => z.how === 'same')) : groups.every((g) => !g.job && g.zips.length === 1);
    let separate = false;
    if (!plain) {
      const ans = await summarySheet(sources, into, bad, groups);
      if (!ans) return;
      separate = ans.act === 'separate';
      groups = ans.groups; // with the ticked setups leading
    }
    const combining = groups.some((g) => g.zips.some((z) => z.how === 'combine'));
    const p = UI.sheet({ title: combining && !separate ? 'Combining' : 'Bringing it in', body: progress('Reading the zip…') });
    const bar = p.el.querySelector('.bar i'), msg = p.el.querySelector('[data-msg]');
    const out = new Map(); // what happened to each project: { job, opened, added, kept, people }
    const note = (job, opened, added, kept, who) => {
      let r = out.get(job.id);
      if (!r) out.set(job.id, r = { job, opened, added: 0, kept: 0, people: [] });
      r.added += added; r.kept += kept;
      if (added && !r.people.includes(who)) r.people.push(who);
    };
    const made = new Map(); // projects opened this time, by id (Keep separate: each person's copy is its own)
    // one bar for the lot: every photo brought in, across all the zips ("Photo 57 of 100", not two runs of 50). The total is what
    // each zip was worked out to bring, put right as each zip says how many it actually has.
    const expect = (z) => (z.sum ? z.sum.photos : (z.d.photos || []).length);
    const zipsN = groups.reduce((t, g) => t + g.zips.length, 0);
    let total = groups.reduce((t, g) => t + g.zips.reduce((u, z) => u + expect(z), 0), 0), done = 0, zi = 0;
    const show = (k) => {
      msg.textContent = 'Photo ' + Math.min(done + k, total) + ' of ' + total;
      bar.style.width = (total ? Math.round((Math.min(done + k, total) / total) * 100) : 100) + '%';
    };
    try {
      for (const g of groups) {
        let main = g.job;
        const base = new Set(g.job ? [g.job.id].concat(g.job.merged_ids || []) : [g.zips[0].d.job.id]); // the project's own copies
        // a project here, with another copy's zip ticked as the setup to use: it takes that zip's details first
        if (main && !separate && g.setup && g.setup.how === 'combine') {
          msg.textContent = 'Using the setup from ' + g.setup.who;
          await SEND.useSetup(main, g.setup.d);
        }
        for (const z of g.zips) {
          let seen = expect(z), count = 0;
          const step = (t, f, k, n) => {
            if (n == null) { msg.textContent = t; return; }
            if (n !== seen) { total += n - seen; seen = n; }
            count = k; show(k);
          };
          msg.textContent = zipsN > 1 ? 'Reading zip ' + ++zi + ' of ' + zipsN + '…' : 'Reading the zip…';
          const all = z.all || await L.zip.read(z.file);
          const zipName = z.name || null; // a zip's name (none for a folder), so Finish and archive can clear it from Dropbox
          const own = separate && !base.has(z.d.job.id); // Keep separate: another person's copy opens as a project of its own
          const to = own ? made.get(z.d.job.id) : main;
          if (!to) {
            // (the zip ticked as the setup, if it's an older share than this one: the project takes its details)
            const job = await SEND.create(all, zipName, step, !own && g.setup && g.setup !== z ? g.setup.d : null);
            made.set(job.id, job);
            if (!own) main = job;
            note(job, true, (z.d.photos || []).length, 0, z.who);
          } else {
            const r = await SEND.combine(to, all, zipName, step);
            note(to, false, r.added, r.kept, r.who);
          }
          total += count - seen; done += count; // (a zip that brought fewer than worked out: the total comes down)
        }
        // zips combined: if the setup used has no site on the map, the project keeps its own, or takes one from another copy
        if (main && !separate && !into && (g.setup || g.zips.length > 1)) {
          await SEND.fillSite(L.store.get('jobs', main.id) || main, [g.setup].concat(g.zips).filter(Boolean).map((z) => z.d.job));
        }
      }
    } catch (e) {
      console.warn('Bring in', e);
      p.close(); UI.toast('Couldn’t bring it in: ' + (e.message || e)); L.router.refresh();
      return;
    }
    p.close();
    const rs = [...out.values()];
    const and = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join(''));
    let text;
    if (rs.length === 1) {
      const r = rs[0], j = r.job.job_number;
      text = r.opened ? j + ' opened with ' + U.plural(L.store.photos(r.job.id).length, 'photo') + (r.people.length > 1 ? ' from ' + and(r.people) : '')
        : r.added ? U.plural(r.added, 'photo') + ' added to ' + j + (r.people.length ? ' from ' + and(r.people) : '') + (r.kept ? ', ' + r.kept + ' already here left as they were' : '')
        : 'Nothing new: ' + (r.kept === 1 ? 'that photo is' : 'all ' + r.kept + ' photos are') + ' already in ' + j;
    } else {
      const nums = [...new Set(rs.map((r) => r.job.job_number))], verb = rs.every((r) => r.opened) ? ' opened' : ' brought in';
      text = nums.length === 1 ? nums[0] + verb + ' as ' + rs.length + ' separate projects' : and(nums) + verb;
    }
    if (bad && bad.length) text += '. Left out ' + bad.join(', ') + ': not a Lapis project';
    UI.toast(text);
    const to = '#/job/' + rs[0].job.id;
    if (location.hash === to || location.hash.startsWith(to + '/')) L.router.refresh(); else location.hash = to;
  };

  // a zip's setup: the project's details it would open a new project with (only the ones that differ between the zips are shown)
  const SETUP = [
    ['Project', (j) => j.job_number],
    ['Address', (j) => [j.address, j.suburb, j.state, j.postcode].filter(Boolean).join(' ')],
    ['Client', (j) => j.client_name], ['Owner', (j) => j.property_owner],
    ['Survey', (j) => j.survey_type], ['Access', (j) => j.access],
    ['Inspection date', (j) => (j.inspection_date ? U.fmtDate(j.inspection_date) : '')],
    ['Inspected by', (j, d) => ((d.people || []).find((p) => p.id === j.surveyor_id) || {}).full_name],
    ['', (j) => (j.report_kind === 'post_construction' ? 'Post-construction' : 'Pre-construction')],
    ['Works', (j) => j.works_description], ['Notes', (j) => j.additional_notes],
    ['Site', (j) => (j.site_boundary ? 'outlined' : j.latitude != null ? 'on the map' : '')],
    ['Plans', (j, d) => (d.floor_plans || []).length || ''],
  ];
  const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const clip = (t) => (t.length > 42 ? t.slice(0, 40).trimEnd() + '…' : t);

  // What each zip brings, before anything changes. Zips opened together are one project: tick the setup to use, which is just the
  // project's details (for a project new here, or one here with another copy of it among the zips: its own zip keeps its setup as
  // it is here); every photo from every zip comes in either way (one that's in more than one zip, once), and it can't open until one
  // is ticked. A mint laser from each zip lands on the photos the project ends up with. Resolves to { act: 'combine' (or add /
  // open) or 'separate', groups (arranged for the ticked setups) }, or null (Cancel, or closed). into: Add more photos (no ticks,
  // and no Keep separate there).
  function summarySheet(sources, into, bad, first) {
    const SEND = L.send;
    return new Promise((resolve) => {
      let done = false, groups = first, drawn = false;
      const lead = new Set(); // the ticked zips
      // a tick: a project new here from more than one zip, or a project here with both its own zip and another copy's (a project
      // here with just its own zips, or just other copies, keeps its setup)
      const choose = (g) => !into && g.zips.length > 1 && (!g.job || (g.zips.some((z) => z.how === 'same') && g.zips.some((z) => z.how === 'combine')));
      const ticked = (g) => g.zips.some((z) => lead.has(z));
      const ready = () => groups.filter(choose).every(ticked);
      const combining = () => groups.some((g) => g.zips.some((z) => z.how === 'combine'));
      // a zip's setup; the project's own zip, for a project that's here: the project as it is here (ticking it keeps that)
      const mine = (z, g) => !!g.job && z.how === 'same';
      const jobOf = (z, g) => (mine(z, g) ? g.job : z.d.job);
      const dataOf = (z, g) => (mine(z, g) ? { people: [L.store.profile(g.job.surveyor_id)].filter(Boolean), floor_plans: L.store.all('floor_plans').filter((f) => f.job_id === g.job.id) } : z.d);
      const lc = (v) => norm(v).toLowerCase();
      const numbers = (g) => [...new Map(inOrder(g.zips).map((z) => [lc(jobOf(z, g).job_number), norm(jobOf(z, g).job_number)])).values()];
      const orList = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1] : a.join(''));
      // the project as it opens: the ticked setup's, or the project here (or the first zip's); null while there are project numbers to choose from
      const shown = (g) => (choose(g) && g.setup ? jobOf(g.setup, g) : choose(g) && numbers(g).length > 1 ? null : g.job || g.zips[0].d.job);
      // shown in the order they first came, whatever's ticked
      const at = new Map(); first.forEach((g, i) => g.zips.forEach((z, k) => at.set(z, i * 1000 + k)));
      const inOrder = (zs) => zs.slice().sort((a, b) => at.get(a) - at.get(b));
      const one = first.length === 1 ? first[0] : null;
      const n = first.reduce((t, g) => t + g.zips.length, 0);
      const title = one && choose(one) && numbers(one).length > 1 ? 'Open ' + n + ' zips as one project?'
        : one && one.job ? (combining() ? 'Combine into ' : 'Add to ') + one.job.job_number + '?' : one ? 'Open ' + one.number + '?' : 'Open ' + n + ' zips?';
      // zips of two projects that are both here already stay apart (Open project can't join two projects here)
      const here = groups.filter((g) => g.job);
      const apart = !into && sources.length > 1 && here.length > 1
        ? '<div class="notice warn cmb-apart">' + UI.icon.info + '<div>' + U.esc(orList(here.map((g) => g.job.job_number)).replace(/ or ([^,]*)$/, ' and $1')) +
          ' are already on this computer as separate projects, so each zip goes to its own. To make them one project, delete all but one of them, then open the zips again.</div></div>' : '';
      const names = (a) => (a.length <= 3 ? a.join(', ') : a.slice(0, 2).join(', ') + ' and ' + (a.length - 2) + ' more');
      const counts = (d) => U.plural((d.photos || []).length, 'photo') + ' in ' + U.plural((d.locations || []).length, 'location');
      const what = (z) => {
        const s = z.sum;
        if (z.how === 'new') return counts(z.d);
        if (!s.photos) return 'Nothing new · ' + (s.kept === 1 ? 'its photo is' : 'all ' + s.kept + ' photos are') + ' already here';
        return U.plural(s.photos, z.how === 'same' ? 'new photo' : 'photo') + (s.kept ? ' · ' + s.kept + ' already here' : '') +
          (s.joined.length ? ' · ' + names(s.joined) + ' joined' : '') + (s.added.length ? ' · ' + names(s.added) + ' new' : '');
      };
      // the project, on a blue strip over its zips (hint: what to do, under it)
      const head = (g, hint) => {
        const j = shown(g);
        return '<div class="cmb-head"><div class="cmb-headrow"><b>' + U.esc(j ? j.job_number : orList(numbers(g))) + '</b><span class="grow">' + U.esc(j ? j.title || [j.address, j.suburb].filter(Boolean).join(', ') : '') + '</span>' +
          '<span class="cmb-where">' + (g.job ? (g.job.archived_at ? 'Archived here' : 'On this computer') : 'New here') + '</span></div>' +
          (hint ? '<p class="cmb-hint">' + U.esc(hint) + '</p>' : '') + '</div>';
      };
      const warn = (t) => '<div class="cmb-warn">' + UI.icon.info + '<span>' + U.esc(t) + '</span></div>';
      // a zip to tick: who shared it and when, its photos (they all come in, whichever's ticked), and its setup where they differ
      const tickRow = (z, g, diff) => {
        const on = lead.has(z);
        const at = z.d.exported_at && new Date(z.d.exported_at);
        const when = at ? at.toLocaleDateString('en-AU', at.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }) +
          ', ' + at.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }) : '';
        const text = (when ? 'Shared ' + when + ' · ' : '') + counts(z.d);
        const setup = diff.map(([label, f]) => { const v = clip(norm(f(jobOf(z, g), dataOf(z, g)))) || 'none'; return label ? label + ': ' + v : v; })
          .filter((t) => t !== 'Inspected by: ' + z.who); // (it's who shared it, the name above)
        const keep = mine(z, g); // the project here: ticking it keeps its setup as it is
        return '<button type="button" class="list-item cmb-row' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-lead="' + sources.indexOf(z) + '">' +
          '<span class="cmb-tick">' + UI.icon.check + '</span><span class="grow">' +
          '<span class="cmb-name"><span class="title">' + U.esc(z.who) + (keep ? ' <span class="cmb-here">On this computer</span>' : '') + '</span>' +
          '<span class="cmb-use">' + (keep ? (on ? 'Keeping this setup' : 'Keep this setup') : on ? 'Using this setup' : 'Use this setup') + '</span></span>' +
          '<span class="meta">' + U.esc(text) + '</span>' +
          (setup.length ? '<span class="meta cmb-setup">' + U.esc(setup.join(' · ')) + '</span>' : '') +
          '</span></button>';
      };
      const plainRow = (z) => '<div class="list-item"><span class="grow"><span class="title">' + U.esc(z.who) + '</span><div class="meta">' + U.esc(what(z)) + '</div>' +
        z.sum.warn.map(warn).join('') + '</span></div>';
      const section = (g) => {
        const arch = g.job && g.job.archived_at && g.zips.some((z) => z.sum.photos) ? warn('It’s archived. New photos bring it back to Projects' + (g.job.status === 'issued' ? ' for review.' : '.')) : '';
        const lasers = !into && g.zips.length > 1 ? funnel(g) : '';
        if (!choose(g)) return '<section class="cmb-group">' + head(g) + '<div class="list">' + inOrder(g.zips).map(plainRow).join('') + '</div>' + arch + lasers + '</section>';
        const diff = SETUP.filter(([, f]) => new Set(g.zips.map((z) => norm(f(jobOf(z, g), dataOf(z, g))))).size > 1);
        const same = diff.length ? '.' : g.zips.length === 2 ? ', and both are the same.' : ', and they’re all the same.';
        // (waiting: until one's ticked, the boxes pulse)
        return '<section class="cmb-group">' + head(g, 'Tick the setup to use. It’s just for the project’s details' + same) +
          '<div class="list cmb-picks' + (ticked(g) ? '' : ' waiting') + '" role="radiogroup" aria-label="The setup to use">' + inOrder(g.zips).map((z) => tickRow(z, g, diff)).join('') + '</div>' +
          arch + lasers + '</section>';
      };
      // What the project gets, drawn as the new-project wizard's laser: a mint beam from each zip (left to right as the zips are
      // listed, each with its photos) lands on the photos the project ends up with: every photo from every zip, one that's in more
      // than one zip once (as last shared), with those already in it for a project that's here. It fires when the sheet opens;
      // ticking a setup draws it again without the firing (drawn).
      const funnel = (g) => {
        const zs = inOrder(g.zips), N = zs.length, W = 400, H = 64, mid = W / 2;
        const all = new Set(), twice = new Set();
        zs.forEach((z) => (z.d.photos || []).forEach((p) => (all.has(p.id) ? twice.add(p.id) : all.add(p.id))));
        const here = g.job ? L.store.photos(g.job.id).length : 0, fresh = zs.reduce((t, z) => t + z.sum.photos, 0), n = here + fresh;
        const k = twice.size, u = all.size, both = N === 2;
        const sub = g.job ? (fresh ? U.plural(fresh, 'new photo') + (here ? ', with the ' + here + ' already here.' : '.') : 'Nothing new: ' + (here === 1 ? 'it’s' : 'they’re all') + ' already here.')
          : !k ? 'Every photo from ' + (both ? 'both zips' : 'the ' + N + ' zips') + '.'
          : k === u && both ? 'Both zips have the same ' + U.plural(u, 'photo') + ', so each comes in once.'
          : k + (k === 1 ? ' is' : ' are') + ' in ' + (both ? 'both zips' : 'more than one zip') + ', so ' + (k === 1 ? 'it comes' : 'they come') + ' in once.';
        // a beam's label: the person and the project number (each when they differ), the time it was shared (when the same person
        // shared the same project more than once), and its photos
        const who = zs.map((z) => z.who), num = zs.map((z) => lc(z.d.job.job_number));
        const when = (x) => new Date(x).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
        const label = (z, i) => {
          const pre = [new Set(who).size > 1 ? z.who.split(/\s+/)[0] : '', new Set(num).size > 1 ? norm(z.d.job.job_number) : '',
            zs.filter((y, j) => who[j] === who[i] && num[j] === num[i]).length > 1 && z.d.exported_at ? when(z.d.exported_at) : ''].filter(Boolean).join(' ');
          return (pre ? pre + ' · ' : '') + (z.d.photos || []).length;
        };
        const xs = zs.map((z, i) => (N === 1 ? mid : W * (0.2 + (0.6 * i) / (N - 1))));
        const beam = (x, i) => {
          const d = 'M' + x + ' 3C' + x + ' ' + H * 0.55 + ' ' + mid + ' ' + H * 0.4 + ' ' + mid + ' ' + H;
          return '<path class="cmb-beam" pathLength="1" d="' + d + '" style="--k:' + i + '"/><path class="cmb-pulse" pathLength="1" d="' + d + '" style="--k:' + i + '"/>' +
            '<circle class="cmb-dot" cx="' + x + '" cy="3" r="3.5" style="--k:' + i + '"/>';
        };
        return '<div class="cmb-funnel' + (drawn ? ' still' : '') + '">' +
          '<div class="cmb-tops">' + zs.map((z, i) => '<span class="cmb-top" style="left:' + (xs[i] / W) * 100 + '%;--k:' + i + '">' + U.esc(label(z, i)) + '</span>').join('') + '</div>' +
          '<svg class="cmb-beams" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + xs.map(beam).join('') + '</svg>' +
          '<div class="cmb-sum"><b data-n="' + n + '">' + n + '</b><span>' + (g.job ? (n === 1 ? 'photo in the project' : 'photos in the project') : n === 1 ? 'photo comes in' : 'photos come in') + '</span></div>' +
          '<p class="small muted cmb-sub">' + U.esc(sub) + '</p></div>';
      };
      const html = () => {
        const order = groups.slice().sort((a, b) => Math.min(...a.zips.map((z) => at.get(z))) - Math.min(...b.zips.map((z) => at.get(z))));
        return apart + (combining() ? '<p class="muted cmb-intro">Locations with the same name become one, and photos with the same comment are one item. The photo and item numbers run again from 1 for the whole project.</p>' : '') +
          order.map(section).join('') +
          (bad && bad.length ? '<p class="small muted cmb-bad">Left out, not a Lapis project: ' + U.esc(bad.join(', ')) + '</p>' : '') +
          '<div class="row cmb-acts">' + (combining() && !into ? '<button type="button" class="btn btn-ghost" data-sep>Keep separate</button>' : '<button type="button" class="btn btn-ghost" data-no>Cancel</button>') +
            '<button type="button" class="btn btn-primary" data-yes' + (ready() ? '' : ' disabled') + '>' + (combining() ? 'Combine' : groups.some((g) => !g.job) ? 'Open' : 'Add photos') + '</button></div>';
      };
      const s = UI.sheet({ title, body: html(), onClose: () => { if (!done) resolve(null); } });
      drawn = true;
      // the total counts up as the beams land (from when it pops in)
      if (!UI.still()) s.el.querySelectorAll('.cmb-sum').forEach((sum) => {
        const b = sum.querySelector('b'), n = +b.getAttribute('data-n');
        let going = false;
        sum.addEventListener('animationstart', (e) => {
          if (e.animationName !== 'cmb-pop' || going) return;
          going = true;
          const t0 = performance.now();
          const step = (t) => { const f = Math.min(1, Math.max(0, (t - t0) / 800)); b.textContent = Math.round(n * (1 - Math.pow(1 - f, 3))); if (f < 1 && b.isConnected) requestAnimationFrame(step); };
          b.textContent = '0'; requestAnimationFrame(step);
        });
      });
      const pick = (act) => { done = true; s.close(); resolve(act ? { act, groups } : null); };
      s.el.addEventListener('click', (e) => {
        const row = e.target.closest('[data-lead]');
        if (row) { // tick it: the project takes its details
          const z = sources[+row.getAttribute('data-lead')];
          groups.find((g) => g.zips.includes(z)).zips.forEach((y) => lead.delete(y));
          lead.add(z);
          groups = SEND.arrange(sources, into, lead);
          const box = s.el.parentElement, top = box.scrollTop;
          s.el.innerHTML = html(); box.scrollTop = top;
          const again = s.el.querySelector('[data-lead="' + sources.indexOf(z) + '"]'); if (again) again.focus();
          return;
        }
        if (e.target.closest('[data-yes]')) { if (ready()) pick('combine'); return; }
        if (e.target.closest('[data-sep]')) return pick('separate');
        if (e.target.closest('[data-no]')) pick(null);
      });
    });
  }
})(window.Lapis);
