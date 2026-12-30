// SPDX-License-Identifier: 0BSD AND CC0-1.0
// 0BSD for software. CC0-1.0 for the original groupings and synthetic data.
const Catalog = (() => {
  // Each list starts with a suggested name. Direct lookup also gates calculator
  // inputs in estimates.js. Agent suggestions and local mappings do not.
  const sections = {
    'Kidney function': [
      ['Creatinine clearance', 'Creatinine clearance measured'],
      ['Urea', 'Serum urea'],
      ['Beta-2 microglobulin'],
      ['Creatinine', 'Serum creatinine', 'Creatinine serum', 'SCr', 'Blood creatinine'],
      ['Cystatin C', 'Serum cystatin C', 'CysC'],
      ['Blood urea nitrogen', 'BUN', 'Urea nitrogen'],
      ['eGFR', 'Estimated GFR', 'Estimated glomerular filtration rate'],
      ['eGFR creatinine', 'eGFRcr', 'Creatinine based eGFR'],
      ['eGFR cystatin C', 'eGFRcys', 'Cystatin C based eGFR'],
      ['eGFR creatinine cystatin C', 'eGFRcr-cys', 'Combined eGFR'],
      ['Measured GFR', 'mGFR', 'Measured glomerular filtration rate'],
      ['Uric acid', 'Serum uric acid']
    ],
    'Electrolytes': [
      ['Calculated osmolality', 'Osmolality calculated'],
      ['Osmolal gap', 'Osmolar gap'],
      ['Potassium', 'Serum potassium', 'K', 'K+'],
      ['Sodium', 'Serum sodium', 'Na', 'Na+'],
      ['Chloride', 'Serum chloride', 'Cl', 'Cl-'],
      ['Bicarbonate', 'HCO3', 'HCO3-'],
      ['Total CO2', 'CO2 total', 'Total carbon dioxide', 'Carbon dioxide total', 'CO2'],
      ['Anion gap']
    ],
    'Urine': [
      ['Urine albumin/creatinine ratio', 'UACR', 'Urine albumin to creatinine ratio',
        'Albumin/creatinine ratio urine'],
      ['Urine protein/creatinine ratio', 'UPCR', 'Urine protein to creatinine ratio',
        'Protein/creatinine ratio urine'],
      ['Urine protein', 'Protein urine', 'Urine total protein'],
      ['Urine albumin', 'Albumin urine'],
      ['Urine creatinine', 'Creatinine urine'],
      ['Urine specific gravity', 'Specific gravity urine'],
      ['Urine pH', 'pH urine'],
      ['Urine calcium', 'Calcium urine'],
      ['Urine calcium/creatinine ratio', 'Urine calcium to creatinine ratio'],
      ['Urine sodium', 'Sodium urine'],
      ['Urine potassium', 'Potassium urine'],
      ['Urine glucose', 'Glucose urine'],
      ['Urine red blood cells', 'Urine RBC', 'RBC urine'],
      ['Urine white blood cells', 'Urine WBC', 'WBC urine']
    ],
    'Blood counts & iron': [
      ['Reticulocyte hemoglobin equivalent', 'Ret-He'],
      ['Immature reticulocyte fraction'],
      ['Immature platelet fraction'],
      ['Soluble transferrin receptor'],
      ['Mean platelet volume','MPV'],['Monocytes %'],['Eosinophils %'],['Basophils %'],
      ['Absolute monocyte count'],['Absolute basophil count'],['Hemoglobin (arterial)'],
      ['Hemoglobin', 'Hgb', 'Hb', 'Haemoglobin'],
      ['Hematocrit', 'Hct', 'Haematocrit'],
      ['Platelet count', 'Platelets', 'PLT'],
      ['Red blood cell count', 'RBC count', 'RBC', 'Red blood cells'],
      ['White blood cell count', 'WBC count', 'WBC', 'White blood cells'],
      ['Absolute neutrophil count', 'ANC', 'Neutrophils absolute'],
      ['Absolute lymphocyte count', 'Lymphocytes absolute'],
      ['Absolute eosinophil count', 'Eosinophils absolute'],
      ['Neutrophils %', 'Neutrophil percentage'],
      ['Lymphocytes %', 'Lymphocyte percentage'],
      ['Mean corpuscular volume', 'MCV'],
      ['Mean corpuscular hemoglobin', 'MCH'],
      ['Mean corpuscular hemoglobin concentration', 'MCHC'],
      ['Red cell distribution width', 'RDW'],
      ['Reticulocyte count', 'Retic count', 'Reticulocytes'],
      ['Reticulocyte percentage', 'Reticulocytes %'],
      ['Transferrin', 'Serum transferrin'],
      ['Total iron binding capacity', 'TIBC'],
      ['Ferritin', 'Serum ferritin'],
      ['Iron', 'Serum iron'],
      ['Transferrin saturation', 'TSAT', 'Iron saturation'],
      ['Vitamin B12', 'B12', 'Cobalamin'],
      ['Folate', 'Serum folate']
    ],
    'Bone & minerals': [
      ['Calcium', 'Serum calcium', 'Total calcium'],
      ['Ionized calcium', 'Ionised calcium'],
      ['Phosphorus', 'Serum phosphorus', 'Phosphate', 'Inorganic phosphorus'],
      ['Magnesium', 'Serum magnesium'],
      ['Parathyroid hormone', 'PTH', 'Intact PTH', 'iPTH'],
      ['25-hydroxyvitamin D', '25 OH vitamin D', '25(OH)D']
    ],
    'Growth & pressure': [
      ['Height', 'Standing height', 'Stature'],
      ['Weight', 'Body weight'],
      ['Systolic blood pressure', 'Systolic BP', 'SBP'],
      ['Diastolic blood pressure', 'Diastolic BP', 'DBP'],
      ['Body mass index', 'BMI'],
      ['Head circumference'],
      ['Recumbent length', 'Supine length'], ['Length'],
      ['Height percentile', 'Stature percentile'],
      ['Weight percentile'],
      ['BMI percentile', 'Body mass index percentile']
    ],
    'Gut & digestion': [
      ['Stool calprotectin', 'Fecal calprotectin', 'Faecal calprotectin', 'Calprotectin stool'],
      ['Stool elastase', 'Fecal elastase', 'Faecal elastase', 'Pancreatic elastase stool'],
      ['Stool lactoferrin', 'Fecal lactoferrin', 'Faecal lactoferrin'],
      ['Lipase', 'Serum lipase'],
      ['Amylase', 'Serum amylase'],
      ['Tissue transglutaminase IgA', 'tTG IgA'],
      ['Tissue transglutaminase IgG', 'tTG IgG']
    ],
    'Inflammation & immunity': [
      ['Anti-nuclear antibody', 'Antinuclear antibody screen'],
      ['C-reactive protein', 'CRP'],
      ['High sensitivity C-reactive protein', 'hs-CRP', 'hsCRP'],
      ['Erythrocyte sedimentation rate', 'ESR', 'Sed rate'],
      ['Immunoglobulin A', 'IgA', 'Total IgA'],
      ['Immunoglobulin G', 'IgG', 'Total IgG'],
      ['Immunoglobulin M', 'IgM', 'Total IgM'],
      ['Immunoglobulin E', 'IgE', 'Total IgE'],
      ['Complement C3', 'C3 complement'],
      ['Complement C4', 'C4 complement']
    ],
    'Heart & exercise': [
      ['Heart rate', 'Pulse rate'],
      ['Resting heart rate', 'Resting pulse'],
      ['B-type natriuretic peptide', 'BNP'],
      ['NT-proBNP', 'NTproBNP'],
      ['High-sensitivity troponin I','hs-cTnI'],
      ['Troponin I', 'Cardiac troponin I'],
      ['Troponin T', 'Cardiac troponin T'],
      ['Right ventricle size', 'Right ventricular size'],
      ['Right ventricular end-diastolic volume index', 'RVEDVi'],
      ['Right ventricular end-systolic volume index', 'RVESVi'],
      ['Valve leakage', 'Valve regurgitation'],
      ['Pulmonary regurgitant fraction', 'Pulmonary valve regurgitant fraction'],
      ['Ejection fraction'],
      ['Right ventricle ejection fraction', 'Right ventricular ejection fraction', 'RVEF'],
      ['Left ventricular ejection fraction', 'Left ventricle ejection fraction', 'LVEF'],
      ['Peak oxygen uptake', 'Peak VO2', 'VO2 peak'],
      ['Peak oxygen uptake % predicted', 'Peak VO2 % predicted'],
      ['QT interval'],
      ['Corrected QT interval', 'QTc'],
      ['QRS duration']
    ],
    'Mobility & therapy': [
      ['Walking speed with hands-on help','Assisted walking speed'],
      ['Walking speed', 'Gait speed', 'Walking velocity'],
      ['Walking distance', 'Distance walked'],
      ['Six minute walk distance', '6 minute walk distance', '6MWD'],
      ['Walking time', 'Time walking'],
      ['School route breaks', 'Rest breaks on school route'],
      ['Step count', 'Steps per day'],
      ['Stride length'],
      ['Hip flexion'],
      ['Knee flexion'],
      ['Ankle dorsiflexion'],
      ['Grip strength', 'Handgrip strength']
    ],
    'Symptom logs': [
      ['Pain days', 'Days with pain'],
      ['Leg pain days', 'Days with leg pain'],
      ['Stomach pain days', 'Days with abdominal pain', 'Abdominal pain days'],
      ['Headache days', 'Days with headache'],
      ['Bowel movements per day', 'Stools per day']
    ],
    'Glucose & hormones': [
      ['Thyroid peroxidase antibody'],
      ['Glucose', 'Blood glucose', 'Serum glucose', 'Plasma glucose', 'Blood sugar'],
      ['Fasting glucose', 'Fasting blood glucose', 'Fasting plasma glucose'],
      ['Hemoglobin A1c', 'A1c', 'HbA1c', 'Glycated hemoglobin', 'Haemoglobin A1c'],
      ['Insulin', 'Serum insulin'],
      ['C-peptide'],
      ['Thyroid stimulating hormone', 'TSH', 'Thyrotropin'],
      ['Free thyroxine', 'Free T4', 'FT4'],
      ['Total thyroxine', 'Total T4'],
      ['Free triiodothyronine', 'Free T3', 'FT3'],
      ['Total triiodothyronine', 'Total T3'],
      ['Cortisol', 'Serum cortisol'],
      ['Growth hormone'],
      ['Insulin-like growth factor 1', 'IGF-1']
    ],
    'Liver & proteins': [
      ['Albumin', 'Serum albumin'],
      ['Total protein', 'Serum total protein'],
      ['Alanine aminotransferase', 'ALT', 'Alanine transaminase'],
      ['Aspartate aminotransferase', 'AST', 'Aspartate transaminase'],
      ['Alkaline phosphatase', 'ALP', 'Alk phos'],
      ['Gamma-glutamyl transferase', 'GGT'],
      ['Total bilirubin', 'Bilirubin total'],
      ['Direct bilirubin', 'Bilirubin direct'],
      ['Indirect bilirubin', 'Bilirubin indirect']
    ],
    'Cholesterol & fats': [
      ['Total cholesterol', 'Cholesterol total'],
      ['HDL cholesterol', 'HDL-C'],
      ['LDL cholesterol', 'LDL-C'],
      ['Calculated LDL cholesterol', 'LDL calculated'],
      ['Direct LDL cholesterol', 'LDL direct'],
      ['Non-HDL cholesterol', 'Non-HDL-C'],
      ['Triglycerides', 'Serum triglycerides']
    ],
    'Medication levels': [
      ['Levetiracetam level'],
      ['Lithium level'],
      ['Digoxin level'],
      ['Lamotrigine level'],
      ['Valproic acid level'],
      ['Gentamicin trough'],
      ['Infliximab trough'], ['Adalimumab trough']
    ],
    'Blood gases & bedside tests': [
      ['pH','Blood pH'],['pCO2','pCO₂','Partial pressure of carbon dioxide'],
      ['pO2','pO₂','Partial pressure of oxygen'],['Bicarbonate (calculated)','Calculated bicarbonate'],
      ['Lactate'], ['Sodium (arterial)'],['Potassium (arterial)'],['Chloride (arterial)'],
      ['Glucose (arterial)'],['Ionized calcium (arterial)']
    ],
    'Breathing & oxygen': [
      ['Respiratory rate', 'Breathing rate'],
      ['Oxygen saturation'],
      ['Pulse oximetry', 'SpO2'],
      ['Forced expiratory volume in one second', 'FEV1'],
      ['Forced vital capacity', 'FVC'],
      ['FEV1/FVC', 'FEV1 to FVC ratio'],
      ['Peak expiratory flow', 'Peak flow', 'PEF']
    ],
    'Blood clotting': [
      ['Prothrombin time', 'PT'],
      ['International normalized ratio', 'INR'],
      ['Activated partial thromboplastin time', 'aPTT'],
      ['Partial thromboplastin time', 'PTT'],
      ['Fibrinogen'],
      ['D-dimer']
    ]
  };
  // Search topics add routes to existing rows. A topic never assigns a group.
  const groupTopics = {
    'Kidney function': 'nephrology renal filtration',
    'Electrolytes': 'nephrology salts',
    'Urine': 'nephrology kidney urinalysis',
    'Blood counts & iron': 'hematology haematology',
    'Bone & minerals': 'bone health mineral metabolism',
    'Growth & pressure': 'vital signs',
    'Gut & digestion': 'gastroenterology digestive',
    'Inflammation & immunity': 'immunology',
    'Heart & exercise': 'cardiology cardiac',
    'Mobility & therapy': 'walking rehabilitation physical therapy gait',
    'Symptom logs': 'symptoms',
    'Glucose & hormones': 'endocrinology endocrine',
    'Liver & proteins': 'hepatic hepatology',
    'Cholesterol & fats': 'lipids lipid panel',
    'Medication levels': 'therapeutic monitoring trough biologic',
    'Blood gases & bedside tests': 'respiratory acid base blood gas chemistry critical care',
    'Breathing & oxygen': 'pulmonary pulmonology respiratory',
    'Blood clotting': 'coagulation hematology haematology'
  };
  const topics = [
    ['anemia anaemia', ['Hemoglobin', 'Hematocrit', 'Red blood cell count', 'Mean corpuscular volume',
      'Mean corpuscular hemoglobin', 'Mean corpuscular hemoglobin concentration', 'Red cell distribution width',
      'Reticulocyte count', 'Reticulocyte percentage', 'Ferritin', 'Iron', 'Transferrin',
      'Transferrin saturation', 'Total iron binding capacity', 'Vitamin B12', 'Folate']],
    ['CBC complete blood count', ['Hemoglobin', 'Hematocrit', 'Red blood cell count', 'White blood cell count',
      'Platelet count', 'Mean corpuscular volume', 'Mean corpuscular hemoglobin',
      'Mean corpuscular hemoglobin concentration', 'Red cell distribution width']],
    ['heart cardiology', ['Systolic blood pressure', 'Diastolic blood pressure']],
    ['thyroid', ['Free thyroxine', 'Total thyroxine', 'Free triiodothyronine', 'Total triiodothyronine']],
    ['inflammation', ['Stool calprotectin', 'Stool lactoferrin']],
    ['gut digestion', ['Stomach pain days', 'Bowel movements per day']],
    ['mobility walking', ['Leg pain days']],
    ['blood sugar', ['Fasting glucose', 'Hemoglobin A1c']]
  ];
  const other = 'Other';
  const groups = Object.freeze([...Object.keys(sections), other]);
  const examples = [];
  const byName = new Map();
  const key = label => (label || '').toLowerCase().replace(/[_,/()]+|\b-\b/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [group, entries] of Object.entries(sections)) {
    for (const aliases of entries) {
      const label = aliases[0];
      examples.push(label);
      const entry = {group, aliases, terms: [groupTopics[group]]};
      for (const alias of aliases) {
        const name = key(alias);
        if (!name || byName.has(name)) throw Error('Check the test index for duplicate labels.');
        byName.set(name, entry);
      }
    }
  }
  for (const [term, labels] of topics) {
    for (const label of labels) {
      const entry = byName.get(key(label));
      if (entry?.aliases[0] !== label) throw Error('Check the test index for an unknown search term.');
      entry.terms.push(term);
    }
  }
  Object.freeze(examples);

  // Explicit context is required for ambiguous abbreviations. This literal is
  // also consumed by the local Python classifier. Never infer a missing unit.
  const secondUnits = ['s','sec','secs','second','seconds'];
  const noSample = new Set(['Growth & pressure', 'Mobility & therapy', 'Symptom logs']);
  const heartLabs = new Set(['B-type natriuretic peptide', 'NT-proBNP', 'High-sensitivity troponin I', 'Troponin I', 'Troponin T']);
  function lookup(row) {
    // Ambiguous labels cannot decide the domain. Catalog training uses bare canonical labels.
    if (row.code || row._meta?.system) {
      const parts=(row.code||'').split('|'), system=parts.length===2?parts[0]:row._meta?.system;
      if(parts.length>2 || (system && row._meta?.system && row._meta.system!==system))return;
      if(['http://loinc.org','https://loinc.org','LOINC','LN','urn:oid:2.16.840.1.113883.6.1','2.16.840.1.113883.6.1'].includes(system)){
        const id=parts.at(-1);
        if(!['2951-2','2823-3','2345-7','1988-5','718-7','777-3','2160-0','33863-2','8302-2','2075-0','1963-8','98979-8','33914-3'].includes(id))return;
      }
    }
    if(key(row.test)==='egfr'
       && !/^ml\/min\/(?:1\.73\s?m(?:2|²|\^2)|\{1\.73_m2\})$/i.test(row.unit||''))return;
    const test = key(row.test);
    const entry = byName.get(test);
    const specimen = key(row.specimen);
    if (test === 'pt' && ((row.specimen || '').trim().toLowerCase() !== 'plasma'
        || !secondUnits.includes(row.unit))) return;
    if (!specimen) return row.specimen ? undefined : entry;
    // Serum and plasma are distinct specimens even though both are blood-derived.
    if (new Set(specimen.match(/\b(?:serum|plasma|blood)\b/g)).size > 1 ||
        (/\barterial\b/.test(specimen) && /\bvenous\b/.test(specimen))) return;
    if ((/\b(?:arterial|venous)\b/.test(test) && /\b(?:plasma|serum)\b/.test(specimen)) ||
        (/\bserum\b/.test(test) && /\b(plasma|whole blood|arterial blood|venous blood)\b/.test(specimen)) ||
        (/\bplasma\b/.test(test) && /\b(serum|whole blood|arterial blood|venous blood)\b/.test(specimen)) ||
        (/\barterial\b/.test(test) && /\bvenous\b/.test(specimen)) ||
        (/\bvenous\b/.test(test) && /\barterial\b/.test(specimen))) return;
    const blood = /\b(?:serum|blood|plasma)\b/.test(specimen);
    const urine = /\b(?:urine|urinary)\b/.test(specimen);
    const stool = /\b(?:stool|fecal|faecal|feces|faeces)\b/.test(specimen);
    if (Number(blood) + Number(urine) + Number(stool) !== 1) return;
    if (urine) return entry?.group === 'Urine' ? entry : byName.get('urine ' + test);
    if (stool) return entry?.aliases[0].startsWith('Stool ') ? entry : byName.get('stool ' + test);
    if (!entry || entry.group === 'Urine' || entry.aliases[0].startsWith('Stool ')
        || noSample.has(entry.group)) return;
    if (entry.group === 'Heart & exercise' && !heartLabs.has(entry.aliases[0])) return;
    if (entry.group === 'Breathing & oxygen' && entry.aliases[0] !== 'Oxygen saturation') return;
    return entry;
  }

  function group(row) {
    return lookup(row)?.group || other;
  }

  function available(rows) {
    const present = new Set(rows.map(group));
    return groups.filter(name => present.has(name));
  }

  // Search terms only. Generic size and leakage labels do not identify a
  // measurement. Use the explicit measurement in the report and its context.
  function aliases(row, entry = lookup(row)) {
    const names = entry?.aliases || [];
    if (row.panel === 'Cardiac MRI' && !row.specimen) {
      if (names[0] === 'Right ventricle size' && row.unit === 'mL/m²'
          && /^Indexed right ventricular end-diastolic volume\./i.test(row.note))
        return [...names, ...byName.get('rvedvi').aliases];
      if (names[0] === 'Valve leakage' && row.unit === '%'
          && /^Pulmonary regurgitant fraction measured by cardiac MRI\./i.test(row.note))
        return [...names, ...byName.get('pulmonary regurgitant fraction').aliases];
    }
    return names;
  }

  function search(row) {
    const entry = lookup(row);
    return [...Object.values(row), entry?.group || other, ...aliases(row, entry),
      ...(entry?.terms || [])].join(' ');
  }

  // Fixed, hand-authored fiction. All intervals and flags belong only to this example.
  function demo() {
    const visits = [
      ['2024-02-14', '08:40'],
      ['2024-04-30', '09:15'],
      ['2024-08-02', '08:05'],
      ['2024-10-18', '10:20'],
      ['2025-01-24', '08:25'],
      ['2025-04-19', '09:40'],
      ['2025-08-07', '08:30']
    ];
    const rows = [];
    const history = [];
    function series(test, unit, low, high, specimen, panel, values, details = {}) {
      visits.forEach(([date, time], index) => {
        const row = {
          patient: 'Patient/Demo', date, time, test, value: values[index], unit,
          low, high, source: 'Fictional Clinic', flag: '', status: 'final', note: '',
          code: '', specimen, panel, ...details[index]
        };
        rows.push(row);
      });
    }
    series('Creatinine', 'mg/dL', '0.33', '0.74', 'Serum', 'Chemistry',
      ['0.51', '0.58', '0.56', '0.68', '0.77', '0.64', '0.60'], {
        4: {flag: 'H', note: 'Flag shown on the fictional report.'}
      });
    series('Potassium', 'mmol/L', '3.6', '5.1', 'Serum', 'Chemistry',
      ['4.3', '4.6', '', '4.4', '4.8', '4.1', '4.5'], {
        2: {status: 'missing', note: 'The sample was too small for this test.'},
        5: {status: 'corrected', note: 'Replacement issued April 20.'}
      });
    const corrected = rows.find(row => row.status === 'corrected');
    history.push({...corrected, value: '4.7', status: 'final', note: 'Original report, April 19.'});
    series('Urine albumin/creatinine ratio', 'mg/g', '', '', 'Urine', 'Urine tests',
      ['12', '16', '10', '<8', '15', '11', '9'], {
        3: {note: 'The report gives an upper limit only.'}
      });
    series('Hemoglobin', 'g/dL', '11.6', '14.9', 'Whole blood', 'Blood count',
      ['11.9', '12.3', '11.8', '11.4', '11.7', '12.1', '12.4'], {
        3: {flag: 'L'}
      });
    series('Calcium', 'mg/dL', '8.9', '10.4', 'Serum', 'Chemistry',
      ['9.8', '9.6', '9.9', '9.5', '9.3', '9.7', '9.6']);
    series('Height', 'cm', '', '', '', 'Clinic measurements',
      ['128.2', '129.4', '130.6', '131.8', '133.1', '134.4', '135.8']);
    const notes = [
      {date: '2024-08-02', text: 'No potassium value at this visit.', kind: 'Visit'},
      {date: '2025-04-20', text: 'We kept both potassium reports.', kind: 'Family observation'},
      {date: '2025-08-07', text: 'What does “<8” on the urine report mean?', kind: 'Question'}
    ];
    return {rows, notes, history};
  }

  // Expected normalized observation for the separately distributed fictional fixture.
  function sampleObservation() {
    return Intake.row({patient: 'Patient/Demo', date: '2025-08-07', time: '08:30:00-04:00',
      test: 'Cystatin C', value: '0.84', unit: 'mg/L', low: '0.61', high: '1.03',
      source: 'Fictional Clinic', status: 'final'});
  }

  return Object.freeze({demo, sampleObservation, group, search, groups, examples, available, lookup, aliases});
})();
