// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const source = ['import','catalog','dimensions','vault','ledger'].map(
  part => fs.readFileSync('src/' + part + '.js','utf8')).join('\n;\n');
const {Intake,Vault,Ledger} = vm.runInNewContext(source+'\n;({Intake,Vault,Ledger})',
  {crypto:webcrypto, TextEncoder,TextDecoder,atob,btoa}, {codeGeneration:{strings:false,wasm:false}});
const copy = data => JSON.parse(JSON.stringify(data));
const empty = () => ({rows:[],notes:[],history:[]});
const patient = 'Patient/Synthetic';
const date = '2020-04-12';
const first = {
  format:'lhv-intake-1', issuer:'Invented test center', patient,
  results:[{
    row:{patient, date, test:'Fictional A', value:'4.00', unit:'u', source:'Center'},
    meta:{id:'Observation/one', lab:true, visitId:'visit1', revision:'a', document:'A',
      accession:'accession-1', method:'method 1', system:'local', locator:'row 2', issued:'2020-04-16'}
  },{
    row:{patient, date, test:'Fictional B', value:'', status:'missing', note:'Detected', source:'Center'},
    meta:{id:'Observation/two', lab:true, qualitative:'Detected'}
  }],
  notes:[{id:'visit1',revision:'n1', date, kind:'Visit', text:'Infusion', encounterKind:'Other'},
    {id:'note1',revision:'n1', date, kind:'Decision', text:'Fictional decision', visitId:'visit1'},
    {id:'review1',revision:'n1',date,kind:'Medication',text:'Fictional plan',review:{
      name:'Fictional item',state:'active',priority:'next',decision:'Review',monitoring:'',followUp:'',
      question:'',teenQuestion:'',group:'',evidenceId:'note1',evidenceRevision:'n1',reviewedRevision:'n1'
    }}],
  encounters:[{id:'visit1',kind:'Infusion',start:date+'T09:30',end:date+'T13:45',episodeId:'series1'}],
  warnings:['A supplemental report needs separate review.']
};
const fresh = () => Ledger.apply(empty(), copy(first));

// The same local observation and visit IDs can occur in any chart. Reusing
// a case label across editions must never turn a new story into an update.
{
  const packages = ['gut','move','heart'].flatMap(key => ['', '-v2'].map(suffix => {
    const pkg = {...copy(first), patient:'Patient/Fiction-'+key+suffix,
      issuer:'fiction-'+key+suffix, practice:true};
    for (const item of pkg.results) item.row.patient = pkg.patient;
    return pkg;
  }));
  const ordinary = fresh();
  for (const pkg of packages) {
    assert.equal(Ledger.practiceAlias(pkg.patient),true);
    const saved = Vault.record(Ledger.apply(empty(),pkg));
    assert.equal(Ledger.practice(saved),true);
    assert.equal(Ledger.apply(saved,pkg),saved);
    assert.throws(()=>Ledger.preview(empty(),{...pkg,practice:false}));
    assert.throws(()=>Ledger.preview(empty(),{...first,issuer:pkg.issuer}));
    assert.throws(()=>Ledger.preview(empty(),{...pkg,issuer:first.issuer}));
    assert.throws(()=>Ledger.apply(saved,first));
    assert.throws(()=>Ledger.apply(ordinary,pkg));
    assert.throws(()=>Vault.record({...empty(),patient:pkg.patient}));
    for (const other of packages) {
      if (pkg===other) continue;
      assert.throws(()=>Ledger.apply(saved,other));
      assert.throws(()=>Ledger.preview(empty(),{...pkg,issuer:other.issuer}));
      assert.throws(()=>Vault.record({...saved,ledger:{...saved.ledger,issuer:other.issuer}}));
    }
  }
}

