// SPDX-License-Identifier: 0BSD
// Test the real result review and commit with invented data and a test-only view into the current record.
// Run from the source directory with jsdom on NODE_PATH.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {JSDOM, VirtualConsole} = require('jsdom');
const {webcrypto} = require('node:crypto');
const html = execFileSync('python3',['-B','-c','import sys;sys.path.insert(0,"scripts");import build;sys.stdout.buffer.write(build.render())'],{encoding:'utf8',maxBuffer:20e6});
const instrument = `
  window.testReview = {Intake,Ledger,Vault,start,
    get data() {return data;},
    get picked() {return picked;},
    check(rows) {const entries = data.ledger ? Ledger.stage(data,rows) : Intake.stage(data.rows,rows); review(entries, dismiss);},
  };
  const actions = {`;
const log = new VirtualConsole(), errors = [], requests = [];
log.on('jsdomError',e=>errors.push(e));
// Instrument the action table independently of the first action's name.
const marker = '\n  const actions = {\n';
assert.equal(html.split(marker).length,2,'Expected one viewer action table');
const dom = new JSDOM(html.replace(marker, instrument+'\n'), {url:require('node:url').pathToFileURL('review.html').href,runScripts:'dangerously', virtualConsole:log, pretendToBeVisual:true, beforeParse(w) {
  const denied=()=>{requests.push('network');throw Error('Network disabled')};
  for(const key of ['XMLHttpRequest','WebSocket','EventSource','fetch']) w[key]=denied;
  w.navigator.sendBeacon=denied;
  Object.defineProperty(w,'crypto',{value:webcrypto});
  Object.assign(w,{TextEncoder, TextDecoder,Blob,innerWidth:375,scrollBy:()=>{},scrollTo:()=>{}});
  w.Element.prototype.scrollIntoView=()=>{};
  w.ResizeObserver=class { observe(){} disconnect(){} };
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
}});
const {document:d,testReview:app} = dom.window;
assert.deepEqual(errors,[]);
const {Intake, Ledger, Vault} = app;
const patient='Invented-A', date='2021-10-02';
const row = extra => Intake.row({patient,date,source:'Fictional Lab',test:'Sample number',time:'10:15',value:'2.0',unit:'u',...extra});
const simple = (...rows) => ({patient,rows,history:[],notes:[]});
const visit = {date,kind:'Visit',id:'visit1',revision:'n1',text:'A fictional encounter'};
const old = row(), correction = row({status:'corrected',value:'2.5',flag:'H'});
const linked = { ...simple(old),notes:[visit],links:[{key:Ledger.key({},old),visitId:visit.id,lab:true}] };
const q = css => d.querySelector('#dialog '+css);
const all = css => Array.from(d.querySelectorAll('#dialog '+css));
const decision = () => q('select[aria-label^="Decision for"]');
const visitControl = () => q('select[aria-label^="Visit link for"]');
const warning = () => q('.panel input[type=checkbox]');
const json = o => JSON.parse(JSON.stringify(o));
function choose(el, v) { assert(el); el.value=v; assert.equal(el.value,v); el.dispatchEvent(new dom.window.Event('change',{bubbles:true})); }
function click(name) {const b=all('button').find(x=>x.textContent.trim()===name);assert(b && !b.disabled,name);b.click();}
async function apply(expected='changed') {
  const person=q('input[type=checkbox][required]');
  if (!person.checked) person.click();
  click('Apply reviewed results');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(errors,[]);
  const dialog=d.querySelector('#dialog');
  if(expected==='blocked') {
    assert(dialog.open && q('[role=alert]:not([hidden])'));
    return;
  }
  if(expected==='unchanged') {
    assert(!dialog.open);
    assert.match(d.querySelector('#toast').textContent,/No changes applied/);
    return;
  }
  assert(dialog.open);
  assert.equal(q('h2')?.textContent,'Protect your record');
  const summary=q('form .notice').textContent;
  click('Cancel');
  assert(!dialog.open);
  assert(d.querySelector('#record-actions').textContent.includes('Unsaved changes'));
  return summary;
}
async function run() {
  app.start(Vault.record(linked),false);
  app.picked.add(app.data.rows[0]);
  const before = json(app.data);
  app.check([correction]);
  await apply('blocked');
  choose(decision(),'replace');
  assert.equal(visitControl().value,'');
  await apply('blocked');
  assert.deepEqual(json(app.data),before);
  assert.equal(app.picked.size,1);
  choose(visitControl(),'keep');
  const kept=await apply();
  assert.equal(app.data.rows[0]._visit,'visit1');
  assert.equal(app.data.rows[0]._lab,true);
  assert.equal(app.data.rows[0].flag,'H');
  assert.equal(app.picked.size,0);
  assert.equal(d.querySelector('#visit-count').textContent,'0');
  assert.equal(app.data.history[0].value,'2.0');
  assert.match(kept,/1 visit link kept/);
  assert.match(kept,/1 removed from visit summary/);
  const pw=webcrypto.randomUUID();
  app.start(await Vault.open(await Vault.seal(app.data,pw),pw),false);
  assert.equal(app.data.rows[0]._visit,'visit1');
  assert.equal(app.data.rows[0]._lab,true);
  app.check([old]);
  assert.match(q('.panel').textContent,/Previously replaced result/);
  choose(decision(),'replace');
  choose(visitControl(),'remove');
  assert.equal(warning().checked,false);
  await apply('blocked');
  assert.equal(app.data.rows[0].value,'2.5');
  warning().click();
  choose(decision(),'keep');
  choose(decision(),'replace');
  assert.equal(warning().checked,false);
  assert.equal(visitControl().value,'');
  choose(decision(),'keep');
  await apply('unchanged');
  assert.equal(app.data.rows[0].value,'2.5');
  assert.equal(app.data.history.length,1);
  app.check([row({value:'8'})]);
  assert.match(q('.panel').textContent,/Could undo a correction/);
  choose(decision(),'replace');
  choose(visitControl(),'remove');
  warning().click();
  assert.match(await apply(),/1 visit link removed/);
  assert.equal(app.data.links.length,0);
  assert.equal(app.data.history.length,2);
  assert.equal(app.data.rows[0]._visit,'');
  assert.equal(app.data.rows[0]._lab,false);
  console.log('Linked replacement, stale summary, encrypted reopen, replay and correction reversal passed.');
  app.start(Vault.record(simple(old)),false);
  const near = row({time:'10:16'}), separate=row({time:'14:00'});
  app.check([near,old,separate]);
  await apply('blocked');
  assert.equal(app.data.rows.length,1);
  assert.match(q('.panel').textContent,/Possible duplicate/);
  assert.equal(all('select').length,1);
  choose(decision(),'skip');
  assert.match(await apply(),/1 added · 0 replaced · 2 skipped/);
  assert.deepEqual(Array.from(app.data.rows,r=>r.time),['10:15','14:00']);
  app.check([near]);
  choose(decision(),'add');
  await apply();
  assert.deepEqual(Array.from(app.data.rows,r=>r.time),['10:15','14:00','10:16']);
  app.check([old]);
  assert.equal(q('form'), null);
  click('Done');
  app.start(Vault.record(simple()),false);
  app.check([old,near]);
  const pair = all('select');
  assert.equal(pair.length,2);
  choose(pair[0],'skip'); choose(pair[1],'add');
  await apply();
  assert.deepEqual(Array.from(app.data.rows,r=>r.time),['10:16']);
  console.log('Possible duplicate, distinct draw, exact repeat and batch review passed.');
  const seed=Vault.record(simple(old));
  const repair=Vault.repair(seed,seed.rows[0],row({time:'11:10',status:'corrected'}));
  app.start(Vault.record(repair),false);
  app.check([old,separate]);
  assert.match(q('.panel').textContent,/Previously replaced result/);
  assert.match(q('.panel').textContent,/Current result after correction/);
  assert.match(q('.panel').textContent,/11:10/);
  choose(decision(),'add');
  await apply('blocked');
  choose(decision(),'skip');
  await apply();
  assert.deepEqual(json(app.data.repairs),json(repair.repairs));
  const reopened=await Vault.open(await Vault.seal(app.data,pw),pw);
  assert.deepEqual(json(reopened.repairs),json(repair.repairs));
  const source=Ledger.apply(simple(),{format:'lhv-intake-1',issuer:'Fictional source',patient,notes:[],encounters:[],warnings:[],results:[{row:old,meta:{id:'Observation/one',lab:true}}]});
  app.start(Vault.record(source),false);
  app.check([correction,separate]);
  assert(!decision().querySelector('option[value=replace]'));
  choose(decision(),'keep');
  await apply();
  assert.equal(app.data.rows[0].value,'2.0');
  assert.equal(app.data.rows.length,2);
  console.log('History after identity repair and protected package evidence passed.');
  const batch=Array.from({length:12},(_,i)=>row({test:'Fictional test '+i}));
  app.start(Vault.record(simple(...batch)),false);
  app.check(batch.map(r=>({...r,value:'20'})));
  for(const sel of all('select')) choose(sel,'replace');
  await apply('blocked');
  assert.equal(all('select').length,2);
  assert.equal(app.data.history.length,0);
  for(const sel of all('select')) choose(sel,'keep');
  click('Previous');
  assert(all('select').every(s=>s.value==='replace'));
  assert.match(await apply(),/0 added · 10 replaced · 2 skipped/);
  assert.equal(app.data.history.length,10);
  assert.deepEqual(Array.from(app.data.rows,r=>r.value),[...Array(10).fill('20'),'2.0','2.0']);
  assert.deepEqual(errors,[]);
  console.log('Multi-page review, incomplete decisions and atomic commit passed.');
  const linkedWithoutLab = {...linked, links:linked.links.map(l=>({...l,lab:false}))};
  app.start(Vault.record(linkedWithoutLab),false);
  // The manual review still protects the original visit and lab designation.
  app.check([row({status:'corrected',value:'2.5',note:'<img src=x>'})]);
  assert.equal(q('img'),null);
  assert.match(q('.panel').textContent,/No lab designation/);
  assert.match(q('.panel').textContent,/A fictional encounter/);
  choose(decision(),'replace');
  choose(visitControl(),'keep');
  await apply();
  assert.equal(app.data.rows[0]._visit,'visit1');
  assert.equal(app.data.rows[0]._lab,false);
  assert.equal(app.data.rows[0].note,'<img src=x>');
  app.check([old]);
  assert.match(q('.panel').textContent,/Previously replaced result/);
  choose(decision(),'keep');
  await apply('unchanged');
  assert.equal(app.data.rows[0].value,'2.5');
  console.log('Manual correction, inert strings, replay and retained non-lab link passed.');

  // File uploads use one identity confirmation. Ambiguous or conflicting
  // entries never prompt the family to choose a value or change a link.
  const dialog=d.querySelector('#dialog');
  const openFlat=async (kind,text,counts)=>{
    const before=json(app.data);
    Array.from(d.querySelectorAll('#dashboard button')).find(b=>b.textContent.trim()==='Add data').click();
    const methods=all('details').find(el=>el.querySelector('summary')?.textContent==='More ways to add data');
    assert(methods && !methods.open);
    methods.querySelector('summary').click();
    click(kind);
    assert.equal(q('.tabs [aria-current=true]').textContent,kind);
    if(kind==='FHIR') choose(q('select[aria-label="FHIR import type"]'),'basic');
    const file=q('input[type=file]');
    Object.defineProperty(file,'files',{value:[new Blob([text])]});
    file.required=false;
    click('Review file');
    for(let i=0;i<100 && q('h2')?.textContent!=='Confirm results file';i++)
      await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(q('h2')?.textContent,'Confirm results file',q('[role=alert]')?.textContent);
    assert(dialog.textContent.includes(counts),dialog.textContent);
    assert.equal(q('select'),null);
    assert.equal(q('img'),null);
    assert.deepEqual(json(app.data),before);
    if(counts.startsWith('0 new')){
      assert.equal(q('form'),null);
      assert.equal(q('input'),null);
      click('Done');
      assert(!dialog.open);
      assert.deepEqual(json(app.data),before);
      return;
    }
    assert.equal(all('input').length,1);
    const confirm=q('input[type=checkbox][required]');
    assert(confirm && !confirm.checked);
    click('Import results');
    assert(dialog.open && !q('form').checkValidity());
    assert.deepEqual(json(app.data),before);
    confirm.click();
    click('Import results');
    await new Promise(resolve=>setImmediate(resolve));
    assert(dialog.open);
    assert.equal(q('h2')?.textContent,'Protect your record',q('[role=alert]')?.textContent);
    click('Cancel');
    assert(!dialog.open);
    assert(d.querySelector('#record-actions').textContent.includes('Unsaved changes'));
    assert.deepEqual(errors,[]);
  };
  const csv='patient,date,time,test,value,unit,source,status,note\n';
  const priorRow='Invented-A,2021-10-02,10:15,Sample number,2.0,u,Fictional Lab,final,';
  const current=json(app.data);
  await openFlat('CSV',csv+priorRow,'0 new · 0 unchanged · 1 skipped');
  const more='Invented-A,2021-10-02,14:00,Sample number,3.0,u,Fictional Lab,final,<img src=x>';
  await openFlat('CSV',csv+[priorRow,more].join('\n'),'1 new · 0 unchanged · 1 skipped');
  assert.equal(app.data.rows.length,2);
  assert.deepEqual(json(app.data.rows[0]),current.rows[0]);
  assert.deepEqual(json(app.data.history),current.history);
  assert.deepEqual(json(app.data.links),current.links);
  assert.equal(app.data.rows[0]._visit,'visit1');
  assert.equal(app.data.rows[0]._lab,false);
  assert.equal(app.data.rows[1].note,'<img src=x>');
  assert(!d.querySelector('#dashboard img'));
  await openFlat('CSV',csv+more,'0 new · 1 unchanged · 0 skipped');
  await openFlat('CSV',csv+more.replace('14:00','14:01'),'0 new · 0 unchanged · 1 skipped');
  const reference='Patient/Synthetic';
  app.start(Vault.record({...simple(row({patient:reference})),patient:reference}),false);
  const observation={resourceType:'Observation',status:'final',subject:{reference},
    code:{text:'Another test'},effectiveDateTime:'2021-10-03',valueQuantity:{value:12,unit:'u'}};
  await openFlat('FHIR',JSON.stringify(observation),'1 new · 0 unchanged · 0 skipped');
  assert.equal(app.data.rows.length,2);
  assert.equal(app.data.rows[1].value,'12');
  await openFlat('FHIR',JSON.stringify(observation),'0 new · 1 unchanged · 0 skipped');
  await openFlat('FHIR',JSON.stringify({...observation,status:'corrected',valueQuantity:{value:19,unit:'u'}}),
    '0 new · 0 unchanged · 1 skipped');
  assert.equal(app.data.rows[1].value,'12');
  assert.equal(app.data.history.length,0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  console.log('CSV and basic FHIR confirmation, mixed replay, near matches, protected links and inert input passed.');
}
run().catch(e=>{console.error(e); process.exitCode=1;}).finally(()=>dom.window.close());
