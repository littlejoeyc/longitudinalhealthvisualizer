// SPDX-License-Identifier: 0BSD
// Invented observations only. No portal, device or live records.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const {webcrypto} = require('node:crypto');
const source = ['import','catalog','dimensions','metrics','vault','withdraw','ledger','fhir','combine','package']
  .map(name => fs.readFileSync('src/'+name+'.js','utf8')).join('\n;\n');
const {Fhir,Ledger,Vault,Metrics,Combine,PackageReview} = vm.runInNewContext(
  source+'\n;({Fhir,Ledger,Vault,Metrics,Combine,PackageReview})',
  {crypto:webcrypto, TextEncoder, TextDecoder, atob, btoa},
  {codeGeneration:{strings:false,wasm:false}});
const clone = value => JSON.parse(JSON.stringify(value));
const empty = () => ({rows:[],notes:[],history:[]});
const subject = {reference:'Patient/Invented'};
const a = 'https://west.example.invalid/fhir', b = 'https://east.example.invalid/fhir';
const updated = '2024-04-05T09:30:00.007000001-04:00';
const convert = (doc,issuer=a) => Fhir.parse(JSON.stringify(doc),{issuer});
const bundle = (...resources) => ({resourceType:'Bundle',type:'collection',entry:resources.map(resource => ({resource}))});
const visit = {resourceType:'Encounter',id:'visit',subject,status:'finished',
  meta:{lastUpdated:updated},period:{start:'2024-04-02'}};
const sample = (extra={}) => ({
  resourceType:'Observation',id:'panel',status:'final',subject,code:{text:'Primary reading'},
  meta:{versionId:'alpha',lastUpdated:updated},effectiveDateTime:'2024-04-02',issued:'2024-04-04',
  category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:'laboratory'}]}],
  performer:[{display:'Invented clinic'}],valueQuantity:{value:91.25,unit:'u'},...extra
});
const panel = sample({encounter:{reference:'Encounter/visit'},component:[
  {id:'child',code:{text:'Second reading'},valueQuantity:{value:82.5,unit:'v'}},
  {code:{text:'Word result'},valueString:'Synthetic finding'},
  {code:{text:'Unavailable reading'},dataAbsentReason:{text:'Missing'}}
],hasMember:[{reference:'Observation/panel-extra'}]});
const separate = sample({id:'panel-extra',valueQuantity:{value:13,unit:'u'}});
const withdrawn = (status='entered-in-error') => ({
  resourceType:'Observation',id:'panel',subject,status,meta:{versionId:'beta',lastUpdated:updated}
});

async function parity() {
  const docs = [bundle(panel,visit,separate),withdrawn(),withdrawn('cancelled'),
    {...panel,status:'cancelled',note:[{text:'Do not copy this text'}]}];
  const program = [
    "import json, sys", "sys.path.insert(0,'scripts')", "import fhir",
    "issuer, docs = json.load(sys.stdin)",
    "print(json.dumps([fhir.parse(json.dumps(d).encode(), issuer=issuer, document='FHIR export') for d in docs]))"
  ].join('\n');
  const expected = JSON.parse(execFileSync('python3',['-B','-c',program],
    {encoding:'utf8',input:JSON.stringify([a,docs])}));
  for (const [i,doc] of docs.entries()) {
    const pkg = await convert(doc);
    assert.deepEqual(clone(pkg),expected[i]);
    if (!i) continue;
    assert.equal(pkg.results.length,0);
    assert.equal(pkg.notes.length,1);
    const [note] = pkg.notes;
    assert.equal(note.kind,'Withdrawal');
    assert.equal(note.source,'Observation/panel');
    assert.equal(note.updated,updated);
    assert.equal(note.status,doc.status);
    assert.equal(note.date,'');
    assert.equal(note.visitId,undefined);
    assert.doesNotMatch(JSON.stringify(pkg),/Synthetic finding|91\.25|Primary reading|Do not copy|2024-04-02/);
  }
  for (const invalid of ['2024-01-01','2024-02-32T01:00:00Z','2024-03-02T01:00:00-00:00'])
    await assert.rejects(convert({...withdrawn(),meta:{lastUpdated:invalid}}));
  await assert.rejects(convert({...withdrawn(),subject:undefined}));
  await assert.rejects(convert(sample({status:'preliminary'})));
  await assert.rejects(convert(bundle(panel,withdrawn())));
}

