// SPDX-License-Identifier: 0BSD
// Invented inputs. Exercise picker orchestration independently of XML semantics.
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const crypto=require('node:crypto').webcrypto;
const source=['import','catalog','dimensions','agent','withdraw','vault','ledger','fhir','combine','package']
  .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;\n');
const payload='<fiction/>';
const xml=(name='case.xml',path='')=>Object.assign(new Blob([payload]),{name,webkitRelativePath:path});
const zip=(names,method=0)=>execFileSync('python3',['-B','-c',`
import sys,io,zipfile
buffer=io.BytesIO()
with zipfile.ZipFile(buffer,'w',compression=int(sys.argv[1])) as archive:
 for name in sys.argv[2:]:
  archive.writestr(name,b'<fiction/>' if name.endswith('.xml') else bytes([0xff,0x00]))
sys.stdout.buffer.write(buffer.getvalue())
`,String(method),...names]);
const archive=bytes=>Object.assign(new Blob([bytes]),{name:'mixed.zip'});
const patient='Patient/Invented',issuer='Example provider';
function pack(value){
  return {format:'lhv-intake-1',issuer,patient,notes:[],encounters:[],warnings:[],results:[
    {row:{patient,source:'Synthetic',test:'Alpha',date:'2025-01-02',unit:'u',value},meta:{id:'measurement',lab:true}}]};
}
let inspections=0,conversions=0,active=true,stop=false,wrong=false,manual=true,conflicting=false;
const sources=new WeakMap();
const Xdm={async inspect(items,{current}){
  inspections++;
  assert(current());
  const documents=items.filter(i=>/\.(xml|cda)$/i.test(i.path));
  for(const i of documents)assert.equal(new TextDecoder().decode(await i.read()),payload);
  return {documents,counts:[],omissions:[],statuses:items.map(i=>({path:i.path,status:'Example'}))};
}};
const Cda={async prepareSource(inventory,data,{current,profile}){
  assert(current());
  assert(Array.isArray(data.rows));
  if(profile)assert.equal(profile.name,'Fiction');
  if(conflicting)throw Error('Conflicting patient identifiers.');
  const source=Object.freeze({name:'Invented Name',birthDate:'2001-01-01',organization:manual?'':'Example hospital',
    issuer:manual?'':issuer,matched:false,documents:inventory.documents.length,warnings:['Synthetic source notice']});
  sources.set(inventory,source);
  return source;
},async convert(inventory,options){
  assert.equal(options.source,sources.get(inventory));
  conversions++;
  assert.equal(options.issuer,issuer);
  if(options.profile)assert.equal(options.profile.name,'Fiction');
  options.progress(1,2);
  if(stop)active=false;
  assert.equal(options.cancelled(),stop);
  // Discovery may add omissions only after document processing.
  if(inventory.statuses.length>inventory.documents.length){
    inventory.omissions.push('Other files');
    inventory.counts.push(['Other files',inventory.statuses.length-inventory.documents.length]);
  }
  const second=pack('8');
  if(wrong)second.patient='Patient/Other';
  return {...pack('5'),_evidence:{format:'CDA',documents:inventory.documents.length,rounds:[second]}};
}};
const {Review,Vault}=vm.runInNewContext(source+';({Review:PackageReview,Vault})',{
  Xdm,Cda,crypto,TextDecoder,TextEncoder,DecompressionStream:globalThis.DecompressionStream,
  setTimeout,atob,btoa,HTMLFormElement:class {}
});
function setup(withProfile=true){
  const controls=[],submit={},reports=[],accepted=[],views=[];
  const el=(tag,props,...children)=>({tag,...props,children,firstElementChild:{},focus(){},
    addEventListener(type,fn){this[type]=fn;},append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;},querySelector(){return submit;}});
  const x={el,data:{rows:[],notes:[],history:[]},profile:withProfile?{name:'Fiction',aliasOnly:true}:null,helping:true,
    div:(cls,...args)=>el('div',{class:cls},...args),field:(name,c)=>el('field',{},name,c),
    check:(name,c)=>el('label',{},name,c),line:s=>el('p',{},s),input:(type,opts)=>{
      const field=el(type,{value:'',validity:{},...opts});controls.push(field);return field;
    },form:(caption,run,...items)=>el('form',{run,caption},...items),
    count:(n,label)=>n+' '+label+(n===1?'':'s'),join:parts=>parts.filter(Boolean).join(' · '),
    button:(name,action)=>el('button',{onclick:action},name),
    modal:(title,action)=>views.push({title,action}),accept:(...args)=>accepted.push(args),
    checkAlias(){},validateSize(){},report(plan){reports.push(plan);}};
  const form=Review.inputForm(x);
  const [file,files,folder]=controls.filter(c=>c.tag==='file');
  const allow=controls.find(c=>c.tag==='checkbox'),system=controls.find(c=>c.tag==='text');
  assert(files['data-cda-files']&&folder.webkitdirectory);
  const run=()=>form.run(()=>active);
  const choose=async(control,...values)=>{control.files=values;control.change();return run();};
  const label=()=>{system.value=issuer;return run();};
  return {file,files,folder,run,choose,label,allow,system,reports,context:x,controls,accepted,views};
}
function nodes(root) {
  return [root,...(root?.children||[]).flat(Infinity).flatMap(n=>nodes(n))];
}
function checkReview(t,show) {
  assert.equal(typeof show,'function');
  show();
  const {title,action}=t.views.at(-1);
  assert.equal(title,'Are these the right records?');
  assert.equal(action.caption,'Yes, add these records');
  const all=nodes(action);
  assert(all.includes('Synthetic source notice'));
  const checkbox=all.find(n=>n?.tag==='checkbox' && n.required);
  assert(!checkbox.checked);
  assert.throws(()=>action.run(),/Confirm/);
  assert.equal(t.accepted.length,0);
  checkbox.checked=true;
  return {all,action};
}
async function medicationConflicts(){
  const blank=()=>({rows:[],notes:[],history:[]});
  const med=(dose,provider=issuer)=>({
    format:'lhv-intake-1',patient,issuer:provider,results:[],encounters:[],warnings:[],
    notes:[{id:'fiction-med',revision:'rev'+dose,kind:'Medication statement',source:'CDA/Medication/fiction-med',
      date:'2025-01-02',topic:'Example',text:'Dose · '+dose+' mg',status:'active'}]
  });
  const check=data=>{
    assert.equal(data.notes.length,1);
    assert.equal(data.notes[0].status,'unresolved');
    assert(!data.notes[0].text.includes('mg'));
    assert.equal(data.ledger.priorNotes.length,2);
    assert.equal(data.ledger.priorNotes.map(e=>e.note.text).sort().join('/'),'Dose · 4 mg/Dose · 5 mg');
  };
  const first=await Review.prepare(blank(),[med(4)]);
  const updated=await Review.prepare(first.next,[med(5)]);
  check(updated.next);assert.equal(updated.stats.held,1);
  assert.equal(first.next.notes[0].status,'active');
  check((await Review.prepare(blank(),[med(5),med(4)])).next);
  const password=crypto.randomUUID();
  const saved=await Vault.open(await Vault.seal(updated.next,password),password);
  check(saved);
  const replay=await Review.prepare(saved,[med(4),med(5)]);
  check(replay.next);assert.equal(replay.stats.held,1);
  const other='Example second source';
  const combined=await Review.prepare(blank(),[med(4),med(6,other),med(5)]);
  assert.equal(combined.next.notes.filter(n=>n.status==='unresolved').length,1);
  assert.equal(combined.next.notes.find(n=>n.status==='active').text,'Dose · 6 mg');
  assert.equal(combined.next.ledger.priorNotes.length,2);
  const x=setup();
  const base={...med(4),_evidence:{format:'CDA',documents:2,rounds:[med(5)]}};
  await Review.stage(x.context,base);
  check(x.reports[0].next);assert.equal(x.reports[0].stats.files,2);
}
async function test(){
  await medicationConflicts();
  const current=()=>true, noop=()=>{};
  const batch=async files=>Review.documentItems(await Review.expandFiles(files,current,'inventory'),current,noop);
  const names=['fold/one.xml','fold/image.pdf'];
  for(const method of [0,8]){
    if(method)try{new DecompressionStream('deflate-raw');}catch{continue;}
    const a=archive(zip(names,method)),b=archive(zip(names,method));
    const items=await batch([a,b]);
    assert.equal(items[0].path,names[0]);
    assert.notEqual(items[0].group,items[2].group);
    assert.equal(new TextDecoder().decode(await items[0].read()),payload);
    await assert.rejects(items[1].read(),/unavailable/);
  }
  const bad=zip(['excluded.pdf','one.xml']);bad[30+'excluded.pdf'.length]^=1;
  await assert.rejects(batch([archive(bad)]),/checksum/);
  await assert.rejects(batch([xml('x.xml','../x.xml')]),/Unsafe/);
  await assert.rejects(batch([xml('a.xml'),xml('A.XML')]),/same path/);
  await assert.rejects(Review.documentItems([{name:'a.xml',size:32*1024*1024+1}],current,noop),/32 MiB/);
  const many=Array.from({length:17},(_,i)=>({name:i+'.xml',size:32*1024*1024}));
  await assert.rejects(Review.documentItems(many,current,noop),/512 MiB/);
  const t=setup();
  const ask=await t.choose(t.file,xml());
  assert.equal(typeof ask,'function');
  ask();
  await assert.rejects(t.run(),/hospital or clinic/);
  assert.equal(inspections,1);
  const review=checkReview(t,await t.label());
  assert.equal(t.reports[0].stats.files,1);
  assert.equal(t.reports[0].stats.held,1);
  assert.equal(t.reports[0].fileMap.get(issuer).length,1);
  assert(!review.all.includes('Use details from these records'));
  review.action.run()();
  assert.equal(t.accepted[0][3],undefined);
  assert.equal(t.context.profile.name,'Fiction');

  // A clear source goes to a single confirmation with real omission counts.
  manual=false;
  const u=setup(false);
  const zipped=checkReview(u,await u.choose(u.files,archive(zip(names))));
  assert.equal(u.reports[0].omissions.join(''),'Other files · 1');
  assert(zipped.all.some(n=>typeof n==='string' && n.includes('1 PDF')));
  assert(zipped.all.includes('Example hospital'));
  const use=zipped.all.find(n=>n?.tag==='button'&&n.children.includes('Use details from these records'));
  const label=zipped.all.find(n=>n?.tag==='text'),date=zipped.all.find(n=>n?.tag==='date');
  assert.equal(label.value,'');
  assert.equal(date.value,'');
  use.onclick();
  assert.equal(label.value,'Invented Name');
  assert.equal(date.value,'2001-01-01');
  date.value='2001-01-02';
  assert.throws(()=>zipped.action.run(),/birth dates differ/);
  use.onclick();
  label.value='Alias';
  zipped.action.run()();
  assert.deepEqual({...u.accepted[0][3]},{name:'Alias',birthDate:'2001-01-01',helping:true,aliasOnly:true});
  assert.equal(conversions,2);

  const clear=setup(false);
  const untouched={name:'scan.pdf',webkitRelativePath:'Export/scan.pdf',size:5,
    slice(){throw Error('Excluded files must stay unread');}};
  const first=await clear.choose(clear.folder,xml('b.xml','Export/IHE_XDM/b.xml'),untouched,xml('a.xml','Export/IHE_XDM/a.xml'));
  const shown=checkReview(clear,first);
  assert.equal(clear.reports[0].stats.files,2);
  const namesShown=shown.all.filter(n=>typeof n==='string' && n.startsWith('Export/'));
  assert.deepEqual(namesShown,['Export/IHE_XDM/a.xml','Export/IHE_XDM/b.xml','Export/scan.pdf']);
  shown.action.run()();
  assert.equal(clear.accepted[0][3],undefined);

  // A broad folder is gated on paths alone and that approval cannot transfer.
  const broad=setup();
  const before=inspections;
  const untrusted={name:'x.xml',webkitRelativePath:'Downloads/x.xml',size:8,
    slice(){throw Error('No read before approval');}};
  assert.equal(await broad.choose(broad.folder,untrusted),undefined);
  await assert.rejects(broad.run(),/Check the folder/);
  assert.equal(inspections,before);
  broad.allow.checked=true;
  await broad.choose(broad.folder,xml('b.xml','Root/b.xml'));
  assert.equal(broad.allow.checked,false);
  broad.allow.checked=true;
  assert.equal(typeof await broad.run(),'function');
  await assert.rejects(broad.choose(broad.folder,xml('x.xml','Root/A/IHE_XDM/x.xml'),
    xml('y.xml','Root/B/IHE_XDM/y.xml')),/several exports/);

  const v=setup();
  manual=true;
  await v.choose(v.file,xml());
  v.file.files=[xml('changed.xml')];
  await assert.rejects(v.label(),/selection changed/);
  manual=false;conflicting=true;
  const count=conversions;
  await assert.rejects(v.choose(v.files,xml('one.cda')),/Conflicting patient/);
  assert.equal(count,conversions);
  conflicting=false;wrong=true;
  await assert.rejects(v.choose(v.file,xml('one.cda')),/identities/);
  wrong=false;stop=true;
  assert.equal(await v.choose(v.file,archive(zip(['one.xml']))),undefined);
  assert.equal(v.reports.length,0);
  console.log('PASS CDA picker, folder scope, ZIP integrity, source fallback, single review, profile opt-in, conflicts and cancellation');
}
test().catch(err=>{console.error(err);process.exitCode=1;});
