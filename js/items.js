/* Lapis: defect items. Photos with the same comment are one defect item (like an item in SiteCam): the comment says what
   the defect is, and the item's tags say what kind it is (Cracking, Patching, …). Tags are kept on each photo (photo.tags).
   A photo whose tags were never set takes them from the wording of its comment. */
(function (L) {
  'use strict';
  const I = {};

  // the same defect however it was typed: "Cracking to kerb." and "cracking to kerb" are one item
  I.key = (comment) => String(comment || '').trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').toLowerCase();

  I.GENERAL = 'General photographs';

  // the tags to choose from: the Condition phrases in the comment library, General photographs, then any others used in the project
  I.tagList = (jobId) => {
    const out = [];
    const add = (t) => { t = String(t || '').trim(); if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t); };
    L.store.phrases('condition').forEach((ph) => add(ph.text));
    add(I.GENERAL);
    if (jobId) L.store.photos(jobId).forEach((p) => (p.tags || []).forEach(add));
    return out;
  };

  // the part of a tag to look for in a comment: "Cracking" → "crac" (cracks, cracked), "Gouges" → "goug"; phrases whole
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const root = (tag) => {
    const t = tag.toLowerCase().replace(/colour/g, 'color');
    if (t === I.GENERAL.toLowerCase()) return 'general';
    if (/[\s/]/.test(t)) return t;
    const r = t.replace(/(ping|ting|king|ing|ies|es|s|ion)$/, '');
    return r.length >= 4 ? r : t;
  };
  // tags suggested by a comment's wording; a more exact tag wins ("Hairline cracking" rather than "Cracking" as well)
  I.autoTags = (comment, list) => {
    const c = ' ' + String(comment || '').toLowerCase().replace(/colour/g, 'color');
    if (!c.trim()) return [];
    const hits = list.filter((t) => new RegExp('[^a-z]' + reEsc(root(t))).test(c));
    return hits.filter((t) => !hits.some((o) => o !== t && /\s/.test(o) && o.toLowerCase().includes(root(t))));
  };
  I.tagsOf = (p, list) => (Array.isArray(p.tags) ? p.tags : I.autoTags(p.comment, list));

  // Group photos (given in report order) into items.
  // opts.by: 'comment' (default) or 'comment_location' (the same comment in two locations is two items)
  // opts.order: 'location' (default: where the first photo is in the report order), 'taken' (earliest photo first) or 'az'
  // opts.mergeLoose: photos with no comment join a "General photographs" item, if there is one
  // Returns [{ key, comment, photos, tags, locations, loose }]; photos with no comment are one item (loose: true) at the end.
  I.group = (jobId, photos, opts) => {
    opts = opts || {};
    const S = L.store, list = I.tagList(jobId);
    const byKey = new Map(), items = [], loose = [];
    photos.forEach((p) => {
      const k = I.key(p.comment);
      if (!k) { loose.push(p); return; }
      const key = opts.by === 'comment_location' ? k + '|' + (p.location_id || '') : k;
      let it = byKey.get(key);
      if (!it) { it = { key, comment: String(p.comment).trim(), photos: [] }; byKey.set(key, it); items.push(it); }
      it.photos.push(p);
    });
    if (loose.length) {
      const gen = opts.mergeLoose && items.find((it) => I.key(it.comment) === I.key(I.GENERAL));
      if (gen) gen.photos = gen.photos.concat(loose);
      else items.push({ key: '', comment: '', photos: loose, loose: true });
    }
    const t = (p) => p.taken_at || '';
    const byTime = (a, b) => (t(a) < t(b) ? -1 : t(a) > t(b) ? 1 : 0);
    const last = (a, b) => (a.loose ? 1 : 0) - (b.loose ? 1 : 0);
    if (opts.order === 'taken') {
      items.forEach((it) => it.photos.sort(byTime));
      items.sort((a, b) => last(a, b) || byTime(a.photos[0], b.photos[0]));
    } else if (opts.order === 'az') {
      items.sort((a, b) => last(a, b) || a.comment.localeCompare(b.comment, 'en', { sensitivity: 'base' }));
    }
    items.forEach((it) => {
      const tags = [], locs = [];
      it.photos.forEach((p) => {
        I.tagsOf(p, list).forEach((g) => { if (!tags.some((x) => x.toLowerCase() === g.toLowerCase())) tags.push(g); });
        const loc = S.get('locations', p.location_id);
        const name = loc ? loc.name : 'No location';
        if (!locs.includes(name)) locs.push(name);
      });
      it.tags = it.loose ? [] : tags;
      it.locations = locs;
    });
    return items;
  };

  // the photos in the report, in the order the report numbers them (by defect item, or photo by photo in report order)
  I.reportPhotos = (job) => {
    const S = L.store, s = L.reportOptions.settings(job);
    const inc = S.reportOrder(job.id).filter((p) => p.include_in_report !== false);
    if (s.layout !== 'items') return inc;
    return [].concat(...I.group(job.id, inc, { by: s.group, order: s.order, mergeLoose: true }).map((it) => it.photos));
  };

  // every tag on any of these photos, once each
  const tagsOfAll = (photos, list) => {
    const out = [];
    photos.forEach((p) => I.tagsOf(p, list).forEach((g) => { if (!out.some((x) => x.toLowerCase() === g.toLowerCase())) out.push(g); }));
    return out;
  };
  const tagChips = (list, tags) => list.concat(tags.filter((t) => !list.some((x) => x.toLowerCase() === t.toLowerCase())))
    .map((t) => '<button type="button" class="chip tagc' + (tags.includes(t) ? ' on' : '') + '" data-tag="' + L.U.esc(t) + '">' + L.U.esc(t) + '</button>').join('');

  // ---------- on the computer and the iPad: one comment (and its tags) for many photos at once ----------
  // o.remove(photo): the camera's photos in the corner: each has a delete button; resolves true if the photo went
  // o.focus === false: no cursor in the comment box to start with (the camera: the iPad's keyboard would cover the sheet)
  I.commentSheet = (job, photos, onDone, o) => {
    const S = L.store, UI = L.UI, U = L.U, esc = U.esc;
    o = o || {};
    photos = photos.slice();
    const list = I.tagList(job.id);
    const now = [...new Set(photos.map((p) => I.key(p.comment)).filter(Boolean))];
    const one = now.length === 1 && photos.every((p) => I.key(p.comment) === now[0]);
    const draft = { id: 'many', job_id: job.id, location_id: photos[0].location_id, comment: one ? photos[0].comment : '' };
    let tags = one ? tagsOfAll(photos, list) : [];
    let touched = one && photos.some((p) => Array.isArray(p.tags)); // tags chosen by hand stay; otherwise they follow the comment's wording
    const ids = new Set(photos.map((p) => p.id));
    const defects = I.group(job.id, S.reportOrder(job.id), {}).filter((it) => !it.loose);
    const strip = () => photos.slice(0, 14).map((p) => '<span class="bulk-th"><img data-photo-src="' + p.id + '" alt="">' +
        (o.remove ? '<button type="button" class="bulk-x" data-bulk-x="' + p.id + '" aria-label="Delete this photo">' + UI.icon.close + '</button>' : '') + '</span>').join('') +
      (photos.length > 14 ? '<span class="bulk-more">+' + (photos.length - 14) + '</span>' : '');
    const title = () => (photos.length === 1 ? 'Comment for this photo' : 'One comment for ' + U.plural(photos.length, 'photo'));
    const okLabel = () => UI.icon.check + 'Apply to ' + U.plural(photos.length, 'photo');
    const body = '<div class="bulk">' +
      '<div class="bulk-strip' + (o.remove ? ' big' : '') + '">' + strip() + '</div>' +
      (now.length > 1 ? '<p class="small muted bulk-note">These photos have ' + now.length + ' different comments now. Applying gives them all this one.</p>' : '') +
      (defects.length ? '<div class="chip-group cap"><div class="chip-head"><span class="label-caps">Defects already in this project</span><button type="button" class="chip-more" data-more>Show all</button></div>' +
        '<div class="chips scroll">' + defects.map((it, i) => '<button type="button" class="chip std" data-defect="' + i + '">' + esc(it.comment) + '<span class="chip-n">' + it.photos.length + '</span></button>').join('') + '</div></div>' : '') +
      UI.composer.html(draft, { bulk: true }) +
      '<div class="chip-group cap"><div class="chip-head"><span class="label-caps">Tags</span><button type="button" class="chip-more" data-more>Show all</button></div>' +
        '<div class="chips scroll" data-tags>' + tagChips(list, tags) + '</div></div>' +
      '<div class="row bulk-actions"><button type="button" class="btn btn-ghost" data-bulk-cancel>Cancel</button>' +
        '<button type="button" class="btn btn-primary" data-bulk-ok>' + okLabel() + '</button></div></div>';
    let api = null;
    const sh = UI.sheet({ title: title(), cls: 'sheet-wide', body, onClose: () => { if (api) api.destroy(); } });
    const root = sh.el;
    const ta = root.querySelector('.comment-input');
    const drawTags = () => { root.querySelector('[data-tags]').innerHTML = tagChips(list, tags); };
    api = UI.composer.bind(root, draft, { draft: true, onChange: (d) => { if (!touched) { tags = I.autoTags(d.comment, list); drawTags(); } } });
    UI.hydrate(root);
    if (o.focus !== false) setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);

    // the camera: a bad shot deleted here; the sheet goes once there are none left
    const removeOne = async (id) => {
      const p = photos.find((q) => q.id === id);
      if (!p || !(await o.remove(p))) return;
      photos = photos.filter((q) => q !== p); ids.delete(p.id);
      if (!photos.length) { sh.close(); return; }
      const st = root.querySelector('.bulk-strip');
      st.innerHTML = strip(); UI.hydrate(st);
      root.parentElement.querySelector('.sheet-head .h-small').textContent = title();
      root.querySelector('[data-bulk-ok]').innerHTML = okLabel();
    };

    const apply = async () => {
      const text = ta.value.trim();
      if (!text) { UI.toast('Write the comment first'); ta.focus(); return; }
      const same = defects.find((it) => it.key === I.key(text));
      const final = same ? same.comment : text; // joining an item: word for word the same comment as the photos already in it
      for (const p of photos) { p.comment = final; p.comment_source = draft.comment_source || 'typed'; p.tags = tags.slice(); await S.save('photos', p); }
      // one item, one set of tags: photos already in that item take the same tags
      if (same) for (const p of same.photos) if (!ids.has(p.id)) { p.tags = tags.slice(); await S.save('photos', p); }
      api.destroy(); api = null;
      sh.close();
      UI.toast((same ? 'Added to the item “' + same.comment.slice(0, 40) + (same.comment.length > 40 ? '…' : '') + '”: ' : 'Comment added to ') + U.plural(photos.length, 'photo'));
      if (onDone) onDone();
    };
    root.addEventListener('click', (e) => {
      const x = e.target.closest('[data-bulk-x]');
      if (x && o.remove) { removeOne(x.getAttribute('data-bulk-x')); return; }
      const d = e.target.closest('[data-defect]');
      if (d) {
        const it = defects[Number(d.getAttribute('data-defect'))];
        ta.value = it.comment; ta.dispatchEvent(new Event('input'));
        tags = it.tags.slice(); drawTags(); // an existing item: its tags come with it
        return;
      }
      const t = e.target.closest('[data-tag]');
      if (t) {
        const g = t.getAttribute('data-tag');
        touched = true;
        tags = tags.includes(g) ? tags.filter((x) => x !== g) : tags.concat(g);
        t.classList.toggle('on', tags.includes(g));
        return;
      }
      if (e.target.closest('[data-bulk-cancel]')) { sh.close(); return; }
      if (e.target.closest('[data-bulk-ok]')) apply();
    });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); apply(); } });
  };

  // ---------- tags for some photos (an item, or the photos picked) ----------
  I.tagSheet = (job, photos, onDone) => {
    const S = L.store, UI = L.UI, U = L.U;
    const list = I.tagList(job.id);
    let tags = tagsOfAll(photos, list);
    const sh = UI.sheet({ title: 'Tags', cls: 'sheet-wide', body: '<div class="tagsheet">' +
      '<p class="small muted" style="margin:0 2px 12px">Tags for ' + U.plural(photos.length, 'photo') + '. They print with the item in the report, like SiteCam’s tags.</p>' +
      '<div class="chips" data-tags>' + tagChips(list, tags) + '</div>' +
      '<form class="row tag-add"><input class="input" name="t" placeholder="Add a tag" autocomplete="off"><button class="btn btn-ghost">' + UI.icon.plus + 'Add</button></form>' +
      '<div class="row bulk-actions"><button type="button" class="btn btn-ghost" data-bulk-cancel>Cancel</button>' +
        '<button type="button" class="btn btn-primary" data-bulk-ok>' + UI.icon.check + 'Save tags</button></div></div>' });
    const root = sh.el;
    const draw = () => { root.querySelector('[data-tags]').innerHTML = tagChips(list, tags); };
    root.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const v = e.target.t.value.trim();
      if (v && !tags.some((x) => x.toLowerCase() === v.toLowerCase())) { tags.push(v); draw(); }
      e.target.t.value = '';
    };
    root.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tag]');
      if (t) { const g = t.getAttribute('data-tag'); tags = tags.includes(g) ? tags.filter((x) => x !== g) : tags.concat(g); t.classList.toggle('on', tags.includes(g)); return; }
      if (e.target.closest('[data-bulk-cancel]')) { sh.close(); return; }
      if (e.target.closest('[data-bulk-ok]')) {
        for (const p of photos) { p.tags = tags.slice(); await S.save('photos', p); }
        sh.close();
        UI.toast(tags.length ? 'Tags saved' : 'Tags cleared');
        if (onDone) onDone();
      }
    });
  };

  // ---------- change an item's comment: it changes on every photo in the item ----------
  I.rename = async (job, item, onDone) => {
    const S = L.store, UI = L.UI, U = L.U;
    const text = await UI.prompt('Change the comment', 'The comment on all ' + U.plural(item.photos.length, 'photo') + ' in this item', item.comment, 'Change');
    if (!text || text === item.comment) return;
    const other = I.group(job.id, S.reportOrder(job.id), {}).find((it) => !it.loose && it.key !== item.key && it.key === I.key(text));
    for (const p of item.photos) { p.comment = text; p.comment_source = 'typed'; await S.save('photos', p); }
    UI.toast(other ? 'Joined to the item with the same comment' : 'Comment changed on ' + U.plural(item.photos.length, 'photo'));
    if (onDone) onDone();
  };

  L.items = I;
})(window.Lapis);
