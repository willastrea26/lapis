/* Lapis: camera. Live viewfinder where the browser allows it, otherwise the phone's own camera. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const VP = document.querySelector('meta[name="viewport"]'), VP_NORMAL = VP ? VP.getAttribute('content') : null;
  const noZoom = (e) => e.preventDefault();

  L.screens.camera = function (jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    if (!S.canEditJob(job)) { location.replace('#/job/' + jobId); return; }
    document.body.dataset.screen = 'camera';
    // The page doesn't zoom while photos are being taken: on the iPad a quick second tap on the shutter (a double tap), or a finger
    // brushing the screen (a pinch), zoomed the whole page in. It's held at its normal size (any zoom already there goes) until the
    // camera closes. Double tap and pinch are also off in css/app.css (touch-action, body[data-screen="camera"]).
    if (VP) VP.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
    document.addEventListener('gesturestart', noZoom, { passive: false }); // Safari's pinch
    document.addEventListener('gesturechange', noZoom, { passive: false });

    const key = 'lapis.loc.' + jobId;
    let locId = sessionStorage.getItem(key);
    if (!S.get('locations', locId)) locId = (S.locations(jobId)[0] || {}).id || null;
    let stream = null, watchId = null, gps = null, last = null;

    const std = S.phrases('standard');
    const BF = L.before, linked = BF.linked(job) && BF.list(job).length > 0;
    L.view.innerHTML =
      '<div class="cam">' +
        '<video class="cam-video" playsinline muted autoplay></video>' +
        // post-construction: the before photo laid over the camera, to line the shot up with it
        (linked ? '<img class="cam-ghost" alt="" hidden>' : '') +
        '<div class="cam-fallback" hidden><div>' + UI.icon.camera.replace('class="ic"', 'class="ic" style="width:46px;height:46px"') +
          '<div class="h-small" style="margin-top:8px">Live camera not available here</div>' +
          '<p>Use your device’s camera instead, or add photos you already have with the library button. Each photo comes straight back here, filed to the location above.</p>' +
          '<label class="btn btn-primary">' + UI.icon.camera + 'Open camera<input type="file" accept="image/*" capture="environment" hidden data-native></label></div></div>' +
        '<div class="cam-flash"></div>' +
        '<div class="cam-top"><button class="icon-btn" data-back="#/job/' + jobId + (UI.field() ? '' : '/photos') + '" aria-label="Close camera">' + UI.icon.close + '</button>' +
          '<div class="cam-loc"><button class="loc-chip" data-loc>' + UI.icon.pin + '<span class="loc-name"></span>' + UI.icon.down + '</button></div>' +
          '<span class="cam-count"></span></div>' +
        // post-construction: this location's before photo (the next one not taken again yet), to shoot from the same spot
        (linked ? '<div class="cam-before" hidden><button type="button" class="cam-before-pic" data-ghost aria-label="Lay the before photo over the camera"><img alt=""><span class="n"></span></button>' +
          '<div class="cam-before-txt"><b>Before</b><small></small><button type="button" class="cam-ghost-btn" data-ghost>Overlay off</button></div>' +
          '<div class="cam-before-nav"><button type="button" class="icon-btn" data-bmove="-1" aria-label="Previous before photo">' + UI.icon.left + '</button>' +
            '<button type="button" class="icon-btn" data-bmove="1" aria-label="Next before photo">' + UI.icon.right + '</button></div></div>' : '') +
        '<div class="cam-bottom">' +
          '<div class="cam-last-text"></div>' +
          '<div class="cam-quick">' +
            '<button class="chip" data-comment>' + UI.icon.mic.replace('class="ic"', 'class="ic" style="width:18px;height:18px;margin-right:6px"') + 'Comment</button>' +
            std.slice(0, 2).map((p) => '<button class="chip" data-std="' + U.esc(p.text) + '"></button>').join('') +
            '<button class="chip" data-same>Same as last</button>' +
            '<button class="chip" data-markup>' + UI.icon.pen.replace('class="ic"', 'class="ic" style="width:18px;height:18px;margin-right:6px"') + 'Mark up</button>' +
            (L.plans.forJob(jobId).length ? '<button class="chip" data-pinplan>' + UI.icon.pin.replace('class="ic"', 'class="ic" style="width:18px;height:18px;margin-right:6px"') + 'Pin on plan</button>' : '') +
          '</div>' +
          '<div class="cam-controls"><div class="left"><button type="button" class="cam-stack empty" data-stack><span class="cam-stack-pic"><img alt=""></span><span class="cam-stack-n"></span></button></div>' +
            '<button class="shutter" data-shoot aria-label="Take photo"></button>' +
            '<div class="right"><label class="cam-side" aria-label="Add photos from the library">' + UI.icon.image + '<input type="file" accept="image/*" multiple hidden data-library></label></div></div>' +
        '</div>' +
        '<input type="file" accept="image/*" capture="environment" hidden data-native-hidden>' +
      '</div>';

    const root = U.$('.cam');
    const video = root.querySelector('video');
    const countEl = root.querySelector('.cam-count');
    const lastText = root.querySelector('.cam-last-text');
    const stack = root.querySelector('[data-stack]');
    const stackImg = stack.querySelector('img'), stackN = stack.querySelector('.cam-stack-n');

    // The photos in the corner: each one goes there as it's taken, and they pile up (with how many) until they're given a
    // comment: tap the corner (or Comment). They all get the one comment, so they're one defect item; the next photo starts
    // a new pile. Photos still waiting for a comment stay in the corner for the session, there when the camera opens again.
    const gKey = 'lapis.camgroup.' + jobId;
    const alive = (id) => { const p = S.get('photos', id); return p && !p.deleted_at ? p : null; };
    let group = { ids: [], done: false };
    try { group.ids = JSON.parse(sessionStorage.getItem(gKey) || '[]').filter((id) => { const p = alive(id); return p && !(p.comment || '').trim(); }); } catch (e) { group.ids = []; }
    const keep = () => { if (group.done || !group.ids.length) sessionStorage.removeItem(gKey); else sessionStorage.setItem(gKey, JSON.stringify(group.ids)); };
    const groupPhotos = () => group.ids.map(alive).filter(Boolean);
    last = groupPhotos().slice(-1)[0] || null;
    let queued = 0, flying = 0; // shots still being saved; shots still on their way to the corner
    let saving = Promise.resolve(); // shots are saved one after another, so the shutter is ready again straight away

    const locName = () => { const l = S.get('locations', locId); return l ? l.name : 'No location'; };
    const paint = () => {
      root.querySelector('.loc-name').textContent = locName();
      countEl.textContent = S.photos(jobId).length;
      root.querySelectorAll('[data-std]').forEach((b) => { b.textContent = b.getAttribute('data-std').replace('{location}', U.lowerFirst(locName())); });
    };

    // the before photo for this location: the next one not taken again yet (‹ › to choose another); the overlay is remembered
    let before = linked ? BF.nextFor(job, locId) : null;
    let ghost = sessionStorage.getItem('lapis.ghost') === '1';
    const paintBefore = async () => {
      if (!linked) return;
      const box = root.querySelector('.cam-before'), gimg = root.querySelector('.cam-ghost');
      const list = BF.forLoc(job, locId);
      box.hidden = !before;
      gimg.hidden = !before || !ghost;
      root.querySelectorAll('[data-ghost]').forEach((b) => b.classList.toggle('on', ghost));
      root.querySelector('.cam-ghost-btn').textContent = ghost ? 'Overlay on' : 'Overlay off';
      if (!before) return;
      const done = S.photos(jobId).filter((p) => p.pre_id && list.some((b) => b.id === p.pre_id)).length;
      box.querySelector('.n').textContent = before.n;
      box.querySelector('small').textContent = 'Photo ' + before.n + ' · ' + done + ' of ' + list.length + ' here taken again';
      box.querySelector('.cam-before-nav').hidden = list.length < 2;
      const u = await BF.url(job, before);
      if (u) { box.querySelector('img').src = u; gimg.src = u; }
    };
    paintBefore();
    // the corner: the newest photo on top, cards behind it once there are two or more, and how many (a tick once they have a comment)
    const paintStack = async (pop) => {
      const ps = groupPhotos(), top = ps[ps.length - 1];
      const all = ps.length + queued, here = Math.max(0, all - flying); // here: in the corner already; the rest are on their way
      stack.classList.toggle('empty', !here);
      stack.classList.toggle('done', group.done && here > 0);
      stack.dataset.n = String(Math.min(here, 3));
      stackN.innerHTML = group.done ? UI.icon.check : String(here);
      if (pop) { stackN.classList.remove('pop'); void stackN.offsetWidth; stackN.classList.add('pop'); }
      stack.setAttribute('aria-label', group.done ? 'Change the comment on these ' + U.plural(here, 'photo') : 'Comment ' + (here === 1 ? 'this photo' : 'these ' + here + ' photos'));
      const pinned = last && L.plans.ofPhoto(last) ? ' <span class="muted-w">· pinned</span>' : '';
      lastText.innerHTML = !all ? '<span class="muted-w">Take the photos of one defect, then tap the corner to comment on them.</span>'
        : group.done ? '<b>' + U.plural(all, 'photo') + '</b> · ' + U.esc(top ? top.comment : '') + pinned
        : '<b>' + U.plural(all, 'photo') + '</b> <span class="muted-w">· tap the corner to comment</span>' + pinned;
      if (top && !flying && !queued) { const u = await S.photoUrl(top, 'thumb'); if (u && !flying && !queued) stackImg.src = u; }
    };
    paint();
    paintStack();

    // the shot shrinks into the corner, so it's clear where it went and that the camera's ready for the next one
    const fly = (c) => {
      const s = document.createElement('canvas'), k = 480 / Math.max(c.width, c.height);
      s.width = Math.round(c.width * k); s.height = Math.round(c.height * k);
      s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
      const src = s.toDataURL('image/jpeg', 0.8);
      const from = video.getBoundingClientRect(), to = stack.querySelector('.cam-stack-pic').getBoundingClientRect();
      flying++;
      let landed = false;
      const land = () => { if (landed) return; landed = true; f.remove(); flying--; stackImg.src = src; paintStack(true); };
      const f = document.createElement('div');
      f.className = 'cam-fly'; f.style.backgroundImage = 'url("' + src + '")';
      if (!f.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { land(); return; }
      root.appendChild(f);
      const box = (r, i, rad, bw) => ({ left: r.left + i + 'px', top: r.top + i + 'px', width: r.width - 2 * i + 'px', height: r.height - 2 * i + 'px', borderRadius: rad + 'px', borderWidth: bw + 'px' });
      const a = f.animate([
        box(from, 0, 0, 0),
        Object.assign(box(from, Math.min(from.width, from.height) * 0.07, 18, 3), { offset: 0.28 }),
        box(to, 0, 14, 2),
      ], { duration: 540, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
      a.onfinish = land; a.oncancel = land;
    };

    async function start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { root.querySelector('.cam-fallback').hidden = false; return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (!video.isConnected) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = stream;
      } catch (e) {
        root.querySelector('.cam-fallback').hidden = false;
      }
    }
    start();
    // Where each photo is taken. The device starts finding its position as the camera opens; the first fix can take a few seconds.
    // A photo taken before it arrives is filled in when it does, if that's within a minute of the shot (gps_delay_s says how long
    // it took), including just after the camera is closed. A photo that gets no position keeps the reason (gps_issue: denied,
    // unavailable, waiting, unsupported or library), so its photo screen can say why.
    const LATE_MS = 60000;
    let gpsIssue = navigator.geolocation ? 'waiting' : 'unsupported';
    let pending = []; // photos taken before the first fix: { id, at }
    const fillPending = async (fix) => {
      const list = pending; pending = [];
      for (const x of list) {
        const p = S.get('photos', x.id); // the stored row (a comment may have been added since)
        if (!p || p.deleted_at || p.latitude != null) continue;
        const late = Date.now() - x.at;
        if (fix && late <= LATE_MS) {
          p.latitude = fix.lat; p.longitude = fix.lng; p.gps_accuracy_m = fix.acc; p.gps_delay_s = Math.max(1, Math.round(late / 1000)); p.gps_issue = null;
        } else p.gps_issue = gpsIssue === null ? 'waiting' : gpsIssue;
        await S.save('photos', p);
      }
    };
    const gotFix = (pos) => {
      gps = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
      gpsIssue = null;
      if (pending.length) fillPending(gps);
    };
    const noFix = (err) => {
      if (gps) return; // keep the last good position
      gpsIssue = err && err.code === 1 ? 'denied' : err && err.code === 2 ? 'unavailable' : 'waiting';
      if (gpsIssue === 'denied' && pending.length) fillPending(null); // the device won't give one, so stop waiting
    };
    if (navigator.geolocation) {
      try {
        watchId = navigator.geolocation.watchPosition(gotFix, noFix, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
      } catch (e) { gpsIssue = 'unsupported'; }
    }

    // where: the position to record; by default this device's position right now (the photo was just taken here).
    // issue: why there's no position, if there isn't one. shot: a photo from the shutter, already counted in the corner
    async function addBlob(blob, where, issue, shot) {
      const live = where === undefined;
      const at = Date.now();
      last = await S.addPhoto({ jobId, locationId: locId, blob, gps: live ? gps : where });
      if (last.latitude == null) {
        last.gps_issue = issue || (live ? gpsIssue || 'waiting' : 'library');
        await S.save('photos', last);
        if (live && last.gps_issue === 'waiting') pending.push({ id: last.id, at }); // filled in when the position arrives
      }
      if (before) { last.pre_id = before.id; await S.save('photos', last); before = BF.nextFor(job, locId, before.id); paintBefore(); } // matched to the before photo shown
      await L.plans.carry(last); // same spot as the last pinned photo in this location, so it's one tap per location
      if (job.status === 'draft') { job.status = 'on_site'; await S.save('jobs', job); }
      if (shot && shot.counted) { shot.counted = false; queued--; } // it's in the corner itself now
      if (group.done) group = { ids: [], done: false }; // the last pile has its comment: this photo starts a new one
      group.ids.push(last.id); keep();
      paint(); paintStack(!shot); // a photo from the library has no flight to the corner, so the number pops as it arrives
    }
    let lastShot = 0;
    function shoot() {
      if (!stream || !video.videoWidth) { root.querySelector('[data-native-hidden]').click(); return; }
      if (Date.now() - lastShot < 250) return; // a double tap is one photo
      lastShot = Date.now();
      const flash = root.querySelector('.cam-flash'); flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
      const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      if (group.done) { group = { ids: [], done: false }; keep(); } // the last pile has its comment: this photo starts a new one
      const shot = { counted: true };
      queued++;
      fly(c);
      paintStack();
      saving = saving.then(() => L.images.canvasToBlob(c, 'image/jpeg', 0.9)).then((blob) => addBlob(blob, undefined, undefined, shot))
        .catch((e) => { console.error(e); if (shot.counted) { shot.counted = false; queued--; } paintStack(); UI.toast('That photo couldn’t be saved. Take it again.'); });
    }
    function addFiles(files, fromLibrary) {
      const list = Array.from(files || []); // copy now: the input is cleared straight after
      saving = saving.then(async () => {
        for (const f of list) {
          // where it was taken: the position the camera wrote into the photo if there is one; a photo just taken with the phone's
          // camera uses this device's position; an older library photo without one gets none, rather than where you are now
          const own = await L.images.exifGps(f);
          if (own) await addBlob(f, own);
          else if (fromLibrary) await addBlob(f, null, 'library');
          else await addBlob(f); // just taken with the device's camera: this device's position, as for the shutter
        }
        if (list.length > 1) UI.toast(list.length + ' photos added to ' + locName());
      }).catch((e) => { console.error(e); UI.toast('A photo couldn’t be added'); });
    }

    // one comment for every photo in the corner: type it, hold to talk, or pick a defect already in the project
    const openGroup = async () => {
      await saving; // the last shots are in
      const ps = groupPhotos();
      if (!ps.length) { UI.toast('Take a photo first'); return; }
      L.items.commentSheet(job, ps, () => { group.done = true; keep(); paintStack(); }, { remove: removePhoto, focus: false });
    };
    // a bad shot: deleted from the corner (and the project) in the comment sheet
    const removePhoto = async (p) => {
      if (!(await UI.confirm('Delete this photo?', 'It will be removed from the project and the report.', 'Delete', true))) return false;
      await S.remove('photos', p.id);
      group.ids = group.ids.filter((id) => id !== p.id); keep();
      if (last && last.id === p.id) last = groupPhotos().slice(-1)[0] || null;
      paint(); paintStack(); paintBefore();
      return true;
    };
    // a ready-made comment (or the one before) for every photo in the corner. The same wording as an item already in the
    // project joins that item, word for word and with its tags; otherwise the tags follow the wording.
    const applyToGroup = async (text, source) => {
      await saving;
      const ps = groupPhotos();
      if (!ps.length) { UI.toast('Take a photo first'); return; }
      const I = L.items, same = I.group(jobId, S.reportOrder(jobId), {}).find((it) => !it.loose && it.key === I.key(text));
      for (const p of ps) {
        p.comment = same ? same.comment : text; p.comment_source = source;
        if (same) p.tags = same.tags.slice(); else delete p.tags;
        await S.save('photos', p);
      }
      group.done = true; keep(); paintStack();
    };

    // pin the last photo: tap where you're standing; the sheet closes itself so you can keep shooting
    const openPin = () => {
      if (!last) { UI.toast('Take a photo first'); return; }
      const n = S.reportOrder(jobId).findIndex((p) => p.id === last.id) + 1;
      const s = UI.sheet({ title: 'Photo ' + n + ': tap where you are', body: '<div class="plan-picker"></div>', onClose: () => paintStack() });
      L.plans.picker(s.el.querySelector('.plan-picker'), last, (p) => {
        if (!p.plan_id) return;
        UI.toast('Pinned. The next photos in ' + locName() + ' go on the same spot.');
        setTimeout(s.close, 350);
      });
    };

    root.addEventListener('click', async (e) => {
      if (e.target.closest('[data-shoot]')) return shoot();
      if (e.target.closest('[data-ghost]')) { ghost = !ghost; sessionStorage.setItem('lapis.ghost', ghost ? '1' : '0'); return paintBefore(); }
      const mv = e.target.closest('[data-bmove]');
      if (mv && before) {
        const list = BF.forLoc(job, locId), k = list.findIndex((b) => b.id === before.id);
        before = list[(k + Number(mv.getAttribute('data-bmove')) + list.length) % list.length];
        return paintBefore();
      }
      if (e.target.closest('[data-markup]')) {
        if (!last) { UI.toast('Take a photo first'); return; }
        if (await L.markup.open(last)) paintStack();
        return;
      }
      if (e.target.closest('[data-pinplan]')) return openPin();
      if (e.target.closest('[data-stack]') || e.target.closest('[data-comment]')) return openGroup();
      const sb = e.target.closest('[data-std]');
      if (sb) return applyToGroup(sb.getAttribute('data-std').replace('{location}', U.lowerFirst(locName())), 'standard');
      if (e.target.closest('[data-same]')) { // the comment before the photos in the corner
        await saving;
        const pile = new Set(group.ids);
        const prev = S.photos(jobId).filter((p) => !pile.has(p.id)).reverse().find((p) => (p.comment || '').trim());
        if (!prev) { UI.toast('No earlier comment in this project yet'); return; }
        return applyToGroup(prev.comment, 'standard');
      }
      if (e.target.closest('[data-loc]')) {
        const id = await UI.pickLocation(jobId, locId);
        if (id !== undefined) { locId = id; sessionStorage.setItem(key, id || ''); paint(); UI.toast('Now shooting: ' + locName()); if (linked) { before = BF.nextFor(job, locId); paintBefore(); } }
      }
    });
    root.addEventListener('change', (e) => {
      const inp = e.target.closest('input[type="file"]');
      if (inp) { addFiles(inp.files, inp.hasAttribute('data-library')); inp.value = ''; }
    });
    const onKey = (e) => { if ((e.key === ' ' || e.key === 'Enter') && !document.querySelector('.sheet-backdrop') && e.target === document.body) { e.preventDefault(); if (!e.repeat) shoot(); } };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('gesturestart', noZoom); // zooming works again everywhere else
      document.removeEventListener('gesturechange', noZoom);
      if (VP && VP_NORMAL !== null) VP.setAttribute('content', VP_NORMAL);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      // closed straight after a shot, before the position came: one last try for those photos
      if (pending.length && navigator.geolocation && gpsIssue !== 'denied') {
        navigator.geolocation.getCurrentPosition(
          (pos) => fillPending({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy }),
          (err) => { if (err && err.code === 1) gpsIssue = 'denied'; else if (err && err.code === 2) gpsIssue = 'unavailable'; fillPending(null); },
          { enableHighAccuracy: true, maximumAge: 15000, timeout: LATE_MS });
      }
    };
  };
})(window.Lapis);
