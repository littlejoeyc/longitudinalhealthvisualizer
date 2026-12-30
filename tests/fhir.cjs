// SPDX-License-Identifier: 0BSD
// Only fabricated test records. The browser reader runs without a DOM,
// network APIs, or Python. The test also compares both local converters.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const crypto = require('node:crypto').webcrypto;
const root = path.resolve(__dirname, '..');
const code = ['import','vault','ledger','fhir','treatments','dimensions','trends'].map(file =>
  fs.readFileSync(path.join(root, 'src', file + '.js'), 'utf8')).join('\n;\n');
const {Fhir, Ledger, Treatments, Dimensions, Trends, Vault} = vm.runInNewContext(
  code + '\n;({Fhir,Ledger,Treatments,Dimensions,Trends,Vault})', {crypto, TextEncoder, TextDecoder, atob, btoa});
const issuer = 'https://example.invalid/fhir', options = {issuer, document:'Example'};
const owner = {reference:'Patient/Fiction'};
const sample = (changes = {}) => ({
  resourceType:'Observation', id:'measure', status:'final', subject:owner, code:{text:'Example'},
  effectiveDateTime:'2024-02-29T23:25:00.004-07:00', valueQuantity:{value:7.25, unit:'u'}, ...changes
});
const bundle = (...items) => ({resourceType:'Bundle', type:'collection', entry:items.map(resource => ({resource}))});
const rest = (...items) => {
  const doc = bundle(...items);
  for (const e of doc.entry) e.fullUrl = [issuer, e.resource.resourceType, e.resource.id].join('/');
  return doc;
};
const encode = x => typeof x === 'string' ? x : JSON.stringify(x);
const parse = x => Fhir.parse(encode(x), options);
const reject = async (x, opts = options) => {
  await assert.rejects(Fhir.parse(encode(x), opts), error => !!error.message && !error.message.includes('PrivateTest'));
};

async function parity() {
  // Compare the complete agreed intake, including warnings, Unicode snapshot
  // escaping, revision hashes, episode and visit IDs, and decimal spelling.
  const program = String.raw`
import json, sys
sys.path.insert(0, 'tests')
from test_fhir import read, sample, fiction, episode, medications, bundle, clinical
full = fiction()
full['entry'].append({'resource': episode()})
full['entry'].append({'resource': {'resourceType':'Organization', 'id':'center', 'name':'Fictional Center'}})
full['entry'][0]['resource']['component'].append({'code':{'text':'Test, "µ" 🧪'}, 'valueBoolean':False})
full['entry'][3]['resource']['conclusion'] = 'Test, "µ" 🧪\nZ.'
report = clinical('DiagnosticReport', 'r', status='preliminary', code={'text':'Example'},
                  effectivePeriod={'start':'2024-01-01','end':'2024-01-02'},
                  presentedForm=[{'data':'Discard this attachment'}])
partial = bundle(report, sample(status='preliminary'), sample(id='other', status='amended'),
                 {'resourceType':'Device','id':'unknown'})
partial.update(type='searchset', link=[{'relation':'next','url':'https://example.invalid/discard'}])
withdrawn = medications()
for entry in withdrawn['entry']:
    entry['resource']['status'] = 'entered-in-error'
context = bundle(sample(bodySite={'text':'Left'}, specimen={'reference':'Specimen/a'},
                 interpretation=[{'coding':[{'system':'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation',
                                              'code':'H','display':'Above interval'}]}]),
                 {'resourceType':'Specimen','id':'a','subject':{'reference':'Patient/Fiction'},'type':{'text':'Fluid'},'collection':{'bodySite':{'text':'Left'},'collectedDateTime':'2023-09-13'}})
records = [context, full, medications(), withdrawn, episode(period={'end':'2024-04-01'}), partial, sample()]
out = []
for record in records:
    raw = json.dumps(record, ensure_ascii=False).replace('7.25', '7.2500')
    out.append([raw,read(raw.encode())])
print(json.dumps(out))
`;
  const fixtures = JSON.parse(execFileSync('python3', ['-B','-c', program], {cwd:root, encoding:'utf8'}));
  for (const [raw, expected] of fixtures) {
    const pkg = await parse(raw);
    assert.deepEqual(JSON.parse(JSON.stringify(pkg)), expected);
    const record = Ledger.apply({rows:[], notes:[], history:[]}, pkg);
    assert.ok(Ledger.preview(record, expected).entries.every(e => e.kind === 'duplicate'));
    assert.ok(!JSON.stringify(pkg).includes('Discard this attachment'));
  }
}

