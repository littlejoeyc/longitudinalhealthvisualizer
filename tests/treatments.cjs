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
  count:(n,t)=>n+' '+t,field:(t,c)=>el('label',{},t,c),check:(t,c)=>el('label',{},c,t),
  input:(type,attrs)=>el('input',{type,...attrs}),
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
const check = ui.all.find(c => c.tag==='input');
check.checked=true;
ui.find('Compare dates').attrs.onclick();
assert.match(ui.text,/Follow-up window/);
assert.match(ui.text,/6 of 7 eligible/);
const result = ui.all.find(c=>c.attrs.class==='ep-result');
result.attrs.onclick();
assert.equal(opened,readings[1]);
ui.set('Days on each side','14');
assert.equal(check.checked,false);
assert.doesNotMatch(ui.text,/Follow-up window/);
ui.set('First source','5');
assert.match(ui.text,/approximate date/);
assert.doesNotMatch(ui.text,/Question for next visit/);
assert.deepEqual(x.state,{});
assert.equal(JSON.stringify({notes,readings}),snapshot);
assert.doesNotMatch(Treatments.view(x).text,/Question for next visit/);
assert.match(Treatments.view({...x,data:{notes:[]}}).text,/Clinical Notes/);
console.log('Treatment evidence, reviewed follow-up, timing, consent and temporary controls passed');
