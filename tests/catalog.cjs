// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(name, 'utf8');
const { Catalog, Intake } = vm.runInNewContext(
  read('src/import.js') + '\n;' + read('src/catalog.js') + '\n;({Catalog, Intake})');
const rows = Intake.csv(read('examples/synthetic/example.csv'));
assert.equal(JSON.stringify(Catalog.demo().rows), JSON.stringify(rows));
assert.deepEqual([...Catalog.available(rows)], ['Kidney function', 'Electrolytes', 'Urine',
  'Blood counts & iron', 'Bone & minerals', 'Growth & pressure']);
assert.deepEqual([...Catalog.available([])], []);
assert.deepEqual([...Catalog.available([...rows, ...rows])], [...Catalog.available(rows)]);
const all = Catalog.examples.map(test => ({test,unit:test==='eGFR'?'mL/min/1.73m2':''}));
// A therapy duration can carry the same local abbreviation as a clotting test.
for (const row of [
  {test:'PT', unit:'min', panel:'Physical therapy duration'},
  {test:'pt', unit:'s'}, {test:'PT', specimen:'Plasma', unit:'min'},
  {test:'PT', specimen:'Plasma'}, {test:'PT', specimen:'Serum', unit:'s'},
  {test:'Sodium', specimen:'serum and plasma'}, {test:'Sodium', specimen:'Serum/Plasma'},
  {test:'Hemoglobin', specimen:'arterial and venous blood'}
]) {
  assert.equal(Catalog.lookup(row),undefined);
  assert.equal(Catalog.group(row),'Other');
  assert.ok(Catalog.search(row).includes(row.test));
}
assert.equal(Catalog.lookup({test:'PT', unit:'s', specimen:'Plasma'}).aliases[0],'Prothrombin time');
assert.equal(Catalog.lookup({test:'Prothrombin time'}).group,'Blood clotting');
assert.deepEqual([...Catalog.available(all), 'Other'], [...Catalog.groups]);
assert.equal(new Set(Catalog.examples).size, all.length);
for (const [test, specimen, group, keyword] of [
  ['SCr', 'Serum', 'Kidney function', 'nephrology'],
  ['Creatinine', 'Urine', 'Urine', 'Urine creatinine'],
  ['UPCR', 'Random urine', 'Urine', 'urine protein'],
  ['Calprotectin', 'Stool', 'Gut & digestion', 'fecal'],
  ['Faecal calprotectin', '', 'Gut & digestion', 'inflammation'],
  ['CRP', 'Blood', 'Inflammation & immunity', 'C-reactive'],
  ['Hemoglobin', 'Whole blood', 'Blood counts & iron', 'anemia'],
  ['Hct', '', 'Blood counts & iron', 'CBC'],
  ['TSAT', 'Plasma', 'Blood counts & iron', 'hematology'],
  ['HbA1c', '', 'Glucose & hormones', 'endocrine'],
  ['FT4', 'Serum', 'Glucose & hormones', 'thyroid'],
  ['RVEF', '', 'Heart & exercise', 'cardiology'],
  ['Peak VO2', '', 'Heart & exercise', 'oxygen uptake'],
  ['Gait speed', '', 'Mobility & therapy', 'walking'],
  ['School route breaks', '', 'Mobility & therapy', 'rehabilitation'],
  ['Leg pain days', '', 'Symptom logs', 'mobility'],
  ['ALT', 'Serum', 'Liver & proteins', 'liver'],
  ['LDL-C', '', 'Cholesterol & fats', 'lipid'],
  ['FEV1/FVC', '', 'Breathing & oxygen', 'pulmonary'],
  ['INR', 'Plasma', 'Blood clotting', 'coagulation']
]) {
  const row = Object.freeze({ test, specimen });
  assert.equal(Catalog.group(row), group);
  assert.ok(Catalog.search(row).toLowerCase().includes(keyword.toLowerCase()));
  assert.deepEqual([...Catalog.available([row, row])], [group]);
}
for (const [test, specimen] of [['Unknown marker', ''], ['Calprotectin', ''], ['UPCR', 'Blood'],
    ['Creatinine', 'Urine and blood'], ['Ferritin', 'Other specimen'], ['Stool calprotectin', 'Serum'],
    ['Creatinine assay variant', ''], ['__proto__', ''], ['Walking speed', 'Stool']]) {
  const row = {test, specimen, panel: 'Hemoglobin', code: 'Local-A', note: 'RVEF'};
  assert.equal(Catalog.group(row), 'Other');
  assert.ok(Catalog.search(row).includes(test));
  assert.ok(Catalog.search(row).includes(row.code));
}
assert.doesNotMatch(Catalog.search({test: 'A1c'}), /anemia/i);
assert.doesNotMatch(Catalog.search({test: 'UPCR'}), /UACR/i);
assert.doesNotMatch(Catalog.search({test: 'RVEF'}), /LVEF/i);
const draws = ['Hgb', 'Hemoglobin', 'Hgb'].map((test, i) => Intake.row({
  patient: 'Test-A', test, date: '2025-05-12', time: i === 2 ? '12:00' : '08:00',
  unit: 'g/dL', value: '<10', source: 'Fictional Clinic', code: 'Local-A', low: '8', flag: '?'
}));
const before = JSON.stringify(draws);
assert.deepEqual([...Catalog.available(draws)], ['Blood counts & iron']);
assert.equal(draws.filter(r => Catalog.search(r).includes('anemia')).length, 3);
assert.equal(Intake.stage([], draws).filter(r => r.kind === 'new').length, 3);
assert.equal(JSON.stringify(draws), before);

