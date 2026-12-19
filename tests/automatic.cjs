// SPDX-License-Identifier: 0BSD
// Entirely invented inputs. Run the same in-memory preparation as the file picker.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto').webcrypto;
const source = ['import','catalog','dimensions','agent','withdraw','vault','ledger','fhir','combine','package']
  .map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n;\n');
const {PackageReview:Review,Ledger,Vault} = vm.runInNewContext(source+'\n;({PackageReview,Ledger,Vault})',
  {crypto,TextEncoder,TextDecoder,atob,btoa},{codeGeneration:{strings:false,wasm:false}});
const blank = () => ({rows:[],notes:[],history:[]});
const issuer = 'https://fiction.example.invalid/r4', patient = 'Patient/Invented';
const pack = (row={},meta={}) => ({
  format:'lhv-intake-1',issuer,patient,
  results:[{row:{patient,source:'Synthetic',test:'Alpha',date:'2025-01-02',unit:'u',value:'5',...row},
    meta:{id:'measurement',lab:true,issued:'2025-01-02',revision:'z',...meta}}],
  notes:[],encounters:[],warnings:[]
});
const corrected = (meta={})=>pack({value:'6',status:'corrected'},{issued:'2025-01-03',revision:'a',...meta});
const run = (data,...packages)=>Review.prepare(data,packages);
const fhir = resource => Review.decode(JSON.stringify(resource),{issuer});
const observation = (extra={})=>({resourceType:'Observation',id:'record',subject:{reference:patient},status:'final',
  code:{text:'Example'},effectiveDateTime:'2025-01-02',valueQuantity:{unit:'u',value:7},...extra});

