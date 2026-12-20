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
  {crypto,TextEncoder,TextDecoder,atob,btoa,DecompressionStream:globalThis.DecompressionStream,setTimeout},{codeGeneration:{strings:false,wasm:false}});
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
  const given = await dose(1,'completed');
  const correctedDose = await fhir({resourceType:'MedicationAdministration',id:'dose',subject:{reference:patient},
    status:'not-done',meta:{versionId:'two',lastUpdated:dated(2)},effectiveDateTime:dated(1),
    medicationCodeableConcept:{text:'Fictional medication'}});
  const changedDose = (await run(blank(),given,correctedDose)).next;
  const earlierDose = JSON.parse(JSON.stringify(given));
  delete earlierDose.notes[0].updated;
  delete earlierDose.notes[0].sourceVersion;
  assert.equal(changedDose.notes[0].status,'not-done');
  assert.equal((await run(changedDose,earlierDose)).next,changedDose);
  earlierDose.notes[0].text += ' Different annotation.';
  assert.equal((await run(changedDose,earlierDose)).next.notes[0].status,'unresolved');
  const disputedVersion = (n,extra={})=>fhir(observation({
    valueQuantity:{value:n,unit:'u'},status:n===3||n===5?'corrected':'final',
    meta:{versionId:String(n),lastUpdated:dated(n)},...extra}));
  const pending=await run(blank(),await disputedVersion(1),await disputedVersion(2),await disputedVersion(4));
  assert.equal(pending.stats.held,1);
  assert.equal(pending.stats.heldIds.length,1);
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
  assert.equal(resolve.stats.held,0);
  assert.equal(resolve.stats.heldIds.length,0);
  assert.equal(resolve.warnings.length,0);
  assert.equal(resolve.next.ledger.warnings.length,0);
  assert.equal(resolve.next.history.length,2);
  const source = (await run(blank(),a)).next;
  const focus = {keys:[Ledger.series(source,source.rows[0])],question:'Fictional review',start:'',end:''};
  const focused = Vault.record({...source,focus});
  const contested = pack({value:'7'},{issued:'2025-01-03',revision:'r3'});
  const transient = await run(focused,contested,correction(4,'4'));
  assert.equal(transient.next.focus.keys[0],focus.keys[0]);
  assert.equal(transient.next.focus.question,focus.question);
  assert.equal((await run(focused,contested)).next.focus.keys.length,0);
  assert.equal((await run(focused,correction(4,'4'),contested)).next.focus.keys[0],focus.keys[0]);
  const changedSeries = correction(4,'4');
  changedSeries.results[0].row.unit='other unit';
  assert.equal((await run(focused,contested,changedSeries)).next.focus.keys.length,0);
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
  const repeated = await run(opened,earlier,changed);
  assert.equal(repeated.next,opened);
  assert.equal(repeated.stats.held,1);
  const extra = pack({test:'Third reading'},{id:'third'});
  assert.equal((await run(opened,earlier,extra)).stats.held,1);
  assert.equal((await run(opened,extra)).stats.held,0);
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

