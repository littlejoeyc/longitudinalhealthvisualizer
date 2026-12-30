// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const sources = ['import','catalog','dimensions','metrics','insights','trends'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const {Metrics,Intake,Insights,Trends} = vm.runInNewContext(sources+'\n;({Metrics,Intake,Insights,Trends})',{},
  {codeGeneration:{strings:false,wasm:false}});

const date = i => new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
const row = (i,value,extra={},metadata={}) => Object.freeze({...Intake.row({
  patient:'Invented', test:'Sample measure', date:date(i), source:'Sample lab', time:'08:00',
  value:String(value), unit:'u', specimen:'Sample', ...extra
}), _meta:Object.freeze(metadata)});
const calculate = (rows, target=rows.at(-1)) => Metrics.compute(Object.freeze(rows)).get(target);
const close = (a,b) => assert.ok(Number.isFinite(a) && Math.abs(a-b) <= 1e-11*Math.max(1,Math.abs(b)), a+' ≠ '+b);
const a = row(0,2,{}, {id:'sample-01'}), b = row(0,8,{time:'12:00'},{id:'sample-02'});
const bound = row(0,'<9',{time:'15:00'}), c = row(2,20,{low:'3',high:'5',status:'corrected'});
const missing = row(1,'',{status:'missing'}), data = [c,missing,b,bound,a];
const frozen = JSON.stringify(data);
const map = Metrics.compute(Object.freeze(data));
assert.equal(JSON.stringify(data),frozen);
assert.equal(map.size,5);
const reading = map.get(c);
assert.equal(reading.previous.value,5);
assert.equal(reading.previous.days,2);
assert.equal(reading.previous.delta,15);
assert.equal(reading.previous.velocity,7.5);
assert.equal(reading.previous.percent,300);
assert.deepEqual(Array.from(reading.previous.ids).sort(),['sample-01','sample-02']);
assert.equal(reading.previousReading.row,b);
assert.equal(reading.previousReading.id,'sample-02');
assert.equal(reading.previousReading.delta,12);
assert.equal(reading.previousReading.elapsedHours,null);
assert.equal(map.get(b).previousReading.row,a);
assert.equal(map.get(b).previousReading.velocity,null);
assert.equal(map.get(b).previous,null);
assert.equal(map.get(a).daily.n,2);
assert.equal(map.get(a).daily.excluded,1);
assert.equal(map.get(a).daily.median,5);
close(map.get(a).daily.sd,Math.sqrt(18));
assert.equal(map.get(a).windows[30].n,0);
assert.equal(reading.windows[30].n,1);
assert.equal(reading.windows[30].median,5);
const baselineRows=Metrics.inputs(reading,30);
assert.equal(baselineRows.length,4);
assert.equal(baselineRows.filter(a=>!a.eligible).length,2);
assert.equal(new Set(baselineRows.filter(a=>a.eligible).map(a=>a.daily)).size,1);
assert.ok(baselineRows.every(a=>a.row!==c));
assert.equal(Metrics.inputs(reading,31).length,0);
assert.equal(reading.windows[30].excluded,2);
assert.equal(reading.windows[30].slope,null);
assert.equal(reading.windows[30].sd,null);
assert.equal(reading.reference.midpoint,4);
assert.equal(reading.reference.position,16);
assert.equal(reading.reference.side,'above');
assert.equal(reading.reference.distance,15);
assert.match(map.get(bound).reason,/Qualified/);
assert.equal(map.get(bound).previous,null);
assert.equal(map.get(bound).reference.distance,null);
assert.equal(map.get(missing).eligible,false);
assert.match(calculate([row(0,'',{status:'missing'},{qualitative:'Observed'})]).reason,/Qualitative/);
assert.equal(calculate([row(0,5,{source:'FHIR import'})]).eligible,false);

for (const [v,position,distance] of [[-2,-2,2],[0,-1,0],[2,0,0],[4,1,0],[8,3,4]]) {
  const ref = calculate([row(1,v,{low:'0',high:'4'})]).reference;
  assert.equal(ref.position,position);
  assert.equal(ref.distance,distance);
}
assert.equal(calculate([row(1,0,{low:'0',high:'0'})]).reference.position,null);
assert.equal(calculate([row(1,0,{high:'1'})]).reference.distance,null);
assert.equal(calculate([row(1,0,{low:'1'})]).reference.distance,1);
assert.equal(calculate([row(1,0),row(2,-1)]).previous.percent,null);
for (const k of ['patient','test','source','unit','code','specimen']) {
  assert.equal(calculate([a,row(1,6,{[k]:'Changed'})]).previous,null);
}
for (const k of ['issuer','method','system']) {
  assert.equal(calculate([a,row(1,6,{},{[k]:'Changed'})]).previous,null);
}
assert.equal(Metrics.compute([a,c],r=>({method:r.date})).get(c).previous,null);