async function lifecycle() {
  const original = await convert(bundle(panel,visit,separate));
  const legacy = clone(original);
  for (const item of legacy.results) delete item.meta.updated;
  for (const item of legacy.notes) delete item.updated;
  const old = Ledger.apply(empty(),legacy);
  const upgrade = await PackageReview.prepare(old,[original]);
  assert.equal(upgrade.stats.held,0);
  assert.equal(Ledger.meta(upgrade.next,upgrade.next.rows[0]).updated,updated);
  assert.ok(Ledger.preview(upgrade.next,legacy).entries.every(e => e.kind==='duplicate'));
  const before = Ledger.apply(empty(),original);
  assert.equal(before.links.length,4);
  assert.equal(before.rows.length,5);
  assert.equal(Ledger.meta(before,before.rows[0]).issued,'2024-04-04');
  assert.equal(Ledger.meta(before,before.rows[0]).updated,updated);
  const pkg = await convert(withdrawn());
  const snapshot = JSON.stringify(before);
  const [entry] = Ledger.preview(before,pkg).entries;
  assert.equal(entry.kind,'conflict');
  assert.equal(entry.withdrawn.length,4);
  assert.equal(Ledger.apply(before,pkg,['keep']),before);
  const focus = {keys:[Ledger.series(before,before.rows[1])],question:'Invented review',start:'',end:''};
  const after = Ledger.apply({...before,focus},pkg,['replace']);
  assert.equal(JSON.stringify(before),snapshot);
  assert.equal(after.focus.keys.length,0);
  assert.equal(after.rows.length,1);
  assert.equal(after.rows[0].value,'13');
  assert.equal(after.links.length,0);
  assert.equal(after.history.length,4);
  assert.deepEqual(clone(after.history),clone(before.rows.slice(0,4)));
  assert.equal(Ledger.meta(after,after.history[2]).qualitative,'Synthetic finding');
  assert.equal(Ledger.meta(after,after.history[1]).locator,'Observation/panel/component/0');
  assert.equal(Ledger.meta(after,after.history[0]).visitId,original.encounters[0].id);
  const metrics = Metrics.compute(after.rows,r => Ledger.meta(after,r));
  assert.equal(metrics.size,1);
  assert.equal(metrics.get(after.rows[0]).daily.mean,13);
  assert.doesNotMatch(Vault.report(after.rows,[],false),/91\.25|82\.5|Synthetic finding/);
  assert.throws(() => Vault.report([after.history[0]],[],false));
  const invalidBrief = {brief:{rows:[Vault.rowRef(before,before.rows[0])],notes:[]}};
  assert.throws(() => Vault.record({...after,choices:invalidBrief}));
  const disposable = 'test only passphrase for an invented record';
  const reopened = await Vault.open(await Vault.seal(after,disposable),disposable);
  assert.deepEqual(clone(reopened),clone(after));
  assert.equal(Ledger.apply(reopened,pkg),reopened);
  assert.equal(Ledger.apply(reopened,original),reopened);
  const replay = Ledger.preview(reopened,original).entries;
  assert.equal(replay.filter(e => e.blockedBy?.status==='entered-in-error' && e.kind==='stale').length,4);
  const renamed = await convert({...panel,component:[{id:'new',code:{text:'Another'},valueBoolean:true}]});
  assert.ok(Ledger.preview(reopened,renamed).entries.every(e => e.blockedBy));
  const revised = await convert(withdrawn('cancelled'));
  const next = Ledger.apply(reopened,revised,['replace']);
  assert.equal(next.ledger.priorNotes.at(-1).note.status,'entered-in-error');
  assert.equal(Ledger.apply(next,pkg),next);
  const first = Ledger.apply(empty(),revised);
  assert.equal(Ledger.apply(first,await convert(sample())),first);

  const wrong = await convert(withdrawn(),b);
  assert.throws(() => Ledger.preview(before,wrong));
  for (const mutation of [
    n => n.date='2024-04-01', n => n.status='final', n => n.source='Observation/../component/1',
    n => n.text='Arbitrary note', n => n.updated='2023-02-29T09:00:00Z', n => n.visitId=visit.id,
    n => n.id='local', n => n.kind='Clinical note'
  ]) {
    const changed = clone(pkg);
    mutation(changed.notes[0]);
    assert.throws(() => Ledger.preview(before,changed));
  }
  const invalid = clone(after);
  invalid.ledger.archives[0].meta.locator='Observation/not-this-one';
  assert.throws(() => Vault.record(invalid));
  const collision = clone(pkg);
  collision.results.push((await convert(sample())).results[0]);
  assert.throws(() => Ledger.preview(empty(),collision));
}