async function files() {
  const a = pack(), b = corrected();
  const dated = n=>'2025-01-0'+n+'T12:00:00Z';
  const qualitative = (n,status,text)=>fhir(observation({valueQuantity:undefined,valueString:text,status,
    meta:{versionId:String(n),lastUpdated:dated(n)}}));
  const qa=await run(blank(),await qualitative(1,'final','Original'),await qualitative(2,'amended','Revised'));
  assert.equal(qa.next.ledger.results[0].meta.qualitative,'Revised');
  assert.equal(qa.next.history.length,1);
  const dose = (n,status)=>fhir({resourceType:'MedicationAdministration',id:'dose',subject:{reference:patient},
    status,meta:{versionId:'one',lastUpdated:dated(n)},effectiveDateTime:dated(1),
    medicationCodeableConcept:{text:'Fictional medication'}});
  const medication=await run(blank(),await dose(1,'completed'),await dose(2,'not-done'));
  assert.equal(medication.next.notes[0].status,'unresolved');
  assert.equal(medication.next.ledger.priorNotes.length,2);
  const reverse=await run(blank(),await dose(2,'not-done'),await dose(1,'completed'));
  assert.equal(reverse.next.notes[0].status,'unresolved');
  const disputedVersion = (n,extra={})=>fhir(observation({
    valueQuantity:{value:n,unit:'u'},status:n===3||n===5?'corrected':'final',
    meta:{versionId:String(n),lastUpdated:dated(n)},...extra}));
  const pending=await run(blank(),await disputedVersion(1),await disputedVersion(2),await disputedVersion(4));
  const key=crypto.randomUUID();
  const held=await Vault.open(await Vault.seal(pending.next,key),key);
  const stale=await run(held,await disputedVersion(3),await disputedVersion(4));
  assert.equal(stale.next.rows.length,0);
  assert.equal(stale.next.history.length,4);
  assert.equal((await run(stale.next,await disputedVersion(5))).next.rows[0].value,'5');
  const panel=await disputedVersion(3,{component:[{code:{text:'Reading'},valueQuantity:{value:42,unit:'u'}}]});
  const changed=await run(blank(),await disputedVersion(1),await disputedVersion(2),panel);
  const reopened=await Vault.open(await Vault.seal(changed.next,key),key);
  assert.equal((await run(reopened,await disputedVersion(5))).next.rows.length,0);
  assert.equal(reopened.ledger.held.length,2);
  const correction = (date,value)=>pack({status:'corrected',value},
    {issued:'2025-01-0'+date,revision:'r'+date,updated:'2025-01-0'+date+'T12:00:00Z'});
  const latest = await run(blank(),correction(2,'4'),correction(4,'4'));
  const recovered = await Vault.open(await Vault.seal(latest.next,'revision history test'),'revision history test');
  const middle = await run(recovered,correction(3,'7'));
  assert.equal(middle.next.rows[0].value,'4');
  assert.equal(middle.next.ledger.results[0].meta.revision,'r4');
  assert.equal(middle.stats.older,1);
  const resolve=await run(blank(),a,pack({value:'7'},{issued:'2025-01-03',revision:'r3'}),correction(4,'4'));
  assert.equal(resolve.next.rows[0].value,'4');
  assert.equal(resolve.next.ledger.held,undefined);
  assert.equal(resolve.next.history.length,2);
  const prior = JSON.stringify([a,b]);
  const plan = await run(blank(),a,b,b);
  assert.equal(plan.stats.files,3);
  assert.equal(plan.stats.added,1);
  assert.equal(plan.stats.updated,1);
  assert.equal(plan.stats.unchanged,1);
  assert.equal(plan.next.rows.length,1);
  assert.equal(plan.next.rows[0].value,'6');
  assert.equal(plan.next.history[0].value,'5');
  assert.equal((await run(plan.next,a)).next,plan.next);
  const reversed = await run(blank(),b,a);
  assert.equal(reversed.next.rows[0].value,'6');
  assert.equal(reversed.next.history[0].value,'5');
  assert.equal(JSON.stringify([a,b]),prior);
  const another = pack({patient:'Patient/Other'});
  another.patient = 'Patient/Other';
  const before = JSON.stringify(plan.next);
  await assert.rejects(run(plan.next,b,another));
  assert.equal(JSON.stringify(plan.next),before);
  another.issuer = 'Synthetic second organization';
  const combined = await run(blank(),a,another,b);
  assert.equal(combined.next.rows.length,2);
  assert.equal(combined.next.ledger.origins.sources.length,2);
  assert.equal(combined.stats.updated,1);
  const byIssuer = new Map(combined.next.rows.map(r=>[Ledger.meta(combined.next,r).issuer,r.value]));
  assert.equal(byIssuer.get(issuer),'6');
  assert.equal(byIssuer.get(another.issuer),'5');
  const replay = await run(combined.next,another);
  assert.equal(replay.stats.unchanged,1);
  const warn = {...b,warnings:['Attachment was omitted.']};
  const result = await run(plan.next,warn);
  assert.equal(result.stats.warnings,1);
  assert.equal(result.next.ledger.warnings[0],warn.warnings[0]);
  assert.equal((await run(result.next,warn)).next,result.next);
  assert.equal((await Review.decode(JSON.stringify(a))).patient,patient);
  await assert.rejects(Review.decode('{"format":"lhv-intake-1","format":"lhv-intake-1"}'));
  const exact = await Review.decode(JSON.stringify(observation()).replace('"value":7','"value":7.000'),{issuer});
  assert.equal(exact.results[0].row.value,'7.000');
}

async function ambiguous() {
  const earlier = pack();
  const changed = corrected({issued:''});
  const fresh = pack({test:'Beta'},{id:'independent'}).results[0];
  changed.results.push(fresh);
  const old = (await run(blank(),earlier)).next;
  const before = JSON.stringify(old);
  const result = await run(old,changed);
  assert.equal(JSON.stringify(old),before);
  assert.equal(result.stats.held,1);
  assert.equal(result.stats.added,1);
  assert.equal(result.next.rows.length,1);
  assert.equal(result.next.rows[0].test,'Beta');
  assert.equal(result.next.history.length,2);
  assert.equal(result.next.ledger.held[0],'measurement');
  const pass = crypto.randomUUID();
  const opened = await Vault.open(await Vault.seal(result.next,pass),pass);
  assert.equal((await run(opened,earlier,changed)).next.rows.length,1);
  for (const incoming of [corrected({issued:'2025-01-02'}),corrected({revision:'z'}),
      corrected({issued:'2025-01-06T20:14:00'}),pack({value:'8'},{revision:'new',issued:'2025-01-06'}),
      corrected({lab:false})]) {
    const plan = await run(old,incoming);
    assert.equal(plan.stats.held,1);
    assert.equal(plan.next.rows.length,0);
  }
  const linked = pack();
  linked.notes.push({id:'one',date:'2025-01-02',kind:'Visit',text:'Fictional visit',revision:'v'});
  linked.results[0].meta.visitId = 'one';
  const result2 = await run(blank(),linked,corrected());
  assert.equal(result2.stats.held,1);
  assert.equal(result2.next.links.length,0);
  const unverifiedNote = pack();
  unverifiedNote.notes.push({...linked.notes[0],revision:'v2',text:'Conflicting entry'});
  const notes = await run(blank(),linked,{...unverifiedNote,results:[]});
  assert.equal(notes.stats.heldNotes,1);
  assert.equal(notes.next.notes[0].text,'Fictional visit');
  assert(notes.next.ledger.warnings.some(w=>w.includes('earlier entry')));
}

