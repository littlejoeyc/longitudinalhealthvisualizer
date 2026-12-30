// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');

// Exercise DOM creation and event handlers without a network or browser.
let focused, opened, modal, root, next, top = 0, shift = 0;
function el(name, attrs = {}, ...children) {
  const listeners = {};
  return {
    name, attrs, children: children.flat(Infinity).filter(c => c != null && c !== false),
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    get firstChild() { return this.children[0]; },
    get textContent() { return this.children.map(c => c.textContent ?? c).join(' '); },
    set textContent(v) { this.children = [v]; },
    replaceChildren(...nodes) { this.children = nodes; },
    append(...nodes) { this.children.push(...nodes); },
    all() { return [this].concat(this.children.flatMap(c => c.all?.() || [])); },
    find(cls) { return this.all().filter(c => c.attrs.class?.split(' ').includes(cls)); },
    contains(target) { return this.all().includes(target); },
    closest(cls) { return this.find(cls.slice(1)).includes(this) ? this : null; },
    focus() { focused = this; this.fire('focus'); },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, width: 400, top }; },
    addEventListener(name, handler) { listeners[name] = handler; },
    fire(type, props = {}) {
      listeners[type]?.({ type, target: this, button: 0, pointerId: 1, preventDefault() {}, ...props });
    },
    querySelector(tag) { return this.all().find(n => n.name === tag); }
  };
}
const document = {
  createElementNS(ns, name) { assert.equal(ns, 'http://www.w3.org/2000/svg'); return el(name); },
  querySelector(query) {
    const [key, value] = query.slice(1,-1).split('=');
    return root.all().find(n => n.attrs[key] === value.slice(1,-1));
  }
};
const context = {
  el, div: (cls, ...nodes) => el('div', {class:cls}, nodes),
  line: (text, cls) => el('p', {class:cls}, text),
  button: (text, click) => el('button', { click }, text),
  valueOf: r => r.status === 'missing' ? 'Missing' : r.value + ' ' + r.unit,
  when: r => [r.date, r.time].filter(Boolean).join(' '),
  interval: r => [r.low, r.high].filter(Boolean).join(' – '),
  join: arr => arr.filter(Boolean).join(' · '),
  detail: r => { opened = r; }, noteDetail: note => { opened = note; }, modal: (name, body) => { modal = body; }
};
const js = ['import', 'dimensions', 'trends', 'chart', 'plot'].map(n => fs.readFileSync('src/' + n + '.js', 'utf8')).join('\n');
const { Intake, Plot, Dimensions } = vm.runInNewContext(js + '\n;({ Intake, Plot, Dimensions })',
  {document, window:{scrollBy(x,y) { shift = y; top -= y; }}});
const row = (date, value, more = {}) => Object.freeze(Intake.row({
  date, test: 'Example test', patient: 'Synthetic', value, unit: 'u', source: 'Clinic', ...more
}));
const group = rows => ({test: rows[0].test, rows: Object.freeze(rows)});
const a = '2024-02-28', b = '2024-02-29', c = '2024-03-01', d = '2024-03-03';
const plot = (groups, dates = [a,d], options) => {
  root = Plot.view(context, groups, dates, options);
  for (const node of root.all()) {
    assert.ok(!['image','script','foreignObject'].includes(node.name));
    for (const [key,v] of Object.entries(node.attrs)) {
      assert.doesNotMatch(key, /^(on|style|href)/);
      assert.doesNotMatch(String(v), /NaN|Infinity|undefined/);
    }
  }
  return cls => root.find('plot-' + cls);
};

const limits = {low: '0.00', high: '5.10'};
const rows = group([row(d,'4',limits), row(a,'0',limits),
  row(b,'1',{...limits, time:'23:45:00-05:00', status:'corrected', flag:'H'})]);
let find = plot([rows]);
const points = find('point');
assert.deepEqual(points.map(p => p.firstChild.attrs.x), ['0%','25%','100%']);
assert.deepEqual(points.map(p => p.attrs.tabindex), ['0','-1','-1']);
assert.equal(find('link').length, 2);
assert.equal(find('band').length, 1);
assert.equal(find('corrected').length, 1);
assert.equal(find('flag').length, 1);
assert.match(points[1].attrs['aria-label'], /23:45:00-05:00.*corrected.*flag H.*0.00 – 5.10/);
points[0].focus();
points[0].fire('keydown', {key:'ArrowRight'});
assert.equal(focused, points[1]);
assert.equal(points[0].attrs.tabindex, '-1');
assert.equal(find('cursor')[0].attrs.x1, '25%');
assert.match(find('tip')[0].textContent, /23:45:00-05:00/);
focused.fire('keydown', {key:'Enter'});
assert.equal(opened, rows.rows[2]);
points[2].fire('click');
assert.equal(opened, rows.rows[0]);
points[2].fire('pointerenter');
assert.equal(find('tip')[0].hidden, false);
points[2].fire('pointerleave');
assert.ok(find('tip')[0].hidden);

