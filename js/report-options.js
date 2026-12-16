/* Lapis: how the report is laid out. Make report opens these options. They're kept with the project (job.report_settings,
   so they travel in the job zip), and the last ones used on this device are where the next project starts. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const R = {};

  R.DEFAULTS = {
    layout: 'items',          // 'items': by defect item; 'photos': photo by photo
    // by defect item
    group: 'comment',         // 'comment' or 'comment_location'
    order: 'location',        // 'location', 'taken' or 'az'
    across: 2,                // photos across the page: 2 large, 3 medium, 4 small
    show_tags: true, show_location: true, show_date: true, show_map: true, show_numbers: true, show_stamp: true,
    index: true,              // the schedule of items after the documentation page
    new_page: false,          // each item starts a new page
    pins: 'items',            // site and floor plan pins: 'items' (item numbers) or 'photos' (photo numbers)
    // photo by photo
    per_page: 4,
    cap_location: true, cap_comment: true, cap_time: true, cap_extra: true,
    // both
    shape: 'landscape',       // 'landscape' (4:3), 'square' or 'portrait' (3:4)
    before: true,             // post-construction: the matching before photo beside each photo
    site_plan: true, definitions: true, floor_plans: true,
  };
  const KEY = 'lapis.reportDefaults';
  const mine = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };

  R.settings = (job) => {
    const own = job.report_settings || {};
    const s = Object.assign({}, R.DEFAULTS, mine(), own);
    if (!own.layout && job.status === 'issued') s.layout = 'photos'; // finished before there was a choice: it keeps the photo-by-photo layout
    s.per_page = [2, 4, 6, 8].includes(Number(s.per_page)) ? Number(s.per_page) : 4;
    s.across = [2, 3, 4].includes(Number(s.across)) ? Number(s.across) : 2;
    return s;
  };
  R.save = async (job, s) => {
    job.report_settings = Object.assign({}, s);
    await L.store.save('jobs', job);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* not kept as the default: fine */ }
  };

  // one line saying how the report is set out, for the Report tab
  R.describe = (job) => {
    const s = R.settings(job);
    if (s.layout === 'photos') return 'Photo by photo, ' + s.per_page + ' a page';
    return 'By defect item, ' + ({ 2: 'large photos (2 across)', 3: 'medium photos (3 across)', 4: 'small photos (4 across)' })[s.across] +
      (s.show_map && job.latitude != null ? ', map with each item' : '');
  };

  // what the report will hold with these settings
  const summary = (job, s) => {
    const S = L.store;
    const photos = S.reportOrder(job.id).filter((p) => p.include_in_report !== false);
    if (!photos.length) return 'No photos are chosen for the report yet.';
    if (s.layout === 'photos') {
      const per = L.before.linked(job) && s.before ? Math.min(s.per_page, 6) / 2 : s.per_page;
      return '<b>' + U.plural(photos.length, 'photo') + '</b> on ' + U.plural(Math.ceil(photos.length / per), 'page') + '.';
    }
    const items = L.items.group(job.id, photos, { by: s.group, order: s.order, mergeLoose: true });
    const loose = items.find((it) => it.loose);
    return '<b>' + U.plural(photos.length, 'photo') + '</b> in <b>' + U.plural(items.length, 'item') + '</b>.' +
      (loose ? ' <span class="warn">' + U.plural(loose.photos.length, 'photo has', 'photos have') + ' no comment yet. They go together as one item at the end.</span>' : '');
  };

  // o: { title, ok (button label), onSave(settings) }
  R.open = (job, o) => {
    o = o || {};
    const s = R.settings(job);
    const pairs = !!L.before.linked(job);
    const hasSite = job.latitude != null && job.longitude != null;
    const seg = (name, opts) => '<div class="seg ro-seg" data-name="' + name + '">' + opts.map((x) => '<button type="button" data-v="' + x[0] + '"' +
      (String(s[name]) === String(x[0]) ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>';
    const tog = (name, label) => '<button type="button" class="chip ro-tog' + (s[name] ? ' on' : '') + '" data-tog="' + name + '" aria-pressed="' + !!s[name] + '">' + label + '</button>';
    const row = (label, ctl) => '<div class="ro-row"><div class="ro-label">' + label + '</div><div class="ro-ctl">' + ctl + '</div></div>';
    const shape = row('Photo shape', seg('shape', [['landscape', 'Landscape 4:3'], ['square', 'Square'], ['portrait', 'Portrait 3:4']]));
    const body = () =>
      row('Layout', seg('layout', [['items', 'By defect item'], ['photos', 'Photo by photo']])) +
      '<p class="ro-help">' + (s.layout === 'items'
        ? 'Photos with the same comment make one item. Each item shows its comment, location and tags once, then all of its photos close together.'
        : 'Every photo in order with its own caption, a set number to a page.') + '</p>' +
      (s.layout === 'items'
        ? row('Group into items', seg('group', [['comment', 'By comment'], ['comment_location', 'By comment and location']])) +
          row('Item order', seg('order', [['location', 'Location order'], ['taken', 'Time taken'], ['az', 'A–Z']])) +
          row('Photo size', seg('across', [[2, 'Large · 2 across'], [3, 'Medium · 3 across'], [4, 'Small · 4 across']])) + shape +
          row('With each item', '<div class="ro-chips">' + tog('show_tags', 'Tags') + tog('show_location', 'Location') + tog('show_date', 'Date') +
            (hasSite ? tog('show_map', 'Map of where') : '') + tog('show_numbers', 'Photo numbers') + tog('show_stamp', 'Date and time on photos') + '</div>') +
          row('Pages', '<div class="ro-chips">' + tog('index', 'Schedule of items') + tog('new_page', 'Each item on a new page') + '</div>') +
          row('Plan pins show', seg('pins', [['items', 'Item numbers'], ['photos', 'Photo numbers']]))
        : row('Photos per page', seg('per_page', [[2, '2'], [4, '4'], [6, '6'], [8, '8']])) + shape +
          row('Caption', '<div class="ro-chips">' + tog('cap_location', 'Location') + tog('cap_comment', 'Comment') + tog('cap_time', 'Date and time') +
            tog('cap_extra', 'Classification and crack width') + '</div>')) +
      (pairs ? row('Before photos', '<div class="ro-chips">' + tog('before', 'Beside each photo') + '</div>') +
        (s.layout === 'photos' && s.before && s.per_page === 8 ? '<p class="ro-help">With before photos beside them, 8 a page prints as 6 (3 pairs).</p>' : '') : '') +
      row('Sections', '<div class="ro-chips">' + (hasSite ? tog('site_plan', '1.3.1 Site plan') : '') + tog('definitions', '1.5 Definitions') + tog('floor_plans', '2.1 Floor plans') + '</div>') +
      '<div class="ro-sum">' + summary(job, s) + '</div>' +
      '<div class="row ro-actions"><button type="button" class="btn btn-ghost" data-ro-cancel>Cancel</button>' +
        '<button type="button" class="btn btn-primary" data-ro-ok>' + UI.icon.doc + U.esc(o.ok || 'Save') + '</button></div>';

    const sh = UI.sheet({ title: o.title || 'Report options', cls: 'sheet-wide', body: '<div class="ro">' + body() + '</div>' });
    const root = sh.el.querySelector('.ro');
    const scroller = sh.el.closest('.sheet');
    const redraw = () => { const top = scroller.scrollTop; root.innerHTML = body(); scroller.scrollTop = top; };
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('.ro-seg button');
      if (b) {
        const name = b.closest('.ro-seg').getAttribute('data-name'), v = b.getAttribute('data-v');
        s[name] = /^\d+$/.test(v) ? Number(v) : v;
        redraw();
        return;
      }
      const t = e.target.closest('[data-tog]');
      if (t) { const name = t.getAttribute('data-tog'); s[name] = !s[name]; redraw(); return; }
      if (e.target.closest('[data-ro-cancel]')) { sh.close(); return; }
      if (e.target.closest('[data-ro-ok]')) {
        await R.save(job, s);
        sh.close();
        if (o.onSave) o.onSave(s);
      }
    });
    return sh;
  };

  L.reportOptions = R;
})(window.Lapis);
