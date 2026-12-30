// SPDX-License-Identifier: 0BSD AND CC0-1.0
// Project browsing categories and an attributed, read-only laboratory reference.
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
  // Curated catalog bridges. Other codes retain their dictionary identity.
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
  const bridge=new Map([['2160-0','Creatinine'],['33863-2','Cystatin C'],['8302-2','Height'],
    ['2075-0','Chloride'],['1963-8','Bicarbonate'],['98979-8','eGFR'],['33914-3','eGFR']]);
  // Project navigation only, checked against the bundled LOINC 2.83 rows.
  // Separate from known/bridge. Never expand calculator eligibility or rewrite chart keys.
  const browseCodes = new Map([
    ['1742-6','Alanine aminotransferase'],['1920-8','Aspartate aminotransferase'],
    ['1751-7','Albumin'],['2885-2','Total protein'],['6768-6','Alkaline phosphatase'],
    ['2324-2','Gamma-glutamyl transferase'],['1975-2','Total bilirubin'],
    ['1968-7','Direct bilirubin'],['1971-1','Indirect bilirubin'],
    ['17861-6','Calcium'],['2777-1','Phosphorus'],['19123-9','Magnesium'],
    ['2601-3','Magnesium'],['2731-8','Parathyroid hormone'],
    ['3094-0','Blood urea nitrogen'],['3084-1','Uric acid'],['2028-9','Total CO2'],
    ['33037-3','Anion gap'],['10466-1','Anion gap'],
    ['4544-3','Hematocrit'],['789-8','Red blood cell count'],['6690-2','White blood cell count'],
    ['787-2','Mean corpuscular volume'],['785-6','Mean corpuscular hemoglobin'],
    ['786-4','Mean corpuscular hemoglobin concentration'],['788-0','Red cell distribution width'],
    ['32623-1','Mean platelet volume'],['751-8','Absolute neutrophil count'],
    ['731-0','Absolute lymphocyte count'],['742-7','Absolute monocyte count'],
    ['711-2','Absolute eosinophil count'],['704-7','Absolute basophil count'],
    ['770-8','Neutrophils %'],['736-9','Lymphocytes %'],['5905-5','Monocytes %'],
    ['713-8','Eosinophils %'],['706-2','Basophils %'],
    ['2276-4','Ferritin'],['2498-4','Iron'],['2500-7','Total iron binding capacity'],
    ['2502-3','Transferrin saturation'],['3034-6','Transferrin'],['2132-9','Vitamin B12'],
    ['2284-8','Folate'],['4548-4','Hemoglobin A1c'],['17856-6','Hemoglobin A1c'],
    ['3016-3','Thyroid stimulating hormone'],['3024-7','Free thyroxine'],['3026-2','Total thyroxine'],
    ['3051-0','Free triiodothyronine'],['3053-6','Total triiodothyronine'],
    ['2093-3','Total cholesterol'],['2085-9','HDL cholesterol'],['13457-7','Calculated LDL cholesterol'],
    ['18262-6','Direct LDL cholesterol'],['2571-8','Triglycerides'],['43396-1','Non-HDL cholesterol'],
    ['14959-1','Urine albumin/creatinine ratio'],['2161-8','Urine creatinine'],['2888-6','Urine protein'],
    ['2828-2','Urine potassium'],['2955-3','Urine sodium'],['5811-5','Urine specific gravity'],
    ['5803-2','Urine pH'],['3040-3','Lipase'],['1798-8','Amylase'],
    ['4537-7','Erythrocyte sedimentation rate'],['30522-7','High sensitivity C-reactive protein'],
    ['2458-8','Immunoglobulin A'],['2465-3','Immunoglobulin G'],['2472-9','Immunoglobulin M']
  ]);
  const bloodSample = /^(?:(?:whole|venous|arterial|capillary) )?blood(?: specimen)?$/i;
  const sampleTypes = new Map([
    ['Ser/Plas',/^(serum|plasma)(?: specimen)?$/i],['Urine',/^urine(?: specimen)?$/i],
    ['Bld',bloodSample],['RBC',bloodSample]
  ]);
  function browseIssue(row,m,ref) {
    if(!ref?.navigation)return '';
    if(ref.status!=='ACTIVE'||m.codeVersion&&m.codeVersion!=='2.83')
      return 'Check the edition before using this browsing group.';
    if(m.qualitative)return 'Check the result type against this quantitative code.';
    if(row.specimen&&!sampleTypes.get(ref.system)?.test(specimenLabel(row.specimen).trim()))
      return 'Check the specimen before using this browsing group.';
    if(m.method&&m.method.trim().toLowerCase()!==ref.method.toLowerCase())
      return 'The supplied method could not be verified for this browsing group.';
    if(row.unit&&!ref.examples.includes(row.unit))
      return 'This unit is outside the examples checked for browsing. Verify the source.';
    const label=(row.test||'').trim().toLowerCase();
    if(!ref.labels.includes(label)&&Catalog.lookup({test:row.test,specimen:row.specimen,unit:row.unit})?.aliases[0]!==ref.navigation)
      return 'Check the supplied label before using this browsing group.';
    return '';
  }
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
    const ref=vocabulary==='LOINC'?labRow(identifier):undefined;
    const molecular=vocabulary==='LOINC' && (identifier==='55764-5'||/^MOLPATH|^GENET|^HL7[.]GENETICS/.test(ref?.category||''));
    const kidney=vocabulary==='LOINC'&&bridge.get(identifier)==='eGFR';
    const mapped=vocabulary==='LOINC'&&bridge.get(identifier);
    const expected = vocabulary === 'LOINC' ? (known.get(identifier)||mapped) : undefined;
    const canonical = expected && (row.test===identifier || (row.test || '').trim().toLowerCase() === (longNames.get(identifier)||ref?.name||identifier).toLowerCase());
    const label = expected && Catalog.lookup({...row,code:'',_meta:null,test:canonical?expected:row.test})?.aliases[0];
    const uncertain=/^egfr$/i.test((row.test||'').trim())&&!kidney&&!molecular;
    const mismatch=ref&&((/^urine$/i.test(row.specimen)&&['Ser','Plas','Ser/Plas','Bld'].includes(ref.system))||
      (/^(serum|plasma|blood|whole blood)$/i.test(row.specimen)&&ref.system==='Urine'));
    const social=vocabulary==='LOINC'&&typeof Clinical!=='undefined'&&Clinical.social(identifier);
    const domain=molecular?'Molecular genetics':kidney?'Kidney function':social||
      (m.categoryCode==='social-history'?'Social history':ref?.category||'');
    const flag = interpretation(row,m);
    const codeOnly=expected&&canonical&&!row.specimen;
    const issue = malformed ? 'Check the supplied code and system.'
      : m.categoryCode==='social-history'&&(kidney||molecular) ? 'Observation category and code disagree.'
      : kidney&&row.unit&&!Catalog.lookup({test:'EGFR',unit:row.unit}) ? 'Check filtration units against the code.'
      : kidney&&m.qualitative ? 'Check the reported filtration result type.'
      : mismatch ? 'Check the specimen against the supplied code.'
      : molecular && (row.unit||'').toLowerCase().startsWith('ml/min') ? 'Genetic code and filtration unit disagree.'
      : uncertain && (row.code||!Catalog.lookup(row)) ? 'Ambiguous abbreviation. Check the code and unit.'
      : expected && !codeOnly && label !== expected && !(kidney&&!row.unit&&!m.qualitative&&/^(egfr|98979-8|33914-3)$/i.test(row.test)) ? 'Check the test label against the supplied code.'
      : flag.unresolved ? 'Check the unfamiliar flag against the normal interpretation code.'
      : flag.conflict ? 'The interpretation code and reported flag disagree.' : '';
    return {code, codingSystem, identifier, conflict:!!issue, issue, expected, vocabulary, domain, molecular, ref, codeVersion:m.codeVersion||''};
  }

  // CDA can display the same broad specimen as “Blood” or the terminology
  // display “Blood specimen (specimen)”. This is a spelling normalization,
  // NOT a mapping to serum, plasma, whole blood, venous or arterial blood.
  const broadBlood = /^(?:blood|blood specimen|blood specimen \(specimen\))$/i;
  const cdaIssuer = value => /^cda-org-[a-f0-9]{64}$/i.test(value || '');
  function specimenLabel(value) {
    return broadBlood.test((value||'').trim()) ? 'Blood' : (value||'');
  }
  function seriesSpecimen(row,m=metadata(row)) {
    if(!row.source||!broadBlood.test((row.specimen||'').trim()))return row.specimen;
    // Key construction must not depend on asynchronous dictionary loading.
    // An explicitly supplied, structurally valid LOINC identity is required;
    // coding and comparison safeguards independently exclude conflicts.
    const parts=(row.code||'').split('|'), system=parts.length===2?parts[0]:m.system||'';
    if(parts.length>2||parts.length===2&&m.system&&m.system!==system||
      vocabularies.get(system)!=='LOINC'||!/^\d+-\d$/.test(parts.at(-1)))return row.specimen;
    return 'Blood';
  }
  function unitlessQuantity(row,m=metadata(row)) {
    return !row.unit && row.status==='missing' && m.representation==='String' &&
      /^(?:[<>]=?)?[+-]?(?:\d+(?:\.\d+)?|\.\d+) \(unit not reported\)$/.test(m.qualitative||'') &&
      (row.note||'').includes('Reported quantity · '+m.qualitative);
  }
  // Presentation-only aliases. The stable issuer and original specimen stay
  // in the ledger, matching keys, exports and detailed evidence. Never guess
  // a clinic name from an opaque identifier.
  function sourceLabels(rows) {
    const seen=new Set();
    for(const r of rows)for(const id of [r.source,metadata(r).issuer])if(cdaIssuer(id))seen.add(id);
    const names=new Map([...seen].sort().map((id,i)=>[id,'Clinical document source '+(i+1)]));
    return value=>names.get(value)||(cdaIssuer(value)?'Clinical document source':value);
  }
  function sourceContext(row, label=sourceLabels([row])) {
    const issuer=metadata(row).issuer;
    return [...new Set([row.source,issuer].filter(Boolean))].map(label);
  }
  // Keep legacy focus keys byte-for-byte except for the explicitly equivalent
  // specimen labels above and quantities with no reported unit.
  function key(row, m = metadata(row)) {
    const fields = [row.test, row.unit, row.source, seriesSpecimen(row,m), row.code];
    const extraSystem = m.system && !(row.code || '').startsWith(m.system + '|');
    const mismatch = m.unitCode && m.unitCode !== row.unit;
    if (m.method || m.issuer || extraSystem || mismatch) fields.push(m.method || '');
    if (m.issuer || extraSystem || mismatch) fields.push(m.issuer || '');
    if (extraSystem || mismatch) fields.push(m.system || '');
    if (mismatch) fields.push(m.unitCode);
    // A tagged tuple cannot collide with any optional string field in legacy keys.
    if (m.categoryCode) fields.push(['category',m.categoryCode]);
    if (m.codeVersion) fields.push(['codeVersion',m.codeVersion]);
    if (m.bodySite) fields.push(['bodySite', m.bodySite]);
    if (unitlessQuantity(row,m)) fields.push(['representation','unitless quantity']);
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
      const family = JSON.stringify([row.patient, row.test, row.source, seriesSpecimen(row,m), row.code,
        m.method || '', m.issuer || '', coding(row, m).codingSystem, m.bodySite || '', m.codeVersion||'']);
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
    const rule = !m.codeVersion && !supplied.conflict && !mismatch && maps.get(rules)?.get(scope(row,m));
    const hint = !rule && !supplied.code && !supplied.conflict && !mismatch && row._agent;
    const notice=browseIssue(row,m,supplied.ref);
    const target=supplied.expected||supplied.ref?.navigation;
    const unresolved=supplied.conflict||mismatch||notice||supplied.molecular||m.categoryCode==='social-history'||
      (supplied.vocabulary && !target) || (m.codeVersion && !target);
    const entry=unresolved?undefined:Catalog.lookup(target?{test:target,specimen:row.specimen,unit:row.unit}:
      rule||hint?{test:(rule||hint).label,specimen:row.specimen,unit:row.unit}:row);
    const group = entry?.group || 'Other', label = entry?.aliases[0] || (!supplied.conflict&&supplied.ref?.name) || row.test;
    const route = group === 'Growth & pressure' && detail.get(label) === 'Blood pressure'
      ? ['Cardiology','Cardiovascular','Blood pressure','Nephrology']
      : routes.get(group) || routes.get('Other');
    const [specialty, system, defaultSubgroup, ...secondary] = route;
    const subgroup = detail.get(label) && entry ? detail.get(label) : defaultSubgroup;
    const topics = [...new Set([subgroup, ...(entry?.terms || [])].filter(Boolean))];
    const basis = supplied.conflict?'Review conflict':supplied.expected||supplied.ref?'LOINC identifier':rule ? 'Local review · ' + rule.version : hint && entry ? 'Agent suggestion · ' + hint.engine : entry ? 'Provisional catalog label and specimen' : 'Original report';
    const review = [
      supplied.issue || notice,
      mismatch && 'Unit and unit code differ.',
      !entry && !supplied.ref && 'No matching group. Check the original label and sample.',
      supplied.code && !supplied.ref && !supplied.expected && !rule && 'Code retained without local verification.'
    ].filter(Boolean).join(' ');
    const terms = [label, group, supplied.domain, specialty, ...secondary, system, ...topics, supplied.vocabulary,
      supplied.codingSystem, supplied.identifier, m.method, m.bodySite, m.issuer, ...Catalog.aliases(row, entry || null)].filter(Boolean).join(' ');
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
    if (m.codeVersion || coding(row,m).molecular || !rule?.toUnit || !['final','corrected'].includes(row.status) || !row.value
        || m.qualitative || m.unitCode !== row.unit || coding(row,m).conflict) return null;
    const power = shift(row.unit,rule.toUnit);
    return {unit:rule.toUnit, value:decimal(row.value,power), low:decimal(row.low,power), high:decimal(row.high,power),
      originalUnit:row.unit, power, version:rule.version, evidence:rule.evidence};
  }

  // The immutable reference has one complete line per LOINC code. It never
  // writes to clinical rows, authorizes comparisons or supplies missing units.
  const laboratoryData='@@LABDATA@@';
  let loading,library;
  const decoded=new Map();
  async function loadLabs(rows){
    if(!library&&laboratoryData&&rows.some(r=>r.code)&&globalThis.DecompressionStream){
      if(!loading)loading=(async()=>{
        const bytes=Uint8Array.from(atob(laboratoryData),c=>c.charCodeAt(0));
        const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
        const decoder=new TextDecoder('utf-8',{fatal:true}),records=new Map();
        let pending='',header=true;
        for(;;){
          const {done,value}=await reader.read();
          if(done)break;
          const lines=(pending+decoder.decode(value,{stream:true})).split('\n');
          pending=lines.pop();
          for(const line of lines){
            if(header){
              if(!line.startsWith('LOINC_NUM\tLONG_COMMON_NAME\t'))throw Error('Unexpected laboratory headings');
              header=false;continue;
            }
            const id=line.slice(0,line.indexOf('\t'));
            if(!/^\d+-\d$/.test(id)||records.has(id))throw Error('Invalid laboratory identifier');
            records.set(id,line);
          }
        }
        if(pending+decoder.decode()||records.size!==69641)throw Error('Incomplete laboratory reference');
        library=records;
      })().catch(()=>{library=null;});
      await loading;
    }
    return !!library;
  }
  function labRow(code){
    if(!library?.has(code))return;
    if(decoded.has(code))return decoded.get(code);
    const [id,name,short,component,property,time,system,scale,method,category,status,ucum,unit,role,panel,display,related,,first,last,browse,direct,outer]=library.get(code).split('\t');
    const lines=[
      'LOINC '+id+' · '+name+' · '+status,
      [short,display].filter(Boolean).join(' · '),
      'Component · '+component,
      'Property · '+property+' · Time · '+time+' · Scale · '+scale,
      'System or specimen · '+system+' · Method · '+(method||'Not specified in this term'),
      'Class · '+category+(role?' · '+role:'')+(panel?' · '+panel:''),
      browse&&'Browsing suggestions · '+browse,
      (ucum||unit)&&'Example units only · '+[...new Set([ucum,unit].filter(Boolean))].join(' · '),
      direct&&'Listed in · '+direct,
      outer&&'Also in larger panels · '+outer,
      related&&'Related search words · '+related,
      'LOINC 2.83 · First released '+first+' · Last changed '+last
    ].filter(Boolean);
    const navigation=browseCodes.get(id);
    const examples=navigation&&Object.freeze([ucum,...unit.split(';').map(s=>s.trim())].filter(Boolean));
    const labels=navigation&&Object.freeze([id,name,short,display].filter(Boolean).map(s=>s.toLowerCase()));
    const ref=Object.freeze({id,name,system,status,category,browse,method,ucum,direct,outer,navigation,examples,labels,lines:Object.freeze(lines),
      terms:[id,name,short,display,component,property,system,method,category,browse,ucum,unit,related,direct,outer].filter(Boolean).join(' ')});
    decoded.set(code,ref);
    return ref;
  }
  function laboratory(row,m=metadata(row)){
    if(!row.code)return;
    const c=coding(row,m);
    if(c.vocabulary!=='LOINC')return;
    const r=labRow(c.identifier);
    if(!r)return {issue:library?'This LOINC code is outside the embedded laboratory selection.':'LOINC details unavailable. Check browser decompression support.'};
    const specimen=(row.specimen||'').trim().toLowerCase().split(' [')[0];
    const mismatch=(specimen==='urine'&&['Ser','Plas','Ser/Plas','Bld'].includes(r.system))||
      (['serum','plasma','blood','whole blood'].includes(specimen)&&r.system==='Urine');
    const issue=c.issue||browseIssue(row,m,r)||(mismatch?'Reported specimen differs from the LOINC system. Check the original.':
      m.unitCode&&m.unitCode!==row.unit?'Reported unit and unit code differ. Check the original.':
      r.status!=='ACTIVE'?'Review this '+r.status.toLowerCase()+' term against the original edition.':'');
    return {ref:r,issue};
  }
  function labCard(ui,lab){
    if(!lab)return null;
    const {el,line,div}=ui;
    return el('details',{},el('summary',{},'Laboratory reference'+(lab.issue?' · Check source':'')),
      div('stack',lab.issue&&line(lab.issue,'notice'),...(lab.ref?.lines||[]).map(t=>line(t)),
        line('Reference information only. The report determines the actual sample, method, units, range and panel. Panel membership does not show what was ordered.')));
  }

  return Object.freeze({clearLookups:()=>decoded.clear(),loadLabs,laboratory,labCard,describe, specimenLabel, seriesSpecimen, unitlessQuantity, sourceLabels, sourceContext, key, gaps, reviewed, rescale, coding, knownLabel, interpretation, conflict, compatible, overlay});
})();
