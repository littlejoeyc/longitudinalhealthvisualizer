// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const source = ['import','catalog','dimensions','metrics','estimates'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const {Estimates,Catalog,Intake,Dimensions} = vm.runInNewContext(source+'\n;({Estimates,Catalog,Intake,Dimensions})',{},
  {codeGeneration:{strings:false,wasm:false}});
function row(test,value,unit='mmol/L',specimen='Serum') {
  return Object.freeze(Intake.row({patient:'Example',test,value,unit,specimen,source:'Sample',
    panel:'Sample chemistry',status:'final',time:'12:36',date:'2024-05-12'}));
}
const cr = row('Creatinine','0.8','mg/dL'), cys = row('Cystatin C','1.2','mg/L');
const height = row('Height','125','cm','');
const config = Object.freeze({cr,cys,height,confirmed:true,stable:true,assays:true,mode:'combined',age:15,sex:'female'});
const close = (actual, expected) => assert.ok(Math.abs(actual-expected) < 1e-7);
// Independent decimal evaluation of published expressions using 1.25 m,
// 0.8 mg/dL and 1.2 mg/L. These values test arithmetic only.
for (const [sex,age,crValue,cysValue] of [
  ['female',1,51.67272616,63.72277679],['male',1,55.82372078,62.34750240],
  ['female',11.5,56.18196979,66.45056484],['male',11.5,60.69520282,69.93687042],
  ['female',12,56.40625,66.58333333],['male',12,60.9375,70.32047119],
  ['female',15,60.38848426,61.52369406],['male',15,69.53981074,72.66666667],
  ['female',17.99,64.63716112,56.86351278],['male',17.99,79.32155380,64.31706615],
  ['female',18,64.6875,56.91666667],['male',18,79.375,64.25],
  ['female',25,64.6875,56.91666667],['male',25,79.375,64.25]
]) {
  const input = {...config,age,sex};
  const both = Estimates.calculate(input);
  close(both.cr,crValue);
  close(both.cys,cysValue);
  close(both.value,(crValue + cysValue)/2);
  assert.equal(both.rows[0],cr);
  close(Estimates.calculate({...input,mode:'cr',cys:undefined}).value,crValue);
  close(Estimates.calculate({...input,mode:'cys',height:undefined,cr:undefined}).value,cysValue);
}
for (const patch of [{confirmed:false},{stable:null},{assays:false},{age:0.999},{age:25.01},
  {age:NaN},{age:'12'},{sex:'unknown'},{height:undefined},{height:{...height,unit:'m'}},
  {height:{...height,date:'2024-05-11'}},{height:{...height,patient:'Different'}},
  {cys:{...cys,source:'Other'}},{mode:'outside'}]) {
  assert.throws(()=>Estimates.calculate({...config,...patch}));
}
for (const patch of [{value:'<1'},{value:'0'},{value:'-1'},{value:''},{status:'missing'},
  {status:'preliminary'},{date:'2024-05-11'},{time:'12:35'},{time:''},{source:'FHIR import'},
  {source:''},{specimen:'Urine'},{specimen:''},{test:'Uric acid'},{unit:'µmol/L'},
  {_meta:{unitCode:'other'}},{_meta:{qualitative:'Yes'}}]) {
  assert.throws(()=>Estimates.calculate({...config,cr:{...cr,...patch}}));
}
const na = row('Sodium','142'), cl = row('Chloride','106'), bicarb = row('Bicarbonate','24');
const serum = {mode:'gap',na,cl,bicarb,confirmed:true};
assert.equal(Estimates.calculate(serum).value,12);
const coded=(code,system='http://loinc.org')=>({...na,code:system+'|'+code});
for (const code of ['2823-3','2345-7','1988-5','718-7','777-3'])
  assert.throws(()=>Estimates.calculate({...serum,na:coded(code)}),/eligible Sodium/);
assert.throws(()=>Estimates.calculate({...serum,na:{...na,code:'2823-3',_meta:{system:'LN'}}}));
assert.throws(()=>Estimates.calculate({...serum,cl:{...cl,code:'LOINC|2951-2'}}));
assert.equal(Estimates.calculate({...serum,na:coded('2951-2')}).value,12);
for (const test of [coded('2823-3','Local'),coded('unrecognized'),{...na,code:'2823-3'}])
  assert.throws(()=>Estimates.calculate({...serum,na:test}),/eligible Sodium/);
