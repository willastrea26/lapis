/* Lapis: review queue. Photos still missing a comment, one after another. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';

  L.screens.review = function (jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    if (!S.canEditJob(job)) { location.replace('#/job/' + jobId); return; }
    const queue = S.reportOrder(jobId).filter((p) => !(p.comment || '').trim()).map((p) => p.id);
    const total = queue.length;
    const order = S.reportOrder(jobId);
    let i = 0, api = null;

    const show = () => {
      if (api) { api.destroy(); api = null; }
      if (i >= queue.length) return done();
      const photo = S.get('photos', queue[i]);
      if (!photo || photo.deleted_at) { i++; return show(); }
      const loc = S.get('locations', photo.location_id);
      const n = order.findIndex((p) => p.id === photo.id) + 1;
      L.view.innerHTML = UI.topbar({ title: 'Comment photos', sub: job.job_number + ' · ' + (job.title || ''), back: '#/job/' + jobId + '/photos',
        path: [UI.home(job), [job.job_number, '#/job/' + jobId + '/photos']], deskSub: job.title || '' }) +
        '<main class="page">' +
          '<div class="review-top"><span class="h-micro grow">Photo ' + n + '</span><span class="small muted">' + (queue.length - i) + ' of ' + total + ' left</span></div>' +
          '<div class="progress" style="margin:-4px 0 14px"><span style="width:' + Math.round((i / Math.max(1, total)) * 100) + '%"></span></div>' +
          '<div class="split"><div class="split-media">' +
          '<div class="photo-frame"><img data-photo-src="' + photo.id + '" data-variant="report" alt=""></div>' +
          '<div class="photo-meta"><span>' + UI.icon.pin + U.esc(loc ? loc.name : 'No location') + '</span><span>' + UI.icon.clock + U.fmtDateTime(photo.taken_at) + '</span></div>' +
          L.markup.tools(photo, true) +
          '</div><div class="split-side">' +
          L.before.block(job, photo) +
          UI.composer.html(photo) +
          (L.plans.forJob(jobId).length ? '<div class="label-caps form-section">On the plan</div><div class="plan-picker"></div>' : '') +
          '<div class="review-actions"><button class="btn btn-ghost" data-skip>Skip</button><button class="btn btn-primary" data-next title="' + MOD + '+Enter">' + UI.icon.check + 'Save and next<kbd class="kbd">' + MOD + ' ↵</kbd></button></div>' +
          '</div></div>' +
        '</main>';
      const page = U.$('main.page');
      api = UI.composer.bind(page, photo);
      UI.hydrate(page);
      L.markup.bindTools(page, photo);
      L.before.bind(page, job, photo);
      const picker = page.querySelector('.plan-picker');
      if (picker) L.plans.picker(picker, photo);
      page.querySelector('[data-skip]').onclick = () => { i++; show(); window.scrollTo(0, 0); };
      page.querySelector('[data-next]').onclick = async () => {
        if (!(photo.comment || '').trim()) { UI.toast('Add a comment first, or skip'); return; }
        await api.flush(); i++; show(); window.scrollTo(0, 0);
      };
    };

    const done = () => {
      const st = S.stats(jobId);
      L.view.innerHTML = UI.topbar({ title: 'Comment photos', sub: job.job_number, back: '#/job/' + jobId + '/photos',
        path: [UI.home(job), [job.job_number, '#/job/' + jobId + '/photos']], deskSub: job.title || '' }) +
        '<main class="page"><div class="done-state"><div class="big-ic">' + UI.icon.check + '</div>' +
          '<div class="h-medium">' + (st.todo ? st.todo + ' still to do' : 'All photos commented') + '</div>' +
          '<p class="muted">' + (st.todo ? 'You skipped some. They stay in the queue for later.' : 'Every photo in ' + U.esc(job.job_number) + ' has a comment.') + '</p>' +
          '<div class="stack" style="max-width:340px;margin:20px auto 0">' +
            (['on_site', 'field_done'].includes(job.status) && !st.todo && S.canEditJob(job) && !(UI.field() && job.status === 'field_done') ? '<button class="btn btn-primary btn-block" data-send>' + UI.icon.send + (UI.field() ? 'Send to office' : 'Send for review') + '</button>' : '') +
            '<a class="btn btn-ghost btn-block" href="#/job/' + jobId + '/photos">Back to the project</a></div></div></main>';
      const send = U.$('[data-send]');
      if (send) send.onclick = async () => {
        if (UI.field()) { await L.screens.sendToOffice(job); return; } // iPad: back to the office (it checks nothing's been missed)
        if (job.needs_setup) { UI.toast('Finish the setup first (Details tab)'); location.hash = '#/job/' + jobId + '/details'; return; }
        job.status = 'in_review'; await S.save('jobs', job); UI.toast('Sent for review'); location.hash = '#/job/' + jobId;
      };
    };

    // keyboard: Ctrl+Enter (⌘+Enter on a Mac) = Save and next
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { const b = document.querySelector('[data-next]'); if (b) { e.preventDefault(); b.click(); } }
    };
    document.addEventListener('keydown', onKey);

    show();
    return () => { document.removeEventListener('keydown', onKey); if (api) api.destroy(); };
  };
})(window.Lapis);
