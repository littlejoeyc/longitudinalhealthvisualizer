// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = ['import','dimensions','care','episodes','treatments'].map(name => fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
const {Intake,Treatments} = vm.runInNewContext(code+'\n;({Intake,Treatments})',{},
  {codeGeneration:{strings:false,wasm:false}});
const note = (id, day, patch={}) => Object.freeze({id,kind:'Medication',date:'2025-06-'+day,revision:id+'-r',
  text:'Fictional care record',source:'Clinic',...patch});
const order = note('order','10',{kind:'Order',source:'MedicationRequest/a',status:'active'});
const proposed = note('proposal','10',{source:'MedicationRequest/b',status:'active'});
const admin = note('given','11',{source:'MedicationAdministration/b',status:'completed'});
const undone = note('cancel','11',{source:'MedicationAdministration/c',status:'not-done'});
const statement = note('statement','12',{source:'MedicationStatement/d',status:'active'});
const changed = note('change','13',{kind:'Treatment'});
const vague = note('vague','13',{date:'Around June'});
const review = note('check','16',{review:{name:'Sample',state:'historical',decision:'Discussed',
  evidenceId:order.id,evidenceRevision:order.revision,reviewedRevision:'check-r',followUp:'Question for next visit'}});
const notes = Object.freeze([order,admin,statement,changed,review,vague,undone,proposed]);
const readings = Object.freeze([8,9,10,11,12,13,14,15,16,17,18].map(n=>Object.freeze(Intake.row({
  patient:'Example',date:'2025-06-'+String(n).padStart(2,'0'),source:'Fixture',time:'08:00',
  unit:'u',test:'Example value',value:n===13?'<4':String(n)
}))));
const selection = {start:order,role:'order',end:changed,endRole:'change',days:1,confirmed:true};
const run = (patch={},n=notes,r=readings) => Treatments.compare(n,r,{...selection,...patch});
const snapshot = JSON.stringify({notes,readings});
const actual = run();
assert.equal(actual.before.last,readings[1]);
assert.equal(actual.during.first,readings[2]);
assert.equal(actual.during.last,readings[4]);
assert.equal(actual.during.rows.length,4);
assert.equal(actual.during.exact,3);
assert.equal(actual.after.first,readings[6]);
assert.equal(actual.linked.rows.length,0);
assert.equal(run({start:admin,role:'administration',end:null,endRole:''}).during.rows.length,1);
assert.equal(run({start:statement,role:'statement'}).during.first,readings[4]);
assert.equal(run({end:review,endRole:'review'}).after.first,readings[9]);
assert.throws(()=>run({confirmed:false}));
assert.throws(()=>run({start:vague}));
assert.throws(()=>run({role:'administration'}));
assert.throws(()=>run({start:proposed,role:'order'}));
assert.throws(()=>run({start:undone,role:'administration'}));
assert.throws(()=>run({start:statement,role:'administration'}));
assert.throws(()=>run({start:changed,role:'change',end:statement,endRole:'statement'}));
assert.throws(()=>run({end:review,endRole:'review',start:admin,role:'administration'}));
assert.throws(()=>run({end:review,endRole:'review'},[order]));
const replaced = {...order,revision:'new'};
assert.throws(()=>run({start:replaced,end:review,endRole:'review'},[replaced,review]));
const edited = {...review,revision:'newer'};
assert.throws(()=>run({end:edited,endRole:'review'},[order,edited]));
assert.throws(()=>run({},notes,[...readings,{...readings[0],unit:'other'}]));
assert.equal(JSON.stringify({notes,readings}),snapshot);