const gaps = group([row(a,'0',{low:'0',flag:'N'}), row(b,'<=8',{high:'10',flag:'?'}),
  row(c,'',{status:'missing',low:'-100'}), row(d,'2')]);
find = plot([gaps]);
assert.equal(find('band').length, 0);
assert.equal(find('cap').length, 2);
assert.equal(find('flag').length, 0);
assert.equal(find('link').length, 0);
assert.equal(find('missing-line').length, 1);
assert.equal(find('point').length, 4);
assert.match(find('point')[1].attrs['aria-label'], /<=8 u.*flag \?/);
find('point')[2].fire('keydown', {key:' '});
assert.equal(opened, gaps.rows[2]);
for (const value of ['<8','>8','<=8','>=8']) {
  find = plot([group([row(a,'0'), row(b,value), row(c,'4')])]);
  assert.equal(find('link').length, 0);
  assert.equal(find('bound').length, 1);
  assert.ok(find('point')[1].attrs['aria-label'].includes(value + ' u'));
  assert.equal(find('bound')[0].attrs.transform, value.startsWith('>') ? 'scale(1 -1)' : 'scale(1 1)');
}
plot([gaps], [c,c]);
assert.match(root.textContent, /Missing results only/);
plot([gaps], ['2024-05-01','2024-05-02']);
assert.match(root.textContent, /No results/);

const clock = group([row(b,'1',{time:'08:20'}), row(b,'2',{time:'09:20'}), row(b,'3',{time:'12:20'})]);
find = plot([clock], [b,b]);
assert.deepEqual(find('point').map(p => p.firstChild.attrs.x), ['0%','25%','100%']);
assert.match(root.textContent, /Clock time as recorded/);
find = plot([clock], [a,d]);
assert.deepEqual(find('point').map(p => p.firstChild.attrs.x), ['25%','25%','25%']);
assert.equal(find('link').length, 0);
const overlap = group([row(b,'1',{time:'08:20'}), row(b,'1',{time:'11:30:00+01:00'})]);
find = plot([overlap], [b,b]);
assert.deepEqual(find('point').map(p => p.firstChild.attrs.x), ['50%','50%']);
find('point')[0].fire('click');
assert.equal(modal.all().filter(n => n.name === 'button').length, 2);
modal.querySelector('button').attrs.click();
assert.equal(opened, overlap.rows[0]);
find = plot([group([row(b,'1',{time:'00:00:01.000000001Z'}),row(b,'2',{time:'00:00:01.000000002+00:00'})])],[b,b]);
assert.deepEqual(find('point').map(p => p.firstChild.attrs.x), ['0%','100%']);

const other = group([row(b,'1',{unit:'U', test:'Other'})]);
find = plot([rows,other],[a,d],{overlay:true});
assert.equal(find('graph').length, 2);
find('point')[1].fire('pointerenter');
assert.deepEqual(find('cursor').map(c => c.attrs.x1), ['25%','25%']);
find = plot([rows,group([row(b,'1',{test:'Other'})])],[a,d],{overlay:true});
assert.equal(find('graph').length, 1);
assert.equal(find('band').length, 0);
assert.equal(find('cap').length, 6);
assert.equal(find('point')[1].firstChild.attrs.y, find('point')[3].firstChild.attrs.y);