async function chronology() {
  const first = '2025-01-02T11:00:00.000000001Z';
  const same = '2025-01-02T12:00:00.000000001+01:00';
  const last = '2025-01-02T12:00:00.000000002+01:00';
  const update = lastUpdated=>fhir(observation({meta:{lastUpdated,versionId:'a'},status:'corrected',
    valueQuantity:{value:9,unit:'u'}}));
  const initial = await fhir(observation({meta:{lastUpdated:first,versionId:'z'}}));
  const legacy = JSON.parse(JSON.stringify(initial));
  delete legacy.results[0].meta.updated;
  delete legacy.results[0].meta.sourceStatus;
  const upgrade = await run(blank(),legacy,initial);
  assert.equal(upgrade.next.rows.length,1);
  assert.equal(upgrade.next.ledger.results[0].meta.updated,first);
  assert.equal(upgrade.next.ledger.results[0].meta.sourceStatus,'final');
  assert.equal((await run(blank(),initial,await update(same))).stats.held,1);
  const corrected = await run(blank(),initial,await update(last));
  assert.equal(corrected.stats.updated,1);
  assert.equal(corrected.next.rows[0].value,'9');
  assert.equal(corrected.next.history[0].value,'7');
  const removed = await fhir({resourceType:'Observation',id:'record',subject:{reference:patient},status:'entered-in-error'});
  const retired = await run(corrected.next,removed);
  assert.equal(retired.stats.withdrawn,1);
  assert.equal(retired.stats.removed,1);
  assert.equal(retired.next.rows.length,0);
  assert.equal(retired.next.history.length,2);
  assert.equal((await run(retired.next,initial)).next.rows.length,0);
  const report = (text,lastUpdated)=>fhir({resourceType:'DiagnosticReport',id:'report',subject:{reference:patient},
    status:'final',code:{text:'Synthetic'},conclusion:text,meta:{lastUpdated}});
  const amended = await run(blank(),await report('Original',first),await report('Amended',last));
  assert.equal(amended.stats.updated,1);
  assert.match(amended.next.notes[0].text,/Amended/);
  assert.equal(amended.next.ledger.priorNotes.length,1);
  const cancelled = await fhir({resourceType:'DiagnosticReport',id:'report',subject:{reference:patient},status:'entered-in-error'});
  const withdrawn=await run(amended.next,cancelled,await report('Amended',last));
  assert.equal(withdrawn.next.notes[0].status,'entered-in-error');
  assert(!withdrawn.next.notes[0].text.includes('Amended'));
  assert.equal(withdrawn.next.ledger.priorNotes.length,2);
  const demo = site=>Review.decode(JSON.stringify(observation({subject:{reference:'Patient/Fiction-'+site}})),
    {issuer:'https://'+site.toLowerCase()+'.example.invalid/fhir/R4'});
  const north=await demo('NorthPractice'),south=await demo('SouthPractice');
  const exercise=await run(blank(),north,south);
  assert(Ledger.labeled(exercise.next));
  assert.equal(exercise.next.rows.length,2);
  await assert.rejects(run(exercise.next,initial));
  await assert.rejects(run(blank(),initial,north));
  await assert.rejects(run(corrected.next,south));
}

(async()=>{
  await files();
  await ambiguous();
  await chronology();
  console.log('PASS automatic batch intake, source chronology, held and withdrawn evidence, replay and encrypted recovery');
})().catch(err=>{console.error(err);process.exitCode=1;});
