/* Lapis: choose the photos for the report. Comes before the report: every photo of the project, by defect item (or by location
   for the photo-by-photo layout); tap one to put it in or take it out (photos.include_in_report), then Make report, which opens
   the report options (js/report-options.js) and then the report. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  L.screens.choosePhotos = function (jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    if (!S.canEditJob(job)) { location.replace('#/job/' + jobId + '/report/preview'); return; }
    document.body.dataset.screen = 'choose';
    const set0 = L.reportOptions.settings(job);
    const byItem = set0.layout === 'items';
    const isIn = (p) => p.include_in_report !== false;

    // by defect item: the items in report order, numbered as the report numbers them; otherwise locations in report order
    const groups = [];
    if (byItem) {
      L.items.group(jobId, S.reportOrder(jobId), { by: set0.group, order: set0.order, mergeLoose: true }).forEach((it, i) => groups.push({
        id: 'i' + i, title: it.loose ? 'No comment yet' : it.comment, sub: it.locations.join(', '), tags: it.tags, photos: it.photos, item: true,
      }));
    } else {
      S.reportOrder(jobId).forEach((p) => {
        let g = groups[groups.length - 1];
        if (!g || g.loc !== (p.location_id || '')) {
          const loc = S.get('locations', p.location_id);
          groups.push(g = { id: 'l' + groups.length, loc: p.location_id || '', title: loc ? loc.name : 'No location', photos: [] });
        }
        g.photos.push(p);
      });
    }
    const order = [].concat(...groups.map((g) => g.photos));

    const tile = (p) => {
      const c = (p.comment || '').trim();
      return '<button type="button" class="pick-item" data-id="' + p.id + '" aria-pressed="' + isIn(p) + '">' +
        '<span class="pick-img"><img data-photo-src="' + p.id + '" alt=""><span class="pick-no"></span><span class="pick-tick">' + UI.icon.check + '</span></span>' +
        (byItem ? '' : '<span class="pick-cap">' + (c ? U.esc(c) : '<span class="muted">No comment yet</span>') + '</span>') +
        (p.classification && !byItem ? '<span class="pick-cls">' + U.esc(p.classification) + '</span>' : '') + '</button>';
    };
    const head = (g) => byItem
      ? '<h3 class="pick-ih"><span class="pick-ino"></span><span class="grow"><span class="t">' + U.esc(g.title) + '</span>' +
          '<span class="s">' + UI.icon.pin + U.esc(g.sub) + (g.tags.length ? ' · ' + g.tags.map(U.esc).join(', ') : '') + '</span></span>' +
          '<span class="cnt"></span><button type="button" class="btn btn-ghost btn-sm" data-grp="' + g.id + '">All in or out</button></h3>'
      : '<h3>' + UI.icon.pin + U.esc(g.title) + '<span class="cnt"></span></h3>';

    L.view.innerHTML = UI.topbar({ title: 'Choose photos', sub: job.job_number + ' · report', back: '#/job/' + jobId + '/report',
      path: [UI.home(job), [job.job_number, '#/job/' + jobId + '/report'], ['Report', '#/job/' + jobId + '/report']], deskSub: job.title || job.address || '' }) +
      '<main class="page pick-page">' +
        '<div class="pick-head"><div class="grow"><h2 class="h-micro">Photos for the report</h2>' +
          '<p class="small muted">' + (byItem
            ? 'The report is set out by defect item: photos with the same comment are one item. Tap a photo to put it in or leave it out. The numbers are the photo numbers the report will use.'
            : 'Tap a photo to put it in the report or leave it out. The numbers are the photo numbers the report will use.') + '</p></div>' +
          '<div class="pick-all"><button type="button" class="btn btn-ghost btn-sm" data-ro>' + UI.icon.sliders + 'Report options</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-all>Select all</button><button type="button" class="btn btn-ghost btn-sm" data-none>Clear all</button></div></div>' +
        (order.length ? groups.map((g) => '<section class="pick-group' + (byItem ? ' by-item' : '') + '" data-group="' + g.id + '">' + head(g) +
          '<div class="pick-grid">' + g.photos.map(tile).join('') + '</div></section>').join('')
          : UI.empty('art:pipes-a', 'No photos yet', 'Take photos on site first, then choose which go in the report.')) +
        '<div class="pick-bar"><span class="grow" data-sum></span><button type="button" class="btn btn-primary" data-make>' + UI.icon.doc + 'Make report</button></div>' +
      '</main>';
    const page = U.$('main.pick-page');

    // numbers, counts and the bar, from what's selected now
    const update = () => {
      // numbered exactly as the report will number them: the report groups only the photos that are in it
      const inc = S.reportOrder(jobId).filter(isIn);
      const numOf = new Map(), itemOf = new Map();
      let items = 0;
      if (byItem) {
        const list = L.items.group(jobId, inc, { by: set0.group, order: set0.order, mergeLoose: true });
        items = list.length;
        [].concat(...list.map((it, i) => it.photos.map((p) => { itemOf.set(p.id, i + 1); return p; }))).forEach((p, i) => numOf.set(p.id, i + 1));
      } else inc.forEach((p, i) => numOf.set(p.id, i + 1));
      const n = inc.length;
      groups.forEach((g) => {
        const k = g.photos.filter(isIn).length;
        const sec = page.querySelector('[data-group="' + g.id + '"]');
        const ino = sec.querySelector('.pick-ino');
        const first = g.photos.find(isIn);
        if (ino) ino.textContent = first ? 'Item ' + itemOf.get(first.id) : 'Left out';
        sec.classList.toggle('out', !k);
        sec.querySelector('.cnt').textContent = k + ' of ' + g.photos.length;
        g.photos.forEach((p) => {
          const el = sec.querySelector('.pick-item[data-id="' + p.id + '"]');
          el.setAttribute('aria-pressed', String(isIn(p)));
          el.querySelector('.pick-no').textContent = isIn(p) ? String(numOf.get(p.id)) : '';
        });
      });
      const s = L.reportOptions.settings(job);
      const per = s.layout === 'photos' ? (L.before.linked(job) && s.before ? Math.min(s.per_page, 6) / 2 : s.per_page) : 0;
      page.querySelector('[data-sum]').innerHTML = '<b>' + n + ' of ' + U.plural(order.length, 'photo') + '</b> in the report' +
        (n ? '<span class="muted"> · ' + (byItem ? U.plural(items, 'item') : U.plural(Math.ceil(n / per), 'photo page') + ' at ' + s.per_page + ' a page') + '</span>' : '');
      const make = page.querySelector('[data-make]');
      make.classList.toggle('disabled', !n); make.setAttribute('aria-disabled', String(!n));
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
      const g = e.target.closest('[data-grp]');
      if (g) { const grp = groups.find((x) => x.id === g.getAttribute('data-grp')); set(grp.photos, !grp.photos.every(isIn)); return; }
      if (e.target.closest('[data-all]')) return set(order, true);
      if (e.target.closest('[data-none]')) return set(order, false);
      if (e.target.closest('[data-ro]')) {
        L.reportOptions.open(job, { ok: 'Save', onSave: () => L.router.refresh() });
        return;
      }
      const make = e.target.closest('[data-make]');
      if (make) {
        if (make.classList.contains('disabled')) { UI.toast('Choose at least one photo for the report'); return; }
        L.reportOptions.open(job, { title: 'Make report', ok: 'Make report', onSave: () => { location.hash = '#/job/' + jobId + '/report/preview'; } });
      }
    });

    update();
    UI.hydrate(page);
  };
})(window.Lapis);
