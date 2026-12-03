/* Lapis: choose the photos for the report. Comes before the report: every photo of the project by location;
   tap one to put it in or take it out (photos.include_in_report), then Make report. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  L.screens.choosePhotos = function (jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    if (!S.canEditJob(job)) { location.replace('#/job/' + jobId + '/report/preview'); return; }
    document.body.dataset.screen = 'choose';
    const order = S.reportOrder(jobId);
    const perPage = (job.report_settings && job.report_settings.per_page) || 4;
    const isIn = (p) => p.include_in_report !== false;

    // locations in report order, each with its photos
    const groups = [];
    order.forEach((p) => {
      let g = groups[groups.length - 1];
      if (!g || g.id !== (p.location_id || '')) {
        const loc = S.get('locations', p.location_id);
        groups.push(g = { id: p.location_id || '', name: loc ? loc.name : 'No location', photos: [] });
      }
      g.photos.push(p);
    });

    const tile = (p) => {
      const c = (p.comment || '').trim();
      return '<button type="button" class="pick-item" data-id="' + p.id + '" aria-pressed="' + isIn(p) + '">' +
        '<span class="pick-img"><img data-photo-src="' + p.id + '" alt=""><span class="pick-no"></span><span class="pick-tick">' + UI.icon.check + '</span></span>' +
        '<span class="pick-cap">' + (c ? U.esc(c) : '<span class="muted">No comment yet</span>') + '</span>' +
        (p.classification ? '<span class="pick-cls">' + U.esc(p.classification) + '</span>' : '') + '</button>';
    };

    L.view.innerHTML = UI.topbar({ title: 'Choose photos', sub: job.job_number + ' · report', back: '#/job/' + jobId + '/report',
      path: [UI.home(job), [job.job_number, '#/job/' + jobId + '/report'], ['Report', '#/job/' + jobId + '/report']], deskSub: job.title || job.address || '' }) +
      '<main class="page pick-page">' +
        '<div class="pick-head"><div class="grow"><h2 class="h-micro">Photos for the report</h2>' +
          '<p class="small muted">Tap a photo to put it in the report or leave it out. The numbers are the photo numbers the report will use.</p></div>' +
          '<div class="pick-all"><button type="button" class="btn btn-ghost btn-sm" data-all>Select all</button><button type="button" class="btn btn-ghost btn-sm" data-none>Clear all</button></div></div>' +
        (order.length ? groups.map((g) => '<section class="pick-group" data-group="' + g.id + '"><h3>' + UI.icon.pin + U.esc(g.name) + '<span class="cnt"></span></h3>' +
          '<div class="pick-grid">' + g.photos.map(tile).join('') + '</div></section>').join('')
          : UI.empty('art:pipes-a', 'No photos yet', 'Take photos on site first, then choose which go in the report.')) +
        '<div class="pick-bar"><span class="grow" data-sum></span><a class="btn btn-primary" data-make href="#/job/' + jobId + '/report/preview">' + UI.icon.doc + 'Make report</a></div>' +
      '</main>';
    const page = U.$('main.pick-page');

    // numbers, counts and the bar, from what's selected now
    const update = () => {
      let n = 0;
      order.forEach((p) => {
        const el = page.querySelector('.pick-item[data-id="' + p.id + '"]');
        el.setAttribute('aria-pressed', String(isIn(p)));
        el.querySelector('.pick-no').textContent = isIn(p) ? String(++n) : '';
      });
      groups.forEach((g) => { page.querySelector('[data-group="' + g.id + '"] .cnt').textContent = g.photos.filter(isIn).length + ' of ' + g.photos.length; });
      const k = order.filter(isIn).length;
      page.querySelector('[data-sum]').innerHTML = '<b>' + k + ' of ' + U.plural(order.length, 'photo') + '</b> in the report' +
        (k ? '<span class="muted"> · ' + U.plural(Math.ceil(k / perPage), 'photo page') + ' at ' + perPage + ' a page</span>' : '');
      const make = page.querySelector('[data-make]');
      make.classList.toggle('disabled', !k); make.setAttribute('aria-disabled', String(!k));
    };

    const set = async (photos, on) => {
      const changed = photos.filter((p) => isIn(p) !== on);
      changed.forEach((p) => { p.include_in_report = on; });
      update();
      for (const p of changed) await S.save('photos', p);
    };

    page.addEventListener('click', (e) => {
      const it = e.target.closest('.pick-item');
      if (it) { const p = S.get('photos', it.getAttribute('data-id')); set([p], !isIn(p)); return; }
      if (e.target.closest('[data-all]')) return set(order, true);
      if (e.target.closest('[data-none]')) return set(order, false);
      const make = e.target.closest('[data-make]');
      if (make && make.classList.contains('disabled')) { e.preventDefault(); UI.toast('Choose at least one photo for the report'); }
    });

    update();
    UI.hydrate(page);
  };
})(window.Lapis);
