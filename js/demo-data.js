/* Lapis: demo data. Same tables and columns as supabase/schema.sql, so swapping
   to Supabase later only changes where the rows come from. People, clients and
   addresses are made up. */
(function (L) {
  'use strict';
  const U = L.U;

  // Report wording from Internal Template 2026 Universal (SiteCam references now say Lapis)
  const BLOCKS = {
    qualification: [
      'This document and its contents are intended for the named client and property owner only, and contains opinions held by the author based on material available at the time. It expresses those opinions for consideration by the client and not for general publication.',
      'Astrea understands that a copy of this report is to be shared by the client to the subject property homeowner.',
    ],
    disclaimer_intro: 'This inspection and report only cover the status of the site at the time of the inspection. Astrea Pty Ltd does not accept any liability for the following:',
    disclaimer_points: [
      'Damage caused to any of the properties or structures during or after the inspection.',
      'Any amendments or additions made to the report after delivery.',
    ],
    disclaimer_body: [
      'Astrea Pty Ltd has attempted to show all obvious visual defects, however, cannot guarantee all defects have been identified and has no accountability for any omissions. This is a condition assessment report only and does not comment on the causes of damage or assess any future damages.',
      'Astrea Pty Ltd does not evaluate the property or structures in terms of its structural stability, with the contents of this report intended as a visual reference only.',
    ],
    authenticity: 'Astrea Pty Ltd hereby certifies that this report is an exact duplication of the report prepared for our client.',
    inspection: [
      'All due diligence has been taken in the inspection of the subject property and the concurrent preparation of this report. The report is representative of the existing condition of private property assets, highlighting any observed conditions at the exact time and date of the inspection.',
      'The survey involves capturing high-resolution photographic images of the subject property’s interior and exterior condition. These photographs are documented alongside notes for each image and any applicable measurements of visible defects. This process utilises Lapis, Astrea’s survey software, which generates the condition assessment documentation included in this report.',
    ],
    photographs: [
      'All external observations and photographs taken of the structure are from the ground level only, while all internal photographs taken include features visible from standing position.',
      'Photographs included within the Lapis documentation include an exact time stamp detailing time of inspection, and are identified with a unique geo-tag.',
    ],
    exclusions_intro: 'While every effort has been made to identify all existing conditions and apparent defects, exclusions within this report may exist as a result of certain circumstances, including (but not limited to):',
    exclusions: [
      'Inaccessible areas (including locked rooms)',
      'Defects not apparent at the time of the inspection',
      'Minor defects (e.g., hairline cracking) which may be difficult to observe, clarity or contrast conflicts',
      'Defects outside the scope of works.',
    ],
    disclaimer2: 'Astrea Pty Ltd expressly disclaims all liability for any omissions of current conditions within this report, or for loss, damage or any other consequences resulting from defects undetected in our inspection. Astrea Pty Ltd explicitly excludes any reasoning as to the cause of any present defects or any suggested remedies to any defects found.',
    access_intro: 'Some internal & external areas within the subject property may be restricted in visibility due to:',
    access_points: ['Fixtures and fittings', 'Furnishing', 'Personal Items', 'Height', 'Locked or inaccessible rooms/areas', 'Obscured by foliage, vehicles and/or other objects.'],
    access_not_intro: 'Unless otherwise specified, the surveyor did not:',
    access_not: ['Move personal objects or furnishing, lift carpet and/or other coverings, open fixtures (wardrobes, drawers etc.), remove foliage, and the like to inspect any defects that may be hidden or concealed from view from a standing position.'],
    access_outro: 'Where possible, the subject occupant has been informed of the above methodology and was afforded the opportunity to point out anything of concern to them.',
    definitions_intro: 'The following definitions and classifications nominated within this report are used to describe the general condition of various features, surfaces or structures. They are to be used as a guide only and are not exact.',
    standards_intro: 'Our inspections and reports are as per relevant areas within AS4349 ‘Inspection of Building’ code of Australia and within our report, we adopt terminology from this code as follows:',
    documentation_intro: 'The following Lapis documentation depicts the current condition of the subject property at the time of inspection.',
    floorplan_note: 'Floor plans are not exact and are intended to be used as a rough guide only.',
  };

  const DEFINITIONS = [
    ['Articulation', 'Provision for movement in walls through the incorporation of permanent control joints.'],
    ['Blistering', 'A bubbling effect often caused heat, moisture or chemical.'],
    ['Chipping', 'Section of a surface that has broken away.'],
    ['Corrosion', 'Degradation of a metal caused by its environment.'],
    ['Corrugation', 'Formation of ripples across a surface.'],
    ['Cracking', 'A break/split in a surface or structure.'],
    ['Crescent-shaped Cracking', 'Cresent or half-moon shaped cracks often occurring in closely spaced parallel groups.'],
    ['Crocodile Cracking', 'A break/split in a surface or structure that form interlaced cracks of small polygons resembling that of a crocodile skin.'],
    ['Damage', 'Generic term for something that has been broken, smashed, crushed or ruptured.'],
    ['Defect', 'Fault or deviation from the intended condition of a material assembly or component.'],
    ['Depression', 'Concave deformation of a surface.'],
    ['Deterioration', 'Progressively worsening.'],
    ['Deviation', 'Variation within a surface or structure.'],
    ['Discoloration', 'Change in hue or visual appearance to a material.'],
    ['Displacement/Misalignment', 'Incorrect position or placement of a structure or surface.'],
    ['Efflorescence', 'The formation of salt/crystalline deposit on the surface of masonry, stucco or concrete.'],
    ['Exposed', 'Not covered or hidden.'],
    ['Footing', 'Construction that transfers the load from the building to the foundation.'],
    ['Gouges/Scuffs/Dents', 'Indentation, groove or scrape to a surface.'],
    ['Ground Subsidence', 'Sinking or settling of the ground surface.'],
    ['Masonry', 'Stone, brick, terracotta block, concrete block, or other similar building units, single or in combination, assembled unit by unit.'],
    ['Moss/Mold Build-up', 'Gradual accumulation of algae/fungus on a surface.'],
    ['Outbuilding', 'A detached building such as a carport, private garage, shed or similar structure.'],
    ['Patching', 'Surface that has been repaired.'],
    ['Patching Failures', 'Repair surfaces that show signs of reoccurring distress.'],
    ['Peeling', 'The outer layers of the material detached from its surface.'],
    ['Ponding', 'Water or other liquids forming a small body of standing water.'],
    ['Pothole', 'Bowl shape depression in the pavement as a result of the loss of the surface.'],
    ['Rutting', 'Longitudinal deformation in a wheel path – results of densification of pavement layers.'],
    ['Shoving, Plastic flow', 'bulging and horizontal deformation of the road surface – result of high sheer stress.'],
    ['Stripping of Asphalt', 'loss of bitumen or aggregate filler from the asphalt layer.'],
    ['Stripping of Sprayed Seals', 'the loss of sprayed seal leaving the binder exposed to tire contact.'],
  ];

  const CLASSIFICATIONS = [
    ['Major', 'A defect of sufficient magnitude where rectification must be carried out in order to avoid unsafe conditions, loss of utility or further deterioration of the property.'],
    ['Minor', 'A condition other than Major.'],
    ['Serviceability Defect', 'Fault or deviation from the intended serviceability performance of a building element.'],
    ['Significant Item', 'An item that is to be reported in accordance with the scope of the inspection.'],
    ['Structural Defect', 'Fault or deviation from the intended structural performance of a building element.'],
  ];

  const PHRASES = {
    standard: ['General view of {location}.', 'No visible defects observed.', 'Area not accessible at the time of inspection.', 'View obstructed by parked vehicles.', 'View obstructed by vegetation.'],
    condition: ['Hairline cracking', 'Cracking', 'Stepped cracking', 'Crescent-shaped cracking', 'Crocodile cracking', 'Chipping', 'Blistering', 'Corrosion', 'Corrugation', 'Depression', 'Deterioration', 'Discoloration', 'Displacement', 'Efflorescence', 'Gouges', 'Scuffs', 'Dents', 'Ground subsidence', 'Moss/mold build-up', 'Patching', 'Patching failure', 'Peeling', 'Ponding', 'Pothole', 'Rutting', 'Shoving', 'Stripping of asphalt', 'Stripping of sprayed seal'],
    element: ['ceiling', 'cornice', 'wall', 'plasterboard', 'skirting', 'architrave', 'door', 'door frame', 'window', 'window frame', 'floor', 'floor tiles', 'wall tiles', 'grout', 'benchtop', 'render', 'brickwork', 'mortar joints', 'concrete slab', 'paving', 'driveway', 'path', 'fence', 'retaining wall', 'eaves', 'gutter', 'downpipe', 'roof', 'kerb', 'kerb and gutter', 'footpath', 'nature strip', 'road surface', 'driveway crossover', 'pit lid', 'line marking', 'signage'],
    detail: ['above window', 'below window', 'above door', 'at corner', 'at junction', 'at cornice', 'along joint', 'full height', 'full width'],
    size: ['approx. 100 mm long', 'approx. 300 mm long', 'approx. 500 mm long', 'approx. 1 m long', 'approx. 2 m long', 'less than 1 mm wide', 'approx. 1–2 mm wide', 'approx. 3–5 mm wide'],
  };

  function build() {
    const now = U.nowISO();
    const stamp = (row) => Object.assign({ created_at: now, updated_at: now }, row);
    const out = {};
    const org = stamp({
      id: U.uuid(), name: 'Astrea Pty Ltd', email_domain: 'astrea.com.au', abn: '17637658621',
      address: '6.01 Triniti II, Triniti Business Park 39 Delhi Road, North Ryde NSW 2113',
      phone: '1300 009 346', email: 'admin@astrea.com.au', website: 'astrea.com.au',
    });
    out.organisations = [org];

    const people = {
      alex: { full_name: 'Alex Morgan', email: 'alex.morgan@astrea.com.au', position: 'Surveyor', role: 'surveyor' },
      sam: { full_name: 'Sam Rivera', email: 'sam.rivera@astrea.com.au', position: 'Registered Land Surveyor', registration_no: 'SU000000', qualifications: 'BSurv, MISNSW', role: 'approver' },
      chris: { full_name: 'Chris Nguyen', email: 'chris.nguyen@astrea.com.au', position: 'Operations Manager', role: 'admin' },
      pat: { full_name: 'Pat Kelly', email: 'pat.kelly@astrea.com.au', position: 'Office Administrator', role: 'viewer' },
    };
    out.profiles = []; out.memberships = [];
    Object.keys(people).forEach((k) => {
      const p = people[k]; p.id = U.uuid();
      out.profiles.push(stamp({ id: p.id, email: p.email, full_name: p.full_name, position: p.position, registration_no: p.registration_no || '', qualifications: p.qualifications || '', phone: '', signature_path: null }));
      out.memberships.push(stamp({ id: org.id + ':' + p.id, org_id: org.id, user_id: p.id, role: p.role, active: true }));
    });

    const clients = ['Sample Builders Pty Ltd', 'Example Water Alliance', 'Demo Developments Pty Ltd']
      .map((name) => stamp({ id: U.uuid(), org_id: org.id, name }));
    out.clients = clients;

    const tpl = stamp({ id: U.uuid(), org_id: org.id, name: 'Condition Assessment Report (2026 Universal)', kind: 'property', blocks: BLOCKS, active: true });
    out.report_templates = [tpl];
    out.definitions = DEFINITIONS.map((d, i) => stamp({ id: U.uuid(), org_id: org.id, term: d[0], definition: d[1], sort_order: i + 1, active: true }));
    out.classifications = CLASSIFICATIONS.map((c, i) => stamp({ id: U.uuid(), org_id: org.id, name: c[0], definition: c[1], sort_order: i + 1, active: true }));
    out.comment_phrases = [];
    Object.keys(PHRASES).forEach((kind) => PHRASES[kind].forEach((text, i) =>
      out.comment_phrases.push(stamp({ id: U.uuid(), org_id: org.id, kind, text, sort_order: i + 1, active: true }))));

    out.jobs = []; out.locations = []; out.photos = []; out.reports = []; out.floor_plans = [];
    let seed = 11;

    function addJob(j, locs, shots, opts) {
      const job = stamp(Object.assign({
        id: U.uuid(), org_id: org.id, template_id: tpl.id, report_kind: 'pre_construction', state: 'NSW',
        survey_type: 'Condition Assessment (External + Internal)', access: 'Private Property',
        surveyor_id: people.alex.id, report_by_id: people.alex.id, approver_id: people.sam.id,
        ai_enabled: false, report_settings: { per_page: 4 }, created_by: people.alex.id,
      }, j));
      out.jobs.push(job);
      const byName = {};
      locs.forEach((l, i) => {
        const loc = stamp({ id: U.uuid(), job_id: job.id, area: l[0], name: l[1], sort_order: i + 1 });
        byName[l[1]] = loc; out.locations.push(loc);
      });
      const start = new Date(job.inspection_date + 'T09:05:00').getTime();
      shots.forEach((s, i) => {
        const loc = byName[s[0]];
        const taken = new Date(start + i * 150000).toISOString();
        out.photos.push(stamp({
          id: U.uuid(), job_id: job.id, location_id: loc ? loc.id : null, seq: i + 1, taken_at: taken,
          latitude: opts.lat + (Math.sin(i * 1.7) * 0.0004), longitude: opts.lng + (Math.cos(i * 1.3) * 0.0004), gps_accuracy_m: 4 + (i % 4),
          width: 960, height: 720, comment: s[2] || '', comment_source: s[2] ? (s[2].startsWith('General') || s[2].startsWith('No visible') ? 'standard' : 'chip') : null,
          classification: s[4] || null, include_in_report: true, ai_suggestion: null, created_by: people.alex.id,
          demo: { kind: s[1], seed: seed++, ai: s[3] || s[2] || null },
        }));
      });
      return job;
    }

    addJob({
      job_number: 'A7001', title: '12 Sample Street, North Ryde', address: '12 Sample Street', suburb: 'North Ryde', postcode: '2113',
      client_id: clients[0].id, client_name: clients[0].name, property_owner: 'J. Citizen',
      works_description: 'excavation and construction of a three-storey residential building at 14 Sample Street, North Ryde',
      inspection_date: U.todayISO(), status: 'on_site',
    }, [
      ['External', 'Front elevation'], ['External', 'Driveway'], ['External', 'Side path (east)'], ['External', 'Rear elevation'],
      ['Ground floor', 'Living room'], ['Ground floor', 'Kitchen'], ['Ground floor', 'Bathroom'], ['Level 1', 'Bedroom 1'],
    ], [
      ['Front elevation', 'facade', 'General view of front elevation.'],
      ['Front elevation', 'brick', 'Stepped cracking to brickwork mortar joints, below window, approx. 600 mm long.', null, 'Minor'],
      ['Driveway', 'concrete', 'Cracking to driveway, along joint, approx. 1 m long.', null, 'Minor'],
      ['Driveway', 'concrete', '', 'Cracking to driveway, approx. 500 mm long.'],
      ['Side path (east)', 'concrete', 'Hairline cracking to path, approx. 500 mm long.'],
      ['Side path (east)', 'render', '', 'Hairline cracking to render, below window, approx. 400 mm long.'],
      ['Rear elevation', 'render', 'Hairline cracking to render, above window, approx. 300 mm long.', null, 'Minor'],
      ['Living room', 'room', 'General view of living room.'],
      ['Living room', 'plaster', 'Hairline cracking to ceiling, at cornice, approx. 400 mm long.', null, 'Minor'],
      ['Kitchen', 'room', 'General view of kitchen.'],
      ['Kitchen', 'tiles', 'Cracking to floor tiles, approx. 300 mm long.', null, 'Minor'],
      ['Kitchen', 'plaster', '', 'Hairline cracking to wall, approx. 300 mm long.'],
      ['Bathroom', 'tiles', '', 'Cracking to floor tiles, at corner, approx. 200 mm long.'],
      ['Bathroom', 'plaster', 'No visible defects observed.'],
      ['Bedroom 1', 'room', '', 'General view of bedroom 1.'],
      ['Bedroom 1', 'plaster', '', 'Hairline cracking to ceiling, approx. 500 mm long.'],
    ], { lat: -33.79520, lng: 151.12480 });

    addJob({
      job_number: 'A7002', title: 'Example Road, Parramatta', address: 'Example Road (road reserve)', suburb: 'Parramatta', postcode: '2150',
      client_id: clients[1].id, client_name: clients[1].name, property_owner: 'City of Parramatta (council assets)',
      survey_type: 'Condition Assessment (External)', access: 'Public areas only',
      works_description: 'water main installation works along Example Road, Parramatta',
      inspection_date: U.daysAgoISO(2), status: 'in_review',
    }, [
      ['External', 'Example Road (general)'], ['External', 'North kerb and gutter'], ['External', 'Footpath outside No. 3'],
      ['External', 'Road surface, 0 to 50 m'], ['External', 'South kerb and gutter'], ['External', 'Footpath outside No. 9'],
    ], [
      ['Example Road (general)', 'street', 'General view of Example Road, looking east.'],
      ['North kerb and gutter', 'kerb', 'Chipping to kerb, approx. 200 mm long.', null, 'Minor'],
      ['North kerb and gutter', 'kerb', 'Cracking to kerb and gutter, full width.', null, 'Minor'],
      ['Footpath outside No. 3', 'concrete', 'Cracking to footpath, along joint, approx. 1 m long.'],
      ['Road surface, 0 to 50 m', 'crocodile', 'Crocodile cracking to road surface, approx. 2 m long.', null, 'Minor'],
      ['Road surface, 0 to 50 m', 'pothole', 'Pothole to road surface, approx. 400 mm wide.', null, 'Major'],
      ['South kerb and gutter', 'kerb', 'Cracking to kerb, approx. 300 mm long.'],
      ['Footpath outside No. 9', 'concrete', 'Hairline cracking to footpath, approx. 500 mm long.'],
      ['Example Road (general)', 'street', 'General view of Example Road, looking west.'],
    ], { lat: -33.81500, lng: 151.00200 });

    const issued = addJob({
      job_number: 'A6950', title: '7 Demo Avenue, Coogee', address: '7 Demo Avenue', suburb: 'Coogee', postcode: '2034',
      client_id: clients[2].id, client_name: clients[2].name, property_owner: 'R. Example',
      works_description: 'demolition and construction of a dual occupancy at 9 Demo Avenue, Coogee',
      inspection_date: U.daysAgoISO(16), report_date: U.daysAgoISO(12), status: 'issued',
    }, [
      ['External', 'Front elevation'], ['External', 'Front fence'], ['External', 'Footpath'], ['Ground floor', 'Lounge'],
    ], [
      ['Front elevation', 'facade', 'General view of front elevation.'],
      ['Front elevation', 'render', 'Hairline cracking to render, above window, approx. 250 mm long.', null, 'Minor'],
      ['Front fence', 'brick', 'Stepped cracking to brick fence, approx. 400 mm long.', null, 'Minor'],
      ['Footpath', 'concrete', 'Cracking to footpath, along joint, approx. 800 mm long.'],
      ['Lounge', 'room', 'General view of lounge.'],
      ['Lounge', 'plaster', 'Hairline cracking to ceiling, approx. 300 mm long.', null, 'Minor'],
    ], { lat: -33.92050, lng: 151.25550 });

    // finished: archived, its final report and photos in Dropbox (the demo has no Dropbox folder for it)
    issued.archived_at = new Date(Date.now() - 12 * 86400000).toISOString(); issued.archived_by = people.sam.id;

    out.reports.push(stamp({
      id: U.uuid(), job_id: issued.id, revision: 'A', description: 'Initial issue', status: 'issued', settings: { per_page: 4 },
      prepared_by: people.alex.id, approved_by: people.sam.id, approved_at: new Date(Date.now() - 12 * 86400000).toISOString(),
      issued_by: people.sam.id, issued_at: new Date(Date.now() - 12 * 86400000).toISOString(),
    }));

    // job list order: most recently touched first
    out.jobs.forEach((j, i) => { j.updated_at = new Date(Date.now() - i * 3600000).toISOString(); });
    return out;
  }

  L.demo = { build, BLOCKS };
})(window.Lapis);
