/* Lapis: Astrea Condition Assessment Report (Internal Template 2026 Universal), built from the job */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const LAMBDA = UI.LAMBDA;
  // navy band across the top of each page, with a Lapis-blue edge along its slope
  const BAND = '<svg class="rp-band" viewBox="0 0 794 170" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 794,0 794,152 0,94" fill="#1F68DB"/><polygon points="0,0 794,0 794,144 0,86" fill="#1D2741"/></svg>';
  const BRAND = '<div class="rp-brand"><img src="assets/brand/astrea-logo-white.png" alt="Astrea"><div class="slogan">Consult.<br>Manage.<br>Deliver.</div></div>';

  async function build(jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) return null;
    const org = S.org();
    const tpl = S.template(job);
    const B = Object.assign({}, L.demo.BLOCKS, (tpl && tpl.blocks) || {});
    const approver = S.profile(job.approver_id), reportBy = S.profile(job.report_by_id), surveyor = S.profile(job.surveyor_id);
    const perPage = (job.report_settings && job.report_settings.per_page) || 4;
    const photos = S.reportOrder(jobId).filter((p) => p.include_in_report !== false);
    const plans = S.all('floor_plans').filter((f) => f.job_id === jobId).sort(U.byOrder);
    const signedOff = job.status === 'approved' || job.status === 'issued';
    const reportDate = job.report_date || U.todayISO();
    const sigUrl = signedOff && approver && approver.signature_path ? await S.fileUrl('signatures', approver.signature_path) : null;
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

    add('<h2 class="rp-h">1.1 Document Control</h2>' +
      '<table class="rp-table sp"><tr><th>Approved by:</th><td>' + esc(approver ? approver.full_name : '') + '</td></tr>' +
      '<tr><th>Position:</th><td>' + esc(approver ? approver.position + (approver.registration_no ? ' (' + approver.registration_no + ')' : '') : '') + '</td></tr>' +
      '<tr><th>Signed:</th><td>' + (sigUrl ? '<img class="rp-sig" src="' + sigUrl + '" alt="Signature">' : '') + '</td></tr>' +
      '<tr><th>Date:</th><td>' + (signedOff ? U.fmtDateNum(reportDate) : '') + '</td></tr>' +
      '<tr><th>Job No:</th><td>' + esc(job.job_number) + '</td></tr></table>' +
      '<div class="rp-caps">Qualification</div>' + paras(B.qualification) +
      '<div class="rp-center" style="margin-top:60px;line-height:2.2;font-size:12.5px">' + esc(org.name) + '<br>ABN ' + esc(org.abn || '') + '<br>' + esc(org.address || '') + '</div>',
      { toc: ['1.1'] });

    add('<h2 class="rp-h">1.1.1 Disclaimer</h2><p>' + esc(B.disclaimer_intro) + '</p>' +
      '<ul style="font-weight:500">' + B.disclaimer_points.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' + paras(B.disclaimer_body) +
      '<h2 class="rp-h sp" style="margin-top:56px">1.1.2 Authenticity</h2><p>' + esc(B.authenticity) + '</p>' +
      '<div class="row" style="margin-top:26px;gap:16px;font-weight:500"><span>SIGNED:</span>' + (sigUrl ? '<img class="rp-sig" src="' + sigUrl + '" alt="">' : '<span class="rp-sigline"></span>') +
      '<span style="margin-left:auto">DATED:</span><span>' + (signedOff ? U.fmtDateNum(reportDate) : '<span class="rp-sigline" style="width:110px"></span>') + '</span></div>' +
      '<div style="margin-top:22px"><div style="color:#1F68DB;font-weight:500;font-size:13px">' + esc(approver ? approver.full_name : '') + '</div><div style="font-size:10.5px">' + esc(approver ? approver.qualifications || '' : '') + '</div></div>',
      { toc: ['1.1.1', '1.1.2'] });

    const tocAt = pages.length; add('', { toc: ['1.2'] }); // filled in once page numbers are known

    // when the inspection ran: the first and last photo taken on the inspection day (or overall, if none match that day)
    const localDay = (iso) => { const d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const timed = photos.filter((p) => p.taken_at).map((p) => p.taken_at).sort();
    const onDay = timed.filter((t) => localDay(t) === job.inspection_date);
    const shot = onDay.length ? onDay : timed;
    const clock = (iso) => new Date(iso).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
    const visit = shot.length ? (clock(shot[0]) === clock(shot[shot.length - 1]) ? clock(shot[0]) : clock(shot[0]) + ' to ' + clock(shot[shot.length - 1])) : '';
    const wxAt = (job.latitude != null ? [job.latitude, job.longitude] : (photos.find((p) => p.latitude != null) || null));
    const wxPos = Array.isArray(wxAt) ? wxAt : wxAt ? [wxAt.latitude, wxAt.longitude] : null;

    // Defect summary on the Site Particulars page: a count of the photos in each classification
    const defects = photos.map((p, i) => ({ p, n: i + 1 })).filter((d) => d.p.classification);
    const classNames = S.all('classifications').sort(U.byOrder).map((c) => c.name);
    defects.forEach((d) => { if (!classNames.includes(d.p.classification)) classNames.push(d.p.classification); });
    // counts across one row: a column for each classification, then the total
    const counts = '<table class="rp-table std rp-count"><tr>' + classNames.map((c) => '<th>' + esc(c) + '</th>').join('') + '<th class="tot">Total</th></tr><tr>' +
      classNames.map((c) => { const k = defects.filter((d) => d.p.classification === c).length; return '<td' + (k ? '' : ' class="nil"') + '>' + k + '</td>'; }).join('') +
      '<td class="tot">' + defects.length + '</td></tr></table>';
    const others = photos.length - defects.length;
    const sumIntro = '<p>' + (defects.length
      ? 'The table counts the defects recorded during the inspection by classification. Each is described with its photograph in this report. ' +
        'The remaining ' + U.plural(others, 'photo') + ' show' + (others === 1 ? 's' : '') + ' general views or areas with no visible defects.'
      : 'No defects were recorded during the inspection. The photographs in this report show the condition of the property at the time.') + '</p>';
    const intro = 'This report has been prepared on behalf of the client for works relating to ' + (job.works_description || 'the proposed works') + '.';
    // post-construction, linked to the pre-construction survey: each photo beside the matching before photo, and a count of how they compare
    const BF = L.before, pairs = BF.linked(job);
    const preOn = pairs && job.pre.inspection_date ? ' of ' + U.fmtDateLong(job.pre.inspection_date) : '';
    const cmpNote = pairs ? 'This post-construction survey compares the property with the pre-construction survey' + preOn + ' (Job No: ' + job.pre.job_number + '). ' +
      'Each photograph is shown beside the matching pre-construction photograph, and marked No change, New damage or Worse.' : '';
    const cmp = pairs ? BF.counts(photos) : null;
    const cmpBlock = pairs ? '<div class="rp-caps">Compared with the pre-construction survey:</div>' +
      '<table class="rp-table std rp-count rp-cmp"><tr><th>No change</th><th>New damage</th><th>Worse</th><th>Not compared</th><th class="tot">Total</th></tr><tr>' +
      ['none', 'new', 'worse', 'open'].map((k) => '<td' + (cmp[k] ? '' : ' class="nil"') + '>' + cmp[k] + '</td>').join('') + '<td class="tot">' + photos.length + '</td></tr></table>' : '';
    const sumBlock = '<div class="rp-caps">Defect summary:</div>' + sumIntro + counts + cmpBlock;
    const sumHere = (job.additional_notes || '').length + (job.works_description || '').length + (pairs ? 330 : 0) < 260; // room on the Site Particulars page
    add('<h2 class="rp-h">1.3 Site Particulars</h2><table class="rp-table compact">' +
      '<tr><th>Address:</th><td colspan="3">' + esc([job.address, job.suburb].filter(Boolean).join(', ')) + '</td></tr>' +
      '<tr><th>State:</th><td>' + esc(job.state || '') + '</td><th style="width:18%">Postcode:</th><td>' + esc(job.postcode || '') + '</td></tr>' +
      '<tr><th>Date of Inspection:</th><td colspan="3">' + esc(U.fmtDateLong(job.inspection_date)) + (visit ? ', ' + visit : '') + '</td></tr>' +
      (shot.length ? '<tr><th>Weather:</th><td colspan="3" data-weather>Checking the weather records…</td></tr>' : '') +
      '<tr><th>Inspected By:</th><td colspan="3">' + esc(surveyor ? surveyor.full_name : '') + '</td></tr>' +
      '<tr><th>Client:</th><td colspan="3">' + esc(job.client_name || '') + '</td></tr>' +
      '<tr><th>Survey Type:</th><td colspan="3">' + esc(job.survey_type || '') + '</td></tr>' +
      '<tr><th>Access:</th><td colspan="3">' + esc(job.access || '') + '</td></tr>' +
      '<tr><th>Property Owner:</th><td colspan="3">' + esc(job.property_owner || '') + '</td></tr>' +
      '<tr><th>Date of Report:</th><td colspan="3">' + esc(U.fmtDateLong(reportDate)) + '</td></tr>' +
      '<tr><th>Report By:</th><td colspan="3">' + esc(reportBy ? reportBy.full_name : '') + '</td></tr>' +
      '<tr><th>Report Sign-off:</th><td colspan="3">' + esc(approver ? approver.full_name : '') + '</td></tr></table>' +
      '<div class="rp-caps">Additional notes:</div><p>' + esc(intro) + '</p>' + (cmpNote ? '<p>' + esc(cmpNote) + '</p>' : '') +
        (job.additional_notes ? '<p>' + esc(job.additional_notes) + '</p>' : '') + (sumHere ? sumBlock : ''),
      { toc: ['1.3'] });
    // long additional notes leave no room, so the defect summary goes on the next page instead
    if (!sumHere) add(sumBlock.replace('rp-caps"', 'rp-caps" style="margin-top:0"'));

    // 1.3.1 Site Plan: an aerial picture with the site outlined (from the site box in New project or Details); only once the site is on the map
    const hasSite = job.latitude != null && job.longitude != null;
    const outlined = hasSite && Array.isArray(job.site_boundary) && job.site_boundary.length >= 3;
    let figures = 0;
    // photo numbers on the aerial: each photo taken near the site, at the position its camera recorded
    const sitePins = hasSite ? photos.map((p, i) => ({ n: i + 1, lat: p.latitude, lng: p.longitude })).filter((p) => L.siteMap.near(job, p.lat, p.lng)) : [];
    if (hasSite) {
      const where = [job.address, job.suburb, [job.state, job.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      add('<h2 class="rp-h">1.3.1 Site Plan</h2>' +
        '<div class="rp-site"><img data-site-plan alt="Aerial view of the site"><span>Loading the aerial image…</span></div>' +
        '<p class="rp-center rp-fig">Figure ' + (++figures) + ' – Aerial view of ' + esc(where || 'the site') + (outlined ? ', with the site boundary outlined' : ', with the site marked') +
          (sitePins.length ? ' and the photo locations numbered' : '') + '</p>',
        { toc: ['1.3.1'], after: '<div class="rp-note">* ' + (outlined ? 'The site boundary is indicative only. It was marked on aerial imagery and is not a survey.' : 'The pin marks the site address and is indicative only.') +
          (sitePins.length ? ' Photo numbers are placed from the camera’s GPS and are approximate.' : '') + '</div>' });
    }


    add('<h2 class="rp-h">1.4 Inspection and Report</h2>' + paras(B.inspection) +
      '<h2 class="rp-h sp">1.4.1 Photographs</h2>' + paras(B.photographs) +
      '<h2 class="rp-h sp">1.4.2 Exclusions</h2><p>' + esc(B.exclusions_intro) + '</p>' + bullets(B.exclusions),
      { toc: ['1.4', '1.4.1', '1.4.2'] });

    add('<div class="rp-caps" style="margin-top:0">Disclaimer</div><p>' + esc(B.disclaimer2) + '</p>' +
      '<h2 class="rp-h sp">1.4.3 Access</h2><p>' + esc(B.access_intro) + '</p>' + bullets(B.access_points) +
      '<p>' + esc(B.access_not_intro) + '</p>' + bullets(B.access_not) + '<p>' + esc(B.access_outro) + '</p>',
      { toc: ['1.4.3'] });

    const defs = S.all('definitions').sort(U.byOrder);
    const defHtml = (list) => '<div class="rp-defs">' + list.map((d) => '<p><b>' + esc(d.term) + '</b> – ' + esc(d.definition) + '</p>').join('') + '</div>';
    add('<h2 class="rp-h">1.5 Definitions and Classifications</h2><p>' + esc(B.definitions_intro) + '</p>' +
      '<h2 class="rp-h sp" style="margin-top:22px">1.5.1 General Definitions</h2>' + defHtml(defs.slice(0, 14)), { toc: ['1.5', '1.5.1'] });
    add(defHtml(defs.slice(14)));
    add('<h2 class="rp-h">1.5.2 Australian Standards</h2><p>' + esc(B.standards_intro) + '</p>' +
      '<table class="rp-table std" style="margin-top:18px"><tr><th>Type</th><th>Definition</th></tr>' +
      S.all('classifications').sort(U.byOrder).map((c) => '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.definition) + '</td></tr>').join('') + '</table>',
      { toc: ['1.5.2'] });

    const planPages = plans.length ? plans : [null];
    planPages.forEach((pl, i) => add(
      '<h2 class="rp-h">2.1 Appendix – Floor Plan</h2>' +
      // the plan with numbered pins; the numbers are the photo numbers in this report
      '<div class="rp-plan">' + (pl ? L.plans.view(pl, { groups: L.plans.pins(pl, photos), fit: [624, 638] }) : '<span>No floor plan added</span>') + '</div>' +
      (pl && pl.caption ? '<p class="rp-center" style="margin-top:8px">Figure ' + (figures + i + 1) + ' – ' + esc(pl.caption) + '</p>' : ''),
      { toc: i === 0 ? ['2.1'] : [], after: '<div class="rp-note">* ' + esc(B.floorplan_note) + '</div>' }));

    const docStart = pages.length + 1;
    pages.push('<section class="rp">' + BAND + BRAND + '<div class="rp-divider"><div class="big">CONDITION ASSESSMENT DOCUMENTATION</div><p class="rp-center">' + esc(B.documentation_intro) + '</p></div>' + foot(docStart) + draftMark + '</section>');
    toc.doc = docStart;

    const crack = (mm) => (mm ? '<span class="crk">Crack width ' + esc(String(mm)) + ' mm</span>' : '');
    const photoBox = (p, n) => {
      const loc = S.get('locations', p.location_id);
      return '<div class="rp-photo"><div class="img"><img data-photo-src="' + p.id + '" data-variant="report" alt=""></div><div class="cap">' +
        '<div class="hd"><span class="ph">Photo ' + n + '</span><span class="loc">' + esc(loc ? loc.name : 'No location') + '</span>' +
          (pairs && p.change ? '<span class="chg c-' + esc(p.change) + '">' + esc(BF.changeLabel(p.change)) + '</span>' : '') + '</div>' +
        '<div class="cm">' + esc(p.comment || '—') + '</div>' + (p.classification ? '<span class="cls">' + esc(p.classification) + '</span>' : '') + crack(p.crack_mm) +
        '<div class="meta">' + U.fmtDateTime(p.taken_at) + (p.latitude != null ? ' · ' + p.latitude.toFixed(5) + ', ' + p.longitude.toFixed(5) : '') + '</div></div></div>';
    };
    const beforeBox = (p) => {
      const b = BF.get(job, p.pre_id);
      if (!b) return '<div class="rp-photo rp-before"><div class="img rp-nopre"><span>No pre-construction photo of this view</span></div><div class="cap"><div class="hd"><span class="ph pre">Before</span></div></div></div>';
      return '<div class="rp-photo rp-before"><div class="img"><img data-before-src="' + esc(b.id) + '" data-job="' + job.id + '" alt=""></div><div class="cap">' +
        '<div class="hd"><span class="ph pre">Before</span><span class="loc">Photo ' + b.n + ', ' + esc(job.pre.job_number) + '</span></div>' +
        '<div class="cm">' + esc(b.comment || '—') + '</div>' + (b.classification ? '<span class="cls">' + esc(b.classification) + '</span>' : '') + crack(b.crack_mm) +
        '<div class="meta">' + U.fmtDateTime(b.taken_at) + '</div></div></div>';
    };
    // linked post-construction survey: before | now, in rows (2 photos a page = 1 pair, 4 = 2 pairs, 6 = 3 pairs); otherwise the usual grid
    const step = pairs ? Math.max(1, perPage / 2) : perPage;
    for (let i = 0; i < photos.length; i += step) {
      const chunk = photos.slice(i, i + step);
      add(pairs ? '<div class="rp-pairs n' + step + '">' + chunk.map((p, k) => '<div class="rp-pair">' + beforeBox(p) + photoBox(p, i + k + 1) + '</div>').join('') + '</div>'
        : '<div class="rp-photos n' + perPage + '">' + chunk.map((p, k) => photoBox(p, i + k + 1)).join('') + '</div>', { tight: true });
    }

    pages.push('<section class="rp">' + BAND + BRAND + '<div class="rp-end">END OF REPORT</div>' +
      '<div class="rp-contact"><span>' + UI.icon.phone + esc(org.phone || '') + '</span><span>' + UI.icon.mail + esc(org.email || '') + '</span><span>' + UI.icon.globe + esc(org.website || '') + '</span></div>' + draftMark + '</section>');

    // table of contents with real page numbers
    const T = (lvl, label, key) => '<li class="l' + lvl + '"><span>' + esc(label) + '</span><span class="dots"></span><span>' + (toc[key] || '') + '</span></li>';
    pages[tocAt] = pages[tocAt].replace('<div class="rp-body"></div>', '<div class="rp-body"><h2 class="rp-h">1.2 Table of Contents</h2><ul class="rp-toc">' +
      T(1, '1.1 Document Control', '1.1') + T(2, '1.1.1 Disclaimer', '1.1.1') + T(2, '1.1.2 Authenticity', '1.1.2') + T(1, '1.2 Table of Contents', '1.2') +
      T(1, '1.3 Site Particulars', '1.3') + (hasSite ? T(2, '1.3.1 Site Plan', '1.3.1') : '') + T(1, '1.4 Inspection and Report', '1.4') + T(2, '1.4.1 Photographs', '1.4.1') + T(2, '1.4.2 Exclusions', '1.4.2') +
      T(2, '1.4.3 Access', '1.4.3') + T(1, '1.5 Definitions and Classifications', '1.5') + T(2, '1.5.1 General Definitions', '1.5.1') +
      T(2, '1.5.2 Australian Standards', '1.5.2') + T(1, '2.1 Appendix – Floor Plan', '2.1') + T(1, 'CONDITION ASSESSMENT DOCUMENTATION', 'doc') + '</ul></div>');

    // section numbers in headings ("1.3 Site Particulars") get their own colour
    for (let i = 0; i < pages.length; i++) pages[i] = pages[i].replace(/(<h2 class="rp-h[^"]*"[^>]*>)(\d+(?:\.\d+)*)\s+/g, '$1<span class="no">$2</span>');

    // Fill in what isn't known until the pages are on a page: photos, the aerial site plan, the weather, the floor plans.
    // root is wherever the pages were put (the preview screen, or off screen while a PDF is made).
    const load = async (root) => {
      const siteImg = root.querySelector('img[data-site-plan]');
      const site = siteImg ? L.siteMap.image(job, 626, 560, sitePins).catch(() => null).then((src) => new Promise((done) => {
        const box = siteImg.parentElement;
        if (!src) { box.querySelector('span').textContent = 'The aerial image needs an internet connection. Open the report again once you’re back online.'; done(); return; }
        siteImg.onload = siteImg.onerror = () => { box.classList.add('loaded'); done(); };
        siteImg.src = src;
      })) : null;
      const wxCell = root.querySelector('[data-weather]');
      const wx = wxCell ? (wxPos ? L.weather.atSite(wxPos[0], wxPos[1], shot[0], shot[shot.length - 1]).catch(() => null) : Promise.resolve(null)).then((w) => {
        wxCell.textContent = w ? w.text + ' Source: Open-Meteo weather records.'
          : navigator.onLine === false ? 'Needs an internet connection. Open the report again once you’re back online.' : 'No weather record for this site and date.';
      }) : null;
      await UI.hydrate(root);
      await site;
      await wx;
      for (const img of root.querySelectorAll('img[data-plan]')) { const f = S.get('floor_plans', img.getAttribute('data-plan')); const u = await S.fileUrl('floor-plans', f.image_path); if (u) img.src = u; }
    };
    return { job, pages, photos, perPage, signedOff, load };
  }

  L.report = { build };

  L.screens.reportPreview = async function (jobId) {
    const S = L.store;
    const job = S.get('jobs', jobId);
    if (!job) { location.replace('#/jobs'); return; }
    document.body.dataset.screen = 'report';
    const r = await build(jobId);
    const esc = U.esc;
    L.view.innerHTML =
      '<div class="report-bar"><button class="icon-btn" data-back="#/job/' + jobId + (S.canEditJob(job) ? '/report/photos' : '/report') + '" aria-label="Back">' + UI.icon.back + '</button>' +
        '<div class="grow"><div class="t1">' + esc(job.job_number) + ' report</div><div class="small muted">' + r.pages.length + ' pages · ' + r.photos.length + ' photos' + (r.signedOff ? '' : ' · draft until it’s finished') + '</div></div>' +
        (S.canEditJob(job) ? '<select class="input" data-pp style="width:auto;min-height:40px" aria-label="Photos per page">' + [2, 4, 6].map((n) => '<option value="' + n + '"' + (n === r.perPage ? ' selected' : '') + '>' + n + ' per page</option>').join('') + '</select>' : '') +
        '<button class="btn btn-primary btn-sm" data-print>' + UI.icon.print + 'Print / save PDF</button></div>' +
      '<div class="pages">' + r.pages.join('') + '</div>';

    const fit = () => { const z = Math.min(1, (window.innerWidth - 24) / 794); U.$('.pages').style.zoom = z; };
    fit(); window.addEventListener('resize', fit);
    const ready = r.load(U.$('.pages'));
    U.$('[data-print]').onclick = async () => { UI.toast('Preparing pages…'); await ready; await U.sleep(250); window.print(); };
    if (U.$('[data-pp]')) U.$('[data-pp]').onchange = async (e) => {
      job.report_settings = Object.assign({}, job.report_settings, { per_page: Number(e.target.value) });
      await S.save('jobs', job); L.router.refresh();
    };
    return () => window.removeEventListener('resize', fit);
  };
})(window.Lapis);