function el(tag,attrs={},...children) {
  return {tag,attrs,children:children.flat(Infinity).filter(c=>c!=null&&c!==false),
    append(...c){this.children.push(...c);},replaceChildren(...c){this.children=c;},
    set textContent(t){this.children=[t];},get text(){return this.children.map(c=>c.text??c).join(' ');},
    get all(){return [this,...this.children.flatMap(c=>c.all||[])];},
    find(label){return this.all.find(c=>c.attrs.label===label);},
    set(label,value){const c=this.find(label);c.value=value;c.attrs.onchange();}};
}
let opened;
const x={el,state:{},data:{notes,rows:readings},div:(cls,...c)=>el('div',{class:cls},c),
  line:t=>el('p',{},t),title:t=>el('h3',{},t),join:parts=>parts.filter(Boolean).join(' · '),
  count:(n,t)=>n+' '+t+(n===1?'':'s'),field:(t,c)=>el('label',{},t,c),check:(t,c)=>el('label',{},c,t),
  input:(type,attrs)=>Object.assign(el('input',{type,...attrs}),{checked:!!attrs.checked}),
  select:(label,options,value,onchange)=>Object.assign(el('select',{label,options,onchange}),{value}),
  groupRows:()=>[{test:'Example value',rows:readings}],button:(label,onclick)=>el('button',{label,onclick},label),
  valueOf:r=>r.value+' '+r.unit,when:r=>r.date,detail:r=>{opened=r;},noteDetail:n=>{opened=n;}};
const ui=Treatments.view(x);
assert.equal(ui.tag,'details');
assert.equal(ui.children[0].tag,'summary');
assert.match(ui.text,/Compare treatment dates/);
ui.set('First source','0');
ui.find('Read source').attrs.onclick();
assert.equal(opened,order);
assert.match(ui.text,/Question for next visit/);
ui.set('First record describes','order');
ui.set('Second source','4');
ui.set('Second record describes','review');
ui.set('Measurement','0');
ui.find('Compare dates').attrs.onclick();
assert.match(ui.text,/Check the source dates/);
const check = ui.all.find(c => c.attrs['aria-label']==='Confirm individual sources');
check.checked=true;
ui.find('Compare dates').attrs.onclick();
assert.match(ui.text,/After the selected date/);
assert.match(ui.text,/6 of 7 eligible/);
const result = ui.all.find(c=>c.attrs.class==='ep-result');
result.attrs.onclick();
assert.equal(opened,readings[1]);
ui.set('Days on each side','14');
assert.equal(check.checked,false);
assert.doesNotMatch(ui.text,/After the selected date/);
ui.set('First source','5');
assert.match(ui.text,/approximate date/);
assert.doesNotMatch(ui.text,/Question for next visit/);
assert.deepEqual(x.state,{});
assert.equal(JSON.stringify({notes,readings}),snapshot);
assert.doesNotMatch(Treatments.view(x).text,/Question for next visit/);
assert.match(Treatments.view({...x,data:{notes:[]}}).text,/Clinical Notes/);

// Five independent administrations, two measurements, no cut-off at day 30.
// Source wording is retained for verification, never used to infer a dose.
const source = (id,date,name='Fictional A',patch={}) => note(id,'01',{
  date,source:'MedicationAdministration/'+id,status:'completed',
  text:'MedicationAdministration · completed\n'+name+'\nDose 3 mL\n'+date+'T09:45:00Z',...patch
});
const offset = (start,days) => new Date(Date.parse(start)+days*86400000).toISOString().slice(0,10);
const given = [32,35,35,39,35].map((gap,i)=>source('admin'+i,(2018+i)+'-02-21'));
const cancelled = source('cancelled', '2020-05-13','Fictional A',{
  kind:'Order',source:'MedicationRequest/cancelled',status:'cancelled',text:'MedicationRequest · cancelled\nFictional A\norder'});
