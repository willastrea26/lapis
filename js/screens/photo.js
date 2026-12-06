/* Lapis: one photo, with the comment composer */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  L.screens.photo = function (photoId) {
    const S = L.store;
    const photo = S.get('photos', photoId);
    if (!photo || photo.deleted_at) { location.replace('#/jobs'); return; }
    const job = S.get('jobs', photo.job_id);
    const order = S.reportOrder(job.id);
    const idx = order.findIndex((p) => p.id === photo.id);
    const prev = order[idx - 1], next = order[idx + 1];
    const loc = () => S.get('locations', photo.location_id);
    const by = S.profile(photo.created_by);
    const canEdit = S.canEditJob(job);

    L.view.innerHTML = UI.topbar({
      title: 'Photo ' + (idx + 1) + ' of ' + order.length, sub: job.job_number + ' · ' + (job.title || ''), back: '#/job/' + job.id + '/photos',
      path: [UI.home(job), [job.job_number, '#/job/' + job.id + '/photos']], deskSub: job.title || '',
      actions: '<button class="icon-btn" data-go="' + (prev ? prev.id : '') + '"' + (prev ? '' : ' disabled') + ' aria-label="Previous photo">' + UI.icon.left + '</button>' +
        '<button class="icon-btn" data-go="' + (next ? next.id : '') + '"' + (next ? '' : ' disabled') + ' aria-label="Next photo">' + UI.icon.right + '</button>',
    }) +
      '<main class="page">' +
        (job.status === 'issued' && S.can('edit') ? '<div class="notice" style="margin-bottom:12px">' + UI.icon.info + '<div>This project is finished and archived. Reopen it (Details tab) to make changes.</div></div>' : '') +
        '<div class="split"><div class="split-media">' +
        '<div class="photo-frame"><img data-photo-src="' + photo.id + '" data-variant="report" alt="Photo ' + (idx + 1) + '"></div>' +
        '<div class="photo-meta"><span>' + UI.icon.clock + U.fmtDateTime(photo.taken_at) + '</span>' +
          (by ? '<span>' + UI.icon.user + U.esc(by.full_name) + '</span>' : '') +
          (photo.latitude != null ? '<span>' + UI.icon.pin + photo.latitude.toFixed(5) + ', ' + photo.longitude.toFixed(5) + (photo.gps_accuracy_m ? ' (±' + Math.round(photo.gps_accuracy_m) + ' m)' : '') + '</span>' : '<span>' + UI.icon.pin + 'No GPS</span>') + '</div>' +
        L.markup.tools(photo, canEdit) + // Mark up, and the crack width
        '</div><div class="split-side">' +
        '<button class="loc-btn" data-loc' + (canEdit ? '' : ' disabled') + '>' + UI.icon.pin + '<span class="loc-name">' + U.esc(loc() ? loc().name : 'No location') + '</span>' + (canEdit ? UI.icon.down : '') + '</button>' +
        L.before.block(job, photo) + // post-construction: the matching before photo, and how it compares
        '<div class="label-caps form-section">Comment</div>' + UI.composer.html(photo) +
        '<div class="label-caps form-section">On the plan</div><div class="plan-picker"></div>' +
        '<div class="label-caps form-section">In the report</div>' +
        '<label class="field"><span>Classification (AS 4349, optional)</span><select data-cls' + (canEdit ? '' : ' disabled') + '><option value="">None</option>' +
          S.all('classifications').sort(U.byOrder).map((c) => '<option' + (c.name === photo.classification ? ' selected' : '') + '>' + U.esc(c.name) + '</option>').join('') + '</select></label>' +
        '<label class="switch"><input type="checkbox" data-inc' + (photo.include_in_report !== false ? ' checked' : '') + (canEdit ? '' : ' disabled') + '><span>Include this photo in the report</span></label>' +
        (canEdit ? '<button class="btn btn-danger btn-block" data-del style="margin-top:22px">' + UI.icon.trash + 'Delete photo</button>' : '') +
      '</div></div></main>';

    const page = U.$('main.page');
    const api = UI.composer.bind(page, photo);
    UI.hydrate(page);
    L.markup.bindTools(page, photo);
    L.before.bind(page, job, photo);
    L.plans.picker(U.$('.plan-picker', page), photo); // tap the plan where this photo was taken

    L.view.addEventListener('click', async (e) => {
      const go = e.target.closest('[data-go]');
      if (go && go.getAttribute('data-go')) { await api.flush(); location.hash = '#/photo/' + go.getAttribute('data-go'); return; }
      if (e.target.closest('[data-loc]') && canEdit) {
        const id = await UI.pickLocation(job.id, photo.location_id);
        if (id !== undefined) { photo.location_id = id; await S.save('photos', photo); U.$('.loc-name').textContent = loc() ? loc().name : 'No location'; }
        return;
      }
      if (e.target.closest('[data-del]')) {
        if (!(await UI.confirm('Delete this photo?', 'It will be removed from the project and the report.', 'Delete', true))) return;
        await S.remove('photos', photo.id); UI.toast('Photo deleted');
        location.hash = next ? '#/photo/' + next.id : '#/job/' + job.id + '/photos';
      }
    });
    U.$('[data-cls]').addEventListener('change', async (e) => { photo.classification = e.target.value || null; await S.save('photos', photo); });
    U.$('[data-inc]').addEventListener('change', async (e) => { photo.include_in_report = e.target.checked; await S.save('photos', photo); UI.toast(e.target.checked ? 'Included in report' : 'Left out of report'); });

    // arrow keys move between photos on a keyboard
    const onKey = async (e) => {
      if (e.target.closest && e.target.closest('textarea, input, select')) return;
      if (e.key === 'ArrowLeft' && prev) { await api.flush(); location.hash = '#/photo/' + prev.id; }
      if (e.key === 'ArrowRight' && next) { await api.flush(); location.hash = '#/photo/' + next.id; }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); api.destroy(); };
  };
})(window.Lapis);
