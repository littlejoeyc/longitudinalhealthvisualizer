// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = ['import','care','dimensions','ledger','episodes','journey'].map(file => fs.readFileSync('src/' + file + '.js','utf8')).join('\n');
const {Intake, Episodes, Dimensions, Journey} = vm.runInNewContext(code + '\n;({Intake, Episodes, Dimensions, Journey})', {Vault:{newId:()=> 'fictional-key'}},
  {codeGeneration:{strings:false, wasm:false}});

const iso = off => new Date(Date.UTC(2024, 1, 29 + off)).toISOString().slice(0,10);
const visit = Object.freeze({id:'visit-1', date:iso(0), through:iso(2), kind:'Admission'});
const row = (off, value = '1', patch = {}) => Object.freeze({
  ...Intake.row({patient:'Fixture', test:'Example marker', source:'Example clinic', date:iso(off),
    unit:'u', time:'07:34', value:String(value), status:value === '' ? 'missing' : 'final'}),
  ...patch
});
const one = (rows, v = visit, span = 30) => Episodes.compare([v], rows, span).events[0];
const offsets = [-31,-30,-1,0,1,2,3,32,33];
const readings = Object.freeze(offsets.map(n => row(n,n)));
const snapshot = JSON.stringify(readings);
const a = one(readings);
assert.deepEqual(Array.from(a.before.rows), readings.slice(1,3));
assert.deepEqual(Array.from(a.during.rows), readings.slice(3,6));
assert.deepEqual(Array.from(a.after.rows), readings.slice(6,8));
assert.equal(a.before.last, readings[2]);
assert.equal(a.during.first, readings[3]);
assert.equal(a.during.last, readings[5]);
assert.equal(a.after.first, readings[6]);
assert.equal(a.during.delta, '+2');
assert.equal(a.linked.exact, 0);
assert.equal(one(readings,visit,1).after.rows.length, 1);
assert.equal(one([]).during.first, null);
assert.equal(one([readings[3]]).during.delta, null);
assert.equal(one([readings[3]]).during.last, readings[3]);
const anchor = row(0,'8',{_visit:visit.id}), final = row(1,'4.5',{_visit:visit.id,status:'corrected'});
const limits = [row(2,'<1'),row(2,''),row(0,'>2'),row(0,'',{_meta:{qualitative:'Present'}})];
const b = one([row(-1,'3',{_visit:'different'}), final,...limits,anchor]);
assert.equal(b.linked.first, anchor);
assert.equal(b.linked.last, final);
assert.equal(b.during.delta, '-3.5');
assert.equal(b.during.exact, 2);
assert.equal(b.during.rows.length, 6);
assert.equal(b.before.last._visit,'different');
assert.equal(one([row(0,'0.3'),row(1,'0.4')]).during.delta,'+0.1');
assert.equal(one([row(0,'2'),row(1,'2')]).during.delta,'0');
assert.equal(one([row(0,'999999999999.01'),row(1,'999999999999.02')]).during.delta,'+0.01');
assert.equal(one([row(0,'+.005'),row(1,'-.005')]).during.delta,'-0.01');
assert.equal(one([row(0,'2'),row(1,'3')], {...visit, through:''}).after.first.value, '3');
assert.equal(one([row(-31,'3',{_visit:visit.id})]).outside.length, 1);
const repeated = one([row(0,1),row(0,3,{time:''}),row(2,4)]);
assert.equal(repeated.during.first,null);
assert.equal(repeated.during.last.value,'4');
assert.equal(repeated.during.delta,null);
assert.equal(one([row(0,1),row(0,2)]).during.last,null);
assert.equal(one([row(0,1),row(0,2,{time:'08:10'})]).during.delta,'+1');
assert.equal(one([row(0,1),row(0,2,{time:'08:10:00Z'})]).during.delta,null);
assert.equal(one([row(0,1,{time:'08:00:00Z'}),row(0,2,{time:'09:00:00+01:00'})]).during.first,null);
assert.equal(one([row(0,1,{time:'08:00:00.000000002Z'}),row(0,2,{time:'08:00:00.000000001Z'})]).during.delta,'-1');
assert.equal(one([row(0,1,{time:'23:00:00-08:00'}),row(1,2,{time:'02:00:00Z'})]).during.delta,'-1');
// Two source phases with clock evidence. Untimed rows are ambiguous on a boundary day.
const emergency = Object.freeze({id:'door',date:iso(0),kind:'Emergency',episodeId:'episode',
  start:iso(0)+'T08:00:00Z',end:iso(0)+'T10:00:00Z'});