async function revisions() {
  const panel = sample({component:[
    {id:'y', code:{text:'Second'}, valueString:'Detected'},
    {id:'z', code:{text:'Third'}, dataAbsentReason:{text:'Unreported'}}
  ], encounter:{reference:issuer + '/Encounter/visit'}});
  const visit = {resourceType:'Encounter', id:'visit', subject:owner, status:'finished',
    period:{start:'2024-02-29'}, episodeOfCare:[{reference:'EpisodeOfCare/course'}]};
  const system = 'http://terminology.hl7.org/CodeSystem/v3-ActCode';
  for (const [coding, expected] of [[{code:'AMB', system}, 'Clinic'], [{code:'AMB'}, 'Other'],
    [{code:'amb', system}, 'Other'], [{code:'AMB', system:'urn:local'}, 'Other'], [{system}, 'Other']]) {
    const pkg = await parse({...visit, class:{display:'Ambulatory care', ...coding}});
    assert.equal(pkg.notes[0].encounterKind, expected);
    assert.equal(pkg.encounters[0].kind, 'Ambulatory care');
  }
  const episode = {resourceType:'EpisodeOfCare', id:'course', status:'finished', patient:owner,
    period:{start:'2024-02-01', end:'2024-02-29'}};
  const doc = rest(panel, visit, episode);
  const raw = encode(doc).replace('7.25', '7.2500');
  assert.equal(Fhir.inferIssuer(raw), issuer);
  const before = await Fhir.parse('\ufeff' + raw);
  assert.equal(before.issuer, issuer);
  const [main, second, third] = before.results;
  assert.equal(main.row.value, '7.2500');
  assert.equal(main.meta.document, 'FHIR export');
  assert.equal(second.meta.qualitative, 'Detected');
  assert.equal(second.row.status, 'missing');
  assert.equal(third.meta.qualitative, '');
  assert.match(third.row.note, /Unreported/);
  assert.equal(main.meta.visitId, before.encounters[0].id);
  assert.equal(before.encounters.length, 1);
  assert.equal(before.notes[1].id, before.encounters[0].episodeId);
  assert.equal(before.notes[1].kind, 'Clinical note');
  const old = Ledger.apply({rows:[], notes:[], history:[]}, before);
  assert.ok(Ledger.preview(old, await Fhir.parse(raw, {issuer, document:''})).entries.every(e => e.kind === 'duplicate'));
  const labeled = await parse(raw);
  assert.equal(labeled.results[0].meta.id, main.meta.id);
  assert.equal(labeled.results[0].meta.document, options.document);
  panel.status = 'corrected';
  panel.component.reverse();
  panel.valueQuantity.value = 8;
  panel.meta = {versionId:'two'};
  const after = await Fhir.parse(encode(doc));
  assert.equal(second.meta.id, after.results[2].meta.id);
  const entries = Ledger.preview(old, after).entries;
  assert.equal(entries.filter(e => e.kind === 'conflict').length, 3);
  const changed = Ledger.apply(old, after, entries.map(e => e.kind === 'conflict' ? 'replace' : ''));
  assert.equal(changed.history.length, 3);
  assert.equal(changed.rows.length, 3);
  assert.equal(Ledger.preview(changed, before).entries.filter(e => e.kind === 'stale').length, 3);
  assert.equal(Fhir.inferIssuer(encode(episode)), '');
  await reject(episode, {});
  assert.equal((await parse(episode)).notes[0].id, before.encounters[0].episodeId);
  const personal=bundle(sample());
  personal.entry.push({resource:{resourceType:'Patient',id:'Fiction',birthDate:'2000-01-01',name:[{given:['Example'],family:'Patient'}]}});
  const profile={name:'Other Person',birthDate:'2000-01-02'};
  await assert.rejects(Fhir.parse(encode(personal),{issuer:'Practice clinic',profile}),/Birth dates differ/);
  profile.birthDate='2000-01-01';
  const flagged=await Fhir.parse(encode(personal),{issuer:'Practice clinic',profile});
  assert(flagged.warnings.some(w=>w.includes('name differs')));
  profile.aliasOnly=true;
  assert(!(await Fhir.parse(encode(personal),{issuer:'Practice clinic',profile})).warnings.some(w=>w.includes('name differs')));
  const local = await Fhir.parse(encode(sample()), {issuer:'Practice clinic'});
  assert.equal(local.issuer, 'Practice clinic');
  assert.equal(local.results[0].meta.visitId, '');
  const uuid = 'urn:uuid:bd4bf2f6-14ab-4dd4-9d1b-7c41b6fabc02';
  const explicit = bundle(sample({encounter:{reference:uuid}}), visit);
  explicit.entry[1].fullUrl = uuid;
  const linked = await parse(explicit);
  assert.equal(linked.results[0].meta.visitId, linked.encounters[0].id);
}

