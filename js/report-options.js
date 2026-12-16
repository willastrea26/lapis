/* Lapis: how the report is laid out. The options sit beside the report preview, and the pages change as soon as one is picked.
   They're kept with the project (job.report_settings, so they travel in the job zip), and the last ones used on this device are
   where the next project starts. */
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
  const KEY = 'lapis.reportDefaults', MORE = 'lapis.reportMore';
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

  // The options beside the report preview: the layout and photo size up front, everything else under More options.
  // el: the panel; onChange(name) runs after each change. Returns status(html) and warn(html) for the lines at the bottom.
  R.panel = (job, el, onChange) => {
    const s = R.settings(job);
    const linked = L.before.linked(job);
    const hasSite = job.latitude != null && job.longitude != null;
    const hasPlans = L.store.all('floor_plans').some((f) => f.job_id === job.id);
    let more = false;
    try { more = localStorage.getItem(MORE) === '1'; } catch (e) { /* closed */ }

    const seg = (name, opts) => '<div class="seg ro-seg" data-name="' + name + '">' + opts.map((x) => '<button type="button" data-v="' + x[0] + '"' +
      (String(s[name]) === String(x[0]) ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>';
    const chip = (name, label) => '<button type="button" class="chip ro-tog' + (s[name] ? ' on' : '') + '" data-tog="' + name + '" aria-pressed="' + !!s[name] + '">' + label + '</button>';
    const chips = (list) => '<div class="ro-chips">' + list.join('') + '</div>';
    const sw = (name, label) => '<label class="switch rv-sw"><input type="checkbox" data-sw="' + name + '"' + (s[name] ? ' checked' : '') + '><span>' + label + '</span></label>';
    const sec = (label, ctl) => '<div class="rv-sec"><div class="rv-h">' + label + '</div>' + ctl + '</div>';
    const byItem = () => s.layout === 'items';
    const shape = () => sec('Photo shape', seg('shape', [['landscape', '4:3'], ['square', 'Square'], ['portrait', '3:4']]));
    const pages = (list) => sec('Pages', chips(list.concat([hasSite ? chip('site_plan', 'Site plan') : '', chip('definitions', 'Definitions'), chip('floor_plans', 'Floor plans')])));

    const main = () =>
      sec('Layout', seg('layout', [['items', 'By defect item'], ['photos', 'Photo by photo']]) +
        '<p class="rv-help">' + (byItem() ? 'Photos with the same comment are one item, shown together.' : 'Every photo in order, each with its own caption.') + '</p>') +
      (byItem() ? sec('Photo size', seg('across', [[2, 'Large'], [3, 'Medium'], [4, 'Small']])) + sw('new_page', 'Each item on a new page')
        : sec('Photos per page', seg('per_page', [[2, '2'], [4, '4'], [6, '6'], [8, '8']]))) +
      (linked ? sw('before', 'Before photo beside each photo') +
        (!byItem() && s.before && s.per_page === 8 ? '<p class="rv-help">With before photos beside them, 8 a page prints as 6.</p>' : '') : '');
    const extra = () => (byItem()
      ? sec('Item order', seg('order', [['location', 'Location'], ['taken', 'Time taken'], ['az', 'A–Z']])) +
        sec('Group photos by', seg('group', [['comment', 'Comment'], ['comment_location', 'Comment and location']])) + shape() +
        sec('With each item', chips([chip('show_location', 'Location'), chip('show_tags', 'Tags'), chip('show_date', 'Date'), hasSite ? chip('show_map', 'Map') : '',
          chip('show_numbers', 'Photo numbers'), chip('show_stamp', 'Date and time on photos')])) +
        pages([chip('index', 'Schedule of items')]) +
        (hasSite || hasPlans ? sec('Numbers on the plans', seg('pins', [['items', 'Item numbers'], ['photos', 'Photo numbers']])) : '')
      : shape() +
        sec('Caption', chips([chip('cap_location', 'Location'), chip('cap_comment', 'Comment'), chip('cap_time', 'Date and time'), chip('cap_extra', 'Classification and crack width')])) +
        pages([]));

    el.innerHTML = '<div class="rv-body"></div>' +
      '<div class="rv-foot"><div class="rv-status" aria-live="polite">Changes show on the pages straight away.</div><div class="rv-warn" hidden></div></div>';
    const body = el.querySelector('.rv-body');
    const draw = () => {
      body.innerHTML = main() +
        '<button type="button" class="rv-more' + (more ? ' open' : '') + '" data-more aria-expanded="' + more + '"><span>More options</span>' + UI.icon.down + '</button>' +
        (more ? '<div class="rv-extra">' + extra() + '</div>' : '');
    };
    const set = (name, v) => {
      s[name] = v;
      draw();
      R.save(job, s).catch((e) => console.warn(e)); // the job has the new settings straight away; the save on the device follows
      onChange(name);
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('.ro-seg button');
      if (b) {
        const name = b.closest('.ro-seg').getAttribute('data-name'), v = b.getAttribute('data-v');
        if (String(s[name]) !== v) set(name, /^\d+$/.test(v) ? Number(v) : v);
        return;
      }
      const t = e.target.closest('[data-tog]');
      if (t) { const name = t.getAttribute('data-tog'); set(name, !s[name]); return; }
      if (e.target.closest('[data-more]')) {
        more = !more;
        try { localStorage.setItem(MORE, more ? '1' : '0'); } catch (x) { /* not remembered: fine */ }
        draw();
      }
    });
    el.addEventListener('change', (e) => { const c = e.target.closest('[data-sw]'); if (c) set(c.getAttribute('data-sw'), c.checked); });
    draw();
    return {
      status: (html, done) => { const st = el.querySelector('.rv-status'); st.innerHTML = html; st.classList.toggle('done', !!done); },
      warn: (html) => { const w = el.querySelector('.rv-warn'); w.innerHTML = html || ''; w.hidden = !html; },
    };
  };

  L.reportOptions = R;
})(window.Lapis);
