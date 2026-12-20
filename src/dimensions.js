// SPDX-License-Identifier: 0BSD AND CC0-1.0
// Original browsing categories. No terminology tables or code assignments.
const Dimensions = (() => {
  'use strict';
  const metadata = row => row._meta || {};
  const routes = new Map([
    ['Kidney function', ['Nephrology', 'Kidney', 'Filtration markers']],
    ['Electrolytes', ['Nephrology', 'Fluid balance', 'Salts', 'Endocrinology']],
    ['Urine', ['Nephrology', 'Urinary', 'Urine chemistry', 'Urology']],
    ['Blood counts & iron', ['Hematology', 'Blood', 'Red cells', 'General medicine']],
    ['Bone & minerals', ['Endocrinology', 'Skeletal', 'Mineral balance', 'Nephrology']],
    ['Growth & pressure', ['General medicine', 'Growth', 'Body measurements', 'Endocrinology']],
    ['Gut & digestion', ['Gastroenterology', 'Digestive', 'Digestion']],
    ['Inflammation & immunity', ['Immunology', 'Immune', 'Immune proteins', 'Rheumatology']],
    ['Heart & exercise', ['Cardiology', 'Cardiovascular', 'Cardiac measurements']],
    ['Mobility & therapy', ['Rehabilitation', 'Movement', 'Walking and activity', 'Physical therapy']],
    ['Symptom logs', ['General medicine', 'Daily function', 'Symptoms']],
    ['Glucose & hormones', ['Endocrinology', 'Endocrine', 'Hormones']],
    ['Liver & proteins', ['Hepatology', 'Digestive', 'Liver enzymes', 'Gastroenterology']],
    ['Cholesterol & fats', ['Cardiology', 'Metabolism', 'Lipids', 'Endocrinology']],
    ['Medication levels', ['Clinical pharmacy', 'Medication monitoring', 'Drug concentrations']],
    ['Blood gases & bedside tests', ['Critical care', 'Blood chemistry', 'Bedside chemistry', 'Pulmonology']],
    ['Breathing & oxygen', ['Pulmonology', 'Respiratory', 'Lung function']],
    ['Blood clotting', ['Hematology', 'Blood', 'Coagulation']],
    ['Other', ['', '', '']]
  ]);
  // Rules apply only after exact catalog resolution. Never infer a group from fragments of an unknown label.
  const detail = new Map();
  function topic(subgroup, names) {
    for (const name of names.split('|')) detail.set(name, subgroup);
  }
  topic('Filtration estimates', 'eGFR|eGFR creatinine|eGFR cystatin C|eGFR creatinine cystatin C');
  topic('Measured filtration', 'Measured GFR');
  topic('Kidney chemistry', 'Uric acid|Blood urea nitrogen');
  topic('Acid and base balance', 'Bicarbonate|Total CO2|Anion gap|Bicarbonate (calculated)|pH');
  topic('Urine ratios', 'Urine protein/creatinine ratio|Urine albumin/creatinine ratio|Urine calcium/creatinine ratio');
  topic('Urine microscopy', 'Urine red blood cells|Urine white blood cells');
  topic('Iron studies', 'Serum iron|Iron|Ferritin|Transferrin|Transferrin saturation|Total iron binding capacity');
  topic('Vitamins', 'Vitamin B12|Folate|25-hydroxyvitamin D');
  topic('Platelets', 'Platelet count|Mean platelet volume');
  topic('White cells', 'White blood cell count|Monocytes %|Eosinophils %|Basophils %|Absolute monocyte count|Absolute basophil count|Absolute neutrophil count|Absolute lymphocyte count|Absolute eosinophil count|Neutrophils %|Lymphocytes %');
  topic('Blood pressure', 'Systolic blood pressure|Diastolic blood pressure');
  topic('Inflammation markers', 'Stool calprotectin|Stool lactoferrin|C-reactive protein|High sensitivity C-reactive protein|Erythrocyte sedimentation rate');
  topic('Heart rate and electrical timing', 'Heart rate|Resting heart rate|QT interval|Corrected QT interval|QRS duration');
  topic('Cardiac imaging', 'Right ventricle size|Right ventricular end-diastolic volume index|Right ventricular end-systolic volume index|Valve leakage|Pulmonary regurgitant fraction|Ejection fraction|Right ventricle ejection fraction|Left ventricular ejection fraction');
  topic('Exercise testing', 'Peak oxygen uptake|Peak oxygen uptake % predicted');
  topic('Strength and movement', 'Hip flexion|Knee flexion|Ankle dorsiflexion|Grip strength');
  topic('Glucose monitoring', 'Glucose|Fasting glucose|Hemoglobin A1c|Insulin|C-peptide');
  topic('Thyroid', 'Thyroid stimulating hormone|Free thyroxine|Total thyroxine|Free triiodothyronine|Total triiodothyronine');
  topic('Proteins', 'Albumin|Total protein');
  topic('Bilirubin', 'Total bilirubin|Direct bilirubin|Indirect bilirubin');
  topic('Breathing and oxygen', 'pO2|pCO2|Respiratory rate|Oxygen saturation|Pulse oximetry');

  const vocabularies = new Map([
    ['http://loinc.org', 'LOINC'], ['https://loinc.org', 'LOINC'], ['urn:oid:2.16.840.1.113883.6.1', 'LOINC'],
    ['2.16.840.1.113883.6.1', 'LOINC'], ['LN', 'LOINC'], ['LOINC', 'LOINC'],
    ['http://snomed.info/sct', 'SNOMED CT'],
    ['http://www.nlm.nih.gov/research/umls/rxnorm', 'RxNorm'],
    ['http://hl7.org/fhir/sid/icd-10-cm', 'ICD-10-CM']
  ]);
  // Check only the six identifiers inventoried in THIRD_PARTY_NOTICES.
  // Never assign a code or guess its system from the digits.
  const known = new Map([['2951-2','Sodium'], ['2823-3','Potassium'], ['2345-7','Glucose'],
    ['1988-5','C-reactive protein'], ['718-7','Hemoglobin'], ['777-3','Platelet count']]);
  // Exact long names only. This check cannot supply an alias to an estimate.
  const longNames = new Map([
    ['2951-2','Sodium [Moles/volume] in Serum or Plasma'],
    ['2823-3','Potassium [Moles/volume] in Serum or Plasma'],
    ['2345-7','Glucose [Mass/volume] in Serum or Plasma'],
    ['1988-5','C reactive protein [Mass/volume] in Serum or Plasma'],
    ['718-7','Hemoglobin [Mass/volume] in Blood'],
    ['777-3','Platelets [#/volume] in Blood by Automated count']
  ]);
  const interpretations = new Map([
    ['N','normal'], ['NORMAL','normal'], ['H','high'], ['HH','high'], ['HIGH','high'],
    ['CRITICAL HIGH','high'], ['L','low'], ['LL','low'], ['LOW','low'], ['CRITICAL LOW','low'],
    ['A','abnormal'], ['AA','abnormal'], ['ABNORMAL','abnormal'], ['CRITICAL','abnormal']
  ]);
  function interpretation(row, m = metadata(row)) {
    const words = (row.flag || '').trim().replace(/\s+/g,' ').toUpperCase();
    const label = interpretations.get(words);
    if (!m.interpretation) return {meaning:label, conflict:false};
    const [system, code, ...extra] = m.interpretation.split('|');
    if (system !== 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation' ||
        extra.length || !['H','L','HH','LL','A','AA','N'].includes(code)) return {};
    const meaning = interpretations.get(code);
    // A general abnormal marker is compatible with a more specific high or low.
    // Do not reassure on an unfamiliar label alongside a normal code.
    // An explicit abnormal code still counts when its wording is unfamiliar.
    if (meaning === 'normal' && words && !label) return {conflict:true, unresolved:true};
    const conflict = !!label && label !== meaning &&
      (label === 'normal' || meaning === 'normal' || (label !== 'abnormal' && meaning !== 'abnormal'));
    return {meaning:conflict ? undefined : meaning, conflict};
  }
  function knownLabel(row, m = metadata(row)) {
    return coding(row,m).expected;
  }
  function coding(row, m = metadata(row)) {
    const code = row.code || '', parts = code.split('|');
    const codingSystem = parts.length === 2 ? parts[0] : m.system || '';
    const identifier = parts.at(-1);
    const malformed = parts.length > 2 || parts.length === 2 && (!codingSystem || !identifier ||
      m.system && m.system !== codingSystem) || !!code && parts.some(s => s.trim() !== s);
    const vocabulary = !malformed && identifier && vocabularies.get(codingSystem) || '';
    const expected = vocabulary === 'LOINC' ? known.get(identifier) : undefined;
    const canonical = expected && (row.test || '').trim().toLowerCase() === longNames.get(identifier).toLowerCase();
    const label = expected && Catalog.lookup(canonical ? {...row,test:expected} : row)?.aliases[0];
    const flag = interpretation(row,m);
    const issue = malformed ? 'Check the supplied code and system.'
      : expected && label !== expected ? 'Check the test label against the supplied code.'
      : flag.unresolved ? 'Check the unfamiliar flag against the normal interpretation code.'
      : flag.conflict ? 'The interpretation code and reported flag disagree.' : '';
    return {code, codingSystem, identifier, conflict:!!issue, issue, expected, vocabulary};
  }

  // Keep legacy focus keys byte-for-byte when there is no extra context.
  function key(row, m = metadata(row)) {
    const fields = [row.test, row.unit, row.source, row.specimen, row.code];
    const extraSystem = m.system && !(row.code || '').startsWith(m.system + '|');
    const mismatch = m.unitCode && m.unitCode !== row.unit;
    if (m.method || m.issuer || extraSystem || mismatch) fields.push(m.method || '');
    if (m.issuer || extraSystem || mismatch) fields.push(m.issuer || '');
    if (extraSystem || mismatch) fields.push(m.system || '');
    if (mismatch) fields.push(m.unitCode);
    // A tagged tuple cannot collide with any optional string field in legacy keys.
    if (m.bodySite) fields.push(['bodySite', m.bodySite]);
    return JSON.stringify(fields);
  }

  function conflict(row, m = metadata(row)) {
    return !!(m.unitCode && m.unitCode !== row.unit) || coding(row,m).conflict;
  }
  // Recheck before visual or numerical comparison. A bridge changes the display only.
  function compatible(rows) {
    const first = rows.find(r => r.unit) || rows[0];
    if (!first) return false;
    const expected = key(first);
    return rows.every(row => row.patient === first.patient && (
      key(row) === expected || (row.status === 'missing' && !row.unit && !row._meta?.qualitative &&
        !row._meta?.unitCode && row._gapKey === expected && key({...row,unit:first.unit},metadata(row)) === expected)));
  }
  function overlay(groups) {
    const unit = groups[0]?.rows.find(r => r.unit)?.unit;
    return !!unit && groups.every(g => compatible(g.rows) && g.rows.find(r => r.unit)?.unit === unit
      && g.rows.every(r => !conflict(r)));
  }

  // Only bridge an explicit absence to a single unambiguous series. The missing row
  // remains unchanged and has neither a measured value nor an assigned unit.
  function gaps(rows, getMeta = metadata) {
    const links = new Map(), ambiguous = new Set(), unmatched = new Set(), series = new Map();
    const candidates = [];
    for (const row of rows) {
      const m = getMeta(row);
      if (m.qualitative) continue;
      const family = JSON.stringify([row.patient, row.test, row.source, row.specimen, row.code,
        m.method || '', m.issuer || '', coding(row, m).codingSystem, m.bodySite || '']);
      if (row.status === 'missing') {
        if (!row.unit) candidates.push([row, family, m]);
      } else if (row.unit && row.value && (!m.unitCode || m.unitCode === row.unit) && !coding(row, m).conflict) {
        if (!series.has(family)) series.set(family, new Set());
        series.get(family).add(key(row, m));
      }
    }
    for (const [row, family, m] of candidates) {
      const matching = series.get(family);
      if (!matching || m.unitCode || coding(row, m).conflict) unmatched.add(row);
      else if (matching.size !== 1) ambiguous.add(row);
      else links.set(row, matching.values().next().value);
    }
    return {links, ambiguous, unmatched};
  }

  // A private, independently reviewed allowlist is separate from imported provider data.
  // A rule must match exactly and changes only a suggested display label or rescaled copy.
  const maps = new WeakMap();
  const scope = (row, m) => JSON.stringify([m.issuer || '', row.source, row.test, row.code,
    m.system || '', row.unit, row.specimen, m.method || '', row.panel || '', m.bodySite || '']);
  const required = ['issuer','source','test','code','system','unit','specimen','method','panel','label','version','evidence'];
  function reviewed(rules) {
    if (!Array.isArray(rules) || rules.length > 5000) throw Error('Use a list of at most 5,000 reviewed rules.');
    const index = new Map();
    for (const r of rules) {
      if (!r || !Object.hasOwn(r,'reviewed') || r.reviewed !== true || !required.every(k => Object.hasOwn(r,k)
          && typeof r[k] === 'string' && r[k].trim() === r[k] && r[k].length <= 500
          && !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(r[k]))
          || Object.keys(r).some(k => !required.includes(k) && !['reviewed','toUnit'].includes(k))
          || !r.source || !r.test || !r.code || !r.version || !r.evidence
          || !coding(r,r).codingSystem || coding(r,r).conflict
          || !Catalog.examples.includes(r.label) || Catalog.lookup({test:r.label, specimen:r.specimen})?.aliases[0] !== r.label)
        throw Error('Check the code, sample, catalog label and evidence for this local rule.');
      const id = scope(r,r);
      if (index.has(id)) throw Error('Conflicting local rules. Resolve the source evidence first.');
      if (Object.hasOwn(r,'toUnit') && (!r.method || !r.specimen || !r.issuer || shift(r.unit,r.toUnit) === null))
        throw Error('Check the issuing source, specimen, method and allowed unit pair.');
      index.set(id, Object.freeze({...r}));
    }
    const handle = Object.freeze({size:index.size});
    maps.set(handle,index);
    return handle;
  }

  function describe(row, m = metadata(row), rules) {
    const supplied = coding(row,m);
    const mismatch = m.unitCode && m.unitCode !== row.unit;
    const rule = !supplied.conflict && !mismatch && maps.get(rules)?.get(scope(row,m));
    const hint = !rule && !supplied.conflict && !mismatch && row._agent;
    const entry = Catalog.lookup(rule || hint ? {test:(rule || hint).label,specimen:row.specimen} : row);
    const group = entry?.group || 'Other', label = entry?.aliases[0] || row.test;
    const route = group === 'Growth & pressure' && detail.get(label) === 'Blood pressure'
      ? ['Cardiology','Cardiovascular','Blood pressure','Nephrology']
      : routes.get(group) || routes.get('Other');
    const [specialty, system, defaultSubgroup, ...secondary] = route;
    const subgroup = detail.get(label) && entry ? detail.get(label) : defaultSubgroup;
    const topics = [...new Set([subgroup, ...(entry?.terms || [])].filter(Boolean))];
    const basis = rule ? 'Local review · ' + rule.version : hint && entry ? 'Agent suggestion · ' + hint.engine : entry ? 'Catalog label and specimen' : 'Original report';
    const review = [
      supplied.issue,
      mismatch && 'Unit and unit code differ.',
      !entry && 'No matching group. Check the original label and sample.',
      supplied.code && !rule && 'Code retained without local verification.'
    ].filter(Boolean).join(' ');
    const terms = [label, group, specialty, ...secondary, system, ...topics, supplied.vocabulary,
      supplied.codingSystem, supplied.identifier, m.method, m.bodySite, m.issuer, ...Catalog.aliases(row, entry)].filter(Boolean).join(' ');
    return {...supplied, group, specialty, secondary, system, subgroup, topics, label, bodySite:m.bodySite || '', method:m.method || '',
      originalLabel:row.test, unit:row.unit, basis, review, terms, version:rule?.version || hint?.engine || '', evidence:rule?.evidence || hint?.evidence || ''};
  }

  // Independently written decimal prefix arithmetic for a closed set of scales.
  const scales = [
    new Map([['g/dL',1],['g/L',0],['mg/dL',-2],['mg/L',-3],['ug/L',-6],['ng/mL',-6]]),
    new Map([['mol/L',0],['mmol/L',-3],['umol/L',-6]])
  ];
  function shift(from,to) {
    const family = scales.find(f => f.has(from) && f.has(to));
    return family ? family.get(from) - family.get(to) : null;
  }
  function decimal(text, power) {
    if (!text) return '';
    const match = /^([<>]=?)?([+-]?)(\d*)(?:\.(\d+))?$/.exec(text);
    if (!match || !(match[3] || match[4])) throw Error('Expected a decimal result.');
    const digits = match[3] + (match[4] || ''), pos = match[3].length + power;
    const whole = pos <= 0 ? '0' : digits.slice(0,pos).padEnd(pos,'0').replace(/^0+(?=\d)/,'');
    const fraction = pos < 0 ? '0'.repeat(-pos) + digits : digits.slice(pos);
    return (match[1] || '') + match[2] + whole + (fraction ? '.' + fraction : '');
  }
  function rescale(row, rules, m = metadata(row)) {
    const rule = maps.get(rules)?.get(scope(row,m));
    if (!rule?.toUnit || !['final','corrected'].includes(row.status) || !row.value
        || m.qualitative || m.unitCode !== row.unit || coding(row,m).conflict) return null;
    const power = shift(row.unit,rule.toUnit);
    return {unit:rule.toUnit, value:decimal(row.value,power), low:decimal(row.low,power), high:decimal(row.high,power),
      originalUnit:row.unit, power, version:rule.version, evidence:rule.evidence};
  }

  return Object.freeze({describe, key, gaps, reviewed, rescale, coding, knownLabel, interpretation, conflict, compatible, overlay});
})();