async function boundaries() {
  // An ordinary multi-resource Bundle can exceed the old per-file and
  // resource limits. Keep the independent per-scalar and depth checks below.
  const large=encode({resourceType:'Bundle',type:'collection',entry:[
    {resource:sample()},...Array.from({length:10001},(_,i)=>({resource:{
      resourceType:'Organization',id:'facility-'+i,description:'x'.repeat(1660)}}))]});
  assert(Buffer.byteLength(large)>16*1024*1024);
  const reviewed=await parse(large);
  assert.equal(reviewed.results.length,1);
  assert.equal(reviewed.results[0].row.value,'7.25');
  assert(reviewed.warnings.length>0);
  const raw = encode(sample());
  const replace = token => raw.replace('7.25', token);
  for (const [literal, plain] of [['-0.000','-0.000'], ['1.2300e+1','12.300'], ['-1e-12','-0.000000000001'],
    ['1E12','1000000000000'], ['0.00010','0.00010']])
    assert.equal((await parse(replace(literal))).results[0].row.value, plain);
  for (const literal of ['+1','01','1.','.1','1e','NaN','Infinity','true','null','"1"','1e-13','1e+99',
    '1000000000001','0.1234567890123','12345.67890123456','7.25,"v\\u0061lue":8'])
    await reject(replace(literal));
  // These are intentionally malformed or unsafe JSON string fixtures, not
  // a sanitizer. Splice the exact quoted token without replacement semantics.
  const exampleToken=JSON.stringify('Example');
  const exampleAt=raw.indexOf(exampleToken);
  assert(exampleAt>=0 && exampleAt===raw.lastIndexOf(exampleToken));
  const invalidExample=token=>raw.slice(0,exampleAt)+token+raw.slice(exampleAt+exampleToken.length);
  // Build oversized/deep JSON directly at its known object boundary.
  // This preserves the deliberate invalid fixtures without partial escaping.
  assert(raw.startsWith('{'));
  const withExtra=value=>'{"extra":'+value+','+raw.slice(1);
  for (const invalid of [raw + '{}', invalidExample('"PrivateTest\\q"'),
    invalidExample('"\\ud800"'), invalidExample('"\\u202e"'),
    raw.replace('"code":', '"c\\u006fde":null,"code":'), raw.replace('"u"', '"u",'),
    withExtra('[' + '0,'.repeat(400001) + '0]'),
    withExtra('['.repeat(41) + '0' + ']'.repeat(41)),
    withExtra(JSON.stringify('é'.repeat(8 * 1024 * 1024))),
    sample({id:'..'}), sample({status:'preliminary'}), sample({modifierExtension:[]}),
    sample({format:'lhv-intake-1'}), {...rest(sample()),format:'lhv-agent-1'},
    sample({text:{implicitRules:'PrivateTest'}}), sample({contained:[{resourceType:'Patient'}]}),
    sample({effectivePeriod:{start:'2024-02-28'}}), sample({effectiveDateTime:'2025-02-29'}), sample({effectiveDateTime:'2024-02-29T10:00:00'}),
    sample({effectiveDateTime:'2024-02-29T10:00:00-00:00'}), sample({valueString:'PrivateTest'}),
    sample({subject:{reference:'Patient/..'}}), sample({subject:{reference:'https://elsewhere.invalid/Patient/Fiction'}}),
    sample({subject:{reference:owner.reference, type:'Organization'}}),
    sample({referenceRange:[{low:{value:0, unit:'different'}}]}),
    sample({referenceRange:[{low:{value:2, unit:'u'}, high:{value:1, unit:'u'}}]}),
    sample({component:Array(2).fill({code:{text:'PrivateTest'}, valueBoolean:true})}),
    sample({component:Array(5001).fill({})}), bundle(sample(), sample()),
    bundle(sample(), {resourceType:'Patient', id:'PrivateTest'}),
    bundle(sample(), {resourceType:'EpisodeOfCare', id:'e', status:'finished', patient:{reference:'Patient/PrivateTest'}}),
    {...bundle(sample()), type:'history'},
    {resourceType:'Encounter', id:'v', status:'finished', subject:owner,
      period:{start:'2024-03-01T10:00:00.000000002Z', end:'2024-03-01T11:00:00.000000001+01:00'}}])
    await reject(invalid);
  for (const system of ['https://example.invalid/fhir/', 'http://example.invalid/fhir', 'https://example.invalid/a/../b',
    'https://example.invalid/fhir?q', 'https://example.invalid/fhir#x', 'https://example.invalid:88888/fhir',
    'https://example..invalid', 'https://example.invalid/_history/1', 'combined:invalid', 'PrivateTest' + '@' + 'label'])
    await reject(raw, {issuer:system});
  await reject(raw, {issuer, document:'a\nb'});
  const doc = rest(sample(), sample({id:'two'}));
  await reject(doc, {issuer:'Other'});
  doc.entry[0].fullUrl = issuer + '/Observation/wrong';
  assert.throws(() => Fhir.inferIssuer(encode(doc)));
  doc.entry[0].fullUrl = issuer + '/v2/Observation/measure';
  await reject(doc, {});
  assert.throws(() => Fhir.inferIssuer(encode(doc)));
  const duplicate = encode(rest(sample())).replace('"measure"', '"measure","id":"measure"');
  assert.throws(() => Fhir.inferIssuer(duplicate));
}

