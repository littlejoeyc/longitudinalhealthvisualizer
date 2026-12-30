// SPDX-License-Identifier: 0BSD
// Invented charts intentionally share collection details, visit IDs,
// episode IDs and result identifiers. No records or network services.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const crypto = require('node:crypto').webcrypto;
const {execFileSync} = require('node:child_process');
const vm = require('node:vm');
const modules = ['import','catalog','dimensions','agent','withdraw','vault','ledger','fhir','combine'];
const source = modules.map(name => fs.readFileSync('src/'+name+'.js','utf8')).join('\n;\n');
const {Combine,Fhir,Intake,Vault,Ledger} = vm.runInNewContext(source+'\n;({Combine,Fhir,Intake,Vault,Ledger})',
  {crypto,TextEncoder,TextDecoder,atob,btoa},{codeGeneration:{strings:false,wasm:false}});
const empty = () => ({rows:[],notes:[],history:[]});
const date = '2024-02-03';
const copy = x => JSON.parse(JSON.stringify(x));
function chart(issuer,patient = 'Patient/test-A') {
  return {format:'lhv-intake-1',issuer,patient,warnings:['Check the invented examples.'],
    results:[{row:{patient, date, test:'Training test', value:'1.000', unit:'u', source:'Report'},
      meta:{id:'test-µ',visitId:'v',revision:'1',lab:true}}],
    notes:[
      {id:'v',revision:'1',kind:'Visit',date,text:'A fictional visit.'},
      {id:'e',revision:'1',kind:'Clinical note',date,text:'A course.',source:'EpisodeOfCare/course'},
      {id:'n',revision:'1',kind:'Evidence',date,text:'Evidence.',visitId:'v'},
      {id:'m',revision:'1',kind:'Medication',date,text:'A fictional plan.',review:{
        name:'Training',state:'historical',priority:'first',decision:'',monitoring:'',followUp:'',
        question:'',teenQuestion:'',group:'',evidenceId:'n',evidenceRevision:'1',reviewedRevision:'1'}}
    ],encounters:[{id:'v',start:date,episodeId:'e'}]};
}
async function stage(record,...inputs) {
  const {data,pkg} = await Combine.prepare(record,inputs);
  const {entries} = Ledger.preview(data,pkg);
  return {entries,pkg,apply:choices => Ledger.apply(data,pkg,choices)};
}
async function reopen(data) {
  const pass = crypto.randomUUID();
  const opened = await Vault.open(await Vault.seal(data,pass),pass);
  assert.deepEqual(copy(data),copy(opened));
  return opened;
}
function parity(pkg) {
  const oracle = String.raw`
import json,sys
sys.path.insert(0,'scripts')
from combine import token
pkg=json.load(sys.stdin)
sources=sorted(pkg['origins']['sources'],key=lambda s:s['issuer'])
assert sources==pkg['origins']['sources']
issuer='combined:'+token(pkg['patient'],sources)
assert issuer==pkg['issuer']
for e in pkg['origins']['entries']:
    local=e['id']
    assert local[4:]==token(issuer,int(local[:2]),local[2],e['originalId'])
`;
  execFileSync('python3',['-B','-c',oracle],{input:JSON.stringify(pkg)});
}
function verifyLinks(data) {
  for (const row of data.rows) {
    const m = Ledger.meta(data,row);
    if (!m.id) continue;
    const link = data.links.find(l => l.key === Ledger.key(data,row));
    assert.equal(link.visitId,m.visitId);
    assert.equal(Ledger.origin(data,m.visitId).issuer,m.issuer);
    const visit = data.notes.find(n => n.id === m.visitId);
    const episode = Ledger.episodeNote(data, Ledger.encounter(data,visit).episodeId);
    assert.equal(Ledger.origin(data,episode.id).issuer,m.issuer);
  }
  for (const note of data.notes.filter(n => n.review && Ledger.imported(data,n))) {
    const evidence = data.notes.find(n => n.id === note.review.evidenceId);
    const issuer = Ledger.origin(data,note.id).issuer;
    assert.equal(Ledger.origin(data,evidence.id).issuer,issuer);
    assert.equal(Ledger.origin(data,evidence.visitId).issuer,issuer);
  }
}