// Variable reported intervals remain local. Guides never fill, supply a cap,
// assign a range position, or change the measured values and report flags.
{
  const e = '2024-03-04', f = '2024-03-05', g = '2024-03-06', h = '2024-03-07';
  const start = row(a,'2',limits), middle = row(c,'10'), end = row(e,'3',{low:'0',high:'5.1'});
  const changed = {low:'1',high:'6'};
  const records = group([row(h,'3',changed), row(g,'2',changed), row(f,'3',limits),
    end, row(d,'1'), middle, row(b,'4',limits), start]);
  const snapshot = JSON.stringify(records);
  find = plot([records],[a,h]);
  assert.deepEqual(find('band').map(r=>[r.attrs.x,r.attrs.width]),
    [['0%','12.5%'],['62.5%','12.5%'],['87.5%','12.5%']]);
  assert.deepEqual(find('guide').map(r=>[r.attrs.x1,r.attrs.x2,r.attrs.y1,r.attrs.y2]),
    find('edge').slice(0,2).map(r=>['12.5%','62.5%',r.attrs.y1,r.attrs.y1]));
  assert.match(root.textContent,/Guide across missing limits/);
  assert.equal(find('point').length,8);
  assert.equal(find('flag').length,0);
  assert.equal(find('cap').length,0);
  assert.equal(find('link').length,7);
  assert.doesNotMatch(find('point')[2].attrs['aria-label'],/Reference|flag/i);
  find('point')[2].fire('click');
  assert.equal(opened,middle);
  assert.equal(JSON.stringify(records),snapshot);

  const triplet = group([start,middle,end]);
  find = plot([triplet],[a,e]);
  assert.equal(find('guide').length,2);
  assert.equal(find('band').length,0);
  assert.deepEqual(find('cap').map(r=>r.attrs.x), ['0%','0%','100%','100%']);
  for (const range of [[a,c],[c,e]]) {
    find = plot([triplet],range);
    assert.equal(find('guide').length,0);
    assert.equal(find('key-guide').length,0);
  }
  for (const partial of [row(c,'1',{high:'5.1'}), row(c,'1',{low:'0'}), row(c,'1',changed),
    row(c,'<1'), row(c,'',{status:'missing'}), {...middle,_uncertainGap:true}]) {
    find = plot([group([start,partial,end])],[a,e]);
    assert.equal(find('guide').length,0);
    assert.equal(find('band').length,0);
  }
  // A repeated single upper limit keeps the direction ticks. An
  // intervening result with both limits absent gets only a visual guide.
  const upper = date => row(date,'1',{high:'5.10'});
  find = plot([group([upper(a),upper(b),middle,upper(e)])],[a,e]);
  assert.equal(find('band').length,0);
  assert.equal(find('edge').length,1);
  assert.equal(find('guide').length,1);
  assert.equal(find('cap').length,3);
  assert.equal(find('edge')[0].attrs.y1,find('guide')[0].attrs.y1);
  find = plot([group([upper(a),middle,row(e,'1',{low:'5.10'})])],[a,e]);
  assert.equal(find('guide').length,0);
  assert.equal(find('cap').length,2);
  find = plot([group([start,middle,end].map(r=>({...r,_meta:{unitCode:'other'}})))],[a,e]);
  assert.equal(find('guide').length,0);
  assert.equal(find('cap').length,4);
  context.data = {notes:[{date:b,kind:'Procedure'}]};
  find = plot([triplet],[a,e],{events:[]});
  assert.equal(find('guide').length,0);
  delete context.data;
  find = plot([triplet,group([row(d,'2',{test:'Other'})])],[a,e],{overlay:true});
  assert.equal(find('guide').length,0);
  assert.equal(find('cap').length,4);
  find = plot([triplet],[a,e],{positions:new Map([[start,{reference:{position:0}}],
    [end,{reference:{position:0.5}}]])});
  assert.equal(find('guide').length,0);
  assert.equal(find('band').length,0);
  assert.equal(find('limit').length,2);
  assert.equal(find('midpoint').length,1);
  assert.match(find('point')[1].attrs['aria-label'],/Position unavailable/);
}

const visit = {date:b, kind:'Visit', text:'A <b>detail</b>'};
const report = {date:b, kind:'Report', text:'A second note'};
const question = {date:d, kind:'Question', source:'Family', text:'Follow up'};
const options = {advanced:true, events:[question, visit, report, {date:'around March'}, {date:'2024-02-30'},
    {date:c,review:{}}, {date:b,review:{}}],
  onRange: dates => { next = Array.from(dates); }, domain:[a,d]};