function checkInput() {
  const text = JSON.stringify(first);
  assert.deepEqual(copy(Ledger.parse(' \n'+text+'\n')), first);
  for (const invalid of [
    '{"k":true,"k":false}', '{"nested":[{"A":"first","\\u0041":"second"}]}',
    '["unclosed', '[[[[[[[[[[[[[1]]]]]]]]]]]]]', 'invalid'
  ]) assert.throws(()=>Ledger.parse(invalid), /JSON/);
  for (const mutate of [
    p=>p.format='unknown', p=>p.issuer='', p=>p.issuer='bad\nissuer', p=>p.unknown=true,
    p=>p.results[0].row.patient='other', p=>p.results[0].row.patient+=' ', p=>p.results[0].row.value='undefined',
    p=>p.results[0].meta.id=' ', p=>p.results[0].meta.lab='yes', p=>p.results[0].meta.extra='bad',
    p=>p.results[0].meta.issued='2022-02-28T13:00:00+15:00',
    p=>p.results[0].meta.issued='2022-02-29', p=>p.results[0].meta.visitId='note1',
    p=>p.results[0].meta.qualitative='invalid', p=>p.results[1].row.note='',
    p=>p.results.push(p.results[0]), p=>p.notes.push(p.notes[0]),
    p=>p.results[1].meta.id=p.results[0].meta.id,
    p=>p.notes[1].visitId='unavailable', p=>p.notes[2].review.evidenceId='absent',
    p=>p.encounters[0].id='note1',p=>p.encounters[0].start=date+'T23:00',
    p=>p.encounters.push(p.encounters[0]), p=>p.encounters[0].end='2020-04-13',
    p=>p.notes[1].revision='',p=>p.warnings=[[]],p=>p.warnings=['x'.repeat(1001)]
  ]) {
    const pkg=copy(first); mutate(pkg);
    assert.throws(()=>Ledger.preview(empty(),pkg),undefined,mutate.toString());
  }
  const historical=copy(first);
  historical.notes[2].review.state='historical';
  const base=Ledger.apply(empty(),historical);
  assert.equal(base.notes[2].review.reviewedRevision,'n1');
  historical.notes[1].text='Amended source';
  const amended=Ledger.apply(base,historical,['','','','replace']);
  assert.equal(amended.notes[2].review.reviewedRevision,'');
  const rec = fresh();
  assert.equal(rec.notes[2].review.reviewedRevision,'');
  assert.equal(rec.links.length,1);
  assert.equal(Ledger.meta(rec,rec.rows[1]).qualitative,'Detected');
  assert.equal(Ledger.meta(rec,rec.rows[0]).issuer, first.issuer);
  assert.equal(Ledger.encounter(rec,rec.notes[0]).kind,'Infusion');
  assert.equal(Ledger.imported(rec,rec.notes[0]),true);
  assert.ok(Ledger.preview(rec, first).entries.every(e=>e.kind==='duplicate'));
  assert.equal(Ledger.apply(rec,first),rec);
  assert.equal(Ledger.practice(rec),false);
  assert.throws(()=>Ledger.preview(empty(),{...first,practice:true}));
  const fictional={...copy(first),issuer:'fiction-gut',patient:'Patient/Fiction-gut',practice:true};
  for (const r of fictional.results) r.row.patient=fictional.patient;
  assert.equal(Ledger.preview(empty(),fictional).practice,true);
  const example=Ledger.apply(empty(),fictional);
  assert.equal(Ledger.practice(example),true);
  assert.equal(example.notes[2].review.reviewedRevision,'');
  for (const practice of [false,'true',1,null]) {
    assert.throws(()=>Ledger.preview(example,{...fictional,practice}));
    assert.throws(()=>Vault.record({...example,ledger:{...example.ledger,practice}}));
  }
  assert.throws(()=>Ledger.apply(example,first));
  assert.throws(()=>Ledger.apply(rec,fictional));
  assert.throws(()=>Ledger.preview({...empty(),patient:fictional.patient},fictional));
  assert.throws(()=>Ledger.preview(empty(),{...fictional,issuer:'fiction-move'}));
  assert.throws(()=>Ledger.preview(empty(),{...first,issuer:'fiction-gut'}));
  assert.throws(()=>Vault.record({...empty(),patient:fictional.patient}));
  const legacy=copy(fictional);
  delete legacy.practice;
  assert.equal(Ledger.practice(Ledger.apply(empty(),legacy)),true);
  assert.equal(Ledger.apply(example,legacy),example);
  assert.equal(JSON.stringify(first),text);
  assert.throws(()=>Ledger.preview(rec,{...first,issuer:'Separate center'}),/namespace/);
  assert.throws(()=>Ledger.preview({...empty(),patient:'Other'},first),/alias/);
  const other = copy(first);
  other.results[0].meta.id = 'Observation/another';
  assert.ok(Ledger.preview(rec,other).entries[0].simultaneous);
  other.results[0].row.time = '14:20';
  assert.equal(Ledger.apply(rec,other).rows.length,3);
}