const index = JSON.parse(read('resources/index.json'));
assert.equal(index.schema, 1);
for (const field of ['automaticNetworkAccess', 'patientDerivedQueries', 'assignCodes'])
  assert.equal(index.policy[field], false);
assert.equal(index.policy.bundleTerminology,true);
assert.deepEqual(index.policy.includedTerminology,['rxnorm-current-prescribable-names-20261207','loinc-laboratory-2.83','conditions-20261219','clinical-20261219']);
for (const link of Object.values(index.local)) assert.ok(fs.existsSync('resources/' + link));
const modes = {'fhir-observation': 'subset', 'fhir-bundle': 'subset', ccda: 'local-subset', xdm: 'local-subset',
  'hl7-v2': 'local-subset', smart: 'future', loinc: 'subset', ucum: 'literal-check',
  'icd-10-cm': 'subset', 'icd-11': 'reference', 'snomed-ct': 'local-subset', rxnorm: 'subset', dailymed: 'reference',
  'ckid-u25': 'method-reference', medlineplus: 'reference'};
assert.equal(index.resources.length, Object.keys(modes).length);
assert.deepEqual(Object.fromEntries(index.resources.map(r => [r.id, r.support])), modes);
const guide = read('resources/INDEX.md');
assert.ok(guide.includes(index.release));
assert.ok(guide.includes(index.resources.length + ' public resources'));
for (const r of index.resources) {
  assert.ok(guide.includes(r.url), r.id);
  assert.ok(Array.isArray(r.hierarchy) && r.hierarchy.length >= 2);
  for (const key of ['name', 'version', 'definition', 'rights', 'fallback', 'use']) assert.ok(r[key].trim());
  for (const link of [r.url, r.rightsUrl]) {
    const u = new URL(link);
    assert.equal(u.protocol, 'https:');
    assert.ok(!u.username && !u.password && !u.search && !u.hash);
  }
}
console.log('Catalog and offline resource checks passed.');

const portals = JSON.parse(read('resources/portals.json'));
assert.equal(portals.release, index.release);
assert.equal(portals.schema, 1);
assert.equal(portals.routes.length, 10);
assert.deepEqual(portals.policy, {automaticAccess: false, authorizationGranted: false,
  submitRequests: false, transmitRecords: false, maxUnsuccessfulAttempts: 2});
const quick = read('START-HERE.md'), detailed = read('docs/portals.md');
portals.routes.forEach((r, i) => {
  assert.equal(r.id, i + 1);
  assert.equal(r.liveTested, false);
  assert.equal(r.reviewed, portals.reviewed);
  for (const field of ['app', 'browser', 'prerequisite', 'next', 'expected', 'pending', 'stop', 'fallback']) {
    assert.ok(r[field].trim() && detailed.includes(r[field]));
  }
  for (const field of ['aliases', 'formats', 'sources']) assert.ok(Array.isArray(r[field]) && r[field].length);
  assert.ok(quick.includes(r.name) && quick.includes(r.short) && quick.includes(r.sources[0].url));
  for (const source of r.sources) {
    assert.ok(['vendor', 'practice'].includes(source.type));
    assert.ok(source.label && source.evidence && detailed.includes(source.url));
    const address = new URL(source.url);
    assert.equal(address.protocol, 'https:');
    assert.ok(!address.username && !address.password && !address.search);
  }
});
console.log('Public portal route checks passed.');

// A size label alone cannot distinguish end-systole from end-diastole.
// The added alias affects discovery only. Do not relabel the source record.
const indexed = Object.freeze({test:'Right ventricle size', panel:'Cardiac MRI', specimen:'',
  note:'Indexed right ventricular end-diastolic volume. The contour method is unavailable.', unit:'mL/m²'});
assert.match(Catalog.search(indexed), /RVEDVi/);
assert.doesNotMatch(Catalog.search(indexed), /RVESVi/);
assert.equal(Catalog.lookup(indexed).aliases[0], indexed.test);
for (const change of [{note:''}, {note:'Indexed right ventricular end-systolic volume.'},
    {test:'Valve leakage'}, {unit:'mL'}, {panel:'Echocardiogram'}, {specimen:'Blood'}])
  assert.doesNotMatch(Catalog.search({...indexed,...change}), /RVEDVi/);
assert.doesNotMatch(Catalog.search({test:'Right ventricle size'}), /RVEDVi/);
assert.doesNotMatch(Catalog.search({test:'Valve leakage',panel:'Cardiac MRI', unit:'%'}), /Pulmonary valve/);
assert.match(Catalog.search({test:'Valve leakage', panel:'Cardiac MRI', unit:'%',
  note:'Pulmonary regurgitant fraction measured by cardiac MRI.'}), /Pulmonary valve/);
console.log('Context-specific MRI discovery passed.');

for (const [test,specimen] of [['Serum glucose','Plasma'],['Fasting plasma glucose','Serum'],['Serum sodium','Whole blood']])
  assert.equal(Catalog.lookup({test,specimen}),undefined);