find = plot([rows],[b,c],options);
assert.equal(find('point').length, 1);
assert.equal(find('event').length, 1);
const grouped = find('event')[0];
assert.match(grouped.querySelector('title').textContent, /2 notes/);
grouped.fire('click');
assert.equal(modal.all().filter(n=>n.name==='button').length,2);
assert.ok(modal.textContent.includes('A <b>detail</b>'));
modal.querySelector('button').attrs.click();
assert.equal(opened,visit);
grouped.fire('keydown',{key:' '});
modal.all().filter(n=>n.name==='button')[1].attrs.click();
assert.equal(opened,report);
find('handle')[0].fire('keydown', {key:'ArrowLeft'});
assert.deepEqual(next, [a,c]);
assert.equal(focused, find('handle')[0]);
find('window')[0].fire('keydown', {key:'End'});
assert.deepEqual(next, ['2024-03-02',d]);
const track = find('strip')[0], handle = find('handle')[1];
track.fire('pointerdown', {target:handle.firstChild,clientX:200});
track.fire('pointermove', {clientX:300});
assert.equal(handle.attrs['aria-valuetext'], '2024-03-02');
track.fire('pointercancel');
assert.equal(handle.attrs['aria-valuetext'], c);
// The painted grip can receive hit tests through the parent strip in WebKit.
handle.getBoundingClientRect = () => ({left:200,right:224});
track.fire('pointerdown', {target:track,clientX:200});
track.fire('pointermove', {clientX:300});
track.fire('pointerup', {clientX:300});
assert.deepEqual(next, [b,'2024-03-02']);
find = plot([rows],[a,d],options);
const graph = find('graph')[0];
const markers = find('event');
assert.equal(markers.length,2);
assert.deepEqual(find('event-line').map(n => n.attrs.x1),['25%','100%']);
markers[0].focus();
markers[0].fire('keydown',{key:'ArrowRight'});
assert.equal(focused,markers[1]);
assert.match(find('tip')[0].textContent,/Question.*Family/);
markers[1].fire('keydown',{key:'Enter'});
assert.equal(opened,question);
markers[1].fire('click');
assert.equal(opened,question);
graph.fire('pointerdown', {target:markers[0],clientX:100});
graph.fire('pointermove', {clientX:400});
graph.fire('pointerup', {clientX:400});
assert.deepEqual(next,[b,d]);
graph.fire('pointerdown', {target:find('point')[0],clientX:0});
graph.fire('pointerup', {clientX:400});
assert.deepEqual(next,[b,d]);
graph.fire('pointerdown', {clientX:200});
graph.fire('pointermove', {clientX:100});
graph.fire('pointerup', {clientX:100});
assert.deepEqual(next, [b,c]);
// Simulate WebKit briefly resetting scroll while the entire chart is replaced.
top = 210;
find = plot([rows],[a,d],{...options,onRange: range => {
  top = 808;
  plot([rows],range,options);
}});
find('handle')[0].fire('keydown', {key:'ArrowRight'});
assert.equal(shift,598);
assert.equal(top,210);
assert.equal(focused,find('handle')[0]);
find = plot([rows],[a,'2025-03-01'],options);
find('event')[1].fire('click');
assert.ok(modal.textContent.includes(b) && modal.textContent.includes(d));
assert.equal(modal.all().filter(n => n.name === 'button').length,3);
find = plot([clock],[b,b],options);
assert.equal(find('event').length,0);
find = plot([rows],[a,d],{...options,advanced:false});
assert.equal(find('track').length, 0);
assert.equal(find('event').length, 0);

for (const [lo,hi] of [['0','0'],['.000000000001','.000000000001'],['-1000000000000','1000000000000'],
  ['999999999999.999','1000000000000'],['-.001','-.0001']]) {
  find = plot([group([row(a,lo),row(d,hi)])]);
  const y = find('point').map(p => +p.firstChild.attrs.y);
  assert.ok(y[0] >= y[1] && y[1] >= 22 && y[0] <= 209);
}
const unsafe = '<image x="0"><script>sample</script>';
find = plot([group([row(b,'-1',{ test:unsafe, source:unsafe, flag:unsafe })])]);
assert.ok(find('point')[0].attrs['aria-label'].includes(unsafe));
assert.ok(root.textContent.includes(unsafe));
// A unitless FHIR absence may interrupt one line, without supplying a unit.
const observation = {resourceType:'Observation', id:'example', status:'final', subject:{reference:'Patient/Fictional'},
  effectiveDateTime:b, code:{text:'Test'}, performer:[{display:'Example Centre'}]};