async function reusedVersions() {
  const orders = ([a,b,c])=>[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]];
  const day = n=>'2025-01-0'+n+'T12:00:00Z';
  const dose = (n,status,versionId)=>fhir({resourceType:'MedicationAdministration',id:'dose',
    subject:{reference:patient},status,meta:{versionId,lastUpdated:day(n)},effectiveDateTime:day(1),
    medicationCodeableConcept:{text:'Fictional medication'}});
  const first = await dose(1,'not-done','one'), second = await dose(2,'not-done','two');
  const reused = await dose(3,'completed','one');
  const docs = [first,second,reused], before = JSON.stringify(docs);
  for (const sequence of orders(docs)) {
    const {next,stats} = await run(blank(),...sequence);
    assert.equal(stats.heldNotes,1);
    assert.equal(next.notes[0].status,'unresolved');
    assert.equal(next.ledger.priorNotes.length,3);
    assert.equal(next.ledger.priorNotes.filter(a=>a.note.status==='completed').length,1);
    assert.equal((await run(next,...sequence)).next,next);
  }
  assert.equal(JSON.stringify(docs),before);
  const old = (await run(blank(),second,first)).next;
  const pass = crypto.randomUUID();
  const reopened = await Vault.open(await Vault.seal(old,pass),pass);
  assert.equal(reopened.notes[0].sourceVersion,'two');
  assert.equal(reopened.ledger.priorNotes[0].note.sourceVersion,'one');
  assert.equal((await run(reopened,first)).next,reopened);
  assert.equal((await run(reopened,reused)).next.notes[0].status,'unresolved');
  assert.equal((await run(reopened,await dose(3,'completed','three'))).next.notes[0].status,'completed');
  const withdrawn = await dose(4,'entered-in-error','one');
  const retirement = await run(reopened,reused,withdrawn,reused);
  assert.equal(retirement.next.notes[0].status,'entered-in-error');
  assert.equal(retirement.stats.heldNotes,0);
  const other = {...reused,issuer:'Other test center'};
  const separate = (await run(reopened,other,reused)).next;
  const statuses = new Map(separate.notes.map(n=>[Ledger.origin(separate,n.id).issuer,n.status]));
  assert.equal(statuses.get(issuer),'unresolved');
  assert.equal(statuses.get(other.issuer),'completed');

  // A distinct revision of the same measurement can establish a conflict
  // later, even when its dates tied or one timestamp was unavailable.
  const reading = (revision,value,n,issued=n)=>pack({value,status:'corrected'},
    {revision,updated:n ? day(n) : '',issued:issued ? day(issued) : ''});
  for (const series of [
      [reading('one','4',1,0),reading('two','4',1,2),reading('three','4',2,1)],
      [reading('one','4',1),reading('two','4',1),reading('two','7',3)],
      [reading('one','4',1),reading('two','7',2),reading('one','7',3)],
      [reading('one','4',0,6),reading('two','4',2,0),reading('three','7',3,4)],
      [reading('one','4',3,1),reading('two','7',0,2),reading('three','7',2,3)],
      [await fhir(observation({meta:{versionId:'one',lastUpdated:day(1)}})),
       await fhir(observation({meta:{versionId:'two',lastUpdated:day(1)}})),
       await fhir(observation({status:'corrected',meta:{versionId:'two',lastUpdated:day(3)}}))]
    ]) {
    for (const sequence of orders(series)) {
      const {next} = await run(blank(),...sequence);
      assert.equal(next.rows.length,0);
      assert.equal(next.ledger.held.length,1);
      assert.equal(next.history.length,3);
      assert.equal((await run(next,...sequence)).next,next);
    }
  }
}

async function earlierEvidence() {
  const snapshot = (revision,value,day,issued)=>pack({value,status:'corrected'},
    {revision,updated:day?'2025-01-0'+day+'T09:00:00Z':'',issued:'2025-01-0'+issued});
  const latest = snapshot('latest','5',6,2);
  const partial = snapshot('repeat','5',null,3);
  const earlier = snapshot('earlier','7',5,4);
  const before = JSON.stringify([latest,partial,earlier]);
  const saved = (await run(blank(),latest,partial)).next;
  const pass = crypto.randomUUID();
  const reopened = await Vault.open(await Vault.seal(saved,pass),pass);
  // An otherwise unchanged export omitted the update instant. Its issue
  // date cannot erase a later source update kept in encrypted History.
  for (const plan of [await run(reopened,earlier),await run(blank(),earlier,partial,latest)]) {
    assert.equal(plan.next.rows.length,0);
    assert.equal(plan.next.history.length,3);
    assert.equal(plan.next.ledger.held.length,1);
    const corrected = await run(plan.next,snapshot('resolved','9',7,5));
    assert.equal(corrected.next.rows[0].value,'9');
    assert.equal(corrected.next.ledger.held,undefined);
  }
  const mismatch = await run(reopened,snapshot('latest','8',7,5));
  assert.equal(mismatch.next.rows.length,0);
  const newer = snapshot('newer','9',7,5);
  assert.equal((await run(reopened,newer)).next.rows[0].value,'9');
  // The other provider uses the same local result ID. Its timestamps are
  // independent, even when the two charts use the same patient alias.
  const other = {...snapshot('start','2',1,1),issuer:'Other synthetic source'};
  const update = {...earlier,issuer:other.issuer};
  const combined = (await run(reopened,other,update)).next;
  assert.equal(combined.rows.length,2);
  const values = new Map(combined.rows.map(r=>[Ledger.meta(combined,r).issuer,r.value]));
  assert.equal(values.get(other.issuer),'7');
  assert.equal(values.get(issuer),'5');
  assert.equal(JSON.stringify([latest,partial,earlier]),before);
}