const stay = Object.freeze({...visit,episodeId:'episode',start:iso(0)+'T10:30:00Z',end:iso(2)+'T21:00:00Z'});
const times = ['07:59:59Z','08:00:00Z','09:00:00Z','10:00:00Z','10:00:01Z','10:30:00Z','','09:00'];
const clocked = Object.freeze(times.map((time,i) => row(0,i,{time,_visit:i === 2 ? 'door' : ''})));
const comparison = Episodes.compare([emergency,stay],clocked);
const [door,admission] = comparison.events;
assert.equal(door.before.last,clocked[0]);
assert.equal(door.during.delta,'+2');
assert.equal(door.after.first,clocked[4]);
assert.equal(door.uncertain.length,2);
assert.equal(door.linked.exact,1);
assert.equal(admission.before.last,clocked[4]);
assert.equal(admission.during.first,clocked[5]);
assert.equal(admission.linked.exact,0);
assert.equal(comparison.distinct,times.length);
assert.equal(comparison.shared,times.length);
assert.equal(Episodes.hours(clocked[2],emergency.start),1);
assert.equal(Episodes.hours(clocked[2],stay.start),-1.5);
assert.equal(Episodes.hours(clocked[6],stay.start),null);
assert.equal(Episodes.hours(clocked[7],stay.start),null);
assert.equal(Episodes.hours(clocked[2],iso(0)),null);
assert.equal(Episodes.hours(row(0,1,{time:'11:00:00+02:00'}),emergency.start),1);
assert.equal(JSON.stringify(readings),snapshot);
assert.throws(() => one(readings,visit,0));
assert.throws(() => one(readings,visit,730.5));
assert.throws(() => one(readings,{...visit,date:'2024-02'}));
assert.throws(() => one(readings,{...visit,through:iso(-1)}));
assert.throws(() => Episodes.compare([visit,visit],[]));
for (const key of ['source','unit','test','code','specimen','patient'])
  assert.throws(() => one([row(0), row(1,2,{[key]:'Another'})]));
assert.throws(() => one([row(0),row(1,2,{_meta:{method:'Alternative'}})]));
console.log('Episode windows, timing precision, coverage, exclusions and overlap checks passed');

const measured = row(1);
const absent = row(0,'',{unit:'',_gapKey:Dimensions.key(measured)});
assert.equal(one([absent,measured]).during.exact,1);
assert.equal(one([absent,measured]).during.rows.length,2);
assert.equal(one([row(0,1,{source:'FHIR import'})]).during.exact,0);
assert.equal(one([row(0,1,{_meta:{unitCode:'different'}})]).during.exact,0);
assert.equal(one([row(0,1,{code:'abc|1',_meta:{system:'xyz'}})]).during.exact,0);
assert.throws(() => one([row(0),row(1,2,{_meta:{system:'Alternative'}})]));
assert.throws(() => one([row(0),row(1,2,{_meta:{issuer:'Alternative'}})]));
assert.equal(one([row(0,1,{time:'08:00:30Z'})],{...emergency,start:iso(0)+'T08:00Z'}).uncertain.length,1);

assert.equal(Episodes.hours(row(0,1,{time:'08:00:30Z'}),iso(0)+'T08:00Z'),null);
assert.equal(one([row(0,1,{time:'08:00:30Z'})],{...emergency,start:iso(0)+'T08:00:00-00:00'}).uncertain.length,1);

const note = {id:visit.id,date:visit.date,through:visit.through,kind:'Visit',encounterKind:visit.kind,
  source:'Fictional setting',topic:'Observation',revision:'a',text:'Test note'};
const episode = {id:'parent',date:visit.date,kind:'Episode',text:'Linked phase',revision:'b'};
const med = {id:'med',kind:'Medication',date:note.date,visitId:visit.id,text:'Fictional medicine',revision:'m'};
const unlinked = {id:'order',kind:'Order',date:note.date,text:'Fictional order'};
const review = {id:'comparison',date:iso(1),kind:'Medication',text:'Monitoring',revision:'c',
  review:{name:'Fictional medicine',decision:'Check follow-up',state:'historical',
    evidenceId:note.id,evidenceRevision:'a',reviewedRevision:'c'}};