async function separateDraws(password) {
  const source = copy(first);
  const second = copy(source.results[0]);
  Object.assign(second.meta,{id:'Observation/second',accession:'accession-2',visitId:'visit2'});
  source.results.push(second);
  source.notes.push({...source.notes[0], id:'visit2', text:'Another documented visit'});
  const plan = Ledger.preview(empty(),source).entries;
  assert.ok(plan[0].simultaneous && plan[2].simultaneous && !plan[1].simultaneous);
  const a = Ledger.apply(empty(), source);
  const b = await Vault.open(await Vault.seal(a,password),password);
  assert.ok(Ledger.preview(b,source).entries.every(e => e.kind === 'duplicate'));
  const [one, ,two] = b.rows;
  assert.equal(JSON.stringify(one),JSON.stringify(two));
  assert.notEqual(Ledger.key(b,one),Ledger.key(b,two));
  assert.equal(Ledger.meta(b,one).accession,'accession-1');
  assert.equal(Ledger.meta(b,two).accession,'accession-2');
  const linked = new Map(b.links.map(l=>[l.key,l.visitId]));
  assert.equal(linked.get(Ledger.key(b,one)),'visit1');
  assert.equal(linked.get(Ledger.key(b,two)),'visit2');
  const report = Vault.report([one,two],[],false);
  assert.equal(report.split('Fictional A').length,3);
  assert.ok(!report.includes('accession-2'));
  assert.throws(()=>Vault.report([one,one],[],false));
  assert.throws(()=>Vault.report([one,{...one}],[],false));
  assert.throws(()=>Vault.report([two,{...two}],[],false));
  assert.throws(()=>Ledger.stage(b,[one]), /Several draws/);
  assert.throws(()=>Ledger.apply({patient,history:[],notes:[],rows:[one]},source), /local result/);
  assert.throws(()=>Vault.record({...empty(), patient, rows:[one,two]}));
  assert.throws(()=>Vault.record({...b,links:b.links.slice(1)}));
  const invalid=copy(b);
  invalid.ledger.results[0].index=2;
  assert.throws(()=>Vault.record(invalid));
  const append = {...one, test:'Another manual test'};
  assert.equal(Ledger.stage(b,[append])[0].kind,'new');
  const c = Vault.record({...b, rows:[...b.rows,append]});
  assert.equal(Ledger.stage(c,[{...append,value:'2'}])[0].index,3);
  Object.assign(second.row, {time:'10:00',value:'2',status:'corrected'});
  const corrected = Ledger.apply(c,source,['','','replace']);
  assert.equal(corrected.rows.length,4);
  assert.equal(corrected.links.length,2);
  assert.equal(Ledger.meta(corrected,corrected.history[0]).id,'Observation/second');
  assert.ok(Ledger.preview(corrected,source).entries.every(e=>e.kind==='duplicate'));
  const changed=copy(source);
  changed.results[0].row.time='10:00';
  const together=Ledger.apply(corrected,changed,['replace']);
  assert.equal(together.links.length,2);
  assert.equal(new Set(together.rows.map(r=>Ledger.key(together,r))).size,4);
  assert.equal(together.history.length,2);
  const d=await Vault.open(await Vault.seal(together,password),password);
  for (const r of d.rows.filter(row=>row.time==='10:00')) {
    const visit = d.links.find(link=>link.key===Ledger.key(d,r));
    assert.equal(visit.visitId,Ledger.meta(d,r).visitId);
  }
}
async function manualRepairs(password) {
  const current = Intake.row({patient, date:'2020-04-16', test:'Paper A', source:'Test lab', value:'2.2', unit:'u'});
  const later = {...current,time:'16:20',value:'2.3'};
  const prior = {...current,value:'2'};
  const visit = {kind:'Visit',date,text:'Fictional visit',id:'v1'};
  const base = {patient,rows:[current,later],notes:[visit],history:[prior],
    links:[{key:Ledger.key({},current),lab:true,visitId:'v1'}],
    focus:{keys:[Ledger.series({},current)],question:'Compare these reports',start:'',end:''}};
  const before = JSON.stringify(base);
  const changed = {...current,date:'2020-04-15'};
  for (const item of [current, later, {...changed,patient:'other'}])
    assert.throws(()=>Vault.repair(base,current,item));
  const fixed = Vault.repair(base,current,changed);
  assert.equal(JSON.stringify(base),before);
  assert.equal(fixed.rows.length,2);
  assert.equal(fixed.rows[1],later);
  assert.equal(fixed.links.length,0);
  assert.equal(fixed.focus.keys.length,1);
  assert.equal(fixed.repairs.length,2);
  assert.deepEqual(copy(fixed.history),copy([prior,current]));
  const reopen = obj => Vault.seal(obj,password).then(text=>Vault.open(text,password));
  const saved = await reopen(fixed);
  assert.deepEqual(copy(saved),copy(fixed));
  for (const mutate of [p=>p.repairs.pop(),p=>p.repairs[0].key='unknown',
      p=>p.repairs[1].index=0,p=>p.repairs[0].index=-1,p=>p.history[0].patient='other',
      p=>p.repairs[0].extra=true]) {
    const bad = copy(saved); mutate(bad); assert.throws(()=>Vault.record(bad));
  }
  const renamed = Vault.repair(saved,saved.rows[0],{...changed,test:'Paper B',time:'09:45'});
  assert.equal(renamed.repairs.length,3);
  assert.equal(new Set(renamed.repairs.map(r=>r.key)).size,1);
  const back = Vault.repair(renamed,renamed.rows[0],current);
  assert.equal((await reopen(back)).repairs.length,2);
  const mixed = Ledger.apply(renamed,copy(first));
  const local = copy(mixed);
  const entry = local.ledger.results.find(r=>r.meta.id==='Observation/two');
  local.links.push({key:entry.key,visitId:'visit1',lab:false});
  const verified = Vault.record(local);
  const changedVisit = copy(first);
  changedVisit.results[1].row.date = '2020-04-13';
  assert.ok(Ledger.preview(verified,changedVisit).entries[1].localLink);
  assert.throws(()=>Ledger.apply(verified,changedVisit,['','replace']),/linked visit/);
  const kept = await reopen(Ledger.apply(verified,changedVisit,['','replace-linked']));
  assert.equal(kept.links.length,2);
  assert.ok(kept.links.some(l=>l.visitId==='visit1' && !l.lab && l.key.includes('2020-04-13')));
  assert.equal(Ledger.apply(verified,changedVisit,['','replace-unlinked']).links.length,1);
  assert.equal(Ledger.apply(verified,changedVisit,['','keep']).links.length,2);
  changedVisit.results[1].meta.visitId='visit1';
  assert.ok(Ledger.preview(verified,changedVisit).entries[1].changedLink);
  assert.throws(()=>Ledger.apply(verified,changedVisit,['','replace-linked']));
  const sourceRow = mixed.rows.find(r=>Ledger.meta(mixed,r).id);
  assert.throws(()=>Vault.repair(mixed,sourceRow,{...sourceRow,time:'05:30'}));
  const wrong = copy(mixed);
  wrong.repairs[0].key=Ledger.key(mixed,sourceRow);
  assert.throws(()=>Vault.record(wrong));
  const edited = Vault.repair(mixed,mixed.rows[0],{...changed,time:'09:50'});
  const update=copy(first);
  update.results[0].row.value='5.00';
  const out=await reopen(Ledger.apply(edited,update,['replace']));
  assert.equal(out.repairs.length,4);
  assert.equal(out.history.length,5);
  assert.equal(out.ledger.archives[0].index,4);
  assert.equal(out.rows.length,4);
  assert.ok(out.repairs.every(item=>item.key===Ledger.key(out,out.rows[0])));
  const forged=copy(out);
  forged.repairs.push({index:4,key:out.repairs[0].key});
  assert.throws(()=>Vault.record(forged));
}