const gap = row(1,'',{unit:'',status:'missing'});
assert.equal(calculate([a,gap,c]).windows[30].excluded,1);
assert.equal(calculate([a,gap,c,row(0,3,{unit:'other'})],c).windows[30].excluded,0);
assert.equal(calculate([row(0,1,{}, {unitCode:'other'})]).eligible,false);
assert.equal(calculate([row(0,1,{code:'A|X'}, {system:'B'})]).eligible,false);
// Same-day ordering is available only if clock precision permits it.
for (const time of ['', '08:00','09:00:00Z']) {
  const clash = row(0,50,{panel:'Repeat',time});
  assert.equal(calculate([a,clash]).previousReading,null);
  const next = calculate([a,clash,c]);
  assert.equal(next.previousReading,null);
  assert.equal(next.previous.value,26);
}
const t1 = row(0,2,{time:'23:30:00.123456780-01:00'});
const t2 = row(1,6,{time:'00:30:00.123456789Z'});
const t3 = row(1,8,{time:'00:01:00+02:00'});
const t4 = row(1,8,{time:'04:30:00.123456780+04:00'});
assert.equal(calculate([t1,t2]).previousReading.elapsedHours,9/3.6e12);
assert.equal(calculate([t1,t3]).previous,null);
assert.equal(calculate([t1,t3]).windows[30].n,0);
assert.equal(Metrics.inputs(calculate([t1,t3]),30).length,0);
assert.equal(Metrics.inputs(calculate([a,c,row(1,6,{}, {method:'New'})],c),30).length,1);
assert.equal(calculate([t1,t4]).previousReading,null);
// The last local day and latest earlier instant need not point at the same draw.
const west=row(0,10,{time:'23:00:00-07:00'},{id:'west'});
const east=row(1,20,{time:'01:00:00-04:00'},{id:'east'});
const follow=row(2,30,{time:'11:00:00-04:00'});
for(const order of [[west,east,follow], [follow,east,west]]) {
  const m=calculate(order,follow);
  assert.equal(m.previousReading.row,west);
  const flat=Insights.flat(follow,m);
  assert.equal(flat.previous_day_value,20);
  assert.equal(flat.previous_reading_id,'west');
  assert.equal(flat.previous_reading_value,10);
  assert.equal(flat.previous_reading_hours,33);
  assert.equal(flat.previous_reading_delta,20);
}
const later=row(1,30,{time:'11:00:00-04:00'});
assert.equal(calculate([west,east,later]).previousReading.row,west);
assert.equal(calculate([t1,t4,follow]).previousReading,null);
assert.equal(calculate([west,east,row(1,15,{time:'11:00'}),follow]).previousReading,null);
assert.equal(Metrics.calendar(t1).utc,'2024-01-02T00:30:00.123456780Z');
assert.equal(Metrics.calendar(t1).weekday,'Monday');
assert.equal(Metrics.calendar(a).utc,null);
assert.equal(Metrics.calendar(row(0,2,{time:''})).precision,'date');
const iso = Metrics.calendar({date:'2021-01-01'});
assert.equal(iso.week,53);
assert.equal(iso.weekYear,2020);
assert.equal(Metrics.calendar({date:'2020-02-29'}).weekday,'Saturday');
assert.equal(Metrics.calendar({date:'2021-02-29'}),null);
assert.equal(Metrics.calendar({date:'2024-10-01'}).quarter,4);

// Exclude today and the future, count days once, and keep the far boundary.
for (const n of [30,90,180,365]) {
  const target = row(n,8), one = row(0,2), two = row(2,6), three = row(4,10);
  const earlier = [row(-1,100),one,two,three,target];
  const stats = calculate(earlier).windows[n];
  const extended = calculate([...earlier,row(n,31,{time:'15:00'}),row(n+1,1000)],target);
  assert.deepEqual(extended.windows[n],stats);
  assert.deepEqual(Array.from(Metrics.inputs(extended,n),a=>a.row),[three,two,one]);
  assert.equal(stats.first,date(0));
  assert.equal(stats.last,date(4));
  assert.equal(stats.n,3);
  assert.equal(stats.min,2);
  assert.equal(stats.max,10);
  assert.equal(stats.mean,6);
  assert.equal(stats.median,6);
  assert.equal(stats.sd,4);
  assert.equal(stats.slope,2);
  assert.equal(stats.z,0.5);
  assert.equal(stats.mad,4);
  close(stats.robustZ,0.6744897501960817/2);
  close(stats.percentile,200/3);
}
const ties = calculate([row(1,4),row(2,4),row(3,4)]).windows[90];
assert.equal(ties.z,null);
assert.equal(ties.robustZ,null);
assert.equal(ties.percentile,50);
assert.equal(ties.sd,0);
assert.equal(ties.slope,0);
const huge = calculate(['999999999999.01','999999999999.02','999999999999.03'].map((x,i)=>row(i,x)));
assert.equal(huge.previous.delta,0.01);
assert.equal(huge.windows[365].slope,0.01);
const tiny = calculate([row(1,'-.000000000001'), row(1,'0',{time:'09:00'}),
  row(2,'.000000000001'),row(3,'.000000000002')]);