async function attributedReadings() {
  // A subject can be the owner of the chart while the measured person is
  // someone else. Only explicit references to this patient are supported.
  const patient = {resourceType:'Patient', id:'Fiction'};
  const uuid = 'urn:uuid:d69ae8ec-e2d0-4c11-aad3-f6b944ff0845';
  const doc = bundle(patient,sample({focus:[owner,{reference:uuid}]}));
  doc.entry[0].fullUrl = uuid;
  const snapshot = JSON.stringify(doc);
  assert.deepEqual((await parse(doc)).results, (await parse(sample())).results);
  assert.equal(JSON.stringify(doc),snapshot);
  for (const ref of [{reference:'Patient/PrivateTest'}, {reference:'RelatedPerson/PrivateTest'},
    {reference:owner.reference,type:'Organization'}, {display:'PrivateTest'}])
    await reject(sample({focus:[owner,ref]}));
  for (const status of ['entered-in-error','cancelled','preliminary']) {
    const targeted = {resourceType:'Observation',id:'second',subject:owner,status};
    await reject(bundle(sample(),{...targeted,focus:[{reference:'Patient/PrivateTest'}]}));
    await reject(bundle(sample(),{...targeted,focus:[{display:'PrivateTest'}]}));
    const supported = await parse(bundle(sample(),{...targeted,focus:[owner]}));
    assert.equal(supported.notes.length,status==='preliminary' ? 0 : 1);
    assert.equal(supported.results.length,1);
  }
  const member = sample({id:'member'});
  const parent = sample({id:'panel',valueQuantity:undefined,hasMember:[{reference:'Observation/member'}]});
  const complete = await parse(bundle(parent,member));
  const missing = await parse(bundle(parent,sample()));
  const omitted = warning => warning.includes('panel member was not included');
  assert.equal(complete.results.length,1);
  assert.equal(complete.results[0].meta.locator,'Observation/member');
  assert(!complete.warnings.some(omitted));
  assert(missing.warnings.some(omitted));
  assert.equal(missing.results.length,1);
  assert.equal(missing.results[0].meta.locator,'Observation/measure');
  await reject(sample({hasMember:[...parent.hasMember,{reference:'https://example.invalid/other/Observation/PrivateTest'}]}));
}

