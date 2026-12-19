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
assert.equal(new Set(Object.keys(flat)).size,150);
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
console.log('Analytical export, source links, flag-independent arithmetic and private fields checked.');