async function bulk() {
  const a = chart('École 🧪'), b = chart('Alpha'), before = JSON.stringify([a,b]);
  const initial = await stage(empty(),a,b);
  parity(initial.pkg);
  assert.equal(initial.entries.filter(e => e.simultaneous).length,2);
  const windows = [{issuer:a.issuer,from:'',through:'2025-01-31'},
    {issuer:b.issuer,from:'2024-12-31',through:'2025-01-31'}];
  const opened = await reopen({...initial.apply(),exports:windows});
  assert.equal(JSON.stringify(opened.exports),JSON.stringify(windows));
  assert.equal(opened.rows.length,2);
  assert.equal(opened.notes.length,8);
  assert.equal(new Set(opened.rows.map(r => Ledger.series(opened,r))).size,2);
  assert.equal(new Set(opened.rows.map(r => Ledger.key(opened,r))).size,2);
  assert.ok(opened.rows.every(r => Ledger.meta(opened,r).originalId === 'test-µ' && r.value === '1.000'));
  verifyLinks(opened);
  assert.equal(JSON.stringify([a,b]),before);
  const again = await stage(opened,b,a);
  assert.ok(again.entries.every(e => e.kind === 'duplicate'));
  assert.equal(again.apply(),opened);
  const amendment = copy(b);
  Object.assign(amendment.results[0].row,{date:'2024-02-04',value:'1.50',status:'corrected'});
  amendment.results[0].meta.revision = '2';
  const update = await stage(opened,amendment);
  assert.equal(update.entries.filter(e => e.kind === 'conflict').length,1);
  assert.throws(()=>update.apply());
  assert.equal(update.apply(['keep']),opened);
  const corrected = await reopen(update.apply(['replace']));
  assert.equal(Ledger.meta(corrected,corrected.history[0]).issuer,b.issuer);
  assert.equal((await stage(corrected,b)).entries[0].kind,'stale');
  const another = await stage(corrected,chart('Aardvark','Patient/test-B'));
  parity(another.pkg);
  const expanded = await reopen(another.apply());
  assert.equal(JSON.stringify(expanded.exports),JSON.stringify(windows));
  assert.equal(expanded.patient,opened.patient);
  assert.equal(expanded.rows.length,3);
  assert.equal(Ledger.meta(expanded,expanded.history[0]).issuer,b.issuer);
  verifyLinks(expanded);
  assert.equal((await stage(expanded,b)).entries[0].kind,'stale');
  const wrong = copy(initial.pkg);
  wrong.notes[3].review.evidenceId = wrong.notes[6].id;
  assert.throws(()=>Ledger.preview(empty(),wrong));
}

async function migrate() {
  const provider = chart('Provider'), other = chart('Another','Patient/test-B');
  const extra = copy(provider.results[0]);
  extra.meta.id = 'draw2';
  provider.results.push(extra);
  const first = Ledger.apply(empty(),provider);
  const edit = copy(provider);
  edit.notes[0].text = 'Corrected visit.';
  edit.encounters[0].episodeId = 'previously-unlinked';
  edit.results[1].row.value = '1.2';
  const updated = Ledger.apply(first,edit,['','replace','replace']);
  const manual = Intake.row({...provider.results[0].row,test:'Local measurement'});
  const question = {date:'',text:'How do reports compare?',kind:'Question',id:'local',revision:'1',visitId:'v'};
  const original = Vault.record({...updated,rows:[...updated.rows,manual],notes:[...updated.notes,question],
    focus:{question:question.text,start:'',end:'',keys:[Ledger.series(updated,updated.rows[1])]}});
  const repair = Vault.repair(original,original.rows[2],{...manual,date:'2024-02-06'});
  repair.links.push({key:Ledger.key({},repair.rows[2]),visitId:'v',lab:false});
  const saved = Vault.record(repair);
  const snapshot = JSON.stringify(saved);
  const adding = await stage(saved,other);
  assert.equal(adding.entries.length,5);
  const joined = await reopen(adding.apply());
  assert.equal(JSON.stringify(saved),snapshot);
  assert.equal(joined.rows.length,4);
  assert.deepEqual(copy(joined.focus),copy(saved.focus));
  assert.equal(joined.repairs[0].key,Ledger.key(joined,joined.rows[2]));
  assert.equal(joined.links.find(l=>l.key===joined.repairs[0].key).visitId,joined.notes[0].id);
  assert.equal(joined.notes.find(n => n.id==='local').visitId,joined.notes[0].id);
  assert.equal(joined.ledger.priorNotes[0].note.id,joined.notes[0].id);
  assert.equal(Ledger.origin(joined,joined.ledger.priorNotes[0].encounter.episodeId).originalId,'e');
  assert.equal(Ledger.meta(joined,joined.history[0]).originalId,'draw2');
  assert.ok((await stage(joined,edit)).entries.every(e => e.kind === 'duplicate'));
  assert.equal((await stage(joined,provider)).entries[1].kind,'stale');

  const {visitId,...localQuestion} = question;
  const local = {patient:'family',rows:[],notes:[localQuestion],history:[]};
  const named = (await stage(local,provider)).apply();
  assert.equal(named.patient,provider.patient);
  assert.equal(named.notes[0].text,question.text);
  assert.equal(local.patient,'family');
  const grouped = (await stage(local,provider,other)).apply();
  assert.equal(grouped.notes[0].id,'local');
  assert.ok(!Ledger.imported(grouped,grouped.notes[0]));
}