assert.equal(tiny.windows[30].median,0.25e-12);

// Independent two-pass reference, repeated values, sparse dates and sliding expiry.
const history = Array.from({length:5000},(_,i)=>row(i*2,((i*i)%53)-17));
const all = Metrics.compute(history);
assert.equal(all.size,5000);
function median(a) {
  const sorted = a.slice().sort((x,y)=>x-y);
  return (sorted[Math.floor((a.length-1)/2)]+sorted[Math.floor(a.length/2)])/2;
}
for (let i=3; i<history.length; i+=157) {
  for (const n of [30,90,180,365]) {
    const s = all.get(history[i]).windows[n];
    const a = history.slice(Math.max(0,i-Math.floor(n/2)),i).map(r=>+r.value);
    const mean = a.reduce((sum,v)=>sum+v,0)/a.length, center=median(a);
    const x = a.map((_,k)=>2*k-(a.length-1));
    const slope = a.reduce((sum,v,k)=>sum+x[k]*(v-mean),0)/x.reduce((sum,v)=>sum+v*v,0);
    const sd = Math.sqrt(a.reduce((sum,v)=>sum+(v-mean)**2,0)/(a.length-1));
    assert.equal(s.n,a.length);
    close(s.slope,slope);
    close(s.sd,sd);
    close(s.mean,mean);
    close(s.median,center);
    close(s.mad,median(a.map(v=>Math.abs(v-center))));
  }
}
console.log('Daily statistics, offsets, comparability, four prior windows and 5,000-row regression passed.');

// Conflicts preserve the original rows and metadata while withholding comparisons.
{
  const samples = [142,144].map((value,i)=>row(i,value,
    {test:'Sodium',code:'http://loinc.org|2823-3',unit:'mmol/L',specimen:'Serum'}));
  const stat = calculate(samples);
  assert.equal(stat.eligible,false);
  assert.match(stat.reason,/test label/);
  assert.equal(stat.previous,null);
  assert.equal(stat.previousReading,null);
  assert.equal(stat.daily.n,0);
  assert.equal(stat.row.value,'144');
  const interpretation = 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation|N';
  const marked = row(1,3,{flag:'Critical high'},{interpretation});
  assert.match(calculate([marked]).reason,/interpretation/);
  assert.equal(marked._meta.interpretation,interpretation);
  assert.equal(marked.flag,'Critical high');
}

// Check the rendered explanation as well as the numerical fields behind it.
function changes(rows) {
  function node(...parts) {
    return {
      append(...more){parts.push(...more);},
      replaceChildren(...more){parts=more;},
      addEventListener(){},
      get text(){return parts.flat(Infinity).filter(Boolean).map(p=>p.text ?? p).join(' ');}
    };
  }
  const ctx = {
    data:{rows,notes:[]},demo:true,state:{},groupRows:()=>[{key:'example',rows}],
    div:(cls,...parts)=>node(...parts),el:(tag,attrs,...parts)=>node(...parts),
    join:parts=>parts.filter(Boolean).join(' · '),title:t=>node(t),line:t=>node(t),button:t=>node(t),field:node,
    table:node,cell:node,pager:()=>null,input:node,select:node,count:(n,label)=>n+' '+label,
    valueOf:r=>r.value+' '+r.unit,when:r=>r.date,interval:()=>'',detail:()=>{}
  };
  return {page:Insights.view(ctx).text,detail:Insights.details(ctx,rows.at(-1)).text};
}
const qualified=changes([row(364,10),row(368,'<9')]);
assert.match(qualified.page,/This result gives a limit. Change unavailable/);
assert.match(qualified.page,/Prior 90 days 10 u 1 date used/);
assert.doesNotMatch(qualified.page,/No earlier eligible/);
assert.match(changes([row(364,10)]).detail,/ISO 2025-W01/);
assert.match(changes([row(364,10)]).page,/No earlier eligible reading/);
assert.match(changes([a,b]).page,/2 results on 2024-01-01/);
const unordered=changes([west,east]);
assert.match(unordered.page,/Earlier comparisons withheld/);
assert.doesNotMatch(unordered.page,/Prior 90 days|0 dates? used/);
assert.equal(Insights.flat(east,calculate([west,east])).prior_90d_n,null);