async function undatedRevision() {
  // Distinct revision IDs establish identity, never chronology. A matching
  // value cannot supply an update time for an otherwise undated version.
  const reading=(versionId,value,day,status='final')=>fhir(observation({
    status, valueQuantity:{unit:'u',value},
    meta:{versionId,lastUpdated:day ? '2025-01-0'+day+'T15:00:00Z' : undefined}
  }));
  const a=await reading('z',1,1), c=await reading('a',3,3,'corrected');
  const pass=crypto.randomUUID();
  // A new issue time is not an update time. Repeating the corrected
  // value on a separate clock cannot make that version comparable.
  const issueOnly=await fhir(observation({status:'corrected',valueQuantity:{unit:'u',value:3},
    meta:{versionId:'b'},issued:'2025-01-04T15:00:00Z'}));
  for (const [b,hold] of [[issueOnly,true],[await reading('b',1),true],
      [await reading('b',3,null,'corrected'),true],[await reading('b',1,2),false]]) {
    const sequences=[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]];
    for (const seq of sequences) {
      const checkRecord=record=>{
        assert.equal(record.rows.length,hold?0:1);
        if (!hold) assert.equal(record.rows[0].value,'3');
        assert.equal(record.ledger.held?.length||0,hold?1:0);
        assert.equal(record.history.length,hold?3:2);
        const all=[...record.ledger.results,...record.ledger.archives];
        assert.equal(all.map(x=>x.meta.revision).sort().join(''),'abz');
      };
      const batch=await run(blank(),...seq);
      assert.equal(batch.stats.held,hold?1:0);
      checkRecord(batch.next);
      if (b===issueOnly) {
        assert.ok(batch.warnings.some(w=>w.includes('Conflicting results')));
        const afterOne=(await run(blank(),seq[0])).next;
        checkRecord((await run(afterOne,...seq.slice(1))).next);
        const later=await fhir(observation({status:'corrected',valueQuantity:{unit:'u',value:5},
          meta:{versionId:'d',lastUpdated:'2025-01-05T15:00:00Z'},issued:'2025-01-05T15:00:00Z'}));
        const fixed=(await run(batch.next,later)).next;
        assert.equal(fixed.rows[0].value,'5');
        assert.equal(fixed.history.length,3);
        assert.equal((await run(fixed,...seq)).next,fixed);
      }
      const first=(await run(blank(),...seq.slice(0,2))).next;
      const reopened=await Vault.open(await Vault.seal(first,pass),pass);
      const result=(await run(reopened,seq[2])).next;
      checkRecord(result);
      const saved=await Vault.open(await Vault.seal(result,pass),pass);
      checkRecord(saved);
      assert.equal((await run(saved,...[...seq].reverse())).next,saved);
    }
  }
}

