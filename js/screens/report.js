/* Lapis: Astrea Condition Assessment Report (Internal Template 2026 Universal), built from the job */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const LAMBDA = UI.LAMBDA;
  // navy band across the top of each page, with a Lapis-blue edge along its slope
  const BAND = '<svg class="rp-band" viewBox="0 0 794 170" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 794,0 794,152 0,94" fill="#1F68DB"/><polygon points="0,0 794,0 794,144 0,86" fill="#1D2741"/></svg>';
  const BRAND = '<div class="rp-brand"><img src="assets/brand/astrea-logo-white.png" alt="Astrea"><div class="slogan">Consult.<br>Manage.<br>Deliver.</div></div>';
  // aerial pictures already drawn, so a report laid out again (a change of option in the preview) shows them straight away
  const mapMemo = new Map();
  const mapImage = (job, w, h, pins, o) => {
    const k = [job.id, job.latitude, job.longitude, JSON.stringify(job.site_boundary || null), w, h, JSON.stringify(pins || []), o && o.mini ? 1 : 0].join('|');
    if (!mapMemo.has(k)) {
      if (mapMemo.size > 80) mapMemo.clear();
      const p = L.siteMap.image(job, w, h, pins, o).catch(() => null);
      p.then((src) => { if (!src) mapMemo.delete(k); }); // not had (offline): try again next time
      mapMemo.set(k, p);
    }
    return mapMemo.get(k);
  };

  async function build(jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) return null;
    const org = S.org();
    const tpl = S.template(job);
    const B = Object.assign({}, L.demo.BLOCKS, (tpl && tpl.blocks) || {});
    // templates set up before the report showed dates only still say the photos carry an exact time stamp: they get the new wording
    B.photographs = (B.photographs || []).map((t) => t.replace('include an exact time stamp detailing time of inspection', 'show the date of inspection'));
    // the sign-off (Settings › Report sign-off): who approves the reports, their position and signature, dated with the report's date,
    // in 1.1 Document Control and 1.1.2 Authenticity. Not set up: left blank, to be signed by hand. Report Sign-off (1.3) is left blank.
    const so = { name: (org.signoff_name || '').trim(), position: (org.signoff_position || '').trim(), sig: org.signoff_signature_path || null };
    const reportBy = S.profile(job.report_by_id);
    // everyone who inspected the site: the surveyor, and the people whose photos were combined in
    const inspectors = [job.surveyor_id].concat(job.inspector_ids || []).filter((id, i, a) => id && a.indexOf(id) === i)
      .map((id) => S.profile(id)).filter(Boolean).map((p) => p.full_name);
    const inspectedBy = inspectors.length > 1 ? inspectors.slice(0, -1).join(', ') + ' and ' + inspectors[inspectors.length - 1] : inspectors.join('');
    // how it's set out (Make report's options, js/report-options.js)
    const RS = L.reportOptions.settings(job);
    const byItem = RS.layout === 'items';
    const perPage = RS.per_page;
    const included = S.reportOrder(jobId).filter((p) => p.include_in_report !== false);
    // by defect item: photos with the same comment together (js/items.js), numbered in that order; otherwise in report order
    const items = byItem ? L.items.group(jobId, included, { by: RS.group, order: RS.order, mergeLoose: true }) : null;
    const photos = byItem ? [].concat(...items.map((it) => it.photos)) : included;
    const numOf = new Map(photos.map((p, i) => [p.id, i + 1]));
    const itemOf = new Map();
    if (byItem) items.forEach((it, i) => it.photos.forEach((p) => itemOf.set(p.id, i + 1)));
    // the numbers on the floor plans and each item's small map: item numbers, or photo numbers
    const itemPins = byItem && RS.pins === 'items';
    const pinNo = (p) => (itemPins ? itemOf.get(p.id) : numOf.get(p.id));
    const plans = S.all('floor_plans').filter((f) => f.job_id === jobId).sort(U.byOrder);
    const signedOff = job.status === 'approved' || job.status === 'issued';
    const reportDate = job.report_date || U.todayISO();
    const kind = job.report_kind === 'post_construction' ? 'Post-Construction' : 'Pre-Construction';
    const esc = U.esc;
    const paras = (arr) => (arr || []).map((t) => '<p>' + esc(t) + '</p>').join('');
    const bullets = (arr) => '<ul>' + (arr || []).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>';
    const draftMark = signedOff ? '' : '<div class="rp-draft">DRAFT</div>';
    // footer on every inside page: the report and job on the left, the page number on the right
    const foot = (n) => '<div class="rp-foot"><span>' + kind + ' Dilapidation Report · Job No: ' + esc(job.job_number) + '</span><b>' + n + '</b></div>';

    // ---- assemble pages (page 1 = cover) ----
    const pages = [];
    const toc = {};
    const add = (body, opts) => {
      opts = opts || {};
      const n = pages.length + 1;
      (opts.toc || []).forEach((k) => { toc[k] = n; });
      pages.push('<section class="rp">' + BAND + BRAND + '<div class="rp-body' + (opts.tight ? ' tight' : '') + '">' + body + '</div>' +
        (opts.after || '') + foot(n) + draftMark + '</section>');
    };

    const coverAddr = [[job.address, job.suburb].filter(Boolean).join(', '), [job.state, job.postcode].filter(Boolean).join(' ')].filter(Boolean).join(' ');
    pages.push('<section class="rp rp-cover"><svg class="lambda" viewBox="0 0 77.324 90.004" aria-hidden="true"><path d="' + LAMBDA + '" fill="#fff"/></svg>' +
      '<div class="center"><img src="assets/brand/astrea-logo-white.png" alt="Astrea"><div class="bar"></div><div class="kind">' + kind + '</div><div class="title">Dilapidation Report</div></div>' +
      '<div class="cv-foot"><div class="wide"><span>Site</span>' + esc(coverAddr || '—') + '</div><div><span>Job No:</span>' + esc(job.job_number || '') + '</div>' +
        '<div><span>Client</span>' + esc(job.client_name || '—') + '</div><div><span>Date</span>' + esc(U.fmtDateNum(reportDate)) + '</div></div>' + draftMark + '</section>');

    const soDate = so.name || so.sig ? U.fmtDateNum(reportDate) : '';
    const soSig = so.sig ? '<img class="rp-sig" data-signoff alt="">' : '';
    add('<h2 class="rp-h">1.1 Document Control</h2>' +
      '<table class="rp-table sp"><tr><th>Approved by:</th><td>' + esc(so.name) + '</td></tr>' +
      '<tr><th>Position:</th><td>' + esc(so.position) + '</td></tr>' +
      '<tr><th>Signed:</th><td>' + soSig + '</td></tr>' +
      '<tr><th>Date:</th><td>' + esc(soDate) + '</td></tr>' +
      '<tr><th>Job No:</th><td>' + esc(job.job_number) + '</td></tr></table>' +
      '<div class="rp-caps">Qualification</div>' + paras(B.qualification) +
      '<div class="rp-center" style="margin-top:60px;line-height:2.2;font-size:12.5px">' + esc(org.name) + '<br>ABN ' + esc(org.abn || '') + '<br>' + esc(org.address || '') + '</div>',
      { toc: ['1.1'] });

    add('<h2 class="rp-h">1.1.1 Disclaimer</h2><p>' + esc(B.disclaimer_intro) + '</p>' +
      '<ul style="font-weight:500">' + B.disclaimer_points.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' + paras(B.disclaimer_body) +
      '<h2 class="rp-h sp" style="margin-top:56px">1.1.2 Authenticity</h2><p>' + esc(B.authenticity) + '</p>' +
      '<div class="row" style="margin-top:26px;gap:16px;font-weight:500"><span>SIGNED:</span><span class="rp-sigline">' + soSig + '</span>' +
      '<span style="margin-left:auto">DATED:</span><span><span class="rp-sigline" style="width:110px">' + esc(soDate) + '</span></span></div>',
      { toc: ['1.1.1', '1.1.2'] });

    const tocAt = pages.length; add('', { toc: ['1.2'] }); // filled in once page numbers are known

    // when the inspection ran, for the weather: the first and last photo taken on the inspection day (or overall, if none match
    // that day). The report itself prints dates only, no times.
    const localDay = (iso) => { const d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const timed = photos.filter((p) => p.taken_at).map((p) => p.taken_at).sort();
    const onDay = timed.filter((t) => localDay(t) === job.inspection_date);
    const shot = onDay.length ? onDay : timed;
    const wxAt = (job.latitude != null ? [job.latitude, job.longitude] : (photos.find((p) => p.latitude != null) || null));
    const wxPos = Array.isArray(wxAt) ? wxAt : wxAt ? [wxAt.latitude, wxAt.longitude] : null;

    const intro = 'This report has been prepared on behalf of the client for works relating to ' + (job.works_description || 'the proposed works') + '.';
    // post-construction, linked to the pre-construction survey: each photo beside the matching before photo, and a count of how they compare
    // (linked: there is a pre-construction survey to compare with; pairs: its photos print beside the new ones, an option)
    const BF = L.before, linked = BF.linked(job), pairs = linked && RS.before;
    const preOn = linked && job.pre.inspection_date ? ' undertaken on ' + U.fmtDateLong(job.pre.inspection_date) : '';
    const cmpNote = linked ? 'This post-construction survey should be read in conjunction with the pre-construction dilapidation survey' + preOn + ' (Job No: ' + job.pre.job_number + ').' +
      (pairs ? ' Where available, each photograph is presented alongside the corresponding pre-construction photograph, with any change in condition noted.' : '') : '';
    const cmp = linked ? BF.counts(photos) : null;
    const cmpBlock = linked ? '<div class="rp-caps">Comparison with pre-construction survey:</div>' +
      '<table class="rp-table std rp-count rp-cmp"><tr><th>No change</th><th>New damage</th><th>Worse</th><th>Not compared</th><th class="tot">Total</th></tr><tr>' +
      ['none', 'new', 'worse', 'open'].map((k) => '<td>' + cmp[k] + '</td>').join('') + '<td class="tot">' + photos.length + '</td></tr></table>' : '';
    const sumBlock = cmpBlock; // (the defect summary that was here is gone: it isn't in Astrea's template)
    // room for it on the Site Particulars page? (measured: with short notes it fits with about 60 px to spare, enough for a line
    // or two more of notes and a two-line address)
    const sumHere = (job.additional_notes || '').length + (job.works_description || '').length + (job.additional_notes ? 60 : 0) < 200;
    add('<h2 class="rp-h">1.3 Site Particulars</h2><table class="rp-table compact">' +
      '<tr><th>Address:</th><td colspan="3">' + esc([job.address, job.suburb].filter(Boolean).join(', ')) + '</td></tr>' +
      '<tr><th>State:</th><td>' + esc(job.state || '') + '</td><th style="width:18%">Postcode:</th><td>' + esc(job.postcode || '') + '</td></tr>' +
      '<tr><th>Date of Inspection:</th><td colspan="3">' + esc(U.fmtDateLong(job.inspection_date)) + '</td></tr>' +
      (shot.length ? '<tr><th>Weather:</th><td colspan="3" data-weather></td></tr>' : '') +
      '<tr><th>Inspected By:</th><td colspan="3">' + esc(inspectedBy) + '</td></tr>' +
      '<tr><th>Client:</th><td colspan="3">' + esc(job.client_name || '') + '</td></tr>' +
      '<tr><th>Survey Type:</th><td colspan="3">' + esc(job.survey_type || '') + '</td></tr>' +
      '<tr><th>Access:</th><td colspan="3">' + esc(job.access || '') + '</td></tr>' +
      '<tr><th>Property Owner:</th><td colspan="3">' + esc(job.property_owner || '') + '</td></tr>' +
      '<tr><th>Date of Report:</th><td colspan="3">' + esc(U.fmtDateLong(reportDate)) + '</td></tr>' +
      '<tr><th>Report By:</th><td colspan="3">' + esc(reportBy ? reportBy.full_name : '') + '</td></tr>' +
      '<tr><th>Report Sign-off:</th><td colspan="3"></td></tr></table>' +
      (shot.length ? '<p class="rp-tnote" data-weather-note hidden>Weather conditions are taken from Open-Meteo historical weather records for the site.</p>' : '') +
      '<div class="rp-caps">Additional notes:</div><p>' + esc(intro) + '</p>' + (cmpNote ? '<p>' + esc(cmpNote) + '</p>' : '') +
        (job.additional_notes ? '<p>' + esc(job.additional_notes) + '</p>' : '') + (sumHere ? sumBlock : ''),
      { toc: ['1.3'] });
    // long additional notes leave no room, so the comparison goes on the next page instead
    if (sumBlock && !sumHere) add(sumBlock.replace('rp-caps"', 'rp-caps" style="margin-top:0"'));

    // 1.3.1 Site Plan: an aerial picture with the site outlined (from the site box in New project or Details); only once the site is on the map.
    // The site only: the markers for where the photos were taken are on the site plan after the schedule of items (by defect item).
    const hasSite = job.latitude != null && job.longitude != null;
    const outlined = hasSite && Array.isArray(job.site_boundary) && job.site_boundary.length >= 3;
    let figures = 0;
    let sitePins = [], pinH = 560; // by defect item: the numbered markers on the site plan before item 1, and how tall it prints
    if (hasSite && RS.site_plan) {
      const where = [job.address, job.suburb, [job.state, job.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      add('<h2 class="rp-h">1.3.1 Site Plan</h2>' +
        '<div class="rp-site"><img data-site-plan alt="Aerial view of the site"><span></span></div>' +
        '<p class="rp-center rp-fig">Figure ' + (++figures) + ' – Aerial view of ' + esc(where || 'the site') + '</p>',
        { toc: ['1.3.1'], after: '<div class="rp-note">* ' + (outlined ? 'The site boundary shown in red is indicative only and is not a survey.' : 'The red marker shows the approximate location of the site and is indicative only.') + '</div>' });
    }


    add('<h2 class="rp-h">1.4 Inspection and Report</h2>' + paras(B.inspection) +
      '<h2 class="rp-h sp">1.4.1 Photographs</h2>' + paras(B.photographs) +
      '<h2 class="rp-h sp">1.4.2 Exclusions</h2><p>' + esc(B.exclusions_intro) + '</p>' + bullets(B.exclusions),
      { toc: ['1.4', '1.4.1', '1.4.2'] });

    add('<div class="rp-caps" style="margin-top:0">Disclaimer</div><p>' + esc(B.disclaimer2) + '</p>' +
      '<h2 class="rp-h sp">1.4.3 Access</h2><p>' + esc(B.access_intro) + '</p>' + bullets(B.access_points) +
      '<p>' + esc(B.access_not_intro) + '</p>' + bullets(B.access_not) + '<p>' + esc(B.access_outro) + '</p>',
      { toc: ['1.4.3'] });

    if (RS.definitions) {
      const defs = S.all('definitions').sort(U.byOrder);
      const defHtml = (list) => '<div class="rp-defs">' + list.map((d) => '<p><b>' + esc(d.term) + '</b> – ' + esc(d.definition) + '</p>').join('') + '</div>';
      add('<h2 class="rp-h">1.5 Definitions and Classifications</h2><p>' + esc(B.definitions_intro) + '</p>' +
        '<h2 class="rp-h sp" style="margin-top:22px">1.5.1 General Definitions</h2>' + defHtml(defs.slice(0, 14)), { toc: ['1.5', '1.5.1'] });
      add(defHtml(defs.slice(14)));
      add('<h2 class="rp-h">1.5.2 Australian Standards</h2><p>' + esc(B.standards_intro) + '</p>' +
        '<table class="rp-table std" style="margin-top:18px"><tr><th>Type</th><th>Definition</th></tr>' +
        S.all('classifications').sort(U.byOrder).map((c) => '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.definition) + '</td></tr>').join('') + '</table>',
        { toc: ['1.5.2'] });
    }

    // the pins on a floor plan: photo numbers, or item numbers (each item once on a pin)
    const planPins = (pl) => {
      if (!itemPins) return L.plans.pins(pl, photos);
      const groups = [];
      photos.forEach((p) => {
        if (p.plan_id !== pl.id || p.plan_x == null) return;
        const n = itemOf.get(p.id);
        const g = groups.find((q) => Math.abs(q.x - p.plan_x) < 0.012 && Math.abs(q.y - p.plan_y) < 0.012);
        if (g) { g.photos.push(p); if (!g.nums.includes(n)) g.nums.push(n); } else groups.push({ x: p.plan_x, y: p.plan_y, photos: [p], nums: [n] });
      });
      groups.forEach((g) => { g.nums.sort((a, b) => a - b); g.label = L.plans.range(g.nums); });
      return groups;
    };
    if (RS.floor_plans) {
      const planPages = plans.length ? plans : [null];
      planPages.forEach((pl, i) => add(
        '<h2 class="rp-h">2.1 Appendix – Floor Plan</h2>' +
        // the plan with numbered pins: the photo numbers (or item numbers) in this report
        '<div class="rp-plan">' + (pl ? L.plans.view(pl, { groups: planPins(pl), fit: [624, 638] }) : '<span>No floor plan added</span>') + '</div>' +
        (pl && pl.caption ? '<p class="rp-center" style="margin-top:8px">Figure ' + (figures + i + 1) + ' – ' + esc(pl.caption) + '</p>' : ''),
        { toc: i === 0 ? ['2.1'] : [], after: '<div class="rp-note">* ' + esc(B.floorplan_note) + (pl && itemPins ? ' Numbers on the plan are item numbers.' : '') + '</div>' }));
    }

    const docStart = pages.length + 1;
    pages.push('<section class="rp">' + BAND + BRAND + '<div class="rp-divider"><div class="big">CONDITION ASSESSMENT DOCUMENTATION</div><p class="rp-center">' + esc(B.documentation_intro) + '</p></div>' + foot(docStart) + draftMark + '</section>');
    toc.doc = docStart;

    // extra caption lines, in plain text like the rest of the caption
    const extra = (p) => (p.classification ? '<div class="ex">Classification: ' + esc(p.classification) + '</div>' : '') +
      (p.crack_mm ? '<div class="ex">Crack width: ' + esc(String(p.crack_mm)) + ' mm</div>' : '');
    // o (photo by photo): the box sizes worked out for the page; without it the stylesheet's sizes (the before | now pairs)
    const photoBox = (p, n, o) => {
      o = o || {};
      const loc = S.get('locations', p.location_id);
      const time = RS.cap_time && p.taken_at ? U.fmtDateTime(p.taken_at) : ''; // the date and time taken
      return '<div class="rp-photo"' + (o.h ? ' style="height:' + o.h + 'px"' : '') + '>' +
        '<div class="img"' + (o.w ? ' style="width:' + o.w + 'px;height:' + o.ih + 'px"' : '') + '><img data-photo-src="' + p.id + '" data-variant="report" alt=""></div><div class="cap">' +
        '<div class="hd"><span class="ph">Photo ' + n + '</span>' + (RS.cap_location ? '<span class="loc">' + esc(loc ? loc.name : 'No location') + '</span>' : '') +
          // post-construction: how it compares with the photo beside it (No change / New damage / Worse), as plain text at the end of the line
          (linked && p.change ? '<span class="chg">' + esc(BF.changeLabel(p.change)) + '</span>' : '') +
          (o.timeInHead && time ? '<span class="tm">' + esc(time) + '</span>' : '') + '</div>' +
        (RS.cap_comment ? '<div class="cm"' + (o.clamp ? ' style="-webkit-line-clamp:' + Math.max(1, o.clamp - (RS.cap_extra && !o.noExtra ? (p.classification ? 1 : 0) + (p.crack_mm ? 1 : 0) : 0)) + '"' : '') + '>' + esc(p.comment || '—') + '</div>' : '') +
        (RS.cap_extra && !o.noExtra ? extra(p) : '') +
        (!o.timeInHead && time ? '<div class="meta">' + esc(time) + '</div>' : '') + '</div></div>';
    };
    const beforeBox = (p) => {
      const b = BF.get(job, p.pre_id);
      if (!b) return '<div class="rp-photo rp-before"><div class="img rp-nopre"><span>No corresponding pre-construction photograph</span></div><div class="cap"><div class="hd"><span class="ph pre">Pre-construction</span></div></div></div>';
      return '<div class="rp-photo rp-before"><div class="img"><img data-before-src="' + esc(b.id) + '" data-job="' + job.id + '" alt=""></div><div class="cap">' +
        '<div class="hd"><span class="ph pre">Pre-construction</span><span class="loc">Photo ' + b.n + ', Job No: ' + esc(job.pre.job_number) + '</span></div>' +
        '<div class="cm">' + esc(b.comment || '—') + '</div>' + extra(b) +
        '<div class="meta">' + U.fmtDateTime(b.taken_at) + '</div></div></div>';
    };

    const W = 626, H = 837; // the inside of a photo page (the tight body), in px
    const ASPECT = { landscape: 4 / 3, square: 1, portrait: 3 / 4 }[RS.shape] || 4 / 3;
    const MAP_W = 210, MAP_H = 140; // the small map beside an item
    let itemMaps = []; // by defect item: the pins on each item's map
    if (!byItem && pairs) {
      // linked post-construction survey: before | now, in rows (2 photos a page = 1 pair, 4 = 2 pairs, 6 = 3 pairs)
      const step = Math.max(1, Math.min(perPage, 6) / 2);
      for (let i = 0; i < photos.length; i += step) {
        const chunk = photos.slice(i, i + step);
        add('<div class="rp-pairs n' + step + '">' + chunk.map((p, k) => '<div class="rp-pair">' + beforeBox(p) + photoBox(p, i + k + 1) + '</div>').join('') + '</div>', { tight: true });
      }
    } else if (!byItem) {
      // photo by photo: each photo as big as the page allows, close together, at the shape chosen; 2 a page sit beside their captions
      const g = {
        2: { rows: 2, cap: 0, gap: 24, clamp: 12 },
        4: { rows: 2, cap: 92, gap: 14, clamp: 3 },
        6: { rows: 3, cap: 62, gap: 12, clamp: 2, head: true, noExtra: true },
        8: { rows: 4, cap: 44, gap: 10, clamp: 1, head: true, noExtra: true },
      }[perPage];
      let w, ih;
      if (perPage === 2) { w = Math.min(470, ((H - g.gap) / 2) * ASPECT); ih = w / ASPECT; }
      else { w = (W - 8) / 2; ih = Math.min(w / ASPECT, (H - g.rows * g.cap - (g.rows - 1) * g.gap) / g.rows); }
      w = Math.floor(w); ih = Math.floor(ih);
      const h = ih + g.cap;
      const pad = Math.max(0, Math.floor((H - g.rows * h - (g.rows - 1) * g.gap) / 2)); // the same on every page, the last one too
      const o = { w, ih, h, clamp: g.clamp, timeInHead: g.head, noExtra: g.noExtra };
      for (let i = 0; i < photos.length; i += perPage) {
        add('<div class="rp-photos g' + perPage + '" style="padding-top:' + pad + 'px;row-gap:' + g.gap + 'px">' +
          photos.slice(i, i + perPage).map((p, k) => photoBox(p, i + k + 1, o)).join('') + '</div>', { tight: true });
      }
    } else if (items.length) {
      // by defect item: the item's heading (its comment, location, tags, date, and a small map of where its photos were taken),
      // then all of its photos edge to edge, 4 px apart, the date on each.
      // Photos per page sets the grid: 2 a page is one column of two, 4, 6 and 8 are two columns of two, three or four rows
      // (before | now: a pair a row). A page holds no more than that many, and the photos are as big as that many can be
      // under an item's heading: two across fill the width (trimmed top and bottom when the height runs short, as in photo by
      // photo); one across keeps the shape chosen, centred.
      const G = 4, cols = pairs || perPage > 2 ? 2 : 1, rowsPer = perPage / cols;
      const cw = (W - G * (cols - 1)) / cols;
      let ch = 0, cellW = 0; // set once the headings are measured, below
      const ITEM_GAP = 26, HEAD_GAP = 8;
      const short = (arr, k) => (arr.length > k ? arr.slice(0, k).join(', ') + ' and ' + (arr.length - k) + ' more' : arr.join(', '));
      const defect = (it) => (it.loose ? L.items.GENERAL : it.comment);
      const range = (it) => L.plans.range(it.photos.map((p) => numOf.get(p.id)));
      // every item has its small map (with Map on, once the site is on the map); one with no photo taken near the site shows the
      // site without a marker, and says why
      const showMaps = hasSite && RS.show_map;
      itemMaps = items.map((it) => (showMaps ? it.photos.map((p) => ({ n: pinNo(p), lat: p.latitude, lng: p.longitude })).filter((q) => L.siteMap.near(job, q.lat, q.lng)) : []));
      const noPin = (it) => (it.photos.some((p) => p.latitude != null && p.longitude != null) ? 'Taken away from the site' : 'Location not recorded');
      const head = (it, i) => {
        const days = [...new Set(it.photos.filter((p) => p.taken_at).map((p) => U.fmtDate(p.taken_at)))];
        const meta = [];
        if (RS.show_location) meta.push(['Location', esc(short(it.locations, 4))]);
        if (RS.show_tags && it.tags.length) meta.push(['Tags', it.tags.map((t) => '<span class="tg">' + esc(t) + '</span>').join('')]);
        if (RS.show_date && days.length) meta.push(['Date', esc(short(days, 3))]);
        return '<div class="rp-item">' +
          '<div class="rp-ibar"><span class="no">Item ' + (i + 1) + '</span><span class="ct">' +
            (RS.show_numbers ? (it.photos.length > 1 ? 'Photos ' : 'Photo ') + range(it) : U.plural(it.photos.length, 'photo')) + '</span></div>' +
          '<div class="rp-ibody"><div class="rp-itext"><div class="rp-idef">' + esc(defect(it)) + '</div>' +
            (meta.length ? '<div class="rp-imeta">' + meta.map((m) => '<div><span class="k">' + m[0] + '</span><span class="v">' + m[1] + '</span></div>').join('') + '</div>' : '') + '</div>' +
            (showMaps ? '<div class="rp-imap" style="width:' + MAP_W + 'px;height:' + MAP_H + 'px"><img data-item-map="' + i + '" data-n="' + itemMaps[i].map((q) => q.n).join(',') + '" alt=""><span>Map not available</span>' +
              (itemMaps[i].length ? '' : '<em>' + noPin(it) + '</em>') + '</div>' : '') +
          '</div></div>';
      };
      const cont = (i) => '<div class="rp-ibar cont"><span class="no">Item ' + (i + 1) + '</span><span class="ct">continued</span></div>';
      const stamp = (bits) => (bits ? '<span class="st">' + bits + '</span>' : '');
      const cell = (p) => '<div class="rp-cell" style="height:' + ch + 'px"><img data-photo-src="' + p.id + '" data-variant="report" alt="">' +
        stamp((RS.show_numbers ? '<b>' + numOf.get(p.id) + '</b>' : '') + (RS.show_stamp && p.taken_at ? '<span>' + esc(U.fmtDateTime(p.taken_at)) + '</span>' : '') +
          (linked && p.change ? '<i>' + esc(BF.changeLabel(p.change)) + '</i>' : '')) + '</div>';
      const beforeCell = (p) => {
        const b = BF.get(job, p.pre_id);
        if (!b) return '<div class="rp-cell none" style="height:' + ch + 'px"><span>No corresponding pre-construction photograph</span></div>';
        return '<div class="rp-cell" style="height:' + ch + 'px"><img data-before-src="' + esc(b.id) + '" data-job="' + job.id + '" alt="">' +
          stamp('<b class="pre">Before</b><span>Photo ' + b.n + (RS.show_stamp && b.taken_at ? ' · ' + esc(U.fmtDateTime(b.taken_at)) : '') + '</span>') + '</div>';
      };
      const rowHtml = (row) => (pairs ? beforeCell(row[0]) + cell(row[0]) : row.map(cell).join(''));
      const grid = (rows) => '<div class="rp-grid" style="grid-template-columns:repeat(' + cols + ',' + cellW + 'px);justify-content:center;gap:' + G + 'px;margin-top:' + HEAD_GAP + 'px">' + rows.map(rowHtml).join('') + '</div>';

      // The site plan again, with numbered markers where the photos were taken (item numbers, or photo numbers), so the items can
      // be found on site: under the schedule of items when there's room for it there, otherwise on a page of its own before item 1.
      // Only photos taken near the site; with the Site plan page (Make report's options).
      sitePins = hasSite && RS.site_plan ? photos.map((p) => ({ n: pinNo(p), lat: p.latitude, lng: p.longitude })).filter((q) => L.siteMap.near(job, q.lat, q.lng)) : [];
      const pinTitle = 'Site Plan – ' + (itemPins ? 'Item' : 'Photograph') + ' Locations';
      const pinFig = figures + (RS.floor_plans ? plans.length : 0) + 1; // after 1.3.1's aerial and the floor plans
      const PIN_TOP = 28; // the gap above it under the schedule
      const pinBlock = (h, top) => '<h2 class="rp-h"' + (top ? ' style="margin-top:' + top + 'px"' : '') + '>' + pinTitle + '</h2>' +
        '<div class="rp-site" style="height:' + h + 'px"><img data-site-pins alt="Aerial view of the site with numbered markers"><span></span></div>' +
        '<p class="rp-center rp-fig">Figure ' + pinFig + ' – Approximate location of ' + (itemPins ? 'each item' : 'each photograph') + '</p>';
      const pinNote = '<div class="rp-note">* Numbered markers show the approximate location of ' + (itemPins ? 'the photographs of each item' : 'each photograph') + '. ' +
        (outlined ? 'The site boundary shown in red is indicative only and is not a survey.' : 'The red marker shows the approximate location of the site and is indicative only.') + '</div>';
      let pinsPlaced = !sitePins.length;

      // the schedule of items: one line an item, with the page it starts on (filled in below, once the pages are laid out)
      if (RS.index) {
        const showLoc = RS.show_location, showTags = RS.show_tags && items.some((it) => it.tags.length);
        const colg = '<colgroup><col style="width:44px"><col>' + (showLoc ? '<col style="width:130px">' : '') + (showTags ? '<col style="width:118px">' : '') +
          '<col style="width:' + (RS.show_numbers ? 70 : 54) + 'px"><col style="width:44px"></colgroup>';
        const th = '<tr><th class="c">Item</th><th>Defect</th>' + (showLoc ? '<th>Location</th>' : '') + (showTags ? '<th>Tags</th>' : '') + '<th class="c">Photos</th><th class="c">Page</th></tr>';
        const trs = items.map((it, i) => '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(defect(it)) + '</td>' +
          (showLoc ? '<td>' + esc(short(it.locations, 3)) + '</td>' : '') + (showTags ? '<td>' + esc(it.tags.join(', ')) + '</td>' : '') +
          '<td class="c">' + (RS.show_numbers ? range(it) : it.photos.length) + '</td><td class="c">{{PG' + i + '}}</td></tr>');
        const marked = [sitePins.length ? 'site plan' : '', RS.floor_plans && plans.length ? 'floor plans' : ''].filter(Boolean);
        const title = '<h2 class="rp-h">Schedule of Items</h2><p>' + esc('The photographs that follow are grouped into items, one for each defect or condition recorded.' +
          (itemPins && marked.length ? ' Item numbers match the numbered markers on the ' + marked.join(' and ') + '.' : '')) + '</p>';
        const tbl = (rows) => '<table class="rp-table std rp-sched">' + colg + th + rows.join('') + '</table>';
        const m = await measureTable(title, tbl(trs), W);
        const chunks = [];
        let rows = [], room = H - m.title - m.head - 4;
        trs.forEach((tr, i) => {
          if (rows.length && m.rows[i] > room) { chunks.push(rows); rows = []; room = H - m.head - 4; }
          rows.push(tr); room -= m.rows[i];
        });
        if (rows.length) chunks.push(rows);
        // the site plan under the table, if what's left of its last page holds it at a good size (room kept for the two-line note at
        // the foot, which reaches about 19 px up into the page's inside, and a gap above it)
        const last = chunks.length - 1;
        let under = false;
        if (!pinsPlaced) {
          const around = (await measure([pinBlock(0, PIN_TOP)], W))[0];
          const fitH = Math.floor(Math.min(560, room - around - 32));
          if (fitH >= 320) { under = true; pinsPlaced = true; pinH = fitH; }
        }
        chunks.forEach((c, k) => add((k ? '' : title) + tbl(c) + (k === last && under ? pinBlock(pinH, PIN_TOP) : ''),
          { tight: true, toc: (k ? [] : ['sched']).concat(k === last && under ? ['pins'] : []), after: k === last && under ? pinNote : '' }));
      }
      if (!pinsPlaced) add(pinBlock(pinH), { toc: ['pins'], after: pinNote }); // a page of its own, before item 1

      // lay the items out: the headings are measured as they'll print, then rows of photos fill each page, up to the photos per
      // page; an item too big for what's left of a page carries on at the top of the next, under "Item n continued"
      const heads = items.map(head);
      const hs = await measure(heads.concat(cont(0)), W);
      const contH = hs.pop();
      // the photo size: the rows a page takes under the tallest heading (a very long one is allowed for only so far: its page holds a row less)
      const headRoom = Math.min(Math.max(...hs), 200);
      const fit = (H - headRoom - HEAD_GAP - G * (rowsPer - 1)) / rowsPer;
      ch = Math.floor(Math.min(cw / ASPECT, fit));
      cellW = cols === 1 && cw / ASPECT > fit ? Math.floor(ch * ASPECT) : cw;
      const perRow = pairs ? 1 : cols;
      const sheets = [], itemSheet = [];
      let cur = null, y = 0, rows = 0;
      const newSheet = () => { cur = []; sheets.push(cur); y = 0; rows = 0; };
      items.forEach((it, i) => {
        if (!cur || (RS.new_page && cur.length) || rows >= rowsPer || (y > 0 && y + ITEM_GAP + hs[i] + HEAD_GAP + ch > H)) newSheet();
        const top = y > 0 ? ITEM_GAP : 0;
        cur.push({ html: heads[i], top });
        itemSheet[i] = sheets.length - 1;
        y += top + hs[i];
        let here = [];
        for (let k = 0; k < it.photos.length; k += perRow) {
          if (here.length && (y + G + ch > H || rows >= rowsPer)) { cur.push({ html: grid(here) }); newSheet(); cur.push({ html: cont(i) }); y = contH; here = []; }
          y += (here.length ? G : HEAD_GAP) + ch;
          rows++;
          here.push(it.photos.slice(k, k + perRow));
        }
        if (here.length) cur.push({ html: grid(here) });
      });
      const firstNo = pages.length + 1;
      sheets.forEach((blocks) => add('<div class="rp-items">' + blocks.map((b) => (b.top ? '<div style="height:' + b.top + 'px"></div>' : '') + b.html).join('') + '</div>', { tight: true }));
      for (let k = 0; k < pages.length; k++) pages[k] = pages[k].replace(/\{\{PG(\d+)\}\}/g, (x, i) => String(firstNo + itemSheet[Number(i)]));
    }

    pages.push('<section class="rp">' + BAND + BRAND + '<div class="rp-end">END OF REPORT</div>' +
      '<div class="rp-contact"><span>' + UI.icon.phone + esc(org.phone || '') + '</span><span>' + UI.icon.mail + esc(org.email || '') + '</span><span>' + UI.icon.globe + esc(org.website || '') + '</span></div>' + draftMark + '</section>');

    // table of contents with real page numbers; sections left out of the report (Make report's options) are left out here too
    const T = (lvl, label, key) => (toc[key] ? '<li class="l' + lvl + '"><span>' + esc(label) + '</span><span class="dots"></span><span>' + toc[key] + '</span></li>' : '');
    pages[tocAt] = pages[tocAt].replace('<div class="rp-body"></div>', '<div class="rp-body"><h2 class="rp-h">1.2 Table of Contents</h2><ul class="rp-toc">' +
      T(1, '1.1 Document Control', '1.1') + T(2, '1.1.1 Disclaimer', '1.1.1') + T(2, '1.1.2 Authenticity', '1.1.2') + T(1, '1.2 Table of Contents', '1.2') +
      T(1, '1.3 Site Particulars', '1.3') + T(2, '1.3.1 Site Plan', '1.3.1') + T(1, '1.4 Inspection and Report', '1.4') + T(2, '1.4.1 Photographs', '1.4.1') + T(2, '1.4.2 Exclusions', '1.4.2') +
      T(2, '1.4.3 Access', '1.4.3') + T(1, '1.5 Definitions and Classifications', '1.5') + T(2, '1.5.1 General Definitions', '1.5.1') +
      T(2, '1.5.2 Australian Standards', '1.5.2') + T(1, '2.1 Appendix – Floor Plan', '2.1') + T(1, 'CONDITION ASSESSMENT DOCUMENTATION', 'doc') + T(2, 'Schedule of Items', 'sched') +
      T(2, 'Site Plan – ' + (itemPins ? 'Item' : 'Photograph') + ' Locations', 'pins') + '</ul></div>');

    // section numbers in headings ("1.3 Site Particulars") get their own colour
    for (let i = 0; i < pages.length; i++) pages[i] = pages[i].replace(/(<h2 class="rp-h[^"]*"[^>]*>)(\d+(?:\.\d+)*)\s+/g, '$1<span class="no">$2</span>');

    // Fill in what isn't known until the pages are on a page: photos, the aerial site plan, the weather, the floor plans.
    // root is wherever the pages were put (the preview screen, or off screen while a PDF is made).
    const load = async (root) => {
      let missing = false; // the aerial image or the weather couldn't be had
      // the aerial pictures: 1.3.1 (the site), and the site plan with the numbered markers before item 1
      const aerial = (img, h, pins) => (img ? mapImage(job, 626, h, pins).then((src) => new Promise((done) => {
        const box = img.parentElement;
        if (!src) { box.querySelector('span').textContent = 'Aerial image not available.'; missing = true; done(); return; }
        img.onload = img.onerror = () => { box.classList.add('loaded'); done(); };
        img.src = src;
      })) : null);
      const site = Promise.all([aerial(root.querySelector('img[data-site-plan]'), 560, []), aerial(root.querySelector('img[data-site-pins]'), pinH, sitePins)]);
      const wxCell = root.querySelector('[data-weather]');
      const wx = wxCell ? (wxPos ? L.weather.atSite(wxPos[0], wxPos[1], shot[0], shot[shot.length - 1]).catch(() => null) : Promise.resolve(null)).then((w) => {
        // no record (or offline): the row is left out of the report rather than printing a message in it
        const note = root.querySelector('[data-weather-note]');
        if (w) { wxCell.textContent = w.text; if (note) note.hidden = false; }
        else { wxCell.closest('tr').remove(); if (note) note.remove(); missing = true; }
      }) : null;
      // by defect item: the small map beside each item, a few at a time
      const mapImgs = [...root.querySelectorAll('img[data-item-map]')];
      let next = 0;
      const mapper = async () => {
        while (next < mapImgs.length) {
          const img = mapImgs[next++], box = img.parentElement;
          const src = await mapImage(job, MAP_W, MAP_H, itemMaps[Number(img.getAttribute('data-item-map'))] || [], { mini: true });
          if (!src) { box.classList.add('failed'); missing = true; continue; }
          await new Promise((done) => { img.onload = img.onerror = () => { box.classList.add('loaded'); done(); }; img.src = src; });
        }
      };
      const maps = Promise.all([mapper(), mapper(), mapper()]);
      // the approver's signature (Settings › Report sign-off), kept on this device; gone from it, the line is left to sign by hand
      const sigImgs = [...root.querySelectorAll('img[data-signoff]')];
      const sig = sigImgs.length ? S.fileUrl('signatures', so.sig).then((u) => Promise.all(sigImgs.map((img) => new Promise((done) => {
        if (!u) { img.remove(); done(); return; }
        img.onload = img.onerror = () => done();
        img.src = u;
      })))) : null;
      await UI.hydrate(root);
      await sig;
      await site;
      await wx;
      await maps;
      if (missing && navigator.onLine === false) UI.toast('The aerial image and weather need an internet connection');
      for (const img of root.querySelectorAll('img[data-plan]')) { const f = S.get('floor_plans', img.getAttribute('data-plan')); const u = await S.fileUrl('floor-plans', f.image_path); if (u) img.src = u; }
    };
    return { job, pages, photos, items, settings: RS, perPage, signedOff, load };
  }

  // Heights of parts of a page as they'll print (the item headings), so the photo pages can be filled.
  // Laid out off screen in a report page's own styles, at the width of the page's inside.
  async function measure(htmls, width) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const box = document.createElement('section');
    box.className = 'rp rp-measure';
    box.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + width + 'px;height:auto;visibility:hidden;box-shadow:none;overflow:visible';
    box.innerHTML = htmls.map((h) => '<div style="display:flow-root">' + h + '</div>').join('');
    document.body.appendChild(box);
    const out = [...box.children].map((el) => Math.ceil(el.getBoundingClientRect().height));
    box.remove();
    return out;
  }
  // the schedule of items: the heading above it, its header row and each row
  async function measureTable(title, table, width) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const box = document.createElement('section');
    box.className = 'rp rp-measure';
    box.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + width + 'px;height:auto;visibility:hidden;box-shadow:none;overflow:visible';
    box.innerHTML = '<div style="display:flow-root">' + title + '</div>' + table;
    document.body.appendChild(box);
    const rows = [...box.querySelectorAll('tr')].map((tr) => tr.getBoundingClientRect().height);
    const out = { title: Math.ceil(box.firstChild.getBoundingClientRect().height), head: Math.ceil(rows[0] || 0) + 2, rows: rows.slice(1).map(Math.ceil) };
    box.remove();
    return out;
  }

  L.report = { build };

  // A page without what changes only because other pages moved (its page number, the contents, the schedule's Page column),
  // so a change of option can tell which pages it really changed
  const norm = (h) => h.replace(/<div class="rp-foot">[\s\S]*?<\/div>/, '').replace(/<ul class="rp-toc">[\s\S]*?<\/ul>/, '').replace(/<td class="c">\d+<\/td><\/tr>/g, '</tr>');
  // what a change did: the pages that weren't there before, where the first difference is, how many pages came or went
  function compare(a, b) {
    const A = a.map(norm), B = b.map(norm);
    const had = new Map();
    A.forEach((h) => had.set(h, (had.get(h) || 0) + 1));
    const changed = [];
    B.forEach((h, i) => { const n = had.get(h) || 0; if (n) had.set(h, n - 1); else changed.push(i); });
    let first = -1;
    for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) { first = i; break; }
    return { changed, first: changed.length ? changed[0] : Math.min(first, B.length - 1), delta: b.length - a.length, same: first < 0 };
  }

  // The report as it will print, with its options beside it (in a column on a computer, above the pages on a narrow screen).
  // Each change lays the report out again straight away, and the pages it changed are pointed out.
  L.screens.reportPreview = async function (jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    document.body.dataset.screen = 'report';
    const edit = S.canEditJob(job);
    let r = await build(jobId);
    const esc = U.esc;
    const sub = (x) => x.pages.length + ' pages · ' + U.plural(x.photos.length, 'photo') + (x.items ? ' in ' + U.plural(x.items.length, 'item') : '') +
      (x.signedOff ? '' : ' · draft until it’s finished');
    L.view.innerHTML =
      '<div class="report-bar"><button class="icon-btn" data-back="#/job/' + jobId + (edit ? '/report/photos' : '/report') + '" aria-label="Back">' + UI.icon.back + '</button>' +
        '<div class="grow"><div class="t1">' + esc(job.job_number) + ' report</div><div class="small muted" data-sub>' + sub(r) + '</div></div>' +
        '<button class="btn btn-primary btn-sm" data-print>' + UI.icon.print + 'Print / save PDF</button></div>' +
      '<div class="rv' + (edit ? ' with-panel' : '') + '">' + (edit ? '<aside class="rv-panel" aria-label="Report options"></aside>' : '') +
        '<div class="pages">' + r.pages.join('') + '</div></div>';
    const bar = U.$('.report-bar'), rv = U.$('.rv'), pagesEl = U.$('.pages');
    const beside = () => edit && window.matchMedia('(min-width: 1000px)').matches;
    const fit = () => {
      rv.style.setProperty('--rb-h', bar.offsetHeight + 'px');
      pagesEl.style.zoom = Math.min(1, (window.innerWidth - (beside() ? 300 : 0) - 24) / 794);
    };
    fit(); window.addEventListener('resize', fit);
    let ready = r.load(pagesEl);
    U.$('[data-print]').onclick = async () => { UI.toast('Preparing pages…'); await ready; await U.sleep(250); window.print(); };
    if (!edit) return () => window.removeEventListener('resize', fit);

    let token = 0, flashT = 0, last = null, gone = false;
    const top0 = () => bar.getBoundingClientRect().bottom;
    const secs = () => pagesEl.children;
    const inView = (el) => { const b = el.getBoundingClientRect(); return b.bottom > top0() + 40 && b.top < window.innerHeight - 40; };
    const goTo = (i) => { const el = secs()[i]; if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - top0() - 16, behavior: 'smooth' }); };
    // the pages a change made glow for a moment, with "Changed" on them
    const glow = (d, my) => {
      if (my !== token) return; // laid out again since
      d.changed.forEach((i) => secs()[i] && secs()[i].classList.add('rv-changed'));
      clearTimeout(flashT);
      flashT = setTimeout(() => [...pagesEl.querySelectorAll('.rv-changed')].forEach((el) => el.classList.remove('rv-changed')), 3000);
    };
    // go to the first page a change made (or where pages were taken out), then they glow
    const show = (d, my) => {
      const to = d.changed.length ? d.changed[0] : d.first;
      goTo(to);
      let done = false;
      const after = (e) => { // e: scrolling stopped (counts only once the page is on screen); none: time's up
        if (done || (e && !(secs()[to] && inView(secs()[to])))) return;
        done = true; window.removeEventListener('scrollend', after); glow(d, my);
      };
      window.addEventListener('scrollend', after);
      setTimeout(after, 1400); // browsers without scrollend
    };
    const loose = (x) => {
      const it = x.items && x.items.find((k) => k.loose);
      return it ? U.plural(it.photos.length, 'photo has', 'photos have') + ' no comment yet, so ' + (it.photos.length > 1 ? 'they print' : 'it prints') + ' as the last item.' : '';
    };
    const panelEl = U.$('.rv-panel');
    const panel = L.reportOptions.panel(job, panelEl, () => relayout());
    panel.warn(loose(r));
    panelEl.addEventListener('click', (e) => { if (e.target.closest('[data-show]') && last) show(last, token); });

    // one layout at a time: changes made while it's being laid out are taken in by laying it out again before anything is shown,
    // so a few quick clicks make one update, compared with the pages that were on screen before them
    let running = false, again = false;
    const relayout = async () => {
      if (running) { again = true; return; }
      running = true;
      pagesEl.classList.add('busy');
      panel.status('Updating the report…');
      let next, stage, loading;
      for (;;) {
        again = false;
        next = await build(jobId);
        if (gone) { running = false; return; }
        if (again) continue;
        // laid out off screen first, so the photos are in before the pages swap over and nothing flashes empty
        stage = document.createElement('div');
        stage.className = 'pages rv-stage';
        stage.innerHTML = next.pages.join('');
        document.body.appendChild(stage);
        loading = next.load(stage);
        for (let t = 0; t < 40; t++) {
          if ([...stage.querySelectorAll('img[data-photo-src]')].every((i) => i.getAttribute('src') && i.complete)) break;
          await U.sleep(25);
        }
        if (gone) { stage.remove(); running = false; return; }
        if (again) { stage.remove(); continue; }
        break;
      }
      running = false;
      const my = ++token;
      // the page at the top of the window stays put
      let at = { i: 0, off: 0 };
      for (let i = 0; i < secs().length; i++) { const b = secs()[i].getBoundingClientRect(); if (b.bottom > top0() + 1) { at = { i, off: b.top - top0() }; break; } }
      const d = compare(r.pages, next.pages);
      pagesEl.replaceChildren(...stage.children);
      stage.remove();
      pagesEl.classList.remove('busy');
      r = next; ready = loading; last = d;
      const keep = secs()[Math.min(at.i, secs().length - 1)];
      if (keep) window.scrollBy(0, keep.getBoundingClientRect().top - top0() - at.off);
      U.$('[data-sub]').textContent = sub(next);
      panel.warn(loose(next));

      // point out what changed: the changed pages glow; if none of them is on screen, a computer goes to the first (a narrow
      // screen, with the options above the pages, stays put and offers Show)
      if (d.same) { panel.status('Nothing changes in this report.'); return; }
      const nums = L.plans.range(d.changed.map((i) => i + 1)), pg = (n) => (n > 1 ? 'Pages ' : 'Page ');
      const msg = !d.changed.length ? (d.delta < 0 ? U.plural(-d.delta, 'page') + ' taken out' : 'Pages moved')
        : d.delta > 0 && d.changed.length <= d.delta ? pg(d.changed.length) + nums + ' added'
          : pg(d.changed.length) + nums + ' changed' + (d.delta > 0 ? ', ' + U.plural(d.delta, 'more page') : d.delta < 0 ? ', ' + U.plural(-d.delta, 'fewer page') : '');
      const targets = d.changed.length ? d.changed : [d.first];
      const seen = targets.some((i) => secs()[i] && inView(secs()[i]));
      panel.status(msg + '. Now ' + U.plural(next.pages.length, 'page') + '.' + (seen ? '' : ' <button type="button" class="rv-show" data-show>Show</button>'), true);
      if (seen || !beside()) glow(d, my); else show(d, my);
    };
    return () => { window.removeEventListener('resize', fit); gone = true; token++; clearTimeout(flashT); };
  };
})(window.Lapis);