async function medicationChecks() {
  const order = {resourceType:'MedicationRequest', id:'order', status:'active', subject:owner, intent:'order',
    doNotPerform:true, medicationCodeableConcept:{text:'Example medicine'}};
  const n = (await parse(order)).notes[0];
  assert.equal(n.kind, 'Medication');
  assert.equal(n.topic, 'Example medicine');
  assert.match(n.text, /Do not perform/);
  assert.equal(n.date, '');
  const amount = {value:2, unit:'u'};
  for (const item of [{asNeededBoolean:false, asNeededCodeableConcept:{text:'Other'}}, {sequence:0},
    {timing:{repeat:{frequency:1.5}}}, {timing:{repeat:{duration:2}}},
    {doseAndRate:[{doseRange:{low:amount, high:{value:1, unit:'u'}}}]},
    {doseAndRate:[{doseQuantity:amount, doseRange:{low:amount}}]},
    {doseAndRate:[{rateRatio:{numerator:amount, denominator:{value:0, unit:'h'}}}]}])
    await reject({...order, dosageInstruction:[item]});
}

async function withdrawals() {
  const visit = {resourceType:'Encounter', id:'v', status:'finished', subject:owner, period:{start:'2024-03-01'}};
  const given = {resourceType:'MedicationAdministration', id:'given', subject:owner, status:'completed',
    medicationCodeableConcept:{text:'Invented medication'}, context:{reference:'Encounter/v'},
    effectiveDateTime:'2024-03-01', dosage:{dose:{value:7, unit:'u'}}, note:[{text:'Original detail'}]};
  const first = await parse(bundle(visit, given));
  const record = Ledger.apply({rows:[], notes:[], history:[]}, first);
  const earlier = record.notes.find(Treatments.completed);
  assert.equal(earlier.visitId, first.encounters[0].id);
  const correction = await parse({...given, status:'entered-in-error', meta:{versionId:'two'}});
  const [withdrawn] = correction.notes;
  assert.equal(withdrawn.id, earlier.id);
  assert.equal(withdrawn.source, earlier.source);
  assert.notEqual(withdrawn.revision, earlier.revision);
  assert.equal(withdrawn.status, 'entered-in-error');
  assert.equal(withdrawn.date, '');
  assert.equal(withdrawn.topic, 'Withdrawn medication record');
  assert.equal(withdrawn.text, 'This medication record was marked in error. Do not use it as evidence of treatment.');
  assert.ok(!('visitId' in withdrawn));
  assert.equal(correction.warnings.length, 1);
  assert.equal(correction.warnings[0], 'A withdrawn medication record moves to History automatically.');
  assert.equal(Ledger.preview(record, correction).entries[0].kind, 'conflict');
  assert.throws(() => Ledger.apply(record, correction));
  assert.equal(Ledger.apply(record, correction, ['keep']), record);
  assert.equal(record.notes.filter(Treatments.completed).length, 1);
  const next = Ledger.apply(record, correction, ['replace']);
  assert.equal(next.notes.filter(Treatments.completed).length, 0);
  assert.equal(next.notes.find(n => n.id === earlier.id).status, 'entered-in-error');
  assert.equal(Treatments.roles(withdrawn).length, 0);
  assert.ok(!JSON.stringify(next.notes).includes('Invented medication'));
  assert.deepEqual(next.ledger.priorNotes[0].note, earlier);
  assert.equal(Ledger.preview(next, correction).entries[0].kind, 'duplicate');
  assert.equal(Ledger.preview(next, first).entries.find(e => e.row.id === earlier.id).kind, 'stale');

  const request = {resourceType:'MedicationRequest', id:'order', intent:'order', status:'entered-in-error', subject:owner};
  const multiple = await parse(bundle(request, {...request, id:'no', doNotPerform:true},
    {...request, id:'plan', intent:'proposal'}, {resourceType:'MedicationStatement', id:'s', subject:owner, status:'entered-in-error'}));
  assert.equal(multiple.warnings.length, 1);
  assert.equal(multiple.notes[0].kind, 'Order');
  assert.ok(multiple.notes.slice(1).every(n => n.kind === 'Medication'));
  const mixed = await parse(bundle(request, sample({status:'entered-in-error'})));
  assert.equal(mixed.results.length, 0);
  assert.equal(mixed.warnings.length, 2);
}