async function identity() {
  const source = await convert(sample());
  const saved = Ledger.apply(empty(),source);
  const changed = clone(source);
  Object.assign(changed.results[0].meta,{locator:'Observation/unrelated',revision:'newer',
    updated:'2024-04-08T12:00:00Z',sourceStatus:'corrected'});
  Object.assign(changed.results[0].row,{value:'15',status:'corrected'});
  await assert.rejects(PackageReview.prepare(saved,[changed]),/source observation/);
  delete changed.results[0].meta.locator;
  assert.throws(() => Ledger.preview(saved,changed),/source observation/);
  const duplicate = clone(source);
  const other = (await convert(separate)).results[0];
  duplicate.results.push({...other,meta:{...other.meta,locator:source.results[0].meta.locator}});
  assert.throws(() => Ledger.preview(empty(),duplicate),/repeated FHIR reading/i);
  assert.equal(saved.rows[0].value,'91.25');
  assert.equal(Ledger.meta(saved,saved.rows[0]).locator,'Observation/panel');
}

async function revisions() {
  const first = await convert(sample());
  const corrected = await convert(sample({status:'corrected',valueQuantity:{value:17,unit:'u'},
    meta:{versionId:'delta',lastUpdated:'2024-04-06T13:39:00Z'}}));
  const data = Ledger.apply(empty(),first);
  const notice = await convert(withdrawn());
  for (const choice of ['replace','hold']) {
    const revised = Ledger.apply(data,corrected,[choice]);
    const [entry] = Ledger.preview(revised,notice).entries;
    if (choice==='hold') {
      assert.equal(entry.retireIds[0],first.results[0].meta.id);
      assert.ok(!Ledger.preview(revised,corrected).entries[0].panelBlocked);
      const later = await convert(sample({status:'corrected',valueQuantity:{value:21,unit:'u'},
        meta:{versionId:'last',lastUpdated:'2024-04-09T12:00:00Z'}}));
      const resolved = (await PackageReview.prepare(revised,[later])).next;
      assert.equal(resolved.rows[0].value,'21');
      assert.equal(resolved.history.length,2);
      assert.equal(resolved.ledger.held,undefined);
    }
    const final = Ledger.apply(revised,notice,['replace']);
    assert.equal(final.rows.length,0);
    assert.equal(final.history.length,2);
    assert.ok(!final.ledger.held?.length);
    assert.deepEqual(clone(final.history.map(r => r.value)),['91.25','17']);
    assert.equal(Ledger.apply(final,first),final);
    assert.equal(Ledger.apply(final,corrected),final);
    assert.deepEqual(clone(Vault.record(final)),clone(final));
  }
}