async function run() {
  checkInput();
  const password = webcrypto.randomUUID();
  await manualRepairs(password);
  await separateDraws(password);
  // Legacy payloads work without ledger fields. Local rows and notes survive an append.
  const old = {patient,history:[],notes:[{kind:'Question',date,text:'Question'}],
    rows:[Intake.row({patient,date,test:'Local',source:'Recorded',unit:'u',value:'2'})]};
  const legacy = await Vault.open(await Vault.seal(old,password),password);
  assert.deepEqual(copy(legacy),copy(old));
  const mixed = Ledger.apply(legacy,first);
  assert.equal(mixed.notes[0].text,'Question');
  assert.equal(mixed.rows[0].test,'Local');
  assert.deepEqual(copy(Ledger.meta(mixed,mixed.rows[0])),{});
  const initial = fresh();
  const key = Ledger.series(initial,initial.rows[0]);
  assert.deepEqual(JSON.parse(key).slice(5,7),['method 1',first.issuer]);
  initial.focus = {keys:[key],question:'Fictional question',start:'',end:''};
  const base = await Vault.open(await Vault.seal(initial,password),password);
  const before = JSON.stringify(base);
  const changed = copy(first);
  Object.assign(changed.results[0].row,{time:'10:40', status:'corrected', value:'<3'});
  Object.assign(changed.results[0].meta,{revision:'b',document:'B'});
  Object.assign(changed.notes[0],{revision:'v2',text:'Updated entry'});
  changed.encounters[0].start = date+'T09:15';
  const entries = Ledger.preview(base,changed).entries;
  assert.deepEqual(copy(entries.map(x=>x.kind)),['conflict','duplicate','conflict','duplicate','duplicate']);
  assert.throws(()=>Ledger.apply(base,changed,['replace']),/decision/);
  assert.equal(Ledger.apply(base,changed,['keep','','keep']),base);
  const reviewed = Ledger.apply(base,changed,['replace','','replace']);
  assert.equal(JSON.stringify(base),before);
  assert.equal(reviewed.rows.length,2);
  assert.equal(reviewed.links.length,1);
  assert.ok(reviewed.links[0].key.includes('10:40'));
  assert.equal(reviewed.focus.keys[0],key);
  assert.equal(reviewed.history.length,1);
  assert.equal(reviewed.history[0].time,'');
  assert.equal(Ledger.meta(reviewed,reviewed.history[0]).document,'A');
  assert.equal(reviewed.ledger.priorNotes[0].note.text,'Infusion');
  assert.equal(reviewed.ledger.priorNotes[0].encounter.start,date+'T09:30');
  assert.equal(reviewed.ledger.warnings.length,1);
  const sealed = await Vault.seal(reviewed,password);
  assert.ok(!sealed.includes(first.issuer));
  const reopened = await Vault.open(sealed,password);
  assert.deepEqual(copy(reopened),copy(reviewed));
  assert.deepEqual(copy(Ledger.preview(reopened,first).entries.map(e=>e.kind)),
    ['stale','duplicate','stale','duplicate','duplicate']);
  assert.equal(Ledger.apply(reopened,first),reopened);
  assert.equal(Ledger.apply(reopened,changed),reopened);
  assert.ok(!Vault.report(reopened.rows,[],false).includes('accession-1'));
  const finding = copy(first);
  const text = finding.results[1];
  text.meta.qualitative = 'Detected <test>';
  text.meta.locator = 'HIDDEN-LOCATION';
  text.row.note = 'Detected <test> HIDDEN-NOTE';
  const saved = Ledger.apply(empty(),finding);
  const selected = saved.rows[1];
  const report = Vault.report([selected],[],false);
  assert.ok(report.includes('Detected &lt;test&gt;') && report.includes('qualitative'));
  assert.ok(!report.includes('HIDDEN') && !report.includes('Observation/two') && !report.includes('missing'));
  assert.equal(selected.status,'missing');
  const forged = {...selected};
  Object.defineProperty(forged,'_meta',{value:text.meta});
  assert.ok(!Vault.report([forged],[],false).includes('Detected'));
  for (const mutate of [
    p=>p.ledger.version=2,p=>p.ledger.unknown=true,p=>p.ledger.results[0].key='absent',
    p=>p.ledger.notes.push('absent'),p=>p.history[0].patient='Other',
    p=>p.ledger.archives=[],p=>p.ledger.archives[0].index=2,p=>p.ledger.archives[0].meta.id='unknown',
    p=>p.ledger.encounters[0].id='note1',p=>p.ledger.priorNotes[0].note.id='absent',
    p=>p.ledger.results[0].meta.method='changed method'
  ]) {
    const invalid=copy(reopened); mutate(invalid);
    assert.throws(()=>Vault.record(invalid),undefined,mutate.toString());
  }
  const update=copy(changed);
  update.results[0].meta.method='method 2';
  delete update.results[0].meta.visitId;
  const corrected = Ledger.apply(reopened,update,['replace']);
  assert.equal(corrected.focus.keys.length,0);
  assert.equal(corrected.focus.question,initial.focus.question);
  assert.equal(corrected.links.length,0);
  assert.ok(Ledger.preview(corrected,changed).entries[0].kind==='stale');
  console.log('Source ledger, replay, conflict decisions, links, revisions and encrypted compatibility passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});

// Standalone EpisodeOfCare summaries group source visits and never count as an extra encounter.
{
  const pkt=copy(first);
  pkt.notes.push({id:'series1',topic:'Episode of care',kind:'Clinical note',
    date,text:'A fictional episode',source:'EpisodeOfCare/series1',revision:'episode-r1'});
  const data=Ledger.apply(empty(),pkt);
  assert.equal(Ledger.episodeNote(data,'series1').text,'A fictional episode');
  assert.equal(Ledger.episodeNote(data,undefined),undefined);
  assert.equal(Ledger.episodeNote(data,'visit1'),undefined);
  assert.equal(data.ledger.encounters.length,1);
  const manual=fresh();
  manual.notes.push(pkt.notes.at(-1));
  assert.equal(Ledger.episodeNote(manual,'series1'),undefined);
}

// An earlier prepared package can give the same FHIR export its own document label.
{
  const pkg=copy(first);
  Object.assign(pkg.results[0].meta,{id:'fhir-'+'a'.repeat(40),locator:'Observation/one/component/0'});
  Object.assign(pkg.results[1].meta,{id:'fhir-'+'b'.repeat(40),locator:'Observation/two',document:'Lab report'});
  const base=Ledger.apply(empty(),pkg);
  const replay=copy(pkg);
  for (const r of replay.results) r.meta.document='FHIR export';
  const kinds=(data,input)=>copy(Ledger.preview(data,input).entries.slice(0,2).map(e=>e.kind));
  assert.deepEqual(kinds(base,replay),['duplicate','duplicate']);
  assert.equal(Ledger.apply(base,replay),base);
  assert.equal(Ledger.meta(base,base.rows[0]).document,'A');
  assert.equal(replay.results[0].meta.document,'FHIR export');
  for (const modify of [
    r=>r.row.value='5',r=>r.row.source='Another lab',r=>r.meta.revision='b',
    r=>r.meta.locator='Observation/one/component/1',r=>r.meta.method='Another method',
    r=>r.meta.lab=false,r=>delete r.meta.visitId,r=>r.meta.document='Explicit label'
  ]) {
    const update=copy(replay);
    modify(update.results[0]);
    assert.deepEqual(kinds(base,update),['conflict','duplicate'],modify.toString());
    assert.throws(()=>Ledger.apply(base,update),/decision/);
    assert.equal(Ledger.apply(base,update,['keep']),base);
  }
  const correction=copy(pkg);
  Object.assign(correction.results[0].meta,{revision:'b',document:'Correction'});
  const updated=Ledger.apply(base,correction,['replace']);
  assert.deepEqual(kinds(updated,replay),['stale','duplicate']);
  assert.equal(Ledger.apply(updated,replay),updated);
  assert.equal(Ledger.meta(updated,updated.history[0]).document,'A');
  assert.equal(Ledger.meta(updated,updated.rows.find(r=>r.value)).document,'Correction');
  assert.deepEqual(kinds(Ledger.apply(empty(),replay),pkg),['conflict','conflict']);
  for (const modify of [m=>m.id='fhir-short',m=>m.locator='row 2',m=>delete m.locator,m=>delete m.document]) {
    const other=copy(pkg);
    modify(other.results[0].meta);
    const before=Ledger.apply(empty(),other);
    other.results[0].meta.document='FHIR export';
    assert.equal(kinds(before,other)[0],'conflict');
  }
}