const observe = fields => Intake.fhir(JSON.stringify({...observation, ...fields}))[0];
const before = observe({effectiveDateTime:a,valueQuantity:{value:10,unit:'u'}});
const after = observe({effectiveDateTime:c,valueQuantity:{value:11,unit:'u'}});
const absence = observe({dataAbsentReason:{text:'No sample available'}});
const linked = Dimensions.gaps([before,absence,after]).links;
Object.defineProperty(absence,'_gapKey',{value:linked.get(absence)});
find = plot([group([before,absence,after])]);
assert.equal(find('point').length,3);
assert.equal(find('link').length,0);
assert.equal(absence.unit,'');
assert.match(find('point')[1].attrs['aria-label'], /Missing/);
find = plot([group([absence,after]),group([row(d,'1')])],[a,d],{overlay:true});
assert.equal(find('graph').length,1);
assert.match(find('name')[0].textContent,/u · Example Centre/);
const qualitative = {...absence,_meta:{qualitative:'Detected',method:'Assay X'}};
find = plot([group([qualitative])]);
assert.match(root.textContent,/Text results/);
assert.doesNotMatch(root.textContent,/Missing/);
assert.match(find('point')[0].attrs['aria-label'],/Detected.*Text result.*Assay X/);
assert.equal(find('text-point').length,1);
find('point')[0].fire('click');
assert.equal(opened,qualitative);
const blank = {...absence,_meta:{method:'Assay X'}};
find = plot([group([qualitative,blank])]);
assert.notEqual(find('point')[0].firstChild.attrs.y,find('point')[1].firstChild.attrs.y);
assert.match(root.textContent,/Missing/);
find = plot([group([before,{...after,_meta:{method:'Assay Y'}}])]);
assert.match(root.textContent,/Separate tests, methods/);
assert.equal(find('link').length,0);
const conflict = group(rows.rows.map(r=>({...r,_meta:{unitCode:'other'}})));
find = plot([conflict,rows],[a,d],{overlay:true});
assert.equal(find('graph').length,2);
assert.equal(find('link').length,2);
assert.equal(find('band').length,1);
assert.match(root.textContent,/Check unit code other/);


// One shared scale even when original units differ. Source identity is preserved.
{
 const aa=row(a,'4',limits), bb=row(b,'<1',limits), cc=row(c,'10',{unit:'mg'});
 const layers=plot([group([aa,bb]),group([cc])],[a,d],{positions:new Map([
   [aa,{reference:{position:0.57}}],[bb,{reference:{position:null}}],[cc,{reference:{position:2.3}}]])});
 assert.equal(layers('limit').length,2);
 assert.equal(layers('midpoint').length,1);
 assert.equal(layers('lane').length,1);
 assert.equal(layers('point').length,3);
 assert.match(root.textContent,/No usable position/);
 layers('point')[0].fire('click');assert.equal(opened,aa);
}

// Boundaries apply within each original series, independently of marker
// visibility, display layout, reference position and source order.
for(const [start,disruption,end,lo,hi,topic,duration] of [
  ['2023-10-19','2024-02-07','2024-07-07','16','7','Example procedure',262],
  ['2021-08-03','2021-09-11','2021-12-24','9','6','Example operation',143]
]){
  const episode = {kind:'Episode',id:'test-stay',date:disruption,topic};
  const intervention = {kind:'Treatment',visitId:episode.id,date:disruption};
  context.data={notes:Object.freeze([intervention,episode])};
  const before=row(start,lo,limits),after=row(end,hi,limits),measure=group([after,before]);
  for(const advanced of [false,true]){
    for(const positions of [undefined, new Map(),new Map([[before,{reference:{position:.1}}],[after,{reference:{position:.2}}]])]){
      find=plot([measure],[start,end],{advanced,events:advanced?context.data.notes:[],positions});
      assert.equal(find('point').length,2);
      assert.deepEqual(find('point').map(p=>p.firstChild.attrs.x),['0%','100%']);
      assert.equal(find('link').length,0);
      assert.equal(find('band').length,0);
      assert.equal(find('cap').length,positions?0:4);
      assert.equal(find('event').length,advanced?1:0);
      assert.equal(find('gap').length,1);
      for(const text of [start,disruption,end,topic,duration+' days between exact readings']){
        assert.ok(find('gap')[0].textContent.includes(text),text);
      }
      assert.match(find('point')[1].attrs['aria-label'],new RegExp(duration+' days'));
      find('gap')[0].querySelector('button').attrs.click();
      assert.equal(opened,episode);
      find('point')[1].fire('keydown',{key:'Enter'});
      assert.equal(opened,after);
    }
  }
  const paired=[measure,...['Second','Third'].map(test=>group([row(start,lo,{test}),row(end,hi,{test})]))];
  find=plot(paired,[start,end],{overlay:true});
  assert.equal(find('lane').length,1);
  assert.equal(find('gap').length,1);
  assert.equal(find('point').length,6);
  assert.equal(find('link').length,0);
  find=plot([measure],[end,end]);
  assert.equal(find('gap').length,0);
  assert.equal(find('point').length,1);
  context.data={notes:[episode,{...intervention,visitId:'different'}]};
  find=plot([measure],[start,end]);
  assert.equal(find('link').length,1);
  assert.equal(find('gap').length,0);
  delete context.data;
}