const filled = {...cancelled,id:'filled',status:'completed',text:'MedicationRequest · completed\nFictional A\norder'};
const other = source('other','2023-02-22','Fictional B');
const inventory = Object.freeze([other,cancelled,...given,filled]);
const from = (date,patch={})=>Object.freeze({...readings[0],date,...patch});
const series = [0,1].map(i=>given.flatMap(({date},j)=>{
  const dimensions = {test:'Test '+i,unit:['mg/L','g/L'][i]};
  return [from(date,{...dimensions,status:i && j===4 ? 'corrected':'final',value:'13.0'}),
    from(offset(date,[32,35,35,39,35][j]),{...dimensions,value:'14.2'})];
}).reverse());
const original = JSON.stringify({inventory,series});
const opts = {admins:given,confirmed:true};
const batch = (patch={},measurements=series) => Treatments.administrations(inventory,measurements,{...opts,...patch});
const all = batch({admins:[...given].reverse()});
assert.equal(all.matches.length,5);
assert.equal(all.shared,false);
for (const [i,match] of all.matches.entries()) {
  assert.equal(match.source,given[i]);
  assert.equal(match.tests.length,2);
  for (const [j,{same,next}] of match.tests.entries()) {
    assert.equal(same[0].unit,['mg/L','g/L'][j]);
    assert.equal(next.first.days,[32,35,35,39,35][i]);
    assert.equal(next.first.rows[0].unit,same[0].unit);
    assert.equal(next.first.rows[0].value,'14.2');
  }
}
assert.equal(all.matches.at(-1).tests[1].same[0].status,'corrected');
assert.equal(Treatments.medicationLabel({...admin,topic:'Typed topic'}),'Typed topic');
assert.equal(Treatments.medicationLabel({...admin,text:'A note\nFictional A'}),'');
for (const n of [filled,cancelled,undone,order,statement,review,{...admin,kind:'Order'},
    {...admin,date:'Roughly June'},{...admin,status:'not-done'},{...admin,status:'entered-in-error'}])
  assert.equal(Treatments.completed(n),false);
for (const admins of [[],[given[0],other],[cancelled],[filled],[given[0],given[0]],[{...given[0]}]])
  assert.throws(()=>batch({admins}));
assert.throws(()=>batch({confirmed:false}));
assert.throws(()=>batch({},[series[0],series[0]]));
assert.throws(()=>batch({},[[...series[0],series[1][0]]]));
assert.throws(()=>batch({},[series[0],[{...series[1][0],patient:'Other person'}]]));
assert.throws(()=>batch({},[[]]));
const many=Array.from({length:41},(_,i)=>source('many'+i,offset('2023-01-01',i)));
assert.throws(()=>Treatments.administrations(many,series,{admins:many,confirmed:true}));
assert.equal(Treatments.administrations(many,series,{admins:many.slice(0,40),confirmed:true}).matches.length,40);
const separate=Treatments.administrations(inventory,[[series[0][0]], [series[1][2]]],{admins:[given[0]],confirmed:true});
assert.notEqual(separate.matches[0].tests[0].next.first.date,separate.matches[0].tests[1].next.first.date);
assert.throws(()=>batch({},[series[0],series[1],readings]));

// Day windows remain inclusive. An entry beyond the window stays separate,
// even across leap days or a gap longer than the largest visit window.
const first = given[2];
for (const days of [1,29,30,31,365,731]) {
  const row=from(offset(first.date,days));
  const e=Treatments.compare(inventory,[row],{start:first,role:'administration',days:30,confirmed:true});
  assert.equal(e.after.first,days <= 30 ? row:null);
  assert.equal(e.next.first.days,days);
  assert.equal(e.next.first.rows[0],row);
}
assert.equal(run().next.first.days,1); // measured from the second source
const laterAdmin=source('later',offset(first.date,13));
const endpoint=source('endpoint',offset(first.date,40));
const visit=note('visit','10',{date:offset(first.date,20),kind:'Visit'});
const sameAdmin=source('also',first.date);
const near=[first,sameAdmin,laterAdmin,visit,endpoint];
const bounded=from(offset(first.date,5),{value:'<5'});
const absent=from(offset(first.date,7),{status:'missing',value:'',note:'No reading'});
const tie=from(endpoint.date,{time:''});
const pair=from(endpoint.date,{time:'10:32:00Z'});
const anchor=from(first.date,{time:''});
const follow=rows=>Treatments.administrations(near,[rows],{admins:[first,sameAdmin],confirmed:true});
const uncertain=follow([anchor,pair,tie,absent,bounded]);
assert.equal(uncertain.shared,true);
const {same,next}=uncertain.matches[0].tests[0];
assert.equal(same[0],anchor);
assert.equal(next.first.rows[0],bounded);
assert.equal(next.others[0],absent);
assert.equal(next.numeric.days,40);
assert.deepEqual(Array.from(next.numeric.rows),[pair,tie]);
assert.deepEqual(Array.from(next.between),[laterAdmin,visit]);
assert.deepEqual(Array.from(next.sameDay),[sameAdmin,endpoint]);
assert.equal(follow([anchor]).matches[0].tests[0].next.first,null);
assert.equal(follow([absent]).matches[0].tests[0].next.numeric,null);
assert.equal(follow([absent]).matches[0].tests[0].next.first.rows[0],absent);