// A report flag and an exception against the numeric limits are independent.
// The date threshold survives a later in-range result, including a changed range.
{
  const limits = {low:'2',high:'6'};
  const high = row(1,7,limits), repeat = row(1,1,{...limits,time:'12:00'});
  const inside = row(1,3,{...limits,time:'13:00'});
  const low = row(2,1,{...limits,status:'corrected'},{sourceStatus:'amended'});
  const later = row(3,7,{low:'2',high:'7',flag:'H'});
  const qualified = row(4,'<1',limits);
  const unmeasured = row(5,7,{flag:'H'});
  const sameDay = Metrics.rangeReview([high,repeat,inside]);
  assert.equal(sameDay.assessable,1);
  assert.equal(sameDay.qualifies,false);
  assert.equal(sameDay.latest.length,3);
  const rows = Object.freeze([later,low,inside,repeat,high]);
  const result = Metrics.rangeReview(rows);
  assert.equal(result.qualifies,true);
  assert.equal(result.rows.length,5);
  assert.equal(result.assessable,3);
  assert.deepEqual(Array.from(result.dates),[date(1),date(2)]);
  assert.equal(result.latest[0],later);
  assert.equal(Metrics.rangeStatus(later).side,'within');
  assert.equal(Metrics.rangeStatus(high).side,'above');
  assert.equal(Metrics.rangeStatus(low).side,'below');
  const partial = Metrics.rangeReview([low,later,qualified,unmeasured]);
  assert.equal(partial.qualifies,false);
  assert.equal(partial.assessable,2);
  assert.equal(partial.skipped.length,2);
  assert.equal(partial.latest[0],unmeasured);
  for (const key of ['patient','source','test','specimen','unit','code'])
    assert.equal(Metrics.rangeReview([high,row(2,8,{...limits,[key]:'Other'})]),null);
  for (const key of ['issuer','method','system','bodySite','codeVersion','categoryCode'])
    assert.equal(Metrics.rangeReview([high,row(2,8,limits,{[key]:'Other'})]),null);
  for (const status of ['held','disputed','withdrawn','superseded','entered-in-error']) {
    const filtered = Metrics.rangeReview([high,{...low,status},row(3,9,limits,{sourceStatus:status})]);
    assert.equal(filtered.rows.length,1);
    assert.equal(filtered.qualifies,false);
    assert.equal(filtered.latest[0],high);
  }
  for (const invalid of [missing,qualified,unmeasured,row(0,8,limits,{unitCode:'other'}),
    row(0,8,{...limits,source:'FHIR import'}),row(0,8,limits,{representation:'Integer'}),
    {...high,high:'1'}, {...high,high:'unknown'}, {...high,date:'2024-02-30'}]) {
    const check = Metrics.rangeStatus(invalid);
    assert.equal(check.side,null);
    assert.ok(check.reason);
  }
  assert.equal(Metrics.rangeStatus(row(0,0,{low:'0'})).side,null);
  assert.equal(Metrics.rangeStatus(row(0,1,{high:'2'})).side,null);
  assert.equal(Metrics.rangeStatus(row(0,'-.000000000001',{low:'0'})).side,'below');
  assert.equal(Metrics.rangeStatus(row(0,2,{high:'1'})).side,'above');
  assert.equal(Metrics.rangeStatus(row(0,2,limits)).side,'within');
  assert.equal(Metrics.rangeStatus(row(0,6,limits)).side,'within');
  assert.equal(Metrics.rangeReview([high,row(2,8,{...limits,source:'Sample lab'})]).qualifies,true);
  console.log('Reported range review passed for tied draws, limits, exclusions, source boundaries and a later in-range result.');
}

// Confirmed visit links survive date filtering. An unrelated visit or order
// on the very same day must stay in the date-only list.
{
  const visit = {kind:'Visit',id:'visit',date:date(0)};
  const linked = {kind:'Order',visitId:'visit',date:date(21)};
  const unrelated = {kind:'Visit',id:'other',date:date(10)};
  const order = {kind:'Order',visitId:'other',date:date(10)};
  const edge = {kind:'Clinical note',date:date(17)};
  const notes = [visit,linked,unrelated,order,edge,{kind:'Visit',date:date(18)},
    {kind:'Report',date:date(9)}, {kind:'Report',date:'2024-01'},
    {kind:'Medication',review:{},visitId:'visit',date:date(10)}];
  const window = [date(10),date(24)];
  const context = Trends.reviewEvents({...a,date:date(10),_visit:visit.id},notes,window);
  assert.equal(context.visit,visit);
  assert.deepEqual(Array.from(context.linked),[linked]);
  assert.deepEqual(Array.from(context.nearby),[unrelated,order,edge]);
  const unlinked = Trends.reviewEvents({...a,date:date(10)},notes,window);
  assert.equal(unlinked.visit,undefined);
  assert.equal(unlinked.linked.length,0);
  assert.deepEqual(Array.from(unlinked.nearby),[unrelated,order,edge]);
}