const nested = {...note,visitId:episode.id};
const direct = Episodes.care([nested,episode,med,review,unlinked]);
assert.equal(direct.get(note.id).length,2);
assert.equal(direct.get(note.id)[1].source,nested);
assert.equal(direct.has(episode.id),false);
assert.equal(Episodes.care([review]).size,0);
assert.equal(Episodes.care([{...note,revision:'changed'},review]).size,0);
const indirect = {...review,review:{...review.review,evidenceId:med.id,evidenceRevision:'m'}};
assert.equal(Episodes.care([note,med,indirect]).get(note.id)[1].source,med);
assert.equal(Episodes.care([{...med,revision:'m2',visitId:episode.id},indirect]).size,1);
assert.equal(Episodes.care([{...med,revision:'m2',visitId:episode.id},indirect]).get(episode.id).length,1);

function el(tag, attrs = {}, ...children) {
  return {tag, attrs, value:attrs.value || '', children:children.flat(Infinity).filter(c => c != null && c !== false),
    replaceChildren(...v){ this.children=v; }, append(...v){ this.children.push(...v); }, focus(){},
    querySelector(){return null;}, get text(){return this.children.map(c => c.text ?? c).join(' ');},
    get nodes(){return [this,...this.children.flatMap(c=>c.nodes || [])];},
    withClass(name){return this.nodes.filter(n=>n.attrs.class?.split(' ').includes(name));},
    button(name){return this.nodes.find(n=>n.tag==='button' && n.text===name);}
  };
}
let detail, source, route;
const sampleRows = [anchor,final,...limits];
const state = {};
const x = {
  data:{rows:sampleRows,notes:[nested,episode,review,{...note,id:'other',date:'Approximate',through:''}]},state,el,
  div:(cls,...c)=>el('div',{class:cls},c),title:t=>el('h2',{},t),line:t=>el('p',{},t),
  tag:t=>el('span',{},t),join:v=>v.filter(Boolean).join(' · '),count:(n,label)=>n + ' ' + label + (n===1?'':'s'),
  button:(t,onclick)=>el('button',{onclick},t),input:(type,attrs)=>el('input',{type,...attrs}),
  field:(label,input)=>el('label',{},label,input),check:(label,input)=>el('label',{},input,label),
  select:(label,items,value,onchange)=>el('select',{label,items,value,onchange}),
  groupRows:()=>[{key:'selected',test:'Example marker',rows:sampleRows}],
  valueOf:r=>r.value + ' ' + r.unit,when:r=>r.date + ' ' + r.time,detail:r=>{detail=r;},noteDetail:n=>{source=n;},
  go:name=>{route=name;},include:()=>el('input')
};
const ui = Episodes.view(x);
assert.equal(ui.withClass('ep-card').length,1);
assert.match(ui.text,/Change -3.5 u/);
assert.match(ui.text,/1 visit left out/);
assert.match(ui.text,/Check follow-up/);
assert.match(ui.text,/2 of 6 linked/);
ui.withClass('ep-result')[0].attrs.onclick();
assert.equal(detail,anchor);
ui.button('Open source').attrs.onclick();
assert.equal(source,nested);
ui.button('Add linked visits').attrs.onclick();
assert.equal(ui.withClass('ep-card').length,2);
assert.match(ui.text,/in multiple windows/);
ui.nodes.find(n=>n.tag==='input' && n.attrs.type==='checkbox').attrs.onchange({target:{checked:true}});
assert.match(ui.text,/Linked in visit/);
ui.button('Clear selection').attrs.onclick();
assert.equal(ui.withClass('ep-card').length,0);
ui.button('Add all matches').attrs.onclick();
assert.equal(ui.withClass('ep-card').length,2);
const empty = Episodes.view({...x,data:{notes:[],rows:[]},state:{}});
empty.button('Open Clinical Notes').attrs.onclick();
assert.equal(route,'notes');

const journey = Journey.view({...x,state:{},data:{notes:[nested,episode,review],rows:[]}},
  {key:'case',stories:[],visits:[{id:note.id,date:note.date,kind:'Admission'}]});
assert.match(journey.text,/Check follow-up/);
journey.button('Open source note').attrs.onclick();
assert.equal(source,nested);
// A later explicitly linked report is still visible, with its own date.
// Another report sharing the visit date never acquires a link by proximity.
const report = {id:'final',kind:'Report',visitId:visit.id,date:iso(4),text:'Final report returned'};
const other = {id:'unconfirmed',kind:'Report',date:iso(0),text:'No documented attachment'};
const evidence = Episodes.view({...x,state:{},data:{rows:sampleRows,notes:[nested,episode,review,report,other]}});
assert.match(evidence.text,/Linked reports and clinical notes \(1\)/);
assert.match(evidence.text,/Final report returned/);
assert.doesNotMatch(evidence.text,/No documented attachment/);
assert.ok(evidence.text.includes('Review '+review.date+' · Source '+note.date));
assert.match(journey.text,/Review Mar 1, 2024 · Source Feb 29, 2024/);
evidence.button('Open note').attrs.onclick();
assert.equal(source,report);
console.log('Episode review evidence and family controls passed');

