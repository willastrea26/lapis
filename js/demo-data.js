/* Lapis: what a new device starts with. Astrea's details, the report template wording, definitions, classifications
   and the comment library. No people, clients or projects: they're added as Lapis is used. */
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

    // no people, clients or projects to start with: each person adds their name on their device, clients come in as projects are set up
    out.profiles = []; out.memberships = []; out.clients = [];

    const tpl = stamp({ id: U.uuid(), org_id: org.id, name: 'Condition Assessment Report (2026 Universal)', kind: 'property', blocks: BLOCKS, active: true });
    out.report_templates = [tpl];
    out.definitions = DEFINITIONS.map((d, i) => stamp({ id: U.uuid(), org_id: org.id, term: d[0], definition: d[1], sort_order: i + 1, active: true }));
    out.classifications = CLASSIFICATIONS.map((c, i) => stamp({ id: U.uuid(), org_id: org.id, name: c[0], definition: c[1], sort_order: i + 1, active: true }));
    out.comment_phrases = [];
    Object.keys(PHRASES).forEach((kind) => PHRASES[kind].forEach((text, i) =>
      out.comment_phrases.push(stamp({ id: U.uuid(), org_id: org.id, kind, text, sort_order: i + 1, active: true }))));

    out.jobs = []; out.locations = []; out.photos = []; out.reports = []; out.floor_plans = [];
    return out;
  }

  L.demo = { build, BLOCKS };
})(window.Lapis);