(async () => {
  await parity();
  const bySite = (site, observation = {}) => bundle(sample({specimen:{reference:'Specimen/test'}, ...observation}),
    {resourceType:'Specimen',id:'test',subject:owner,type:{text:'Fluid'},collection:site ? {bodySite:{text:site}} : {}});
  const sites = [];
  for (const side of ['Left knee','Right knee','Left knee','']) {
    const record = Ledger.apply({rows:[],notes:[],history:[]},await parse(bySite(side)));
    const row = record.rows[0], meta = Ledger.meta(record,row);
    assert.equal(meta.bodySite, side ? 'Specimen collection · '+side : undefined);
    sites.push({...row,_meta:meta});
  }
  assert(!Dimensions.compatible([sites[0],sites[1]]));
  assert(Dimensions.compatible([sites[0],sites[2]]));
  assert(!Dimensions.compatible([sites[0],sites[3]]));
  const both = await parse(bySite('Left knee',{bodySite:{text:'Left knee'}}));
  assert.equal(both.results[0].meta.bodySite,'Observation and specimen collection · Left knee');
  const staged = Ledger.apply({rows:[],notes:[],history:[]},both), token = crypto.randomUUID();
  const reopened = await Vault.open(await Vault.seal(staged,token),token);
  assert.equal(Ledger.meta(reopened,reopened.rows[0]).bodySite,both.results[0].meta.bodySite);
  await reject(bySite('',{bodySite:{text:'Specimen collection · Left knee'}}));
  await assert.rejects(parse(bySite('Right knee',{bodySite:{text:'Left knee'}})), /sites differ/);
  const system = 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation';
  for (const [issuer, code, expected] of [[system,'H','flagged'],[system,'L','flagged'],[system,'N','unclassified'],
                                          [system,'X','unclassified'],['urn:local','H','unclassified']]) {
    const input = sample({bodySite:{text:'Left'},interpretation:[{coding:[{system:issuer,code,display:'Source label'}]}]});
    const pkg = await parse(input);
    const record = Ledger.apply({rows:[], notes:[], history:[]}, pkg);
    const row = record.rows[0], m = Ledger.meta(record,row);
    assert.equal(m.bodySite, 'Left');
    assert.equal(m.interpretation,issuer+'|'+code);
    assert.equal(row.flag,'Source label');
    assert.equal(Trends.flag({...row,_meta:m}),expected);
    const right = {...m,bodySite:'Right'};
    assert.notEqual(Dimensions.key(row,m),Dimensions.key(row,right));
    assert(!Dimensions.compatible([{...row,_meta:m},{...row,_meta:right}]));
    const gap = {...row,unit:'',status:'missing',value:'',_meta:right};
    assert(Dimensions.gaps([{...row,_meta:m},gap]).unmatched.has(gap));
  }
  await revisions();
  await boundaries();
  await attributedReadings();
  await medicationChecks();
  await withdrawals();
  console.log('FHIR browser intake, local converter agreement, identity and correction checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