{
  const older='2012-03-01', recent='2024-03-01';
  const long=group([row(older,'2',limits),row(recent,'4',limits),row(d,'1',limits)]);
  const normal=group([row(a,'2',{test:'Other'}),row(recent,'4',{test:'Other'})]);
  for(const overlay of [false,true]){
    find=plot([long,normal],[older,d],{overlay});
    assert.equal(find('point').length,5);
    assert.equal(find('link').length,2);
    assert.equal(find('band').length,overlay ? 0 : 1);
    if (!overlay) assert.equal(find('band')[0].attrs.x,find('point')[1].firstChild.attrs.x);
    assert.equal(find('gap').length,1);
    assert.match(find('gap')[0].textContent,/4383 days between exact readings/);
  }
  find=plot([gaps]);
  assert.equal(find('link').length,0);
  assert.match(find('gap')[0].textContent,/4 days between exact readings/);
  find=plot([group([row(a,'1'),row(d,'2')])],[a,d],{events:[{date:b,kind:'Procedure'}]});
  assert.equal(find('link').length,0);
  assert.equal(find('event').length,0);
}
{
  for (const sides of [['Left knee','Right knee'],['Right knee','Left knee']]) {
    const groups=sides.map((bodySite,i)=>group([{...row(a,String(8-i*6)),_meta:{bodySite}}]));
    find=plot(groups,[a,d],{...options,events:[],overlay:true});
    assert.equal(find('lane').length,1);
    const controls=root.all().filter(node=>node.attrs.role==='slider');
    assert.equal(controls.length,3);
    sides.forEach((site,i)=>{
      assert.ok(find('name')[i].textContent.includes(site));
      assert.ok(find('point')[i].attrs['aria-label'].includes(site));
      find('point')[i].focus();
      assert.ok(find('tip')[0].textContent.includes(site));
      assert.ok(root.all().some(n=>n.name==='g' && n.attrs.role==='group' && n.attrs['aria-label'].includes(site)));
      assert.ok(controls.every(n=>n.attrs['aria-label'].includes(site)));
    });
  }
}
// Dense overviews must never interpolate between retained points, change
// the time window, drop table access, or suggest all results are plotted.
{
  const dates = ['1926-01-01','2025-12-31'];
  const n = 2000;
  const start = Date.parse(dates[0]), span = Date.parse(dates[1])-start;
  const samples = Array.from({length:n}, (_,i) => {
    const date = new Date(start + span*i/(n-1)).toISOString().slice(0,10);
    if (i === 111) return row(date,'999',limits);
    if (i === 112) return row(date,'-99',limits);
    if (i === 113) return row(date,'<4',limits);
    if (i === 114) return row(date,'3',{...limits,status:'corrected',flag:'H'});
    if (i === 115) return row(date,'',{status:'missing'});
    return row(date,'2',limits);
  });
  const history = group(samples);
  const dense = plot([history],dates,{advanced:true,domain:dates,onRange:()=>{}});
  const visible = dense('point');
  assert.ok(visible.length <= 96*11);
  assert.match(root.textContent,/Overview only/);
  assert.equal(dense('link').length,0);
  assert.equal(dense('band').length,0);
  assert.equal(dense('flag').length,1);
  assert.equal(dense('corrected').length,1);
  assert(dense('rug')[0].children.length <= 1201);
  for (const i of [0,111,112,113,114,115,n-1]) {
    const marker = visible.find(p => p.attrs['aria-label'].includes(samples[i].date));
    assert.ok(marker);
    marker.fire('keydown',{key:'Enter'});
    assert.equal(opened,samples[i]);
  }
  let sourceRows;
  context.resultsTable = rows => { sourceRows=rows; return el('table'); };
  root.all().find(e=>e.name==='button' && e.textContent.includes('View all '+n)).attrs.click();
  assert.equal(sourceRows.length,n);
  assert(sourceRows.every((r,i)=>r===samples[n-1-i]));
  delete context.resultsTable;
  const close = plot([history],[samples[100].date,samples[119].date]);
  assert.equal(close('point').length,20);
  assert.doesNotMatch(root.textContent,/Overview only/);
}
console.log('Plot checks passed.');
