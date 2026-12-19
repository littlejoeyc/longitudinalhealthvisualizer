// SPDX-License-Identifier: 0BSD
// Synthetic offline check from project root. No files are downloaded.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const {execFileSync} = require('node:child_process'), web = require('node:crypto').webcrypto;
const {JSDOM, VirtualConsole, ResourceLoader} = require('jsdom');
const html = execFileSync('python3', ['-B','-c','import sys;sys.path.insert(0,"scripts");import build;sys.stdout.buffer.write(build.render())'],
  {encoding:'utf8',maxBuffer:6000000});
const code = ['import','catalog','dimensions','vault','ledger'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;\n');
const {Intake, Vault, Ledger, Dimensions} = vm.runInNewContext(code+'\n;({Intake,Vault,Ledger,Dimensions})',
  {crypto:web,TextEncoder,TextDecoder,atob,btoa},{codeGeneration:{strings:false,wasm:false}});
const errors=[], requests=[], downloads=[], blobs=new Map();
const log=new VirtualConsole();
log.on('jsdomError',e=>errors.push(e.detail?.stack||e.message));
log.on('error',e=>errors.push(String(e)));
const loader=new class extends ResourceLoader { fetch(){requests.push('resource');return null;} };
const dom=new JSDOM(html,{url:require('node:url').pathToFileURL('invented.html').href,virtualConsole:log,runScripts:'dangerously',resources:loader,
  pretendToBeVisual:true,beforeParse(w) {
    const denied=()=>{requests.push('network');throw Error('Offline check.');};
    for(const key of ['XMLHttpRequest','WebSocket','EventSource','fetch']) w[key]=denied;
    w.navigator.sendBeacon=denied;
    Object.defineProperty(w,'crypto',{value:web});
    Object.assign(w,{TextEncoder,TextDecoder,Blob,innerWidth:360,scrollBy:()=>{},scrollTo:()=>{}});
    w.Element.prototype.scrollIntoView=()=>{};
    w.ResizeObserver=class { observe(){} disconnect(){} };
    w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
    w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
    w.URL.createObjectURL=blob=>{let id='blob:'+web.randomUUID();blobs.set(id,blob);return id};
    w.URL.revokeObjectURL=key=>blobs.delete(key);
    w.HTMLAnchorElement.prototype.click=function(){assert(blobs.has(this.href));downloads.push(blobs.get(this.href))};
  }});
const d=dom.window.document, dialog=d.querySelector('dialog'), dashboard=d.querySelector('#dashboard');
const one = (s,scope=dialog)=>{let n=scope.querySelector(s);assert(n,s);return n;};
const all=(s,scope=dialog)=>[...scope.querySelectorAll(s)];
const btn=(label,scope=dialog)=>all('button',scope).find(b=>(b.getAttribute('aria-label')||b.textContent).trim()===label);
const click=(label,scope=dialog)=>{const b=btn(label,scope);assert(b,label);assert(!b.disabled,label);b.click(); assert.equal(errors.length,0,errors[0])};
const alert=()=>dialog.querySelector('[role=alert]:not([hidden])')?.textContent;
const until=async condition=>{
  for (let i=0;i<500;i++) {
    assert.equal(errors.length,0,errors[0]);
    if (condition()) return;
    assert.equal(alert(),undefined);
    await new Promise(done=>setTimeout(done,10));
  }
  throw Error('Timed out during '+dialog.textContent.slice(0,180));
};
const tab=name=>click(name,one('nav',dashboard));
const field=label=>one('input,textarea,select',all('label.field').find(l=>l.firstChild.textContent===label)||assert.fail(label));
const set=(label,value)=>field(label).value=value;
const key=web.randomUUID();
const open=async text=>{
  click('Open encrypted file',d);
  const file=one('input[type=file]');
  Object.defineProperty(file,'files',{value:[new Blob([text])]});
  file.required=false;
  one('input[type=password]').value=key;
  click('Unlock');
  await until(()=>!dialog.open);
};
const save=async()=>{
  click('Save encrypted file',d);
  for(const p of all('input[type=password]')) p.value=key;
  const n=downloads.length;
  click('Download .lhv');
  await until(()=>downloads.length===n+1);
  click('File saved');
  return downloads.at(-1).text();
};
const lock=()=>{click('Lock',d);click('Lock and close')};
const review=async()=>{click('Review result');await until(()=>!!btn('Apply correction'))};
const apply=async(decision)=>{
  const confirms=all('input[type=checkbox][required]');
  assert(confirms.length>0);
  click('Apply correction');
  assert(dialog.open);
  for(const c of confirms) c.click();
  if (decision) {
    const menu=field('Documented visit link');
    assert(menu.required);assert.equal(menu.value,'');
    click('Apply correction');assert(dialog.open);
    menu.value=decision;
  }
  click('Apply correction');await until(()=>!dialog.open);
  assert.match(one('#toast',d).textContent,/One result corrected/);
};
const clone=obj=>JSON.parse(JSON.stringify(obj));
async function run() {
  const patient='Patient/Fictional-A';
  const date='2025-01-07', other='2025-01-08';
  const original=Intake.row({patient,date,time:'07:15',test:'Example',source:'Station',specimen:'Sample',panel:'Set',
    code:'example',value:'<0.100',unit:'units',flag:'L',low:'1',high:'2',note:'First\r\nsecond line'});
  const second=Intake.row({...original,date:other,value:'1.2'});
  const previous=Intake.row({...original,value:'0.3'});
  const focus={question:'What changed?',start:'2025-01-01',end:'2025-01-31',keys:[Dimensions.key(original)]};
  const visit={id:'v',revision:'v1',kind:'Visit',date,text:'Example visit'};
  const data={patient,rows:[original,second],notes:[visit],history:[previous],focus};
  data.links=data.rows.map(r=>({key:Ledger.key(data,r),visitId:'v',lab:true}));
  await open(await Vault.seal(data,key));
  tab('Results');
  for (const select of all('tbody input.visit-check',dashboard)) select.click();
  assert.equal(one('#visit-count',d).textContent,'2');
  click(date,dashboard); click('Correct result');
  assert(field('Record alias *').readOnly);
  for(const label of ['Source or lab *','Collection date *','Time (24-hour clock)','Test name *','Specimen','Panel','Code'])
    assert(!field(label).readOnly,label);
  assert.equal(field('Result status *').value,'final');
  set('Collection date *',other);
  click('Review result'); await until(()=>!!alert());
  assert.match(alert(),/already has these collection details/);
  set('Collection date *','2025-02-13');
  await review();
  assert.match(dialog.textContent,/Current visit link/);
  assert.match(dialog.textContent,/Example visit/);
  assert.match(dialog.textContent,/Select the corrected result/);
  assert.match(dialog.textContent,/outside the dates saved/);
  assert.equal(all('tbody tr').length,1);
  click('Back to entry');
  assert.equal(field('Collection date *').value,'2025-02-13');
  await review();click('Cancel');
  assert.equal(one('#visit-count',d).textContent,'2');
  click(date,dashboard);click('Correct result');
  set('Collection date *','2025-02-13');
  await review();await apply("remove");
  assert.equal(one('#visit-count',d).textContent,'1');
  tab('Results');assert.equal(all('tbody tr',dashboard).length,2);
  assert(!btn(date,dashboard));assert(btn('2025-02-13',dashboard));
  tab('History');assert.equal(all('button',dashboard).filter(b=>b.textContent==='View prior result').length,2);
  click('View corrected collection · 2025-02-13 07:15',dashboard);
  assert(btn('Link to a visit'));assert(!btn('Change visit link'));
  click('Done');
  const text=await save();const saved=await Vault.open(text,key);
  assert.deepEqual(clone(saved.rows[0]),{...clone(original),date:'2025-02-13'});
  assert.deepEqual(clone(saved.rows[1]),clone(second));
  assert.deepEqual(clone(saved.history),clone([previous,original]));
  assert.deepEqual(clone(saved.focus),clone(focus));
  assert.deepEqual(clone(saved.links),clone([data.links[1]]));
  assert.equal(saved.repairs.length,2);
  lock();await open(text);tab('History');click('View corrected collection · 2025-02-13 07:15',dashboard);
  click('Correct result');
  set('Collection date *',date);
  await review();
  assert.match(dialog.textContent,/earlier version/);
  assert.equal(all('input[type=checkbox][required]').length,2);
  await apply();tab('Results');
  click(date,dashboard);click('Correct result');
  set('Test name *','Sample X');set('Time (24-hour clock)','08:00:00Z');set('Source or lab *','New station');
  set('Code','new');set('Panel','Set II');set('Specimen','A');
  await review();assert.equal(all('tbody tr').length,6);await apply();
  const updated=await Vault.open(await save(),key);
  assert.equal(updated.rows.length,2);assert.equal(updated.history.length,4);
  assert.equal(updated.repairs.length,4);
  assert(updated.repairs.every(e=>e.key===Ledger.key(updated,updated.rows[0])));
  lock();
  const missing=Intake.row({...original,status:'missing',value:'',unit:'',low:'',high:'',flag:''});
  const legacy={patient,rows:[missing],history:[],notes:[],focus:{...focus,keys:[Dimensions.key(missing)]}};
  const pkg={format:'lhv-intake-1',issuer:'Fictional package',patient,results:[{
    row:{...second,test:'Package test'},meta:{id:'Observation/1',lab:true}}],notes:[],encounters:[],warnings:[]};
  legacy.notes=[visit];legacy.links=[{key:Ledger.key(legacy,missing),visitId:'v',lab:false}];
  const mixed=Ledger.apply(legacy,pkg);
  await open(await Vault.seal(mixed,key));tab('Results');
  click(other,dashboard);assert(!btn('Correct result'));click('Done');
  click(date,dashboard);click('Correct result');
  assert.equal(field('Result status *').value,'missing');assert(field('Result *').disabled);
  set('Test name *','Recovered test');await review();
  assert.match(dialog.textContent,/will leave My focus/);
  await apply('keep');
  const m=await Vault.open(await save(),key);
  assert.deepEqual(clone(m.links),[{key:Ledger.key(m,m.rows[0]),visitId:'v',lab:false}]);
  assert.equal(m.rows[0].test,'Recovered test');assert.equal(m.rows[0].status,'missing');
  assert.equal(m.rows[0].value,'');assert.equal(m.rows[0].unit,'');
  assert.equal(m.focus.keys.length,0);assert.equal(m.focus.question,focus.question);
  assert.equal(Ledger.meta(m,m.rows[1]).id,'Observation/1');
  assert.deepEqual(clone(m.history),clone([missing]));
  lock();
  const restored=Intake.row({...original,date:other,time:'07:16'});
  const now=Intake.row({...original,date:'2025-01-22',status:'corrected'});
  const prior=Vault.repair({patient,rows:[restored,original],history:[],notes:[]},restored,now);
  prior.rows[1]=Intake.row({...original,date:other});
  await open(await Vault.seal(prior,key));tab('Results');
  click(now.date,dashboard);click('Correct result');
  set('Collection date *',other);set('Time (24-hour clock)','07:16');set('Result status *','final');
  await review();
  assert.match(dialog.textContent,/current report is marked corrected/);
  assert.match(dialog.textContent,/Check another current result/);
  assert.match(dialog.textContent,/Check an earlier version/);
  assert.equal(all('input[type=checkbox][required]').length,3);
  click('Cancel');
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  console.log('Passed offline correction UI, collision, back, cancel, status, CRLF note, mixed ledger, missing result, focus, links, selection, audit chain, save, lock and reopen.');
}
run().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>dom.window.close());