for (const field of ['bodySite','collected','effective']) {
  assert.throws(()=>Estimates.calculate(serum,r=>({[field]:r===cl?'A':'B'})));
  assert.throws(()=>Estimates.calculate(serum,r=>r===cl?{[field]:'A'}:{}));
  assert.equal(Estimates.calculate(serum,()=>({[field]:field==='collected'?na.date+'T'+na.time:'A'})).value,12);
}
const stamp=na.date+'T'+na.time;
assert.throws(()=>Estimates.calculate(serum,()=>({effective:stamp,collected:stamp+'Z'})));
assert.equal(Estimates.calculate(serum,()=>({effective:stamp,collected:stamp})).value,12);
assert.equal(Estimates.calculate({...serum,mode:'ratio',bicarb:undefined}).value,106/142);
assert.equal(Estimates.calculate({...serum,na:{...na,value:'130.1'},cl:{...cl,value:'106.1'}}).value,0);
assert.equal(Estimates.calculate({...serum,na:{...na,value:'129'}}).value,-1);
for (const patch of [{test:'Total CO2'},{specimen:'Arterial blood'},{time:'12:37'},{source:'Other lab'},
  {unit:'mEq/L'},{panel:'Different'},{_meta:{accession:'different'}},{_meta:{issuer:'other'}}]) {
  assert.throws(()=>Estimates.calculate({...serum,bicarb:{...bicarb,...patch}}));
}
assert.throws(()=>Estimates.calculate(serum,()=>({accession:'unresolved-demo'})),/serum collection/);
assert.equal(Estimates.calculate({...serum,cl:{...cl,panel:'Alternate'}},()=>({accession:'One'})).value,12);

// The view requires explicit choices. Editing anything invalidates the output.
function el(tag,attrs={},...children) {
  return {tag,attrs,children:children.flat().filter(n=>n!=null && n!==false),events:{},append(...v){this.children.push(...v);},
    addEventListener(name,run){this.events[name]=run;},replaceChildren(...v){this.children=v;},
    get text(){return this.children.map(n=>n.text ?? n).join(' ');},
    get nodes(){return [this,...this.children.flatMap(n=>n.nodes||[])];}};
}
const x = {
  data:Catalog.demo(),el,div:(cls,...children)=>el('div',{cls},...children),
  line:t=>el('p',{},t),title:t=>el('h3',{},t),button:(text,run)=>el('button',{run},text),
  select:(label,options,current,onchange)=>el('select',{label,options,onchange}),
  input:(type,props)=>el('input',{type,...props}),
  field:(label,c)=>el('label',{},label,c),check:(label,c)=>el('label',{},label,c),
  join:list=>list.filter(Boolean).join(' · '),when:r=>r.date,detail(){}
};
const before = JSON.stringify(x.data);
const v = Estimates.view(x);
const pick = (label,value) => {
  const item = v.nodes.find(n=>n.attrs.label===label);
  item.value = value ?? item.attrs.options[1][0];
  item.attrs.onchange();
};
pick('Calculation','gap');
assert.match(v.text,/No eligible entry/);
pick('Calculation','cr');
assert.match(v.nodes.find(n=>n.attrs.label==='Creatinine').attrs.options[1][1],/Test identity unverified/);
pick('Creatinine');
pick('Height');
pick('Equation sex parameter','female');
const years = v.nodes.find(n=>n.attrs.type==='number');
years.valueAsNumber=12;
const run = v.nodes.find(n=>n.tag==='button').attrs.run;
run();
assert.match(v.text,/Check the person/);
v.nodes.filter(n=>n.attrs.type==='checkbox').forEach(n=>n.checked=true);
run();
assert.match(v.text,/Estimated kidney filtration \(eGFR\)/);
years.events.input();
assert.doesNotMatch(v.text,/Estimated kidney filtration \(eGFR\)/);
assert.equal(JSON.stringify(x.data),before);
console.log('U25 age boundaries, precision, source and specimen checks, explicit selection and temporary outputs passed.');

// Only a documented target, never the current reference interval.
const note = Object.freeze({kind:'Clinical note',date:'2020-04-01',text:'Sample target 0.4 to 0.7 mg/dL.',
  source:'Practice plan',id:'plan',revision:'a'});
const series = Dimensions.key(cr);
const points = ['0.3','0.4','0.5','0.7','0.75','<0.2','0.8']
  .map((value,i)=>Object.freeze({...cr,value,date:'2020-04-0'+(i+1),low:'0.1',high:'1'}));
const record = Object.freeze({patient:cr.patient,rows:Object.freeze([...points,
  {...points[0],unit:'g/L'},{...points[1],_meta:{method:'Separate'}},
  {...points[2],value:'',status:'missing'},{...points[3],panel:'Second',value:'0.700000000001'}
]),notes:Object.freeze([note])});
const spec = {note,series,kind:'range',low:'0.4',high:'0.7',unit:'mg/dL',start:note.date,end:'2020-04-06',
  birth:'2010-04-03',confirmed:true};