function parse(text) {
  const [fields,...rows] = text.trimEnd().split('\r\n')
    .map(line => line.slice(1,-1).split('","').map(col => col.replace(/""/g,'"')));
  return rows.map(cols => {
    assert.equal(cols.length,fields.length);
    return Object.fromEntries(fields.map((name,i) => [name,cols[i]]));
  });
}
const exported = parse(Episodes.csv(comparison));
assert.equal(exported.length,16);
assert.equal(new Set(exported.map(r => r.result)).size,8);
assert.equal(new Set(exported.map(r => r.episode)).size,1);
assert.equal(new Set(exported.map(r => r.visit)).size,2);
assert.ok(exported.every(r => r.windows === '2'));
const arrival = exported.find(r => r.value === '2' && r.kind === 'Emergency');
assert.equal(arrival.hours_from_start,'1');
assert.equal(arrival.hours_from_end,'-1');
assert.equal(arrival.phase,'during');
assert.equal(arrival.relationship,'here');
assert.equal(arrival.phase_change,'+2');
assert.equal(exported.find(r=>r.result===arrival.phase_last).value,'3');
const unclear = exported.find(r => r.value === '6');
assert.equal(unclear.hours_from_start,'');
assert.equal(unclear.phase,'uncertain');
assert.equal(unclear.eligible,'false');
assert.equal(unclear.phase_change,'');
const selected = parse(Episodes.csv(comparison,true));
assert.equal(selected.filter(r=>r.phase==='during').length,1);
assert.equal(selected.find(r=>r.phase==='during').phase_change,'');
assert.ok(selected.every(r=>r.phase!=='uncertain'));
assert.ok(selected.some(r=>r.phase==='before' && r.relationship==='elsewhere'));
assert.ok(selected.every(r=>selected.filter(v=>v.result===r.result).length===Number(r.windows)));
const protectedExample = row(-1,'<2',{panel:'Hello, "panel"',source:'  =3*5',test:'＋formula',
  note:'OMIT-THIS-COMMENT',patient:'OMIT-THIS-ALIAS',_meta:{id:'OMIT-THIS-ID',method:'@measure'},low:'-1',high:'2'});
const privateCSV = Episodes.csv(Episodes.compare([visit],[protectedExample,
  {...protectedExample,date:iso(-31),_visit:visit.id,panel:'OMIT-OUTSIDE'}]));
assert.doesNotMatch(privateCSV,/OMIT-|visit-1/);
const [entry] = parse(privateCSV);
assert.equal(entry.days_from_start,'-1');
assert.equal(entry.days_from_last_date,'-3');
assert.equal(entry.value,'<2');
assert.equal(entry.low,'-1');
assert.equal(entry.high,'2');
assert.equal(entry.test,"'＋formula");
assert.equal(entry.method,"'@measure");
assert.equal(entry.panel,'Hello, "panel"');
assert.equal(entry.source,"'  =3*5");
assert.throws(() => Episodes.csv(Episodes.compare([visit],[])));
assert.throws(() => Episodes.csv({events:Array(25001).fill(a)}), /fewer visits/);
let dialog, save, downloaded;
Object.assign(x,{modal:(heading,content)=>{dialog=content;},form:(label,run,...children)=>{
  save=run;
  return el('form',{},...children);
},dismiss:()=>{dialog=null;},download:(name,content)=>{downloaded={name,content};}});
ui.button('Export comparison').attrs.onclick();
assert.match(dialog.text,/unencrypted/);
assert.equal(downloaded,undefined);
assert.throws(()=>save(),/unencrypted/);
const consent = dialog.nodes.find(n=>n.tag==='input' && n.attrs.required);
consent.checked=true;
const action = save();
assert.equal(downloaded,undefined);
action();
assert.match(downloaded.name,/^comparison-.*\.csv$/);
assert.doesNotMatch(downloaded.content,/Test note|Fictional medicine|Check follow-up|Linked phase/);
assert.equal(dialog,null);
assert.ok(!Episodes.view({...x,demo:true}).button('Export comparison'));
console.log('Comparison export scope, consent, escaping and exclusions passed');
