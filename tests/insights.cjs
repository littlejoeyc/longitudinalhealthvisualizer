// SPDX-License-Identifier: 0BSD
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const source=['import','catalog','dimensions','ledger','vault','metrics','insights'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;\n');
const {Intake,Dimensions,Insights,Ledger,Vault}=vm.runInNewContext(source+'\n;({Intake,Dimensions,Insights,Ledger,Vault})',{TextEncoder});
const measure=(date,v,extra={})=>Intake.row({patient:'Example',test:'Hemoglobin',date,source:'Invented clinic',unit:'g/dL',low:'9',high:'15',value:v,...extra});
const rows=[measure('2025-01-01','2',{time:'07:00'}),measure('2025-01-01','8',{time:'09:00'}),
  measure('2025-01-01','<9',{time:'10:00'}),measure('2025-01-03','20',{note:'\u200b=SUM(2,3)'}),
  measure('2025-01-04','',{status:'missing',unit:'',low:'',high:''})];
const notes=[{id:'V1',revision:'v1',date:'2025-01-03',kind:'Visit',text:'Never part of the analytical file.',encounterKind:'Clinic'}];
const pkg={format:'lhv-intake-1',issuer:'Example provider',patient:'Example',notes,encounters:[{id:'V1',kind:'Infusion',start:notes[0].date}],warnings:[],
 results:rows.map((row,i)=>({row,meta:{id:'R'+i,lab:true,method:'Method A',...(i===3?{visitId:'V1'}:{})}}))};
const data=Ledger.apply({rows:[],notes:[],history:[]},pkg);
for(const r of data.rows) {
  const meta=Ledger.meta(data,r);
  Object.defineProperties(r,{_meta:{value:meta},_visit:{value:meta.visitId||''},_lab:{value:meta.lab}});
}
const derived=Insights.metrics(data), last=data.rows[3];
const flat=Insights.flat(last,derived.get(last));
assert.equal(flat.previous_day_delta,15);
assert.equal(flat.previous_reading_delta,12);
assert.equal(flat.previous_day_velocity,7.5);
assert.equal(flat.prior_30d_n,1);
assert.equal(flat.prior_30d_median,5);
assert.equal(flat.prior_30d_excluded,1);
assert.equal(flat.range_distance,5);
assert.equal(flat.calendar_quarter,1);
assert.equal(flat.linked_visit,'V1');
assert.equal(flat.issuer,pkg.issuer);
assert.equal(flat.source_id,'R3');
const exported=Insights.csv(data);
assert.match(exported,/Infusion/);
assert.match(exported,/"'\u200b=SUM/);
assert.doesNotMatch(exported,/Never part/);
assert.equal(exported.trim().split('\r\n').length,6);
assert.equal(exported.split('\r\n')[0].split(',').length,Object.keys(flat).length);
assert.equal(new Set(Object.keys(flat)).size,158);
assert.equal(Insights.flat(data.rows[4],derived.get(data.rows[4])).result_kind,'missing');
assert.equal(Insights.flat(data.rows[2],derived.get(data.rows[2])).result_kind,'bound');
assert.equal(Insights.stories(data,[{id:'V1',date:'2025-01-03'}]).length,1);
assert.equal(Insights.stories(data,[]).length,0);
assert.deepEqual(JSON.stringify(Vault.record(data)),JSON.stringify(data));
assert.strictEqual(Insights.metrics(data),derived);
const changed={...data,rows:data.rows.slice(0,2)};
assert.notEqual(Insights.metrics(changed),derived);
assert.ok(!('previous' in last));
assert.equal(Dimensions.gaps(data.rows).links.size,1);
assert.equal(data.rows[4].unit,'');

// The wide analysis table must never enter the basic import path by accident.
// Renaming a download or changing only the quoting does not change the guidance.
assert.throws(()=>Intake.csv(exported),/Too many columns/);
for(const file of [exported,'\uFEFF'+exported,exported.slice(0,4096),exported.split('\r\n')[0].replace(/"/g,'')]) {
  assert.throws(()=>Insights.checkCsvHeader(file),/analysis CSV.*Open a saved dashboard.*Export for re-import/);
}
assert.doesNotThrow(()=>Insights.checkCsvHeader(Intake.template+exported));

const basic=[
  measure('2026-01-01','-.70',{time:'07:12:59.125+03:00',status:'corrected',low:'-2.0',high:'+.5',
    flag:'L',code:'00017',specimen:'Tube A',panel:'Set "A", 01',note:'  A "quoted", multiline\r\nreport · Δ  '}),
  measure('2026-01-01','<=9.00',{time:'07:13:00+03:00',source:'Suite 1, Room 2'}),
  measure('2026-01-02','+10.20',{note:"'=verbatim"}),
  measure('2026-01-03','',{unit:'',status:'missing',low:'',high:''})
];
const manual=Vault.record({patient:'Example',rows:basic,notes,history:[{...basic[0],note:'Earlier version'}],
  focus:{question:'Focus question',keys:[],start:'',end:''},
  links:[{key:Ledger.key({},basic[0]),visitId:'V1',lab:true}]});
const before=JSON.stringify(manual), transfer=Insights.resultsCsv(manual);
assert.equal(transfer.split('\r\n')[0]+'\r\n',Intake.template);
assert.equal(Intake.template.trim().split(',').length,15);
assert.doesNotThrow(()=>Insights.checkCsvHeader(transfer));
assert.doesNotMatch(transfer,/Focus question|Never part|Earlier version|linked_visit|prior_90d_median|source_id/);
const received=Intake.csv(transfer);
assert.equal(JSON.stringify(received),JSON.stringify(basic));
assert.ok(Intake.stage([],received).every(e=>e.kind==='new'));
assert.ok(Intake.stage(manual.rows,received).every(e=>e.kind==='duplicate'));
assert.equal(JSON.stringify(manual),before);

// A saved package has ledger bindings even before the UI adds _meta. Include
// only the independent basic rows and never flatten protected IDs or comments.
const mixed=Vault.record({...data,rows:[...data.rows,...basic]});
const original=JSON.stringify(mixed);
assert.equal(Insights.resultsCsv(mixed),transfer);
assert.ok(Ledger.stage(mixed,received).every((e,i)=>e.kind==='duplicate' && e.index===i+data.rows.length));
assert.equal(JSON.stringify(mixed),original);
assert.throws(()=>Insights.resultsCsv(data),/Package results/);
assert.throws(()=>Insights.resultsCsv({rows:[]}),/No basic results/);
for(const patient of ['Patient/Demo','Patient/Fiction-gut','Patient/Fiction-gut-v2',
  'Patient/Fiction-move-v2','Patient/Fiction-heart-v2'])
  assert.throws(()=>Insights.resultsCsv({rows:[{...basic[0],patient}]}),/fictional/);
assert.throws(()=>Insights.resultsCsv({...manual,ledger:{practice:true}}),/fictional/);
assert.throws(()=>Insights.resultsCsv({rows:[basic[0],basic[0]]}),/repeated result/);
assert.throws(()=>Insights.resultsCsv({rows:[basic[0],{...basic[1],patient:'Different'}]}),/one patient/);
for(const extra of [{note:' \n\u200b=SUM(2,3)'},{code:'＋command'},{flag:'@test'},{source:'-name'},{patient:'=name'}])
  assert.throws(()=>Insights.resultsCsv({rows:[{...basic[0],...extra}]}),/formula-like text/);
const largeNote='界'.repeat(2000);
const oversized=Array.from({length:700},(_,i)=>({...basic[0],panel:'Set '+i,note:largeNote}));
assert.equal(Intake.csv(Insights.resultsCsv({rows:oversized})).length,700);
const tiny=vm.runInNewContext(source.replace('bytes>256*1024*1024','bytes>4096')+'\n;Insights',{TextEncoder});
assert.throws(()=>tiny.resultsCsv({rows:oversized}),/256 MiB.*No partial/);
const limit=Array.from({length:5000},(_,i)=>({...basic[1],panel:'Set '+i}));
assert.equal(Intake.csv(Insights.resultsCsv({rows:limit})).length,5000);
assert.equal(Intake.csv(Insights.resultsCsv({rows:[...limit,basic[0]]})).length,5001);
// Force the large-record path for a small, unambiguous oracle. Its answers
// must match the full-table computation even after switching units and back.
const lazy=vm.runInNewContext(source.replaceAll('rows.length>15000','rows.length>1')+'\n;Insights',{TextEncoder});
assert.equal(lazy.csv(data),exported);
for(const mixed of [data.rows,[...data.rows,{...data.rows[0],unit:'mg/L'}]]) {
  const selected={rows:mixed,notes:[]};
  const complete=Insights.metrics(selected), indexed=lazy.metrics(selected);
  for (const row of [...mixed,mixed[0]]) assert.equal(JSON.stringify(indexed.get(row)),JSON.stringify(complete.get(row)));
}
console.log('Analytical export, safe CSV round trip, recovery, limits, source links and private fields checked.');