async function panelChanges() {
  const reading = text => ({code:{text},valueQuantity:{value:6.7,unit:'u'}});
  const single = text => sample({valueQuantity:undefined,component:[reading(text)]});
  const revised = {status:'corrected',meta:{versionId:'revised',lastUpdated:'2024-04-07T13:00:00Z'}};
  const first = await convert(single('Uncoded first reading'));
  const rename = await convert({...single('Uncoded replacement'),...revised});
  const initial = Ledger.apply(empty(),first);
  const [change] = Ledger.preview(initial,rename).entries;
  assert.equal(change.kind,'conflict');
  assert.equal(change.panelHold,true);
  assert.equal(change.extraHeld.length,1);
  assert.equal(change.extraHeld[0].meta.id,first.results[0].meta.id);
  assert.throws(() => Ledger.apply(initial,rename,['replace']));
  const {next,stats} = await PackageReview.prepare(initial,[rename]);
  assert.equal(stats.held,2);
  assert.equal(next.rows.length,0);
  assert.equal(next.history.length,2);
  assert.equal(next.ledger.held.length,2);
  const pass = 'invented panel test password';
  const held = await Vault.open(await Vault.seal(next,pass),pass);
  assert.deepEqual(clone(held),clone(next));
  for (const replay of [first,rename,await convert(single('Another name')),await convert(panel)]) {
    assert.ok(Ledger.preview(held,replay).entries.every(e => e.kind==='stale' && e.panelBlocked));
    assert.equal(Ledger.apply(held,replay),held);
  }
  const additional = await convert(single('An additional component'));
  const blocked = await PackageReview.prepare(held,[additional]);
  assert.ok(blocked.warnings.some(w=>w.includes('Additional readings from this panel were skipped')));
  assert.equal(blocked.next.history.length,held.history.length);
  assert.equal(blocked.next.rows.length,0);
  assert.equal((await PackageReview.prepare(blocked.next,[additional])).next,blocked.next);
  const malformed = clone(first);
  malformed.results[0].meta.locator='Observation/other/component/0';
  assert.throws(() => Ledger.preview(held,malformed));
  const revisedComponent = await convert({...single('Uncoded first reading'),...revised});
  const heldComponent = Ledger.apply(initial,revisedComponent,['hold']);
  assert.equal(heldComponent.ledger.held.length,1);
  assert.ok(Ledger.preview(heldComponent,revisedComponent).entries[0].panelBlocked);
  const orphan = clone(held);
  orphan.ledger.archives[0].meta.locator='Observation/other/component/0';
  assert.throws(() => Vault.record(orphan));
  const unrelated = clone(held);
  unrelated.ledger.archives.forEach(item => { item.meta.locator='row'; });
  assert.throws(() => Vault.record(unrelated));
  const cancelled = await convert(withdrawn('cancelled'));
  const cleared = Ledger.apply(held,cancelled);
  assert.equal(cleared.ledger.held,undefined);
  assert.deepEqual(clone(cleared.history),clone(held.history));
  assert.equal(Ledger.apply(cleared,first),cleared);

  const original = await convert(bundle(panel,visit,separate));
  const saved = Ledger.apply(empty(),original);
  for (const edited of [
    {...panel,component:panel.component.slice(1)},
    {...panel,valueQuantity:undefined},
    {...panel,component:undefined},
    {...panel,component:[...panel.component,reading('Additional')]}
  ]) {
    const pkg = await convert(bundle({...edited,...revised},visit));
    const plan = Ledger.preview(saved,pkg).entries.filter(e => e.type==='result');
    assert.ok(plan.every(e => e.panelHold && e.kind==='conflict'));
    assert.ok(plan.filter(e => e.extraHeld).length <= 1);
    const omitted = new Set(original.results.slice(0,4).map(r => r.meta.id));
    for (const item of pkg.results) omitted.delete(item.meta.id);
    assert.equal(plan.flatMap(e => e.extraHeld || []).length,omitted.size);
    const result = (await PackageReview.prepare(saved,[pkg])).next;
    assert.equal(result.rows.length,1);
    assert.equal(result.rows[0].value,'13');
    assert.equal(result.links.length,0);
    assert.equal(result.history.length,4+pkg.results.length);
    assert.equal(result.ledger.held.length,omitted.size+pkg.results.length);
    assert.equal(Metrics.compute(result.rows,r => Ledger.meta(result,r)).size,1);
    assert.deepEqual(clone(Vault.record(result)),clone(result));
    const later = await convert(bundle(sample({status:'corrected',encounter:panel.encounter,
      meta:{versionId:'later',lastUpdated:'2024-05-17T11:30:00Z'}}),visit));
    assert.equal(Ledger.preview(result,later).entries[0].panelBlocked,true);
    assert.throws(() => Ledger.apply(result,later,['resolve']));
    assert.equal((await PackageReview.prepare(result,[later])).next.rows.length,1);
    const final = Ledger.apply(result,cancelled);
    assert.equal(final.ledger.held,undefined);
    assert.equal(final.rows.length,1);
  }
  // Reordering stable identities alone is not a change of membership.
  const reordered = await convert(bundle({...panel,component:[...panel.component].reverse()},visit));
  assert.ok(Ledger.preview(saved,reordered).entries.every(e => !e.panelHold));

  const pair = await PackageReview.prepare(empty(),[first,await convert(single('Uncoded first reading'),b)]);
  const result = (await PackageReview.prepare(pair.next,[rename])).next;
  assert.equal(result.history.length,2);
  assert.equal(result.rows.length,1);
  assert.equal(Ledger.meta(result,result.rows[0]).issuer,b);
  assert.ok(result.history.every(r => Ledger.meta(result,r).issuer===a));
  assert.equal((await PackageReview.prepare(result,[cancelled])).next.ledger.held,undefined);
}

async function scoped() {
  const west = await convert(sample());
  const east = await convert(sample({valueQuantity:{value:42,unit:'u'}}),b);
  const pair = await Combine.prepare(empty(),[west,east]);
  const before = Ledger.apply(pair.data,pair.pkg);
  const update = await Combine.prepare(before,[await convert(withdrawn('cancelled'))]);
  const entries = Ledger.preview(update.data,update.pkg).entries;
  assert.equal(entries[0].withdrawn.length,1);
  const after = Ledger.apply(update.data,update.pkg,['replace']);
  assert.equal(after.rows.length,1);
  assert.equal(after.rows[0].value,'42');
  assert.equal(Ledger.meta(after,after.rows[0]).issuer,b);
  assert.equal(Ledger.meta(after,after.history[0]).issuer,a);
  const replay = await Combine.prepare(after,[west]);
  assert.equal(Ledger.apply(replay.data,replay.pkg),after);
  // Rewriting an existing single issuer as a combined record must keep the
  // previous notice and its archived results in that source's namespace.
  const prior = Ledger.apply(Ledger.apply(empty(),west),await convert(withdrawn()),['replace']);
  const migrated = await Combine.prepare(prior,[east]);
  const restored = Ledger.apply(migrated.data,migrated.pkg);
  assert.equal(restored.rows.length,1);
  assert.equal(Ledger.meta(restored,restored.history[0]).issuer,a);
  // A blocked replay can arrive with a valid new result, even if the
  // original withdrawal was imported before any measurement was available.
  const initial = await Combine.prepare(empty(),[east,await convert(withdrawn())]);
  const warned = Ledger.apply(initial.data,initial.pkg);
  const mixed = await Combine.prepare(warned,[await convert(bundle(sample(),separate))]);
  const added = Ledger.apply(mixed.data,mixed.pkg);
  assert.equal(added.rows.length,2);
  assert.equal(added.history.length,0);
  assert.ok(added.rows.every(r => r.value!=='91.25'));
}