const state={};
const ctx={...x,state,data:{notes:inventory,rows:series.flat()},
  groupRows:()=>series.map((rows,i)=>({key:'series'+i,test:'Test '+i,rows})),
  rememberTreatment:choice=>{state.treatment=choice;},
  rememberAdministrations:choice=>{state.administrations=choice;}};
const form=Treatments.view(ctx);
const confirm=(form,mode,checked=true)=>{
  const box=form.all.find(c=>c.attrs['aria-label']==='Confirm '+mode+' sources');
  box.checked=checked;
  box.attrs.onchange();
};
form.set('Medication label','0');
assert.match(form.text,/5 completed administrations/);
assert.match(form.text,/1 cancelled or not done/);
assert.match(form.text,/Dose 3 mL/);
form.set('First measurement','0');
form.set('Second measurement','1');
form.find('Compare administrations').attrs.onclick();
assert.match(form.text,/Check the selected administration/);
confirm(form,'administration');
form.find('Compare administrations').attrs.onclick();
assert.equal(form.all.filter(c=>c.tag==='article').length,5);
assert.match(form.text,/39 days later/);
assert.match(form.text,/Corrected/);
assert.deepEqual(Array.from(state.administrations.ids),given.map(n=>n.id));
assert.deepEqual(Array.from(state.administrations.keys),['series0','series1']);
form.set('First source',String(inventory.indexOf(first)));
form.set('First record describes','administration');
form.set('Measurement','0');
confirm(form,'individual');
form.find('Compare dates').attrs.onclick();
assert.match(form.text,/Outside the 30-day window/);
assert.equal(state.treatment.start,first);
const remembered=JSON.stringify(state);
const reopened=Treatments.view(ctx);
assert.equal(reopened.find('Medication label').value,'0');
assert.equal(reopened.find('Second measurement').value,'1');
assert.equal(reopened.find('First record describes').value,'administration');
assert.doesNotMatch(reopened.text,/39 days later|Outside the 30-day window/);
reopened.find('Compare administrations').attrs.onclick();
assert.match(reopened.text,/Check the selected administration/);
confirm(reopened,'administration');
confirm(reopened,'individual');
assert.equal(JSON.stringify(state),remembered);
reopened.find('Compare administrations').attrs.onclick();
assert.match(reopened.text,/39 days later/);
reopened.find('Clear administrations').attrs.onclick();
assert.equal(state.administrations,null);
assert.doesNotMatch(reopened.text,/39 days later/);
reopened.find('Clear dates').attrs.onclick();
assert.equal(state.treatment,null);
assert.equal(JSON.stringify({inventory,series}),original);
assert.match(Treatments.view({...ctx,state:{administrationsStale:true}}).text,/Recheck/);
console.log('Treatment sources, repeated administrations, later dates, gaps, ambiguity and restored choices passed');

for (const status of ['', 'cancelled', 'unknown', 'not-taken', 'on-hold', 'intended', 'invalid']) {
  assert(!Treatments.roles({...statement,status}).includes('statement'));
}