const observed = Estimates.target(record,spec);
assert.equal(observed.entries.length,6);
assert.equal(observed.days,5);
assert.equal(observed.excluded,2);
assert.deepEqual(Array.from(observed.entries,e=>e.distance),[0.1,0,0,0,1e-12,0.05]);
assert.deepEqual(Array.from(observed.entries,e=>e.age),[9,9,10,10,10,10]);
for (const [kind,expected] of [['point',[0.1,0,0.1]],['min',[0.1,0,0]],['max',[0,0,0]]]) {
  const comparison = Estimates.target(record,{...spec,kind,birth:''});
  assert.deepEqual(Array.from(comparison.entries.slice(0,3),e=>e.distance),expected);
  assert.equal(comparison.entries[0].age,null);
  if (kind==='min') assert.equal(comparison.entries[1].side,'Meets minimum');
  if (kind==='max') assert.equal(comparison.entries[1].side,'Meets maximum');
}
assert.equal(Estimates.target(record,{...spec,start:'2020-04-06'}).entries.length,0);
for (const patch of [{note:{...note}},{start:'2020-03-31'},{birth:'2020-04-02'},{series:'unrelated'},
  {confirmed:false},{start:'2020-04-07'},{end:'2020-04'},{low:'<0.5'},{low:'0.8'},
  {kind:'future'},{low:' '},{unit:'other'}]) {
  assert.throws(()=>Estimates.target(record,{...spec,...patch}));
}
for (const invalid of [{...note,kind:'Question'},{...note,source:''},{...note,date:'2020-04'}]) {
  assert.throws(()=>Estimates.target({...record,notes:[invalid]},{...spec,note:invalid}));
}
assert.throws(()=>Estimates.target({...record,patient:'Different'},spec));

// Test the ephemeral comparison with the same view helpers as the viewer.
x.data=record;
x.groupRows=()=>[{rows:points,key:series}];
x.table=(name,headings,entries)=>el('table',{},headings,entries);
x.cell=text=>el('td',{},text);
x.pager=()=>null;
// The measurement menu distinguishes sites regardless of import order.
for (const sides of [['Left','Right'],['Right','Left']]) {
  const rows=sides.map(bodySite=>({...cr,_meta:{bodySite}}));
  const page=Estimates.view({...x,data:{...record,rows},groupRows:()=>rows.map(r=>({rows:[r]}))});
  const calculation=page.nodes.find(n=>n.attrs.label==='Calculation');
  calculation.value='target';
  calculation.attrs.onchange();
  const menu=page.nodes.find(n=>n.attrs.label==='Measurement');
  assert.equal(menu.attrs.options.length,3);
  sides.forEach((side,i)=>assert.ok(menu.attrs.options[i+1][1].includes(side)));
}
// The gallery and editable fictional practice records must never ask for a birth date.
for (const context of [{...x,demo:true},{...x,data:{...record,ledger:{practice:true}}}]) {
  const page=Estimates.view(context);
  const calculation=page.nodes.find(n=>n.attrs.label==='Calculation');
  calculation.value='target';
  calculation.attrs.onchange();
  assert.match(page.text,/Use fictional values only/);
  assert.doesNotMatch(page.text,/birth date/i);
  assert.match(page.text,/Compare with documented target/);
}
pick('Calculation','target');
pick('Measurement',series);
pick('Source note','0');
pick('Target type','range');
function set(label,value) {
  const field = v.nodes.find(n=>n.tag==='label' && n.children[0]===label);
  const control = field.children[1];
  control.value=value;
  control.events.input();
}
set('Lower value, included','0.4');
set('Upper value, included','0.7');
set('Exact unit in the care plan','mg/dL');
set('First day, included','2020-04-01');
set('Last day, included','2020-04-06');
set('Birth date (optional)','2010-04-03');
v.nodes.find(n=>n.attrs.type==='checkbox').checked=true;
const compare = v.nodes.find(n=>n.tag==='button' && n.text==='Compare with documented target').attrs.run;
compare();
assert.match(v.text,/6 eligible readings across 5 recorded dates/);
assert.match(v.text,/Age in completed years/);
set('Lower value, included','0.5');
assert.doesNotMatch(v.text,/eligible readings/);
compare();
assert.match(v.text,/Confirm the target/);
console.log('Documented goal, date interval, source, precision, age at draw and temporary view passed.');