async function oru() {
  const header = 'MSH|^~\\&|Training|Clinic|||20240303||ORU^R01|initial|P|2.5.1\r' +
    'PID|||fiction^^^issuer\rOBR|1||Order-A|Panel^Demo|||20240302\r';
  const original = 'OBX|1|NM|A^Index A^local||43|u^u^UCUM|||||F\r';
  const sibling = 'OBX|2|NM|B^Index B^local||21|u^u^UCUM|||||F\r';
  const program = [
    "import json, sys", "sys.path.insert(0,'scripts')", "import documents, agent",
    "packages = [documents.parse(d.encode(), issuer='Lab', document='Demo') for d in json.load(sys.stdin)]",
    "for package in packages: agent.enrich(package)",
    "print(json.dumps(packages))"
  ].join('\n');
  const notice = code => header.replace('initial','revision') +
    original.replace('43','').replace('|F\r','|'+code+'\r') + sibling;
  const [first,...updates] = JSON.parse(execFileSync('python3',['-B','-c',program],
    {encoding:'utf8',input:JSON.stringify([header+original,notice('D'),notice('W')])}));
  const run = async (data,...packages) => PackageReview.prepare(data,packages);
  const before = (await run(empty(),first)).next;
  for (const pkg of updates) {
    const {next,stats} = await run(before,pkg);
    assert.equal(stats.removed,1);
    assert.equal(next.history.length,1);
    assert.equal(next.history[0].value,'43');
    assert.equal(next.rows.length,1);
    assert.equal(next.rows[0].value,'21');
    assert.equal(Metrics.compute(next.rows,r => Ledger.meta(next,r)).size,1);
    assert.doesNotMatch(Vault.report(next.rows,[],false),/Index A/);
    assert.throws(() => Vault.report(next.history,[],false));
    const key = webcrypto.randomUUID();
    const reopened = await Vault.open(await Vault.seal(next,key),key);
    const replay = (await run(reopened,first,pkg)).next;
    assert.equal(replay.history.length,1);
    assert.equal(replay.rows.length,1);
    assert.equal(replay.rows[0].value,'21');
    const early = await run(empty(),pkg,first);
    assert.ok(early.warnings.some(w => w.includes('no exact prior match')));
    const reverse = early.next;
    assert.equal(reverse.rows.length,1);
    assert.equal(reverse.rows[0].value,'21');
    assert.equal(reverse.history.length,1);
    assert.equal(reverse.history[0].value,'43');
    const earlyReopen = await Vault.open(await Vault.seal(reverse,key),key);
    const earlyReplay = (await run(earlyReopen,first,pkg)).next;
    assert.equal(earlyReplay.history.length,1);
    assert.equal(earlyReplay.rows.length,1);
    assert.throws(() => Vault.report(earlyReplay.history,[],false));
    const unrelated = clone(first);
    unrelated.issuer = 'Unrelated Lab';
    unrelated.results[0].row.source = unrelated.issuer;
    const combined = (await run(empty(),first,unrelated,pkg)).next;
    assert.equal(combined.history.length,1);
    assert.equal(combined.rows.length,2);
    assert.equal(combined.rows.find(r => r.value==='43').source,unrelated.issuer);
    const invalid = clone(pkg);
    invalid.notes[0].source = 'ORU/'+'a'.repeat(64);
    await assert.rejects(run(before,invalid));
  }
}

(async () => {
  await oru();
  await parity();
  await lifecycle();
  await identity();
  await revisions();
  await panelChanges();
  await scoped();
  console.log('ORU and FHIR observation withdrawals, panels, replay protection, source scope and encrypted history passed.');
})().catch(error => { console.error(error); process.exitCode=1; });
