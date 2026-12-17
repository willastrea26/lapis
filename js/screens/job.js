/* Lapis: a job (photos, locations, site particulars, report) and its sign-off flow */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const TABS = [['photos', 'Photos'], ['plans', 'Plans'], ['map', 'Map'], ['locations', 'Locations'], ['details', 'Details'], ['report', 'Report']];

  // The job's life: set up (desktop or iPad) → on site (iPad) → Send to office (the iPad makes the draft report and shares the
  // job as one zip, usually into Dropbox) → the computer opens the zip and reviews it → Finish and archive (the final report and
  // photos are saved into the Dropbox folder chosen on the computer, in place of the draft).
  // flowParts gives where the job stands and the next step's buttons (on desktop they sit in the header row).
  function flowParts(job) {
    const S = L.store;
    const st = S.stats(job.id);
    const edit = S.can('edit');
    let text = '', btn = '';
    if (job.status === 'draft') { text = '<b>Ready for site.</b> Start when you arrive.'; if (edit) btn = '<button class="btn btn-primary btn-sm" data-flow="on_site">Start survey</button>'; }
    if (job.status === 'on_site') {
      text = '<b>On site.</b> ' + st.done + ' of ' + st.total + ' photos commented.';
      // on the iPad the job goes to the office when the fieldwork is done; on the computer it goes straight to review
      if (edit) btn = UI.field() ? '<button class="btn btn-navy btn-sm" data-flow="field_done">' + UI.icon.send + 'Send to office</button>'
        : '<button class="btn btn-blue btn-sm" data-flow="in_review">' + UI.icon.review + 'Start review</button>';
    }
    if (job.status === 'field_done') {
      text = UI.field() ? '<b>Sent to office' + (job.field_done_at ? ' ' + U.fmtDate(job.field_done_at) : '') + '.</b> ' + sharedText(job)
        : '<b>Back from site.</b> Check the photos, comments and report, then finish it.';
      if (edit) btn = UI.field() ? '<button class="btn btn-navy btn-sm" data-flow="share">' + UI.icon.send + (job.shared_at ? 'Share again' : 'Share') + '</button>' +
          '<button class="btn btn-ghost btn-sm" data-flow="reopen">Reopen for photos</button>'
        : '<button class="btn btn-blue btn-sm" data-flow="in_review">' + UI.icon.review + 'Start review</button>';
    }
    if (job.status === 'in_review' || job.status === 'approved') {
      text = '<b>In review.</b> Check the photos, comments and report, then finish it.';
      if (edit && !UI.field()) btn = '<button class="btn btn-primary btn-sm" data-flow="finish">' + UI.icon.check + 'Finish and archive</button>';
    }
    if (job.status === 'issued') {
      text = '<b>Finished' + (job.report_date ? ' ' + U.fmtDate(job.report_date) : '') + '.</b> ' + (job.saved_to ? 'Saved in ' + U.esc(job.saved_to) + '.' : 'Not saved to Dropbox yet.');
      btn = '<button class="btn btn-primary btn-sm" data-flow="final">' + UI.icon.download + 'Final report</button>';
    }
    return { text, btn };
  }
  function flowBar(job) {
    const f = flowParts(job);
    return '<div class="flow"><div class="flow-text">' + f.text + '</div>' + f.btn + '</div>';
  }
  // whether the iPad's zip has been shared (to Dropbox, usually)
  const sharedText = (job) => !job.shared_at ? 'Not shared yet. Tap Share and save it to Dropbox.'
    : job.shared_how === 'downloaded' ? 'Saved to this device ' + U.fmtDate(job.shared_at) + '. Move it into Dropbox from Files.' : 'Shared ' + U.fmtDate(job.shared_at) + '.';
  L.screens.sharedText = sharedText;

  // where the job is in its life
  const STAGES = [['draft', 'Set up'], ['on_site', 'On site'], ['field_done', 'Sent to office'], ['in_review', 'In review'], ['issued', 'Archived']];
  function stages(job) {
    const at = STAGES.findIndex((s) => s[0] === (job.status === 'approved' ? 'in_review' : job.status));
    return '<ol class="stages" aria-label="Progress">' + STAGES.map((s, i) => '<li class="' + (i < at ? 'done' : i === at ? 'now' : 'next') + '"' + (i === at ? ' aria-current="step"' : '') + '>' +
      '<span class="st-dot">' + (i < at ? UI.icon.check : '') + '</span><span class="st-label">' + s[1] + '</span></li>').join('') + '</ol>';
  }

  async function advance(job, to) {
    const S = L.store;
    const st = S.stats(job.id);
    if (to === 'field_done') return sendToOffice(job);
    if (to === 'share') { await shareSheet(job); return false; }
    if (to === 'finish') return finishJob(job);
    if (to === 'final') { await finalSheet(job); return false; }
    if (to === 'reopen') { job.status = 'on_site'; await S.save('jobs', job); UI.toast('Reopened. Send it to the office again when you’re done.'); return true; }
    if (to === 'in_review' && job.needs_setup) { UI.toast('Finish the setup first (Details tab)'); location.hash = '#/job/' + job.id + '/details'; return false; }
    if (to === 'in_review' && job.status === 'on_site' && st.todo > 0) {
      const ok = await UI.confirm('Start the review?', st.todo + ' photo' + (st.todo === 1 ? ' has' : 's have') + ' no comment yet.', 'Start review');
      if (!ok) return false;
    }
    job.status = to; await S.save('jobs', job);
    UI.toast(UI.statusLabel(to));
    return true;
  }

  // make the report as a PDF on this device, showing how far along it is
  async function makePdf(job, title) {
    const s = UI.sheet({ title, body: '<div class="pdf-progress"><span class="bar"><i style="width:0%"></i></span><p class="small muted" data-msg>Getting the pages ready…</p></div>' });
    const bar = s.el.querySelector('.bar i'), msg = s.el.querySelector('[data-msg]');
    try {
      const blob = await L.pdf.make(job.id, (n, of) => { bar.style.width = Math.round((n / of) * 100) + '%'; msg.textContent = 'Page ' + n + ' of ' + of; });
      s.close();
      return blob;
    } catch (e) {
      console.warn('PDF', e);
      s.close(); UI.toast(e.message || 'Couldn’t make the report');
      return null;
    }
  }
  const draftKey = (job) => job.id + '-draft.pdf'; // the iPad keeps its draft report, so it can be shared again without making it again

  // a sheet of choices, one button each, with a progress line while the files are got ready
  function choiceSheet(title, intro) {
    const s = UI.sheet({ title, body: (intro ? '<p class="muted" style="margin:0 0 14px">' + intro + '</p>' : '') +
      '<div class="pdf-progress" data-prep><span class="bar"><i style="width:0%"></i></span><p class="small muted" data-msg>Getting the files ready…</p></div>' +
      '<div class="list share-list" data-opts hidden></div>' });
    const bar = s.el.querySelector('.bar i'), msg = s.el.querySelector('[data-msg]');
    return {
      s,
      step: (text, frac) => { msg.textContent = text; if (frac != null) bar.style.width = Math.round(frac * 100) + '%'; },
      show: (opts) => {
        s.el.querySelector('[data-prep]').hidden = true;
        const box = s.el.querySelector('[data-opts]');
        box.hidden = false;
        box.innerHTML = opts.map((o, i) => '<button type="button" class="list-item share-opt' + (o.main ? ' main' : '') + '" data-opt="' + i + '">' + o.icon +
          '<span class="grow"><span class="title">' + U.esc(o.title) + '</span><div class="meta">' + U.esc(o.meta) + '</div></span>' + UI.icon.chevron + '</button>').join('');
        box.onclick = async (e) => { const b = e.target.closest('[data-opt]'); if (b) { b.disabled = true; try { await opts[+b.getAttribute('data-opt')].run(); } finally { b.disabled = false; } } };
      },
    };
  }
  const shareWord = (file) => (L.send.canShare(file) ? 'Share' : 'Save');
  async function afterShare(how, what) {
    if (how === 'downloaded') UI.toast(what + ' saved to this device (Downloads). Move it into Dropbox from there.');
    if (how === 'shared') UI.toast(what + ' shared');
    return how;
  }

  // the iPad's share step: everything in one zip (for Dropbox), or the draft report on its own (to email)
  async function shareSheet(job, pdf) {
    const S = L.store, SEND = L.send;
    const c = choiceSheet('Send ' + job.job_number + ' to the office', 'Share <b>Everything</b> and save it to Dropbox. The office opens it in Lapis to review.');
    try {
      pdf = pdf || await S.getFile('reports', draftKey(job));
      if (!pdf) { c.s.close(); pdf = await makePdf(job, 'Making the draft report'); if (!pdf) return; await S.putFile('reports', draftKey(job), pdf); return shareSheet(job, pdf); }
      const zip = await SEND.pack(job, pdf, c.step);
      const report = new File([pdf], SEND.reportName(job, false), { type: 'application/pdf' });
      const n = SEND.photoFiles(job).length;
      c.show([
        { main: true, icon: UI.icon.send, title: shareWord(zip) + ' everything (zip)', meta: 'Draft report, ' + U.plural(n, 'photo') + ' and the job data, ' + SEND.size(zip.size) + '. Save it to Dropbox.',
          run: async () => { const how = await afterShare(await SEND.share(zip, zip.name), 'Zip'); if (how !== 'cancelled') { job.shared_at = U.nowISO(); job.shared_how = how; await S.saveQuiet('jobs', job); c.s.close(); L.router.refresh(); } } },
        { icon: UI.icon.doc, title: shareWord(report) + ' report (PDF)', meta: 'Just the draft report, ' + SEND.size(report.size) + '. Small enough to email.',
          run: async () => { await afterShare(await SEND.share(report, report.name), 'Report'); } },
      ]);
    } catch (e) {
      console.warn('Pack', e);
      c.s.close(); UI.toast('Couldn’t get the files ready: ' + (e.message || e));
    }
  }

  // the iPad's last step on a job: check nothing's been missed, make the draft report, then share it all
  async function sendToOffice(job) {
    const S = L.store;
    const st = S.stats(job.id);
    const photos = S.photos(job.id);
    if (!photos.length) { UI.toast('Take the photos before sending it to the office'); return false; }
    const empty = S.locations(job.id).filter((l) => !photos.some((p) => p.location_id === l.id));
    const open = [];
    if (empty.length) open.push(U.plural(empty.length, 'location') + ' with no photos (' + empty.slice(0, 3).map((l) => l.name).join(', ') + (empty.length > 3 ? ' …' : '') + ')');
    if (st.todo) open.push(U.plural(st.todo, 'photo') + ' with no comment');
    if (open.length && !(await UI.confirm('Send to the office?', 'Still open: ' + open.join(' and ') + '. Send it anyway, or go back and finish.', 'Send anyway'))) return false;
    const pdf = await makePdf(job, 'Making the draft report');
    if (!pdf) return false;
    await S.putFile('reports', draftKey(job), pdf);
    job.status = 'field_done'; job.field_done_at = U.nowISO(); job.field_done_by = S.me().id; job.shared_at = null; job.shared_how = null;
    await S.save('jobs', job);
    await L.router.refresh(); // redraw as Sent to office first: a redraw closes any open sheet, and the share sheet should stay
    await shareSheet(job, pdf);
    return false;
  }
  L.screens.sendToOffice = sendToOffice;
  L.screens.shareJob = (job) => shareSheet(job);

  // the computer's last step: the final report (with the reviewer's name on it), saved with the photos into the Dropbox folder
  // chosen here, in place of the draft; the job moves to Archived
  async function finishJob(job) {
    const S = L.store;
    if (job.needs_setup) { UI.toast('Finish the setup first (Details tab)'); location.hash = '#/job/' + job.id + '/details'; return false; }
    const st = S.stats(job.id);
    const ok = await UI.confirm('Finish and archive ' + job.job_number + '?',
      'Lapis makes the final report with your name on it, then you choose the Dropbox folder to save it in with the photos, in place of the draft. The project moves to Archived.' +
      (st.todo ? ' ' + U.plural(st.todo, 'photo') + ' still ' + (st.todo === 1 ? 'has' : 'have') + ' no comment.' : ''), 'Finish and archive');
    if (!ok) return false;
    const me = S.me();
    const before = { status: job.status, report_date: job.report_date, approver_id: job.approver_id, approved_at: job.approved_at };
    Object.assign(job, { status: 'issued', report_date: U.todayISO(), approver_id: me.id, approved_at: U.nowISO(), report_by_id: job.report_by_id || me.id });
    await S.save('jobs', job);
    const pdf = await makePdf(job, 'Making the final report');
    if (!pdf) { Object.assign(job, before); await S.save('jobs', job); return true; }
    const reps = S.reports(job.id), last = reps[reps.length - 1];
    const rev = last ? String.fromCharCode(last.revision.charCodeAt(0) + 1) : 'A';
    if (last && last.status === 'issued') { last.status = 'superseded'; await S.save('reports', last); }
    await S.save('reports', { job_id: job.id, revision: rev, description: rev === 'A' ? 'Initial issue' : 'Revised issue', status: 'issued',
      settings: Object.assign({}, job.report_settings), prepared_by: job.report_by_id, approved_by: me.id, approved_at: job.approved_at, issued_by: me.id, issued_at: U.nowISO() });
    await S.putFile('reports', job.id + '.pdf', pdf); // kept on this computer, so it can be saved or sent again any time
    job.archived_at = U.nowISO(); job.archived_by = me.id; job.saved_to = null;
    await S.save('jobs', job);
    await L.router.refresh(); // redraw as Archived first: a redraw closes any open sheet, and this one should stay
    await finalSheet(job, pdf, true);
    return false;
  }

  // a finished job's report: saved into Dropbox (with the photos), shared to email, or downloaded
  async function finalSheet(job, pdf, justFinished) {
    const S = L.store, SEND = L.send;
    pdf = pdf || await S.getFile('reports', job.id + '.pdf');
    if (!pdf) { UI.toast('The final report isn’t on this device. Get it from the project’s Dropbox folder.'); return; }
    const c = choiceSheet(justFinished ? job.job_number + ' is finished' : 'Final report', !justFinished ? '' : SEND.canSaveToFolder() ? 'Save it into the project’s Dropbox folder, with the photos.' : 'This browser can’t save into a folder. Download the report and put it in the project’s Dropbox folder, or use Chrome or Edge to save it there with the photos.');
    const report = new File([pdf], SEND.reportName(job, true), { type: 'application/pdf' });
    const opts = [];
    if (SEND.canSaveToFolder()) opts.push({ main: true, icon: UI.icon.folder, title: 'Save to Dropbox folder',
      meta: 'Choose the folder (in Dropbox on this computer). Lapis puts “' + SEND.folderName(job) + '” there with the final report and its Photos folder.',
      run: async () => {
        let parent;
        try { parent = await SEND.pickFolder(); } catch (e) { UI.toast('Couldn’t open that folder'); return; }
        if (!parent) return;
        const p = UI.sheet({ title: 'Saving to Dropbox', body: '<div class="pdf-progress"><span class="bar"><i style="width:0%"></i></span><p class="small muted" data-msg>Saving the report…</p></div>' });
        const bar = p.el.querySelector('.bar i'), msg = p.el.querySelector('[data-msg]');
        try {
          job.saved_to = await SEND.writeFolder(parent, job, pdf, (t, f) => { msg.textContent = t; bar.style.width = Math.round(f * 100) + '%'; });
          job.saved_at = U.nowISO();
          await S.saveQuiet('jobs', job);
          p.close(); c.s.close();
          UI.toast('Saved in ' + job.saved_to);
          L.router.refresh();
        } catch (e) {
          console.warn('Save', e); p.close();
          UI.toast(e && e.name === 'NotAllowedError' ? 'Lapis wasn’t allowed to save there. Try again and choose Allow.' : 'Couldn’t save it there: ' + (e.message || e));
        }
      } });
    opts.push({ icon: UI.icon.send, title: shareWord(report) + ' report (PDF)', meta: 'To email it to the client, ' + SEND.size(report.size) + '.',
      run: async () => { await afterShare(await SEND.share(report, report.name), 'Report'); } });
    opts.push({ icon: UI.icon.download, title: 'Download report (PDF)', meta: 'A copy on this ' + (UI.field() ? 'device' : 'computer') + '.',
      run: async () => { SEND.download(report, report.name); } });
    c.show(opts);
  }

  L.screens.job = function (jobId, tab) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    if (UI.field()) return fieldJob(job, tab); // iPad and phone: the job as fieldwork (below)
    tab = tab || 'photos';
    const canEdit = S.canEditJob(job);
    const cover = S.reportOrder(job.id)[0]; // the first photo in the report, usually the front of the property

    const kind = job.report_kind === 'post_construction' ? 'Post-construction' : 'Pre-construction';
    const next = flowParts(job).btn;
    const tabLinks = (cls) => '<nav class="' + cls + '" aria-label="Project sections">' +
      TABS.map((t) => '<a href="#/job/' + job.id + '/' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '>' + t[1] + '</a>').join('') + '</nav>';
    // making the report starts with choosing its photos; people who can't edit go straight to the preview
    const makeRep = S.canEditJob(job);
    const preview = (cls) => '<a class="' + cls + '" href="#/job/' + job.id + (makeRep ? '/report/photos' : '/report/preview') + '" aria-label="' + (makeRep ? 'Make report' : 'Preview report') + '">' + UI.icon.doc + '<span class="tb-label">' + (makeRep ? 'Make report' : 'Preview report') + '</span></a>';
    // Desktop: one compact header. The title row has the front photo, the address, the job number and both actions;
    // the slim strip under it (.jhead) has the client, the progress line and where things stand.
    // Phone and iPad portrait: the back-arrow bar with the job number, then the photo and address as before.
    // Desktop: the same light blue page and moving contours as Projects, with the strip and each tab's content on white cards.
    document.body.dataset.screen = 'job';
    L.view.innerHTML = '<div class="bg-contours" aria-hidden="true"><i></i><i></i><i></i></div>' + UI.topbar({
      title: job.job_number, deskTitle: job.title || job.address || job.job_number,
      sub: kind + ' · ' + UI.statusLabel(job.status), deskSub: job.job_number, // the survey kind leads the strip below on desktop
      back: UI.home(job)[1], path: [UI.home(job)],
      lead: cover ? '<img data-photo-src="' + cover.id + '" alt="">' : '',
      // wide screens: the section tabs sit on this row, like SiteCam, and the buttons move to the strip below (.jhead-actions)
      actions: tabLinks('tabs-bar') + '<span class="tb-acts">' + preview('icon-btn tb-btn') + (next ? '<span class="tb-flow">' + next + '</span>' : '') + '</span>',
    }) +
      '<section class="jhead">' +
        '<div class="jhead-photo' + (cover ? '' : ' art') + '">' + (cover ? '<img data-photo-src="' + cover.id + '" data-variant="original" alt="">' : UI.artSheen(UI.artFor(job.id))) + '</div>' +
        '<div class="jhead-text"><div class="eyebrow">' + U.esc(job.job_number) + ' · ' + (job.report_kind === 'post_construction' ? 'Post-construction' : 'Pre-construction') + '</div>' +
          '<h1 class="jhead-title">' + U.esc(job.title || job.address || 'Untitled project') + '</h1>' +
          (() => {
            const rest = U.esc([job.client_name, job.inspection_date ? 'Inspected ' + U.fmtDate(job.inspection_date) : ''].filter(Boolean).join(' · '));
            return '<div class="jhead-sub"><span class="jhead-kind">' + kind + (rest ? ' · ' : '') + '</span>' + rest + '</div>';
          })() +
          stages(job) + '<div class="flow-wrap">' + flowBar(job) + '</div>' +
          '<div class="jhead-actions">' + preview('btn btn-ghost btn-sm') + (next || '') + '</div></div></section>' +
      tabLinks('tabs main-tabs') +
      // an archived project still opens as normal; this says so, with a way to bring it back to the Projects list
      (job.archived_at ? '<div class="arch-note">' + UI.icon.archive + '<span class="grow"><b>Archived</b> ' + U.esc(U.fmtDate(job.archived_at)) +
        (job.status === 'issued' ? (job.saved_to ? '. The final report and photos are saved in ' + U.esc(job.saved_to) + '.' : '. Use Final report to save it into Dropbox.') : '. It’s kept under the Archived tab on Projects.') + '</span>' + (S.canArchive() ? '<button type="button" class="btn btn-ghost btn-sm" data-restore>' + (job.status === 'issued' ? 'Reopen' : 'Restore') + '</button>' : '') + '</div>' : '') +
      '<main class="page" id="tab"></main>' +
      (canEdit && (tab === 'photos' || tab === 'locations') ? '<a class="fab" href="#/job/' + job.id + '/camera">' + UI.icon.camera + '<span>Take photos</span></a>' : '');

    UI.hydrate(U.$('.jhead'));
    UI.hydrate(U.$('.topbar'));
    L.view.addEventListener('click', async (e) => { // the next-step button, in the strip or the header row
      const b = e.target.closest('[data-flow]'); if (!b) return;
      if (await advance(job, b.getAttribute('data-flow'))) L.router.refresh();
    });
    L.view.addEventListener('click', async (e) => { // a job added on site: the office marks its setup finished (Details tab)
      if (!e.target.closest('[data-setup-done]')) return;
      job.needs_setup = false; await S.save('jobs', job);
      UI.toast('Setup finished for ' + job.job_number + (job.status === 'field_done' ? '. It’s ready for its report.' : '.'));
      L.router.refresh();
    });
    L.view.addEventListener('click', async (e) => { // Restore, in the note above or on the Details tab
      if (!e.target.closest('[data-restore]')) return;
      const finished = job.status === 'issued';
      if (finished && !(await UI.confirm('Reopen ' + job.job_number + '?', 'It goes back to In review so you can make changes. Finishing it again makes a new final report to save in place of the old one.', 'Reopen'))) return;
      job.archived_at = null; job.archived_by = null;
      if (finished) job.status = 'in_review';
      await S.save('jobs', job);
      UI.toast(job.job_number + (finished ? ' reopened for review' : ' is back on Projects'));
      L.router.refresh();
    });

    const el = U.$('#tab');
    if (tab === 'photos') return renderPhotos(job, el);
    if (tab === 'plans') return renderPlans(job, el);
    if (tab === 'map') return L.photoMap.mount(el, job); // where each photo was taken (js/map.js)
    if (tab === 'locations') return renderLocations(job, el);
    if (tab === 'details') return renderDetails(job, el);
    if (tab === 'report') return renderReport(job, el);
  };

  // ---------- Add more photos (computer): a zip for this project; drop in the zip, or the folder it unzips to ----------
  // The project's own iPad sharing it again, or another person's copy of it (the same project number, combined in: it says what
  // it brings first). Only photos not here yet are added; the ones here keep the comments and changes made on this computer.
  function addMorePhotos(job) {
    const SEND = L.send;
    const s = UI.sheet({ title: 'Add more photos to ' + job.job_number,
      body: '<p class="small muted add-more-intro">Drop in a zip an iPad shared for ' + U.esc(job.job_number) + ', or the folder it unzips to: this project shared again, or another person’s copy of it. ' +
          'Only photos that aren’t here yet are added. The ones already here keep your comments and changes.</p>' +
        '<label class="plan-drop" data-drop><input type="file" accept=".zip,application/zip,application/x-zip-compressed" hidden data-zip>' + UI.icon.folder +
          '<span class="dz-mouse"><b>Choose the zip</b> or drag the zip or folder here</span><span class="dz-touch"><b>Choose the zip</b></span>' +
          '<span class="small muted">' + U.esc(SEND.folderName(job)) + ' … .zip</span></label>' +
        '<p class="small muted add-more-alt" data-alt>Unzipped it? <label class="link-btn">Choose the folder<input type="file" webkitdirectory hidden data-dir></label></p>' +
        '<div class="pdf-progress" hidden data-prog><span class="bar"><i style="width:0%"></i></span><p class="small muted" data-msg>Reading it…</p></div>' });
    const q = (sel) => s.el.querySelector(sel);
    const busy = (on) => { q('[data-drop]').hidden = on; q('[data-alt]').hidden = on; q('[data-prog]').hidden = !on; };
    const run = async (read, name) => {
      busy(true);
      try {
        const all = await read();
        const src = { name, all, d: await SEND.dataOf(all) };
        SEND.arrange([src], job); // says so here if it's another project
        s.close();
        await L.screens.bringIn([src], job);
      } catch (e) {
        console.warn('Add more photos', e);
        busy(false); UI.toast(e.message || 'Couldn’t read that');
      }
    };
    q('[data-zip]').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) run(() => L.zip.read(f), f.name); });
    q('[data-dir]').addEventListener('change', (e) => { const fs = Array.from(e.target.files || []); e.target.value = ''; if (fs.length) run(async () => SEND.fromFiles(fs), null); });
    // drag and drop: a zip, or a folder (read before the drop is over, while the browser still lets go of it)
    const z = q('[data-drop]'), back = s.el.closest('.sheet-backdrop');
    ['dragenter', 'dragover'].forEach((ev) => back.addEventListener(ev, (e) => { e.preventDefault(); z.classList.toggle('over', z.contains(e.target)); }));
    back.addEventListener('dragleave', (e) => { if (!z.contains(e.relatedTarget)) z.classList.remove('over'); });
    back.addEventListener('drop', (e) => { // anywhere on the box, so a near miss doesn't open the file in the browser
      e.preventDefault(); z.classList.remove('over');
      const dt = e.dataTransfer; if (!dt) return;
      const dir = Array.from(dt.items || []).map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).find((x) => x && x.isDirectory);
      const zip = Array.from(dt.files || []).find((f) => /\.zip$/i.test(f.name));
      if (dir) run(() => SEND.readDir(dir), null);
      else if (zip) run(() => L.zip.read(zip), zip.name);
      else UI.toast('Drop the zip from the iPad, or the folder it unzips to');
    });
  }

  // ---------- photos tab ----------
  function renderPhotos(job, el) {
    const S = L.store, I = L.items;
    const ordered = S.reportOrder(job.id);
    const st = S.stats(job.id);
    // the computer: photos the iPad took after the job came in are added from its updated zip
    const more = !UI.field() && S.canEditJob(job);
    // the computer and the iPad: pick many photos and give them one comment; photos with the same comment are one defect item
    const edit = S.canEditJob(job);
    const touch = UI.touchDevice(); // tap, rather than click (and no Shift-click)
    const moreBtn = (cls) => '<button type="button" class="btn ' + cls + '" data-more>' + UI.icon.plus + 'Add more photos</button>';
    el.addEventListener('click', (e) => { if (e.target.closest('[data-more]')) addMorePhotos(job); });
    if (!ordered.length) {
      el.innerHTML = UI.empty('scene:rail', 'No photos yet', more ? 'Photos come from the iPad. When it shares the job, add them here from its zip.' : 'Tap “Take photos” to start. Pick the location first, then shoot.',
        more ? moreBtn('btn-blue') : '');
      return;
    }
    const num = new Map(ordered.map((p, i) => [p.id, i + 1]));
    const locs = S.locations(job.id);
    const groups = locs.map((l) => ({ loc: l, photos: ordered.filter((p) => p.location_id === l.id) })).filter((g) => g.photos.length);
    const loose = ordered.filter((p) => !locs.find((l) => l.id === p.location_id));
    if (loose.length) groups.push({ loc: { name: 'No location', area: '' }, photos: loose });
    const cnt = (n) => '<span class="cnt" title="' + U.plural(n, 'photo') + '">' + n + '</span>';
    const selBtn = (ids) => edit ? '<button type="button" class="btn btn-ghost btn-sm grp-sel" data-grp-sel="' + ids.join(',') + '">' + UI.icon.check + 'Select</button>' : '';

    // three ways to look: by location (report order, with comments), by defect (photos with the same comment together)
    // or a gallery (like SiteCam: every photo, by the day it was taken)
    let view = 'locations';
    try { view = localStorage.getItem('lapis.photoView') || view; } catch (e) { /* no storage: default */ }
    const byLocation = () => '<div class="loc-groups">' + groups.map((g) => '<section class="loc-group"><h3>' + UI.icon.pin + U.esc(g.loc.name) +
        (g.loc.area ? ' <span class="area">' + U.esc(g.loc.area) + '</span>' : '') + cnt(g.photos.length) + selBtn(g.photos.map((p) => p.id)) + '</h3>' +
      '<div class="thumbs">' + g.photos.map((p) => UI.thumb(p, num.get(p.id))).join('') + '</div></section>').join('') + '</div>';
    let items = [];
    const byDefect = () => {
      const all = I.group(job.id, ordered, {});
      items = all.filter((it) => it.loose).concat(all.filter((it) => !it.loose)); // photos still to comment come first
      return '<p class="small muted def-intro">Photos with the same comment are one defect item in the report. ' +
          (edit ? (touch ? 'Tap <b>Select</b>, tap the photos, then <b>Comment</b> to give them one comment.'
            : 'Click <b>Select</b>, pick the photos (Shift-click picks a run), then <b>Comment</b> to give them one comment.') : '') + '</p>' +
        '<div class="def-groups">' + items.map((it, i) => '<section class="def-group' + (it.loose ? ' loose' : '') + '" data-item="' + i + '">' +
          '<div class="def-head"><div class="def-text">' +
            '<div class="def-title">' + (it.loose ? 'No comment yet' : U.esc(it.comment)) + '</div>' +
            '<div class="def-meta">' + (it.loose ? '<span>Give these a comment and they join an item.</span>' : '<span class="def-loc">' + UI.icon.pin + U.esc(it.locations.join(', ')) + '</span>') +
              (it.tags.length ? '<span class="def-tags">' + it.tags.map((t) => '<span class="tagp">' + U.esc(t) + '</span>').join('') + '</span>' : '') + '</div></div>' +
            cnt(it.photos.length) +
            (edit ? '<div class="def-acts">' + selBtn(it.photos.map((p) => p.id)) +
              (it.loose ? '' : '<button type="button" class="icon-btn" data-def-rename title="Change the comment on all ' + it.photos.length + '" aria-label="Change the comment">' + UI.icon.edit + '</button>' +
                '<button type="button" class="icon-btn" data-def-tags title="Tags" aria-label="Tags">' + UI.icon.tag + '</button>') + '</div>' : '') +
          '</div>' +
          '<div class="thumbs">' + it.photos.map((p) => UI.thumb(p, num.get(p.id))).join('') + '</div></section>').join('') + '</div>';
    };
    const gallery = () => {
      const days = [];
      S.photos(job.id).forEach((p) => { // in the order they were taken
        const d = U.fmtDate(p.taken_at);
        let g = days[days.length - 1];
        if (!g || g.d !== d) days.push(g = { d, photos: [] });
        g.photos.push(p);
      });
      return '<div class="gallery">' + days.map((g) => '<section class="gal-day"><h3>' + U.esc(g.d) + cnt(g.photos.length) + selBtn(g.photos.map((p) => p.id)) + '</h3><div class="gal-grid">' +
        g.photos.map((p) => {
          const n = num.get(p.id), loc = S.get('locations', p.location_id), c = (p.comment || '').trim();
          return '<button class="gal-item" data-photo="' + p.id + '" title="' + U.esc('Photo ' + n + ' · ' + (loc ? loc.name : 'No location') + (c ? ' · ' + c : ' · no comment yet')) + '" aria-label="Photo ' + n + '">' +
            '<img data-photo-src="' + p.id + '" alt="">' + (p.include_in_report === false ? '<span class="excluded"></span>' : '') +
            '<span class="num">' + n + '</span>' + (c ? '' : '<span class="todo-dot"></span>') + '</button>';
        }).join('') + '</div></section>').join('') + '</div>';
    };

    // picking photos: Select, then tap or click photos; on the computer Shift-click picks everything between and Ctrl/⌘-click starts picking
    const sel = new Set();
    let picking = false, lastId = null;
    const bar = () => '<div class="pick-bar sel-bar"' + (picking ? '' : ' hidden') + '><span class="grow" data-sel-sum></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-sel-all>All</button><button type="button" class="btn btn-ghost btn-sm" data-sel-none>None</button>' +
      '<button type="button" class="btn btn-ghost" data-bulk-tags>' + UI.icon.tag + 'Tags</button>' +
      '<button type="button" class="btn btn-primary" data-bulk-comment>' + UI.icon.edit + 'Comment</button></div>';
    const mark = () => {
      el.classList.toggle('picking', picking);
      document.body.classList.toggle('picking-photos', picking); // the Take photos button would sit over the bar
      U.$$('[data-photo]', el).forEach((b) => b.classList.toggle('picked', sel.has(b.getAttribute('data-photo'))));
      const b = el.querySelector('.sel-bar');
      if (!b) return;
      b.hidden = !picking;
      b.querySelector('[data-sel-sum]').innerHTML = sel.size ? '<b>' + sel.size + ' selected</b>' : '<span class="muted">' + (touch ? 'Tap' : 'Click') + ' photos to select them</span>';
      b.querySelectorAll('[data-bulk-comment],[data-bulk-tags]').forEach((x) => { x.disabled = !sel.size; });
      const t = el.querySelector('[data-select]');
      if (t) t.innerHTML = picking ? UI.icon.close + 'Stop selecting' : UI.icon.check + 'Select';
    };
    const picked = () => ordered.filter((p) => sel.has(p.id));
    const after = () => { sel.clear(); picking = false; L.router.refresh(); };

    const draw = () => {
      el.innerHTML =
        '<div class="photos-head"><div class="photos-tools"><div class="seg view-seg" role="group" aria-label="Show photos">' +
            '<button type="button" data-view="locations"' + (view === 'locations' ? ' class="on"' : '') + '>By location</button>' +
            '<button type="button" data-view="defects"' + (view === 'defects' ? ' class="on"' : '') + '>By defect</button>' +
            '<button type="button" data-view="gallery"' + (view === 'gallery' ? ' class="on"' : '') + '>Gallery</button></div>' +
            (edit ? '<button type="button" class="btn btn-ghost btn-sm" data-select></button>' : '') + '</div>' +
          '<div class="review-cta"><div class="progress"><span style="width:' + Math.round((st.done / st.total) * 100) + '%"></span></div>' +
          '<span class="small muted">' + st.done + '/' + st.total + ' commented</span></div>' +
          (st.todo && S.canEditJob(job) ? '<a class="btn btn-blue btn-block" href="#/job/' + job.id + '/review">' + UI.icon.review + 'Comment ' + U.plural(st.todo, 'photo') + '</a>' : '') +
          (more ? moreBtn('btn-ghost') : '') + '</div>' +
        (view === 'gallery' ? gallery() : view === 'defects' ? byDefect() : byLocation()) +
        (edit ? bar() : '');
      UI.hydrate(el);
      mark();
    };
    el.addEventListener('click', (e) => {
      const v = e.target.closest('[data-view]');
      if (v) {
        view = v.getAttribute('data-view');
        try { localStorage.setItem('lapis.photoView', view); } catch (err) { /* fine: just not remembered */ }
        draw();
        return;
      }
      if (e.target.closest('[data-select]')) { picking = !picking; if (!picking) sel.clear(); mark(); return; }
      const gs = e.target.closest('[data-grp-sel]');
      if (gs) { // every photo of a location, item or day
        const ids = gs.getAttribute('data-grp-sel').split(',');
        const allIn = ids.every((id) => sel.has(id));
        ids.forEach((id) => (allIn ? sel.delete(id) : sel.add(id)));
        picking = true; mark();
        return;
      }
      const dg = e.target.closest('.def-group');
      if (dg && e.target.closest('[data-def-rename]')) { I.rename(job, items[Number(dg.getAttribute('data-item'))], () => L.router.refresh()); return; }
      if (dg && e.target.closest('[data-def-tags]')) { I.tagSheet(job, items[Number(dg.getAttribute('data-item'))].photos, () => L.router.refresh()); return; }
      if (e.target.closest('[data-sel-all]')) { ordered.forEach((p) => sel.add(p.id)); mark(); return; }
      if (e.target.closest('[data-sel-none]')) { sel.clear(); mark(); return; }
      if (e.target.closest('[data-bulk-comment]')) { if (sel.size) I.commentSheet(job, picked(), after); return; }
      if (e.target.closest('[data-bulk-tags]')) { if (sel.size) I.tagSheet(job, picked(), after); return; }
      const t = e.target.closest('[data-photo]');
      if (!t) return;
      const id = t.getAttribute('data-photo');
      if (edit && !picking && (e.ctrlKey || e.metaKey || e.shiftKey)) { picking = true; sel.add(id); lastId = id; mark(); return; }
      if (picking) {
        if (e.shiftKey && lastId) { // everything between the last photo clicked and this one, as they're shown
          const shown = U.$$('[data-photo]', el).map((b) => b.getAttribute('data-photo'));
          const a = shown.indexOf(lastId), b = shown.indexOf(id);
          shown.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => sel.add(x));
        } else if (sel.has(id)) sel.delete(id); else sel.add(id);
        lastId = id;
        mark();
        return;
      }
      location.hash = '#/photo/' + id;
    });
    const onKey = (e) => {
      if (!el.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if (e.key === 'Escape' && picking && !document.querySelector('.sheet-backdrop')) { picking = false; sel.clear(); mark(); }
    };
    document.addEventListener('keydown', onKey);
    draw();
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('picking-photos'); };
  }

  // ---------- locations tab ----------
  function renderLocations(job, el) {
    const S = L.store;
    const canEdit = S.canEditJob(job);
    const draw = () => {
      const locs = S.locations(job.id);
      const photos = S.photos(job.id);
      const areas = []; locs.forEach((l) => { if (!areas.includes(l.area || 'Other')) areas.push(l.area || 'Other'); });
      el.innerHTML = (locs.length ? '' : UI.empty('pin', 'No locations yet', 'Add rooms, elevations or street sections. Photos are filed to the one you pick.')) +
        '<div class="area-grid">' + areas.map((a) => '<div class="area-block"><div class="label-caps area-label">' + U.esc(a) + '</div><div class="list">' +
          locs.filter((l) => (l.area || 'Other') === a).map((l) => {
            const n = photos.filter((p) => p.location_id === l.id).length;
            return '<div class="list-item"><span class="grow"><span class="title">' + U.esc(l.name) + '</span><div class="meta">' + U.plural(n, 'photo') + '</div></span>' +
              (canEdit ? '<button class="icon-btn" data-up="' + l.id + '" aria-label="Move up">' + UI.icon.up + '</button>' +
                '<button class="icon-btn" data-ren="' + l.id + '" aria-label="Rename">' + UI.icon.edit + '</button>' +
                '<button class="icon-btn" data-del="' + l.id + '" aria-label="Remove">' + UI.icon.trash + '</button>' : '') + '</div>';
          }).join('') + '</div></div>').join('') + '</div>' +
        (canEdit ? '<button class="btn btn-ghost btn-block" data-add style="margin-top:18px">' + UI.icon.plus + 'Add location</button>' +
          '<p class="small muted" style="margin:10px 2px 0">The order here is the order photos appear in the report.</p>' : '');
    };
    draw();
    el.addEventListener('click', async (e) => {
      const S2 = L.store;
      const up = e.target.closest('[data-up]'), ren = e.target.closest('[data-ren]'), del = e.target.closest('[data-del]');
      if (up) {
        const locs = S2.locations(job.id); const i = locs.findIndex((l) => l.id === up.getAttribute('data-up'));
        if (i > 0) { const a = locs[i - 1], b = locs[i]; const t = a.sort_order; a.sort_order = b.sort_order; b.sort_order = t; if (a.sort_order === b.sort_order) b.sort_order--; await S2.save('locations', a); await S2.save('locations', b); draw(); }
      }
      if (ren) {
        const l = S2.get('locations', ren.getAttribute('data-ren'));
        const name = await UI.prompt('Rename location', 'Name', l.name, 'Save');
        if (!name || name === l.name) return;
        // the name of another location here (two people's names for one place): join them, or keep both
        const k = (x) => String(x).trim().replace(/\s+/g, ' ').toLowerCase();
        const same = S2.locations(job.id).find((x) => x.id !== l.id && k(x.name) === k(name));
        const ans = same ? await joinOrKeep(l, same, S2.photos(job.id).filter((p) => p.location_id === l.id).length) : 'keep';
        if (!ans) return;
        if (ans === 'join') { await joinLocation(job, l, same); UI.toast('“' + l.name + '” joined into “' + same.name + '”'); draw(); return; }
        l.name = name; await S2.save('locations', l); draw();
      }
      if (del) {
        const l = S2.get('locations', del.getAttribute('data-del'));
        const n = S2.photos(job.id).filter((p) => p.location_id === l.id).length;
        if (!(await UI.confirm('Remove “' + l.name + '”?', n ? n + ' photo(s) will move to “No location”.' : 'This location has no photos.', 'Remove', true))) return;
        for (const p of S2.photos(job.id).filter((x) => x.location_id === l.id)) { p.location_id = null; await S2.save('photos', p); }
        await S2.remove('locations', l.id); draw();
      }
      if (e.target.closest('[data-add]')) addLocationSheet(job, draw);
    });
  }

  // a location renamed to another one's name: join them (its photos move into the other), or keep both. Resolves to 'join', 'keep' or null.
  const joinOrKeep = (from, into, n) => new Promise((resolve) => {
    let done = false;
    const s = UI.sheet({ title: 'Join with “' + into.name + '”?',
      body: '<p class="muted" style="margin:0 0 16px">There’s already a location called “' + U.esc(into.name) + '”. Join them and ' +
        (n ? U.plural(n, 'photo') + ' in “' + U.esc(from.name) + '” move into it' : '“' + U.esc(from.name) + '” goes into it') + ', or keep both with the same name.</p>' +
        '<div class="row"><button type="button" class="btn btn-ghost" data-keep style="flex:1">Keep both</button><button type="button" class="btn btn-primary" data-join style="flex:1">Join</button></div>',
      onClose: () => { if (!done) resolve(null); } });
    const pick = (v) => { done = true; s.close(); resolve(v); };
    s.el.querySelector('[data-join]').onclick = () => pick('join');
    s.el.querySelector('[data-keep]').onclick = () => pick('keep');
  });
  // one location into another: its photos (and before photos) move into it and it's removed. job.same_as remembers the join, so
  // that location's photos in a later zip from the iPad go into the joined one too.
  async function joinLocation(job, from, into) {
    const S = L.store;
    for (const p of S.photos(job.id).filter((x) => x.location_id === from.id)) { p.location_id = into.id; await S.save('photos', p); }
    if (L.before.list(job).some((b) => b.location_id === from.id)) job.before = L.before.list(job).map((b) => (b.location_id === from.id ? Object.assign({}, b, { location_id: into.id }) : b));
    job.same_as = Object.assign({}, job.same_as, { [from.id]: into.id });
    await S.save('jobs', job);
    await S.remove('locations', from.id);
  }

  function addLocationSheet(job, after) {
    const S = L.store;
    const locs = S.locations(job.id);
    const areas = Array.from(new Set(locs.map((l) => l.area || 'External').concat(['External', 'Ground floor', 'Level 1'])));
    const have = new Set(locs.map((l) => l.name.toLowerCase()));
    const T = L.screens.TEMPLATES;
    const quick = [];
    Object.keys(T).forEach((k) => T[k].locs.forEach((x) => { if (!have.has(x[1].toLowerCase()) && !quick.find((q) => q[1] === x[1])) quick.push(x); }));
    const s = UI.sheet({
      title: 'Add location',
      body: '<form><label class="field"><span>Area</span><input name="area" list="areas" value="' + U.esc(locs.length ? locs[locs.length - 1].area : 'External') + '"><datalist id="areas">' + areas.map((a) => '<option value="' + U.esc(a) + '">').join('') + '</datalist></label>' +
        '<label class="field"><span>Name</span><input name="name" placeholder="e.g. Bedroom 2, Kerb outside No. 5" required></label>' +
        '<button class="btn btn-primary btn-block">Add</button></form>' +
        '<div class="chip-group"><div class="label-caps">Quick add</div><div class="chips">' + quick.slice(0, 24).map((x) => '<button type="button" class="chip std" data-q="' + U.esc(x[1]) + '" data-a="' + U.esc(x[0]) + '">' + U.esc(x[1]) + '</button>').join('') + '</div></div>',
    });
    const f = s.el.querySelector('form');
    const add = async (area, name) => { const n = S.locations(job.id).length; await S.save('locations', { job_id: job.id, area: area || 'External', name, sort_order: n + 1 }); };
    f.onsubmit = async (e) => { e.preventDefault(); await add(f.area.value.trim(), f.name.value.trim()); s.close(); after(); UI.toast('Location added'); };
    s.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-q]'); if (!b) return;
      await add(b.getAttribute('data-a'), b.getAttribute('data-q')); b.remove(); after(); UI.toast(b.getAttribute('data-q') + ' added');
    });
  }

  // ---------- details tab (site particulars) ----------
  function renderDetails(job, el) {
    const S = L.store;
    const ro = S.canEditJob(job) ? '' : ' readonly';
    const dis = S.canEditJob(job) ? '' : ' disabled';
    const team = S.team().filter((m) => m.role !== 'viewer');
    const who = (name, sel, list) => '<select name="' + name + '"' + dis + '>' + (list || team).map((m) => '<option value="' + m.user_id + '"' + (m.user_id === sel ? ' selected' : '') + '>' + U.esc(m.profile.full_name) + '</option>').join('') + '</select>';
    const f = (label, name, type) => '<label class="field"><span>' + label + '</span><input name="' + name + '" type="' + (type || 'text') + '" value="' + U.esc(job[name] || '') + '"' + ro + '></label>';
    // a job someone quick-added on site: say so at the top, with the button that marks the office's setup finished
    const added = job.needs_setup ? S.profile(job.created_by) : null;
    el.innerHTML = (job.needs_setup ? '<div class="notice warn setup-note">' + UI.icon.info + '<div class="grow"><b>Added on site</b>' + (added ? ' by ' + U.esc(added.full_name) : '') +
        (job.created_at ? ' on ' + U.esc(U.fmtDate(job.created_at)) : '') + '. Check the project number, client, property owner and sign-off, outline the site, then mark the setup done.</div>' +
        (S.can('edit') ? '<button type="button" class="btn btn-primary btn-sm" data-setup-done>Setup done</button>' : '') + '</div>' : '') +
      '<form id="det"><div class="form-cols"><div>' +
      '<div class="label-caps form-section" style="margin-top:4px">Site particulars (report section 1.3)</div>' +
      f('Project number', 'job_number') + f('Address', 'address') +
      '<div class="two">' + f('Suburb', 'suburb') + '<div class="two" style="gap:8px">' + f('State', 'state') + f('Postcode', 'postcode') + '</div></div>' +
      f('Client', 'client_name') + f('Property owner', 'property_owner') +
      '<label class="field"><span>Survey type</span><select name="survey_type"' + dis + '>' + ['Condition Assessment (External + Internal)', 'Condition Assessment (External)', 'Condition Assessment (Internal)'].map((o) => '<option' + (o === job.survey_type ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Access</span><select name="access"' + dis + '>' + ['Private Property', 'Public areas only', 'Residential areas only'].map((o) => '<option' + (o === job.access ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
      '<div class="two">' + f('Date of inspection', 'inspection_date', 'date') + f('Date of report', 'report_date', 'date') + '</div>' +
      '<label class="field"><span>Construction works (project introduction)</span><textarea name="works_description"' + ro + '>' + U.esc(job.works_description || '') + '</textarea></label>' +
      '<label class="field"><span>Additional notes</span><textarea name="additional_notes" placeholder="e.g. Parked cars obstructing view of some areas."' + ro + '>' + U.esc(job.additional_notes || '') + '</textarea></label>' +
      '</div><div>' +
      '<div class="label-caps form-section">Site</div><div class="smap-mount"></div>' +
      '<div class="label-caps form-section">People</div>' +
      '<label class="field"><span>Inspected by</span>' + who('surveyor_id', job.surveyor_id) + '</label>' +
      // the others who inspected it (their zips were combined into this project); the report names everyone
      (() => {
        const extra = (job.inspector_ids || []).filter((id) => id !== job.surveyor_id).map((id) => S.profile(id)).filter(Boolean);
        return extra.length ? '<div class="also-by"><span class="small muted">With</span>' + extra.map((p) => '<span class="also-chip">' + U.esc(p.full_name) +
          (S.canEditJob(job) ? '<button type="button" data-unby="' + U.esc(p.id) + '" aria-label="Take ' + U.esc(p.full_name) + ' off the report">' + UI.icon.close + '</button>' : '') + '</span>').join('') + '</div>' : '';
      })() +
      '<label class="field"><span>Report by</span>' + who('report_by_id', job.report_by_id) + '</label>' +
      '<div class="label-caps form-section">Survey</div>' +
      '<label class="field"><span>Pre- or post-construction</span><select name="report_kind"' + dis + '><option value="pre_construction"' + (job.report_kind !== 'post_construction' ? ' selected' : '') + '>Pre-construction</option><option value="post_construction"' + (job.report_kind === 'post_construction' ? ' selected' : '') + '>Post-construction</option></select></label>' +
      // post-construction: the pre-construction survey it's compared with (its report photos are this job's before photos)
      '<div class="pre-link" data-pre-row' + (job.report_kind === 'post_construction' ? '' : ' hidden') + '>' + UI.icon.layers +
        (job.pre ? '<div class="grow"><b>Compared with ' + U.esc(job.pre.job_number) + '</b><small>' + U.esc([job.pre.inspection_date ? 'Inspected ' + U.fmtDate(job.pre.inspection_date) : '', U.plural(L.before.list(job).length, 'before photo')].filter(Boolean).join(' · ')) + '</small></div>' +
            (S.canEditJob(job) ? '<span class="pre-link-acts"><button type="button" class="btn btn-ghost btn-sm" data-pre-link>Change</button><button type="button" class="btn btn-ghost btn-sm" data-pre-unlink>Unlink</button></span>' : '')
          : '<div class="grow"><b>Not linked to a pre-construction survey</b><small>Link one to bring in its photos as the before photos.</small></div>' +
            (S.canEditJob(job) ? '<span class="pre-link-acts"><button type="button" class="btn btn-blue btn-sm" data-pre-link>Link</button></span>' : '')) + '</div>' +
      // tidy a finished project off the Projects list (nothing is deleted), or bring it back
      (S.canArchive() ? (job.archived_at
        ? '<button type="button" class="btn btn-ghost btn-block" data-restore style="margin-top:18px">' + UI.icon.archive + (job.status === 'issued' ? 'Reopen project' : 'Restore project') + '</button>'
        : '<button type="button" class="btn btn-ghost btn-block" data-archive style="margin-top:18px">' + UI.icon.archive + 'Archive project</button>') : '') +
      (S.can('admin') ? '<button type="button" class="btn btn-danger btn-block" data-deljob style="margin-top:10px">' + UI.icon.trash + 'Delete project</button>' : '') +
      '</div></div></form>';
    const form = U.$('#det');
    // the site box (js/map.js): the site on a satellite map, its outline, and the drive from the office. It looks the address up again
    // when it changes; if the address can't be found exactly, it falls back on where the project's photos were taken.
    const canEditSite = S.canEditJob(job);
    const gps = S.photos(job.id).filter((p) => p.latitude != null && p.longitude != null);
    const near = gps.length ? [gps.reduce((s, p) => s + p.latitude, 0) / gps.length, gps.reduce((s, p) => s + p.longitude, 0) / gps.length] : null;
    const sm = L.siteMap.mount(U.$('.smap-mount', form), job, { editable: canEditSite, near,
      onChange: async (x) => { Object.assign(job, x); await S.save('jobs', job); } });
    if (canEditSite) {
      const val = (n) => form.querySelector('[name="' + n + '"]').value;
      const findSite = () => sm.locate({ address: val('address'), suburb: val('suburb'), state: val('state'), postcode: val('postcode') });
      ['address', 'suburb', 'state', 'postcode'].forEach((n) => form.querySelector('[name="' + n + '"]').addEventListener('change', findSite));
      // projects made before the site box, or left in the middle of the suburb: look the address up again when Details opens
      if (job.latitude == null || job.site_approx === 'suburb') findSite();
    }
    let t = null;
    const save = () => {
      clearTimeout(t);
      t = setTimeout(async () => {
        const d = Object.fromEntries(new FormData(form).entries());
        Object.assign(job, d);
        job.title = [job.address, job.suburb].filter(Boolean).join(', ');
        await S.save('jobs', job);
        const h = U.$('.jhead-title'); if (h) h.textContent = job.title || 'Untitled project';
      }, 400);
    };
    form.addEventListener('input', save);
    form.addEventListener('change', save);
    form.addEventListener('click', async (e) => { // take someone off the "Inspected by" list
      const b = e.target.closest('[data-unby]'); if (!b) return;
      job.inspector_ids = (job.inspector_ids || []).filter((id) => id !== b.getAttribute('data-unby'));
      await S.save('jobs', job); L.router.refresh();
    });
    const preRow = form.querySelector('[data-pre-row]');
    form.report_kind.addEventListener('change', () => { preRow.hidden = form.report_kind.value !== 'post_construction'; });
    preRow.addEventListener('click', async (e) => {
      if (e.target.closest('[data-pre-link]')) { await new Promise((r) => setTimeout(r, 420)); if (await L.before.linkSheet(job)) L.router.refresh(); return; }
      if (e.target.closest('[data-pre-unlink]')) {
        if (!(await UI.confirm('Unlink ' + job.pre.job_number + '?', 'The before photos are taken off this job, and the photos lose their No change / New damage / Worse marks. ' + job.pre.job_number + ' itself isn’t changed.', 'Unlink', true))) return;
        await L.before.unlink(job); UI.toast('Unlinked'); L.router.refresh();
      }
    });
    const arch = form.querySelector('[data-archive]');
    if (arch) arch.onclick = async () => {
      if (!(await UI.confirm('Archive ' + job.job_number + '?', 'It moves to the Archived tab on Projects. Nothing is deleted, and you can restore it any time.', 'Archive'))) return;
      job.archived_at = U.nowISO(); job.archived_by = S.me().id;
      await S.save('jobs', job); UI.toast(job.job_number + ' archived'); location.hash = '#/jobs';
    };
    const del = form.querySelector('[data-deljob]');
    if (del) del.onclick = async () => {
      if (!(await UI.confirm('Delete ' + job.job_number + '?', 'The project, its locations and photos are removed from Lapis on this device. Anything already in its Dropbox folder stays there.', 'Delete', true))) return;
      await S.remove('jobs', job.id); UI.toast('Project deleted'); location.hash = '#/jobs';
    };
    return () => sm.destroy();
  }

  // ---------- report tab ----------
  function renderReport(job, el) {
    const S = L.store;
    const photos = S.photos(job.id);
    const included = photos.filter((p) => p.include_in_report !== false).length;
    const reps = S.reports(job.id);
    const plans = L.plans.forJob(job.id);
    const pinned = photos.filter((p) => L.plans.ofPhoto(p)).length;
    el.innerHTML = '<div class="report-cols"><div>' +
      '<div class="card"><div class="row"><span class="h-micro grow">Condition Assessment Report</span>' + UI.badge(job.status) + '</div>' +
        '<p class="small muted" style="margin:6px 0 14px">' + (job.report_kind === 'post_construction' ? 'Post' : 'Pre') + '-Construction, Astrea 2026 Universal template. ' + included + ' of ' + photos.length + ' photos included.</p>' +
        (S.canEditJob(job) ? '<a class="btn btn-blue btn-block" href="#/job/' + job.id + '/report/photos">' + UI.icon.image + 'Choose photos and make report</a>'
          : '<a class="btn btn-blue btn-block" href="#/job/' + job.id + '/report/preview">' + UI.icon.doc + 'Preview report</a>') + '</div>' +
      '<div class="label-caps form-section">Plans (appendix 2.1)</div>' +
      '<p class="small muted" style="margin:0 2px 10px">' + (plans.length ? U.plural(plans.length, 'plan') + ' with ' + U.plural(pinned, 'photo pin') + ' print in the appendix, one plan per page.'
        : 'No plans yet. The appendix shows an empty frame until one is added.') + '</p>' +
      '<a class="btn btn-ghost btn-block" href="#/job/' + job.id + '/plans">' + UI.icon.map + (plans.length ? 'Open plans' : 'Add plans') + '</a>' +
      '</div><div>' +
      '<div class="label-caps form-section">Revisions</div>' +
      (reps.length ? '<div class="list">' + reps.map((r) => '<div class="list-item"><span class="grow"><span class="title">Rev ' + U.esc(r.revision) + ' · ' + U.esc(r.description) + '</span>' +
        '<div class="meta">' + U.esc(r.status) + (r.issued_at ? ' ' + U.fmtDate(r.issued_at) : '') + (r.issued_by && S.profile(r.issued_by) ? ' by ' + U.esc(S.profile(r.issued_by).full_name) : '') + '</div></span></div>').join('') + '</div>'
        : '<p class="small muted" style="margin:0 2px">Nothing finished yet. Finish and archive makes Rev A.</p>') +
      '</div></div>';
  }

  // ---------- plans tab: the site drawings, with every pinned photo on them (tap a pin to open the photo) ----------
  function renderPlans(job, el) {
    const S = L.store, P = L.plans;
    const canEdit = S.canEditJob(job);
    const plans = P.forJob(job.id);
    const order = S.reportOrder(job.id);
    const todo = order.filter((p) => !P.ofPhoto(p));
    el.innerHTML = (canEdit ? P.dropzone() : '') +
      (plans.length ? '<p class="small muted plans-sum">' + (order.length ? (todo.length ? todo.length + ' of ' + U.plural(order.length, 'photo') + ' not pinned yet.' : 'Every photo is pinned.') : 'No photos yet.') +
        (todo.length && canEdit ? ' <a href="#/photo/' + todo[0].id + '">Pin the next one</a>' : '') + '</p>' : '') +
      (plans.length ? plans.map((pl) => {
        const groups = P.pins(pl, order);
        return '<section class="plan-card"><div class="plan-card-head"><b class="grow">' + U.esc(pl.caption || 'Plan') + '</b>' +
          '<span class="small muted">' + U.plural(groups.reduce((n, g) => n + g.photos.length, 0), 'photo') + ' pinned</span>' +
          (canEdit ? '<button class="icon-btn" data-rename="' + pl.id + '" aria-label="Rename plan">' + UI.icon.pen + '</button>' +
            '<button class="icon-btn" data-delplan="' + pl.id + '" aria-label="Delete plan">' + UI.icon.trash + '</button>' : '') +
          '</div>' + P.view(pl, { link: true, groups }) + '</section>';
      }).join('') : UI.empty('art:pipes-b', 'No plans yet', canEdit ? 'Add the site drawings (PDF, JPG or PNG), then pin each photo where it was taken.' : 'No site drawings have been added to this project.'));
    P.hydrate(el);
    if (!canEdit) return;
    P.bindDrop(el, async (files) => {
      UI.toast('Adding plans…');
      const res = await P.importFiles(job, files, (t) => UI.toast(t));
      UI.toast(res.failed.length ? 'Couldn’t add ' + res.failed.join(', ') : U.plural(res.added, 'plan') + ' added');
      L.router.refresh();
    });
    el.addEventListener('click', async (e) => {
      const rn = e.target.closest('[data-rename]');
      if (rn) {
        const pl = S.get('floor_plans', rn.getAttribute('data-rename'));
        const v = await UI.prompt('Rename plan', 'Name (e.g. Ground floor)', pl.caption || '', 'Save');
        if (v) { pl.caption = v; await S.save('floor_plans', pl); L.router.refresh(); }
        return;
      }
      const dl = e.target.closest('[data-delplan]');
      if (dl) {
        const pl = S.get('floor_plans', dl.getAttribute('data-delplan'));
        if (!(await UI.confirm('Delete this plan?', 'Photos pinned on it lose their pins. The photos themselves stay.', 'Delete', true))) return;
        await P.remove(pl); UI.toast('Plan deleted'); L.router.refresh();
      }
    });
  }

  // ================= field mode (iPad and phone): the job as fieldwork =================
  // The job number and address, how far through it you are, and the next thing to do (Take photos, Comment, Send to office).
  // Tabs: Locations (the checklist: each one's photos, tap to shoot there), Photos, Plans, Details. The office tabs (Map, Report) stay on the computer.
  const FIELD_TABS = [['locations', 'Locations'], ['photos', 'Photos'], ['plans', 'Plans'], ['details', 'Details']];

  function fieldJob(job, tab) {
    const S = L.store;
    tab = FIELD_TABS.some((t) => t[0] === tab) ? tab : 'locations';
    const canEdit = S.canEditJob(job);
    const st = S.stats(job.id);
    const photos = S.photos(job.id);
    const locs = S.locations(job.id);
    const shot = locs.filter((l) => photos.some((p) => p.location_id === l.id)).length;
    const cover = S.reportOrder(job.id)[0];
    const kind = job.report_kind === 'post_construction' ? 'Post-construction' : 'Pre-construction';
    const next = flowParts(job);
    const active = ['draft', 'on_site'].includes(job.status);
    document.body.dataset.screen = 'fjob';
    L.view.innerHTML = UI.topbar({ title: job.job_number, sub: job.title || job.address || '', back: '#/jobs' }) +
      '<section class="fjob">' +
        '<div class="fjob-photo' + (cover ? '' : ' art') + '">' + (cover ? '<img data-photo-src="' + cover.id + '" data-variant="original" alt="">' : UI.artSheen(UI.artFor(job.id))) + '</div>' +
        '<div class="fjob-main">' +
          '<div class="eyebrow">' + U.esc(job.job_number) + ' · ' + kind + '</div>' +
          '<h1 class="fjob-title">' + U.esc(job.title || job.address || 'Untitled project') + '</h1>' +
          '<div class="fjob-sub"><span class="jt-status s-' + U.esc(job.status) + '"><span class="dot dot-' + U.esc(job.status) + '"></span>' + UI.statusLabel(job.status) + '</span>' +
            (job.needs_setup ? '<span class="flag">Added on site</span>' : '') + '<span>' + U.esc(job.client_name || '') + '</span></div>' +
          '<div class="fjob-stats">' +
            '<div><b>' + shot + '<small>/' + locs.length + '</small></b><span>Locations done</span></div>' +
            '<div><b>' + st.total + '</b><span>' + (st.total === 1 ? 'Photo' : 'Photos') + '</span></div>' +
            '<div' + (st.todo ? ' class="todo"' : '') + '><b>' + st.todo + '</b><span>To comment</span></div></div>' +
          '<div class="fjob-acts">' +
            (canEdit && active ? '<a class="btn btn-primary" href="#/job/' + job.id + '/camera">' + UI.icon.camera + 'Take photos</a>' : '') +
            (canEdit && st.todo && job.status !== 'field_done' ? '<a class="btn btn-blue" href="#/job/' + job.id + '/review">' + UI.icon.review + 'Comment ' + st.todo + '</a>' : '') +
            (next.btn || '') +
            '<a class="btn btn-ghost" href="' + UI.directions(job) + '" target="_blank" rel="noopener">' + UI.icon.pin + 'Directions</a>' +
          '</div>' +
          (job.status === 'field_done' || job.status === 'draft' ? '<p class="fjob-note">' + next.text + '</p>' : '') +
        '</div></section>' +
      '<nav class="tabs main-tabs ftabs-job" aria-label="Job sections">' + FIELD_TABS.map((t) => '<a href="#/job/' + job.id + '/' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '>' + t[1] +
        (t[0] === 'locations' ? '<span class="n">' + shot + '/' + locs.length + '</span>' : t[0] === 'photos' ? '<span class="n">' + st.total + '</span>' : '') + '</a>').join('') + '</nav>' +
      '<main class="page fpage" id="tab"></main>' +
      (canEdit && active && tab !== 'locations' ? '<a class="fab" href="#/job/' + job.id + '/camera">' + UI.icon.camera + '<span>Take photos</span></a>' : '');

    UI.hydrate(U.$('.fjob'));
    L.view.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-flow]'); if (!b) return;
      if (await advance(job, b.getAttribute('data-flow'))) L.router.refresh();
    });
    const el = U.$('#tab');
    if (tab === 'photos') return renderPhotos(job, el);
    if (tab === 'plans') return renderPlans(job, el);
    if (tab === 'details') return renderDetails(job, el);
    return renderFieldLocations(job, el);
  }

  // the checklist: every location by area, with how many photos it has and whether they're commented; tap one to shoot there
  function renderFieldLocations(job, el) {
    const S = L.store;
    const canEdit = S.canEditJob(job) && ['draft', 'on_site'].includes(job.status);
    const locs = S.locations(job.id), photos = S.photos(job.id);
    const areas = [];
    locs.forEach((l) => { const a = l.area || 'Other'; let g = areas.find((x) => x.a === a); if (!g) areas.push(g = { a, locs: [] }); g.locs.push(l); });
    const row = (l) => {
      const ph = photos.filter((p) => p.location_id === l.id);
      const todo = ph.filter((p) => !(p.comment || '').trim()).length;
      const state = !ph.length ? 'empty' : todo ? 'part' : 'done';
      const open = canEdit ? '<button type="button" data-shoot="' + l.id + '"' : '<div';
      return open + ' class="floc is-' + state + '">' +
        '<span class="floc-tick" aria-hidden="true">' + (state === 'done' ? UI.icon.check : state === 'part' ? '<i></i>' : '') + '</span>' +
        '<span class="floc-text"><b>' + U.esc(l.name) + '</b><small>' + (ph.length ? U.plural(ph.length, 'photo') + (todo ? ' · ' + todo + ' to comment' : ' · all commented') : 'No photos yet') + '</small></span>' +
        '<span class="floc-thumbs">' + ph.slice(-3).map((p) => '<img data-photo-src="' + p.id + '" alt="">').join('') + '</span>' +
        (canEdit ? '<span class="floc-go">' + UI.icon.camera + '</span></button>' : '</div>');
    };
    el.innerHTML = (locs.length ? areas.map((g) => '<section class="floc-area"><h3 class="label-caps">' + U.esc(g.a) + '</h3><div class="floc-list">' + g.locs.map(row).join('') + '</div></section>').join('')
      : UI.empty('scene:rail', 'No locations yet', 'Add the rooms and areas you’ll photograph, then tap one to start.')) +
      (canEdit ? '<button type="button" class="btn btn-ghost btn-block floc-add" data-addloc>' + UI.icon.plus + 'Add a location</button>' : '');
    UI.hydrate(el);
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-shoot]');
      if (b) { sessionStorage.setItem('lapis.loc.' + job.id, b.getAttribute('data-shoot')); location.hash = '#/job/' + job.id + '/camera'; return; }
      if (!e.target.closest('[data-addloc]')) return;
      const name = await UI.prompt('New location', 'Location name (e.g. Bedroom 2, Kerb outside No. 5)', '', 'Add');
      if (!name) return;
      const all = S.locations(job.id);
      await S.save('locations', { job_id: job.id, area: all.length ? all[all.length - 1].area : 'External', name, sort_order: all.length + 1 });
      L.router.refresh();
    });
  }
})(window.Lapis);