async function batches() {
  const a = chart('Source'), b = chart('Other');
  const again = copy(a), second = copy(a.results[0]);
  second.meta.id = 'different';
  again.results.push(second);
  const grouped = await stage(empty(),a,again,b);
  assert.equal(grouped.apply().rows.length,3);
  assert.ok(grouped.pkg.warnings.some(w=>w.includes('included once')));
  assert.equal((await stage(empty(),a,a)).apply().rows.length,1);
  const current = Ledger.apply(empty(),a);
  const add = {...a,results:[second],notes:[],encounters:[]};
  assert.equal((await stage(current,add)).apply().rows.length,2);
  const bad = copy(a);
  bad.results[0].row.value = '3';
  await assert.rejects(stage(empty(),a,bad),/older file first/);
  await assert.rejects(stage(empty(),a,chart('SOURCE/')),/different spelling/);
  await assert.rejects(stage(current,chart('Source','Patient/other')),/alias/);
  await assert.rejects(stage(empty(),a,chart('Source','Patient/other')),/patient reference/);
  await assert.rejects(stage(empty(),a,chart('Practice','Patient/Demo')));
  await assert.rejects(stage(empty(),a,chart('Practice','Patient/Fiction-case')));
  for (const id of ['gut','heart','move']) {
    await assert.rejects(stage(empty(),a,chart('fiction-'+id+'-v2')));
    await assert.rejects(stage(empty(),a,chart('FICTION-'+id+'-V2/')));
    await assert.rejects(stage(empty(),a,chart('Practice','Patient/Fiction-'+id+'-v2')));
  }
  await assert.rejects(stage(empty(),a,{...b,practice:true}));
  await assert.rejects(stage(empty(),a,{...b,origins:{}}));
  await assert.rejects(stage(empty(),a,{...b,notes:[],encounters:[]}),/unavailable visit/);
  await assert.rejects(stage(empty(),a,{...b,results:[],notes:[],encounters:[]}));
  await assert.rejects(stage(empty(),a,{...b,patient:'Patient/different'}));
  await assert.rejects(stage(empty(),...Array.from({length:21},(_,i)=>chart('Source '+i))),/20 issuing/);
  const padded = copy(a);
  padded.results[0].row.patient += ' ';
  await assert.rejects(stage(empty(),padded,b),/patient reference/);
  const short = {...b,results:[],notes:b.notes.slice(0,1)};
  const only = (await stage(empty(),short,{...a,results:[]})).apply();
  assert.equal(only.rows.length,0);
  assert.equal(only.ledger.origins.sources.length,2);
}
async function fhir() {
  const read = (issuer,patient) => Fhir.parse(JSON.stringify({resourceType:'Observation',id:'sample',
    status:'final',subject:{reference:patient},effectiveDateTime:date,code:{text:'Invented'},
    valueQuantity:{value:2,unit:'u'}}),{issuer});
  const a = await read('https://a.example.invalid/fhir','Patient/test-A');
  const b = await read('https://b.example.invalid/fhir','Patient/test-B');
  const joined = (await stage(empty(),a,b)).apply();
  assert.equal(joined.rows.length,2);
  assert.equal(Ledger.meta(joined,joined.rows[0]).subject,a.patient);
  assert.equal(Ledger.meta(joined,joined.rows[1]).issuer,b.issuer);
  assert.equal((await stage(joined,a)).apply(),joined);
}
async function held() {
  const a = {...chart('Second'),notes:[],encounters:[]};
  delete a.results[0].meta.visitId;
  const conflict = copy(a);
  conflict.results[0].row.value = '9';
  const single = Ledger.apply(Ledger.apply(empty(),a),conflict,['hold']);
  assert.equal(single.rows.length,0);
  assert.equal(single.history.length,2);
  const combined = await reopen((await stage(single,chart('First'))).apply());
  const expanded = (await stage(combined,chart('Before'))).apply();
  assert.equal(expanded.rows.length,2);
  assert.equal(expanded.ledger.held.length,1);
  assert.equal(Ledger.origin(expanded,expanded.ledger.held[0]).issuer,a.issuer);
  assert.ok(expanded.history.every(row=>Ledger.meta(expanded,row).id === expanded.ledger.held[0]));
  assert.equal((await stage(expanded,a)).entries[0].kind,'stale');
}
async function large() {
  function many(name) {
    const pkg = chart(name);
    pkg.results = Array.from({length:3000},(_,i)=>({row:pkg.results[0].row,meta:{id:'draw'+i,lab:true}}));
    return pkg;
  }
  const a = many('Alpha'), b = many('Beta');
  const current = (await stage(empty(),a,b)).apply();
  assert.equal(current.rows.length,6000);
  assert.equal(current.ledger.origins.entries.length,6010);
  assert.equal(new Set(current.rows.map(r=>Ledger.key(current,r))).size,6000);
}
(async()=>{
  await bulk();
  await migrate();
  await batches();
  await fhir();
  await held();
  await large();
  console.log('Browser source combination checks passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
