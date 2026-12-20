// SPDX-License-Identifier: 0BSD
// Fictional evidence. The one-page file is an independent, opt-in export.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = ['import','dimensions','ledger','vault','catalog','brief'].map(name =>
  fs.readFileSync('src/'+name+'.js','utf8')).join('\n;\n');
const {Brief,Catalog,Ledger,Intake,Vault} = vm.runInNewContext(source+'\n;({Brief,Catalog,Ledger,Intake,Vault})',
  {TextEncoder,TextDecoder,crypto:require('node:crypto').webcrypto,atob,btoa}, {codeGeneration:{strings:false,wasm:false}});
const patient = 'DoNotPrintAlias';
const row = (date,value,extra={}) => Intake.row({date,value,patient,test:'Example <A>',source:'Lab & Center',
  unit:'u/L',low:'0',high:'9',note:'DoNotPrintComment',...extra});
const rows = [
  row('2023-01-01','0.00',{time:'23:56:00-08:00'}),
  row('2023-01-02','<2'),
  row('2023-01-03','',{status:'missing'}),
  row('2023-01-05','3.00',{time:'07:42',flag:'H',status:'corrected'}),
  row('2023-01-05','3.00',{time:'16:44'}),
  row('2026-04-05','5.1'),
  row('2026-04-06','5.3'),
  row('2026-04-07','5.4',{source:'DoNotPrintSource'}),
  row('2026-04-08','5.5',{unit:'DoNotPrintUnit'})
];
const notes = [
  {date:'2024',kind:'Question',text:'What changed? <img src=x onerror=alert(1)>',source:'DoNotPrintNoteSource'},
  {date:'Approximate',kind:'Missing report',text:'Please check the report.'},
  {date:'',kind:'Question',text:'DoNotPrintNote'}
];
const data = {patient,rows,notes,history:[row('2023-01-05','7.4567',{time:'07:42'})]};
const key = Ledger.series(data,rows[0]);
data.focus = {keys:[key],question:'DoNotPrintSavedQuestion',start:'2023-01-01',end:'2026-04-06'};
const before = JSON.stringify(data);
const selected = rows.slice(0,6).reverse();
const print = Brief.report(data,selected,notes.slice(0,2),false);
for (const text of ['0.00','23:56:00-08:00','&lt;2','Missing','corrected','Revised entry','Flag H','07:42',
  '16:44','u/L','Lab &amp; Center','Example &lt;A&gt;','0 – 9','2023-01-01','2026-04-05','What changed?',
  '&lt;img','Missing report','Please check the report.','Unencrypted','Gaps','cause','<svg','@page',
  'Table rows 1, 4, 5, 6',"default-src 'none'"]) assert.ok(print.includes(text),text);
