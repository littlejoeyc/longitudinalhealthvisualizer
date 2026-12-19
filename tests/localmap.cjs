// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const read = p => fs.readFileSync(p,'utf8');
const js = ['import','catalog','ledger','dimensions','localmap'].map(n=>read('src/'+n+'.js')).join('\n');
const {LocalMap, Intake, Dimensions} = vm.runInNewContext(js+'\n;({LocalMap, Intake, Dimensions})',
  {TextEncoder}, {codeGeneration:{strings:false,wasm:false}});
const guide = read('docs/localmap.md');
const raw = guide.split('```json\n')[1].split('```')[0];
const csv = guide.split('```csv\n')[1].split('```')[0];
const row = Object.freeze(Intake.csv(csv)[0]);
const rule = JSON.parse(raw).rules[0];
const pack = rules => JSON.stringify({format:'lhv-map-1',rules});
const plan = LocalMap.preview(raw,[row]);
assert.equal(plan.count,1);
assert.equal(plan.handle.size,1);
assert.equal(plan.copies,0);
assert.equal(Dimensions.describe(row).group,'Other');
assert.equal(Dimensions.describe(row,undefined,plan.handle).label,'Hemoglobin');
assert.equal(Dimensions.rescale(row,plan.handle),null);
const second = {...rule,panel:'Another'};
const mixed = LocalMap.preview(pack([rule,second]),[row]);
assert.equal(mixed.unmatched,1);
assert.equal(mixed.handle.size,1);
assert.equal(Dimensions.describe({...row,panel:'Another'},undefined,mixed.handle).group,'Other');
assert.throws(()=>LocalMap.preview(raw,[row,{...row,panel:'Another'}]),/different labels/);
assert.throws(()=>LocalMap.preview(raw,[{...row,code:'other'}]),/No exact match/);
for (const source of ['{}','null',pack([]),pack([null]),pack([rule,rule]),
  raw.replace('"rules"', '"extra":null,"rules"'),
  raw.replace('"rules"', '"r\\u0075les":[],"rules"'),raw.replace('lhv-map-1','lhv-map-2'),
  pack(Array(201).fill(rule)), ' '.repeat(1048577), 'ç'.repeat(524289),
  ...[{reviewed:false},{code:''},{formula:'2'},{evidence:'x\u061cy'},{toUnit:'g/L'}].map(r=>pack([{...rule,...r}]))])
  assert.throws(()=>LocalMap.preview(source,[row]));
const scope = {issuer:'Fictional service', method:'Example method',system:'urn:example:codes'};
const coded = Object.freeze({...row,_meta:{...scope,unitCode:row.unit}});
const map = pack([{...rule,...scope,toUnit:'mg/L', evidence:'<test> Fictional reference'}]);
const normalized = LocalMap.preview(map,[coded]);
assert.equal(normalized.copies,1);
assert.equal(normalized.entries[0].sample.to,'<12000');
assert.equal(Dimensions.rescale(coded,normalized.handle).value,'<12000');
assert.equal(coded.value,'<1.20');
assert.throws(()=>LocalMap.preview(map,[{...row,_meta:scope}]),/unit code/);

function el(tag,attrs={},...nodes) {
  const children = nodes.flat(Infinity).filter(n=>n != null && n !== false);
  return {tag,attrs,children,
    get all(){return [this,...children.flatMap(n=>n.all || [])];},
    get text(){return children.map(n=>n.text || n).join(' ');},
    button(t){return this.all.find(n=>n.tag==='button'&&n.text===t);}};
}
async function checkUI(){
  let modal, renders=0, closed=0;
  const state={}, data={rows:[coded]}, snapshot=JSON.stringify(data);
  const x={data,state,el,div:(cls,...nodes)=>el('div',{class:cls},nodes),
    input:(type,attrs)=>el('input',{type,...attrs}),field:(label,n)=>el('label',{},label,n),
    check:(label,n)=>el('label',{},label,n),line:text=>el('p',{},text),
    count:(n,w)=>n+' '+w,join:parts=>parts.filter(Boolean).join(' · '),
    button:(label,onclick)=>el('button',{onclick},label),modal:(heading,node)=>{modal=node;},
    form:(label,run,...nodes)=>el('form',{run},nodes),dismiss:()=>{closed++;},notify:()=>{},
    render:()=>{renders++;},readFile:async (control,size)=>{assert.equal(size,1);return map;}};
  assert.equal(LocalMap.view({...x,demo:true}),null);
  LocalMap.view(x).button('Choose mapping file').attrs.onclick();
  assert.equal(await modal.attrs.run(()=>false),undefined);
  (await modal.attrs.run(()=>true))();
  assert.match(modal.text,/<test> Fictional reference/);
  assert.match(modal.text,/<12000/);
  assert.ok(!modal.all.some(n=>n.tag==='test'||n.tag==='a'));
  const checks=modal.all.filter(n=>n.attrs.type==='checkbox');
  assert.equal(checks.length,2);
  assert.throws(()=>modal.attrs.run());
  checks[0].checked=true;
  assert.throws(()=>modal.attrs.run());
  assert.equal(state.rules,undefined);
  checks[1].checked=true;
  modal.attrs.run()();
  assert.equal(renders,1); assert.equal(closed,1);
  assert.equal(Dimensions.rescale(coded,state.rules).value,'<12000');
  LocalMap.view(x).button('Clear mappings').attrs.onclick();
  assert.equal(state.rules,undefined);
  assert.equal(renders,2);
  assert.equal(snapshot,JSON.stringify(data));
}
checkUI().then(()=>console.log('Local mapping example, strict review, rescaling consent and session cleanup passed.'));