async function panelAndClockEvidence() {
  const stamp=n=>'2025-02-0'+(n===2?1:n)+'T15:00:00Z';
  const orders=([a,b,c])=>[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]];
  const repeated = await Promise.all([0,1,2].map(i=>fhir(observation({
    status:i?'corrected':'final',meta:{versionId:i?'b':'a',lastUpdated:stamp(i?3:1)},
    valueQuantity:{value:i?2:1,unit:'u'},issued:i===2?stamp(3):undefined
  }))));
  for(const seq of orders(repeated)){
    const {next}=await run(blank(),...seq);
    assert.equal(next.rows[0].value,'2');
    assert.equal(Ledger.meta(next,next.rows[0]).issued,stamp(3));
    assert.equal((await run(next,...seq)).next.rows[0].value,'2');
    const prefix=(await run(blank(),...seq.slice(0,2))).next;
    assert.equal((await run(prefix,seq[2])).next.rows[0].value,'2');
  }
  for (const ids of [[undefined,undefined,undefined],['a','a','b']]) {
    const series=await Promise.all(ids.map((versionId,i)=>fhir(observation({
      valueQuantity:{unit:'u',value:i===2?3:1},status:i===2?'corrected':'final',
      meta:{versionId,lastUpdated:i?stamp(i+1):undefined}
    }))));
    for (const seq of orders(series)) {
      const {next}=await run(blank(),...seq);
      assert.equal(next.rows.length,0);
      assert.equal(next.history.length,3);
      assert.equal((await run(next,...seq)).next,next);
    }
  }
  const part=(text,value)=>({code:{text},valueQuantity:{unit:'u',value}});
  for (const size of [0,1,2]) {
    const series=await Promise.all([1,2,3].map(n=>size ? fhir(observation({
      valueQuantity:undefined,status:'corrected',meta:{versionId:String(n),lastUpdated:stamp(n)},
      component:[part('Primary',n),part('Sibling',12)].slice(0,size)
    })) : pack({panel:'Fixed panel',status:'corrected',value:String(n)},
      {revision:String(n),issued:'',updated:stamp(n)})));
    for (const seq of orders(series)) {
      const {next}=await run(blank(),...seq);
      assert.equal(next.rows.map(r=>r.value).sort().join(','),size===2?'12,3':'3');
      assert.equal(next.ledger.held,undefined);
      assert.equal((await run(next,...seq)).next,next);
    }
    if (size===2) {
      const disputed=(await run(blank(),series[0],series[1])).next;
      const pass=crypto.randomUUID();
      const reopened=await Vault.open(await Vault.seal(disputed,pass),pass);
      const resolved=(await run(reopened,series[2])).next;
      assert.equal(resolved.rows.map(r=>r.value).sort().join(','),'12,3');
      const incomplete=await fhir(observation({valueQuantity:undefined,status:'corrected',
        meta:{versionId:'4',lastUpdated:stamp(4)},component:[part('Primary',4)]}));
      assert.equal((await run(reopened,incomplete)).next.rows.length,0);
    }
  }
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
  // This earlier version has already been archived. A renamed document
  // or a legacy export missing optional metadata must not hold it again.
  const renamed = JSON.parse(JSON.stringify(legacy));
  renamed.results[0].meta.document = 'Another export';
  for (const replay of [legacy,renamed]) {
    const result = await run(corrected.next,replay);
    assert.equal(result.next,corrected.next);
    assert.equal(result.stats.older,1);
  }
  const altered = JSON.parse(JSON.stringify(renamed));
  altered.results[0].row.value='3';
  assert.equal((await run(corrected.next,altered)).stats.held,1);
  const second = {...initial,issuer:'Another test chart'};
  const ranges=[{issuer,from:'',through:'2025-03-11'}];
  const datedSource=Vault.record({...corrected.next,exports:ranges});
  const migrated=(await run(datedSource,second)).next;
  const reopenedDated=await Vault.open(await Vault.seal(migrated,'test export dates'),'test export dates');
  assert.equal(JSON.stringify(reopenedDated.exports),JSON.stringify(ranges));
  assert.equal(JSON.stringify((await run(reopenedDated,initial)).next.exports),JSON.stringify(ranges));
  assert.throws(()=>Vault.record({...migrated,exports:[{issuer,from:'2025-03-12',through:'2025-03-11'}]}));
  const paired = (await run(blank(),initial,second,await update(last))).next;
  const repeated = await run(paired,renamed);
  assert.equal(repeated.next,paired);
  assert.equal(repeated.next.history.length,1);
  const readings = new Map(paired.rows.map(r=>[Ledger.meta(paired,r).issuer,r.value]));
  assert.equal(readings.get(issuer),'9');
  assert.equal(readings.get(second.issuer),'7');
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
  const originalReport=await report('Original',first), amendedReport=await report('Amended',last);
  const reversedReport=(await run(blank(),amendedReport,originalReport)).next;
  assert.equal(reversedReport.ledger.priorNotes.length,1);
  assert.match(reversedReport.ledger.priorNotes[0].note.text,/Original/);
  assert.match(reversedReport.notes[0].text,/Amended/);
  for (const order of [[0,1,2],[1,0,2],[2,0,1],[2,1,0],[1,2,0],[0,2,1]]) {
    const versions=[originalReport,amendedReport,cancelled];
    const retiredReport=(await run(blank(),...order.map(i=>versions[i]))).next;
    assert.equal(retiredReport.notes[0].status,'entered-in-error');
    assert.equal(retiredReport.ledger.priorNotes.length,2);
    assert.equal((await run(retiredReport,...versions)).next,retiredReport);
    const observations=[initial,await update(last),removed];
    const late=(await run(blank(),...order.map(i=>observations[i]))).next;
    assert.equal(late.rows.length,0);
    assert.equal(late.history.length,2);
    assert.equal(late.ledger.archives.length,2);
    assert.equal((await run(late,...observations)).next,late);
  }
  const lateReopened=await Vault.open(await Vault.seal(reversedReport,'test report history'),'test report history');
  assert.equal((await run(lateReopened,originalReport)).next,lateReopened);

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