assert.doesNotMatch(print,/DoNotPrint|7\.4567|2026-04-06|NaN|undefined|Infinity|<(?:a|form|script|iframe|img|object|link|foreignObject|path|polyline)\b/i);
const dots = [...print.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)];
assert.equal(dots.length,4);
assert.equal(dots[1][1],dots[2][1]);
assert.ok(+dots[1][1]-dots[0][1] < 10); // Calendar spacing, not ordinal positions.
assert.equal((print.match(/<tr>/g)||[]).length,7);
assert.equal(selected[0],rows[5]);
assert.equal(JSON.stringify(data),before);
assert.throws(()=>Brief.report(data,rows.slice(0,7),[],false),/more space/);
assert.throws(()=>Brief.report(data,[data.history[0]],[],false));
assert.throws(()=>Brief.report(data,[rows[0],rows[0]],[],false));
assert.throws(()=>Brief.report(data,[],[],false));
for (const choice of [[3,4],[0,1,2],[0,7],[0,8]]) {
  assert.doesNotMatch(Brief.report(data,choice.map(i=>rows[i]),[],false),/<svg/);
}
const only = Brief.report(data,[],[notes[0]],false);
assert.ok(only.includes('What changed?') && !/DoNotPrint|<svg|<table/.test(only));
assert.match(Brief.report(data,[],[{date:'',kind:'Question',key:'draft',text:'Visit only?'}],false),/Visit only/);
const suggested = Brief.suggest(data,[Ledger.series(data,rows[7])]);
assert.equal(suggested.choices.length,1);
assert.equal(suggested.choices[0].total,7);
assert.deepEqual(Array.from(suggested.choices[0].rows),rows.slice(1,7));
const draft = Brief.report(data,suggested.choices[0].rows,[],false,suggested);
assert.ok(draft.includes('DoNotPrintSavedQuestion') && !draft.includes('DoNotPrintSource') && !draft.includes('23:56:00-08:00'));
assert.match(draft,/Latest 6 of 7 · 2023-01-01 – 2026-04-06/);
assert.doesNotMatch(draft,/<td>2023-01-01|0\.00<\/b>/); // Window start only, never the excluded reading.
assert.equal(Brief.suggest({...data,focus:{...data.focus,keys:[]}},[key]).choices.length,0);
const f = Brief.suggest({...data,focus:undefined},[key],['2023-01-01','2023-01-02']);
assert.equal(f.choices[0].rows.length,2);
assert.equal(JSON.stringify(data),before);
const demo = Catalog.demo();
assert.match(Brief.report(demo,demo.rows.slice(0,5),[],true),/Fictional demo/);
const pkg = {format:'lhv-intake-1',issuer:'fiction-gut',patient:'Patient/Fiction-gut',practice:true,
  results:[],notes:[],encounters:[],warnings:[]};
pkg.results = [rows[0],rows[2],rows[3],rows[5]].map((r,i)=>({
  row:{...r,patient:pkg.patient},meta:{id:'DoNotPrint'+i,lab:true,method:i===3?'Second':'First',
    ...(i===1 ? {qualitative:'Detected <trace>'} : {})}
}));
const practice = Ledger.apply({rows:[],notes:[],history:[]},pkg);
const html = Brief.report(practice,practice.rows,[],false);
assert.match(html,/Fictional practice/);
assert.match(html,/Detected &lt;trace&gt;/);
assert.match(html,/Table rows 1, 3 ·/);
assert.doesNotMatch(html,/DoNotPrint|Patient\/Fiction/);
const conflicted = Ledger.apply({rows:[],notes:[],history:[]},{...pkg,results:[{
  row:{...pkg.results[0].row,flag:'Normal'},meta:{...pkg.results[0].meta,
    interpretation:'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation|H'}}]});
const item = conflicted.rows[0];
const original = JSON.stringify(item);
Object.defineProperty(item,'_meta',{value:Ledger.meta(conflicted,item),configurable:true});
for (const output of [Brief.report(conflicted,[item],[],false), Vault.report([item],[],false)]) {
  assert.match(output,/Flag Normal/);
  assert.match(output,/interpretation code and reported flag disagree/);
  assert.match(output,/ObservationInterpretation\|H/);
}
assert.equal(JSON.stringify(item),original);
const mixed = Ledger.apply({rows:[],notes:[],history:[]},{...pkg,results:[{
  row:{...pkg.results[0].row,low:''},meta:{...pkg.results[0].meta,unitCode:'mg/dL',method:'Example method',
  collected:'2022-12-31T23:00:00Z',effective:'2023-01-01T23:56:00-08:00'}}]});
const warning = Brief.report(mixed,mixed.rows,[],false);
assert.match(warning,/Unit label and code differ/);
assert.match(warning,/Upper limit 9/);
assert.match(warning,/Example method/);
assert.match(warning,/Specimen collected 2022-12-31/);
const repaired = Vault.repair(data,rows[0],{...rows[0],date:'2022-12-31'});
const corrected = Brief.report(repaired,[repaired.rows[0]],[],false);
assert.match(corrected,/Revised entry/);
assert.doesNotMatch(corrected,/2023-01-01/);
console.log('Specialist brief selection, provenance, print safety, gaps and plot checks passed.');