async function archives() {
  const {execFileSync}=require('node:child_process');
  const make=(names,method=0)=>execFileSync('python3',['-B','-c',`
import io,sys,zipfile
out=io.BytesIO()
with zipfile.ZipFile(out,'w',compression=int(sys.argv[1])) as zip:
 for path in sys.argv[2:]: zip.writestr(path,sys.stdin.buffer.readline())
sys.stdout.buffer.write(out.getvalue())
`,String(method),...names],{input:names.map(()=>JSON.stringify(pack())+'\n').join('')});
  const current=()=>true;
  const expand=raw=>Review.expandFiles([new Blob([raw])],current);
  const paths=['records/one.json','records/two.json'];
  const [one,two]=await expand(make(paths));
  assert.match(one.name,/one.json$/);
  const checked=await run(blank(),...await Promise.all([one,two].map(async entry=>
    Review.decode(await Review.readJson(entry,current),{}))));
  assert.equal(checked.next.rows.length,1);
  assert.equal(checked.stats.unchanged,1);
  const compressed=(await expand(make(paths,8)))[0];
  let supportsRaw=false;
  try {supportsRaw=!!new DecompressionStream('deflate-raw');} catch {}
  if (supportsRaw) assert.equal(await Review.readJson(compressed,current),JSON.stringify(pack())+'\n');
  const changed=make(paths);
  changed[30+paths[0].length+5]^=1;
  await assert.rejects(Review.readJson((await expand(changed))[0],current),/checksum/);
  for(const bad of ['a.pdf','a.csv','records/../a.json','/a.json','records/two.JSON','inner.zip'])
    await assert.rejects(expand(make([paths[1],bad])));
  await assert.rejects(expand(make(paths).subarray(0,-1)));
  const mixed=await Review.expandFiles([new Blob([make(paths)]),new Blob([JSON.stringify(pack())])],current);
  assert.equal(mixed.length,3);
  await assert.rejects(Review.expandFiles([new Blob(['{}']),new Blob([make(['one.json','two.pdf'])])],current),/non-JSON/);
  const excess=make(paths,8);
  const central=excess.indexOf(Buffer.from('504b0102','hex'));
  excess.writeUInt32LE(512*1024*1024+1,central+24);
  await assert.rejects(expand(excess),/Expanded files exceed/);
  const compressedLie=make(paths,8);
  compressedLie.writeUInt32LE(2,central+24);compressedLie.writeUInt32LE(2,22);
  const invalid=(await expand(compressedLie))[0];
  await assert.rejects(Review.readJson(invalid,current));
  const encrypted=make(paths);
  encrypted[encrypted.indexOf(Buffer.from('504b0102','hex'))+8]|=1;
  await assert.rejects(expand(encrypted),/unencrypted/);
  await assert.rejects(Review.expandFiles(new Array(5001).fill(new Blob(['{}'])),current),/5,000/);
  await assert.rejects(Review.expandFiles([{size:2**31+1}],current),/2 GiB/);
  const many=' '.repeat(1024*1024-1)+'µ';
  assert.equal(await Review.readJson(new Blob([many]),current),many);
  await assert.rejects(Review.readJson(new Blob([new Uint8Array([255])]),current),/UTF-8/);
}

(async()=>{
  await archives();
  await files();
  await ambiguous();
  await reusedVersions();
  await earlierEvidence();
  await undatedRevision();
  await panelAndClockEvidence();
  await chronology();
  console.log('PASS automatic batch intake, source chronology, held and withdrawn evidence, replay and encrypted recovery');
})().catch(err=>{console.error(err);process.exitCode=1;});
