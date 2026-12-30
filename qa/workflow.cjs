// SPDX-License-Identifier: 0BSD
// Optional DOM integration check. Use only a trusted source checkout and the
// public practice tables. Never execute a supplied HTML file or read a chart.
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict'), web = require('node:crypto').webcrypto;
const {JSDOM, VirtualConsole, ResourceLoader} = require('jsdom');
const root = fs.realpathSync(path.resolve(__dirname,'..'));
const parent = fs.realpathSync(os.tmpdir());
assert.ok(parent !== root && !parent.startsWith(root+path.sep), 'Use a temporary directory outside the checkout.');
assert.ok(fs.existsSync(path.join(root,'gallery','data')), 'Use the full checkout with the public gallery.');
let temp;

// Independent expectations for each authored exercise, shared by the public
// gallery, embedded examples and imported packages. Medication counts are
// active, unclear, inactive, historical and optional question buttons.
const examples={
  gut:{
    question:'How do my lab results compare with my symptom log?',
    results:3080,links:3080,notes:234,encounters:201,recentLabs:76,medications:[2,2,2,4,12],
    axes:['Hemoglobin','C-reactive protein'],pairs:74,
    visit:{start:'2025-04-14',end:'2025-04-16',test:'Sodium',source:'Hospital lab',
      unit:'mmol/L',values:[133,135,136,138],change:'+5'}
  },
  move:{
    question:'Can I get to radio club with my friends?',
    results:2129,links:2109,notes:145,encounters:109,recentLabs:36,medications:[3,2,2,3,10],
    axes:['Hemoglobin','Platelets'],pairs:8,
    visit:{start:'2023-01-23',end:'2023-01-26',test:'C-reactive protein',source:'Hospital lab',
      unit:'mg/L',values:[39.6,78.2,43.7,19.4],change:'-20.2'}
  },
  heart:{
    question:'What changed in my scans and exercise tests?',
    results:2341,links:2341,notes:185,encounters:120,recentLabs:0,medications:[1,1,2,6,4],
    axes:['Right ventricle size','Valve leakage'],pairs:4,
    visit:{start:'2025-04-21',end:'2025-04-24',test:'C-reactive protein',source:'Center B laboratory',
      unit:'mg/L',values:[79,103,58,27],change:'-52'}
  }
};
const amendment={date:'2022-09-21',time:'15:24',prior:'12.7',current:'11.7',unit:'g/dL',
  notice:'This field is unresolved in this copy.'};

function python(...args) {
  return execFileSync('python3',['-B',...args],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
}

function prep(id,prior=false) {
  const out=path.join(temp,id+(prior?'-prior':'')+'.json');
  python('scripts/prepare.py','--demo',id,...(prior?['--before-correction']:[]),'--out',out);
  return fs.readFileSync(out);
}
function screen(html,url,width) {
 const errors=[],requests=[],downloads=[],objects=new Map();
 const log=new VirtualConsole();log.on('jsdomError',e=>errors.push(e.detail?.stack||e.message));
 log.on('error',e=>errors.push('console '+e));
 const loader=new class extends ResourceLoader {
   fetch(){requests.push('resource');return null;}
 };
 // The build allows only local assets. Stub network APIs and browser features
 // that jsdom does not implement. Exercise the real inline script unchanged.
 const dom=new JSDOM(html,{url,virtualConsole:log,runScripts:'dangerously',resources:loader,
   pretendToBeVisual:true,beforeParse(w) {
    const denied=function(){requests.push('network');throw Error('No network in DOM check.');};
    for(const key of ['XMLHttpRequest','WebSocket','EventSource','fetch']) w[key]=denied;
    w.navigator.sendBeacon=denied;
    Object.defineProperty(w,'crypto',{value:web});
    Object.assign(w,{TextEncoder, TextDecoder,Blob,innerWidth:width,scrollBy:()=>{},scrollTo:()=>{}});
    w.Element.prototype.scrollIntoView=()=>{};
    w.ResizeObserver=class { observe(){} disconnect(){} };
    w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
    w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
    w.URL.createObjectURL=blob=>{let id='blob:'+web.randomUUID();objects.set(id,blob);return id};
    w.URL.revokeObjectURL=key=>objects.delete(key);
    w.HTMLAnchorElement.prototype.click=function(){assert(this.download && objects.has(this.href));downloads.push({name:this.download,blob:objects.get(this.href)})};
   }});
 const {document:d}=dom.window, event=t=>new dom.window.Event(t,{bubbles:true});
 const dialog=d.querySelector('#dialog'),dash=d.querySelector('#dashboard');
 const one=(css,scope=d)=>{let el=scope.querySelector(css);assert.ok(el,css);return el};
 const btn=(name,scope=d)=>{let el=Array.from(scope.querySelectorAll('button')).find(n=>(n.getAttribute('aria-label')||n.textContent).trim()===name);assert.ok(el,name);assert(!el.disabled,name+' disabled');return el};
 const click=(name,scope=d)=>{btn(name,scope).click();assert.equal(errors.length,0,errors[0])};
 const tab=name=>{click(name,one('nav',dash));assert.equal(one('nav button[aria-current=page]',dash).textContent,name)};
 const closed=()=>assert(!dialog.open);
 const moreWays=name=>{
   const option=btn(name,dialog), methods=option.closest('details');
   assert(methods && !methods.open);
   const summary=one('summary',methods);
   assert.equal(summary.textContent,'Advanced options');
   summary.click();
   assert(methods.open);
   click(name,dialog);
   assert.equal(one('.tabs [aria-current=true]',dialog).textContent,name);
 };
 // Simulate a chosen File. The jsdom picker cannot populate its native FileList.
 const setFile=(...buffers)=>{
   const ctrl=one('input[type=file]',dialog);
   const methods=ctrl.closest('details.intake-other');
   if(methods && !methods.open){
     assert.match(one('summary',methods).textContent,/FHIR.*JSON.*CSV/);
     one('summary',methods).click();
     assert(methods.open);
   }
   assert(buffers.length===1 || ctrl.multiple);
   Object.defineProperty(ctrl,'files',{configurable:true,value:buffers.map(buf=>buf instanceof Blob?buf:new Blob([buf]))});
   ctrl.required=false;
   ctrl.dispatchEvent(event('change'));
 };
 const wait=async check=>{
   for(let i=0;i<500;i++){
     if(errors.length) throw Error('Unexpected application error.');
     if(check()) return;
     if(dialog.querySelector('[role=alert]:not([hidden])')) throw Error('Unexpected form alert.');
     await new Promise(r=>setTimeout(r,20));
   }
   throw Error('Timeout');
 };
 const submit=async(name,test)=>{click(name,dialog);await wait(test)};
 // The default picker accepts an entire batch. Staging and inspecting
 // never commit changes or require a family to choose individual results.
 const startImport=(who='Myself')=>{
   click('Get started',one('#welcome'));
   assert(dialog.open && dash.hidden && !dialog.querySelector('input'));
   assert.equal(d.activeElement,one('h2',dialog));
   assert.match(dialog.textContent,/permission/);
   const choices=[...dialog.querySelectorAll('.guide-choice')];
   assert.deepEqual(choices.map(b=>one('strong',b).textContent),['Myself','Someone I help']);
   choices.find(b=>one('strong',b).textContent===who).click();
   assert(one('.intake-picker',dialog));
   assert(!dialog.querySelector('input[type=password]') && dash.hidden);
 };
 const checkFiles=async(...buffers)=>{
   assert.equal(one('.tabs [aria-current=true]',dialog).textContent,'EHR files');
   assert(one('input[type=file][multiple][required]',dialog));
   const before=dash.textContent;
   setFile(...buffers);
   // A picker change should perform the review without a second click.
   await wait(()=>dialog.querySelector('h2')?.textContent==='Confirm source charts');
   assert.equal(dash.textContent,before);
   assert(!dialog.querySelector('select'));
 };
 const importRecords=async({keepPrompt=false,cda=false}={})=>{
   assert.equal(one('h2',dialog).textContent,cda?'Are these the right records?':'Confirm source charts');
   const action=cda?'Yes, add these records':'Import records';
   assert.equal(dialog.querySelectorAll('input[type=checkbox]').length,1);
   const check=one('input[type=checkbox][required]',dialog);
   const form=one('form',dialog);
   assert(!check.checked && !form.checkValidity());
   click(action,dialog);
   assert(dialog.open && form.isConnected);
   check.click();
   assert(form.checkValidity());
   const count=downloads.length;
   await submit(action,()=>dialog.querySelector('h2')?.textContent==='Protect your record');
   assert(dialog.open && !dash.hidden);
   assert.equal(downloads.length,count);
   if(!keepPrompt){
     click('Cancel',dialog);closed();
     assert.equal(d.activeElement,one('#record-actions .save-record'));
   }
   assert(one('#record-actions').textContent.includes('Unsaved changes'));
 };
 // Simulate typing a disposable password and selecting the captured download
 // through a fresh picker. Never share the entered value with the next form.
 const typePassword=(field,value)=>{
   assert.equal(field.type,'password');
   field.value=value;
   field.dispatchEvent(event('input'));
 };
 const downloadRecord=async (password,{dataOnly=false}={})=>{
   if(!dialog.open)click('Save');
   assert.equal(one('h2',dialog).textContent,'Protect your record');
   const backup=one('input.data-only[type=checkbox]',dialog);
   assert(!backup.checked);
   const name=()=>one('.protect-file strong',dialog).textContent;
   assert.match(name(),/\.html$/);
   if(dataOnly) {
     const options=backup.closest('details');
     if(options && !options.open) one('summary',options).click();
     backup.click();
     assert(backup.checked);
     assert.match(name(),/\.lhv$/);
   }
   const filename=name();
   click('Use my own password',dialog);
   const first=one('.protect-password',dialog),repeat=one('.protect-repeat',dialog);
   assert(!first.value && !repeat.value);
   typePassword(first,password);typePassword(repeat,password);
   const saved=one('.protect-saved',dialog);
   assert(!saved.checked);
   saved.click();
   const count=downloads.length;
   assert(!one('button[type=submit]',dialog).hidden);
   await submit(dataOnly?'Download .lhv':'Save dashboard',()=>downloads.length>count);
   assert.equal(downloads.length,count+1);
   const file=downloads.at(-1);
   assert(!first.value && !repeat.value);
   assert.equal(one('h2',dialog).textContent,'Check your download');
   assert.equal(file.name,filename);
   assert.equal(one('.protect-file strong',dialog).textContent,file.name);
   const actions=[...dialog.querySelectorAll('button[type=submit]')];
   assert.deepEqual(actions.map(b=>b.textContent),dataOnly?['Verify and lock']:['Verify and view my results','Verify and lock']);
   assert(actions.every(b=>!b.disabled && !b.closest('[hidden]')));
   assert(actions[0].classList.contains('primary'));
   assert(!dialog.textContent.includes('File saved'));
   assert(!one('input[type=password]',dialog).value);
   assert(one('input[type=file][required]',dialog));
   if(dataOnly) assert.equal(JSON.parse(await file.blob.text()).format,'lhv-1');
   else assert.match(file.blob.type,/^text\/html\b/i);
   return file;
 };
 const returnToStart=()=>{
   const receipt=one('#verified');
   assert(!receipt.closest('[hidden]') && d.activeElement===receipt);
   assert.match(receipt.textContent,/File verified/);
   assert(btn('Close this tab',receipt));
   assert(one('#welcome').hidden && dash.hidden && !dash.textContent);
   assert(!d.querySelector('input[type=password],input[type=file]'));
   const description=receipt.textContent;
   click('Return to start',receipt);
   assert(receipt.hidden && !one('#welcome').hidden && dash.hidden && !dialog.open);
   return description;
 };
 const verifyAndLock=async(file,password)=>{
   setFile(new File([file.blob],file.name));
   const field=one('input[type=password]',dialog);
   typePassword(field,password);
   const discard=dialog.querySelector('input[type=checkbox][required]');
   if(discard) {
     assert(!discard.checked && !discard.validity.valid);
     discard.click();
   }
   await submit('Verify and lock',()=>!dialog.open);
   assert(!field.value);
   assert(dash.hidden && !dash.textContent && one('#welcome').hidden);
   assert(!one('#record-actions').textContent);
   const receipt=returnToStart();
   assert(receipt.includes(file.name));
   return receipt;
 };
 const change=(control,value)=>{control.value=value;control.dispatchEvent(event('change'));assert.equal(errors.length,0,errors[0])};
 const choose=label=>one('select[aria-label="'+label+'"]',dash);
 const brief=async (id,demo)=>{
   tab('Results');
   if(id==='heart'){
     const finder=one('input[type=search]',dash);
     finder.value='RVEDVi';finder.dispatchEvent(event('input'));
     const results=dash.querySelectorAll('tbody tr');
     assert.equal(results.length,8);
     for(const r of results)assert(r.textContent.includes('Right ventricle size'));
   }
   if(id==='gut')change(choose('Show'),'corrected');
   const wrap=one('lhv-columns',dash),region=one('.table-wrap',wrap);
   // jsdom has no layout engine. Simulate a narrow, overflowing table,
   // then a wider viewport. Safari separately checks real overflow.
   Object.defineProperties(region,{clientWidth:{value:300,configurable:true},scrollWidth:{value:880}});
   region.dispatchEvent(event('scroll'));
   const controls=one('.column-tools',wrap);
   assert(!controls.hidden);
   click('Scroll table right',controls);assert(region.scrollLeft>0);
   click('Scroll table left',controls);assert.equal(region.scrollLeft,0);
   region.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
   assert(region.scrollLeft>0);
   region.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Home',bubbles:true}));
   assert.equal(region.scrollLeft,0);
   Object.defineProperty(region,'clientWidth',{value:880});
   region.dispatchEvent(event('scroll'));assert(controls.hidden);
   one('.visit-check',region).click();
   const n=downloads.length;
   one('#visit-count',dash).parentElement.click();
   click('Print brief',dash);
   const approval=one('.approve-readable',dialog);
   const saveSummary=[...dialog.querySelectorAll('button')].find(b=>b.textContent==='Download summary');
   assert(saveSummary.disabled && !approval.checked);
   approval.click(); assert(!saveSummary.disabled);
   click('Download summary',dialog);
   assert.equal(downloads.length,n+1);
   const file=downloads.at(-1),marker=demo?'Fictional demo':'Fictional practice';
   assert(file.name.startsWith('fictional-'+(demo?'demo':'practice')+'-visit-summary-'));
   const body=await file.blob.text();
   const page=new dom.window.DOMParser().parseFromString(body,'text/html');
   assert.equal(page.title,demo?'Demo · Fictional visit summary':'Fictional practice · Visit summary');
   assert.equal(one('h1',page).textContent,page.title);
   assert(one('thead',page).textContent.includes(marker));
   assert(one('tbody tr',page).textContent.includes(marker));
   if(id==='gut'){
     const result=one('tbody tr',page).textContent;
     for(const field of [amendment.date,'Hemoglobin',amendment.current+' '+amendment.unit])assert(result.includes(field));
     assert(!result.includes(amendment.prior+' '+amendment.unit));
   }
   for(const note of page.querySelectorAll('article'))assert(note.textContent.includes(marker));
   assert(!page.querySelector('script,form'));assert(!body.includes('Patient/Fiction'));
   click('Clear selection',dash);assert.equal(one('#visit-count',dash).textContent,'0');
 };
 const medication=(id,demo)=>{
   tab('Medications');
   const view=one('.care-view',dash);
   const [active,unclear,inactive,historical,questions]=examples[id].medications;
   const total=active+unclear+inactive+historical;
   const counts=Array.from(view.querySelectorAll('.care-controls button'),b=>Number(b.textContent.match(/\d+/)[0]));
   if(!demo){
     assert.deepEqual(counts,[total,0,total-historical,0,historical]);
     assert(view.textContent.includes((total-historical)+' to review'));
     assert(!view.querySelector('.care-question'));return;
   }
   assert.deepEqual(counts,[total,active,unclear,inactive,historical]);
   assert(view.textContent.includes(total+' fictional reviews with matching sources'));
   assert(!view.textContent.includes('Needs review'));
   if(id==='heart')assert(view.textContent.includes('Source date 2026-11-18 · Review date 2026-12-08'));
   const prompts=view.querySelectorAll('.care-question button');
   assert.equal(prompts.length,questions);
   const count=one('#visit-count',dash),current=Number(count.textContent);
   for(const prompt of prompts){
     prompt.closest('details').open=true;
     prompt.click();assert.equal(prompt.getAttribute('aria-pressed'),'true');
     assert.equal(Number(count.textContent),current+1);
     prompt.click();assert.equal(Number(count.textContent),current);
   }
 };
 const compare=id=>{
   tab('Compare visits');
   const {start,end,test,source,values,change:amount,unit}=examples[id].visit;
   const delta=amount+' '+unit;
   const heading=one('.ep-card .ep-heading',dash).textContent;
   assert(heading.includes(start) && heading.includes(end));
   if(id==='heart'){
     const notes=one('.ep-folds',dash).textContent;
     for(const text of ['Nasal oxygen started in the emergency department.',
       'IV antibiotics given after blood cultures were drawn.','IV fluids given while drinking was difficult.',
       '2025-04-27','Final report for blood cultures drawn April 21.','No growth recorded.'])assert(notes.includes(text));
   }
   if(id==='gut'){
     assert(dash.textContent.includes('Add linked visits'));
     // The earlier emergency draw precedes the admission, despite sharing its date.
     assert.equal(one('.ep-card .ep-cell .ep-result strong',dash).textContent,'131 mmol/L');
   }
   const m=choose('Measurement'),original=m.value;
   assert(m.selectedOptions[0].textContent.includes(test));
   assert(m.selectedOptions[0].textContent.includes(source));
   assert.equal(one('.ep-delta',dash).textContent,'Last minus first eligible reading within visit · '+delta);
   const readings=Array.from(one('.ep-delta',dash).closest('.ep-cell').querySelectorAll('.stack .ep-result strong'));
   assert.deepEqual(readings.map(r=>parseFloat(r.textContent)),values);
   const alternative=[...m.options].find(o=>o.value!==original).value;
   change(m,alternative);tab('History');tab('Compare visits');
   assert.equal(choose('Measurement').value,alternative);
   change(choose('Measurement'),original);
   assert.equal(one('.ep-delta',dash).textContent,'Last minus first eligible reading within visit · '+delta);
 };
 const scatter=(id,prior=false)=>{
   tab('Trends');
   const picker=one('select[aria-label="Group or report panel"]',dash);
   const originalGroup=picker.value;
   for(const label of ['Specialty · ','Source · ']){
     const choice=[...picker.options].find(o=>o.textContent.startsWith(label));
     assert(choice);picker.value=choice.value;picker.dispatchEvent(event('change'));
     assert(dash.querySelector('.tr-choices input'));
   }
   picker.value=originalGroup;picker.dispatchEvent(event('change'));
   const recent=examples[id].recentLabs;
   assert(dash.textContent.includes(recent?recent+' reported lab results in this window':'No results marked as labs in this window'));
   if(id==='move'){
     assert(dash.textContent.includes('2025-04-16 included hands-on help'));
     const missing=Array.from(dash.querySelectorAll('button'),b=>b.textContent).filter(t=>t.includes('No walker count'));
     assert.deepEqual(missing.sort(),['2024-10-03','2025-05-06'].map(date=>date+' · No walker count · School team'));
     click('Review flags by test',dash);
     assert(dialog.textContent.includes('Historical result'));
     assert(dialog.textContent.includes('See later report'));
     click('Exit review',dialog);
   }
   change(choose('Chart type'),'scatter');
   const pairs=examples[id].pairs-(prior?1:0);
   assert(dash.textContent.includes('n = '+pairs+' pairs'),id+' expected '+pairs+' compatible pairs');
   click('View all pairs',dash);
   const headings=[...dialog.querySelectorAll('thead th strong')].map(h=>h.textContent.split(' · ')[0]);
   assert.deepEqual(headings,examples[id].axes);
   const dates=new Set();
   for(;;){
     one('tbody tr',dialog);
     for(const date of dialog.querySelectorAll('tbody th[scope=row]')){
       const day=date.firstChild.textContent;
       assert(!dates.has(day));
       dates.add(day);
     }
     if(![...dialog.querySelectorAll('.an-pages button:enabled')].some(b=>b.textContent==='Older'))break;
     click('Older',dialog);
   }
   assert.equal(dates.size,pairs);
   if(id==='gut')assert.equal(dates.has(amendment.date),!prior);
   click('Close',dialog);
   const left=choose('Horizontal test'),right=choose('Vertical test');
   const swapped=right.value;
   change(left,swapped);
   tab('History');tab('Trends');assert.equal(choose('Horizontal test').value,swapped);
   change(choose('Chart type'),'timeline');
 };
 const history=()=>{
   tab('History');click('View prior result',dash);
   for(const field of [amendment.notice,amendment.date,amendment.prior+' '+amendment.unit])assert(dialog.textContent.includes(field));
   click('Close',dialog);
 };
 return {dom,d,event,errors,requests,downloads,dialog,dash,one,click,tab,closed,startImport,returnToStart,moreWays,setFile,wait,submit,checkFiles,importRecords,typePassword,downloadRecord,verifyAndLock,brief,medication,compare,scatter,history};
}

async function practice(html,url,offline=false) {
 const {dom,d,event,errors,requests,downloads,dialog,dash,one,click,tab,wait,brief,medication,compare,scatter,history}=screen(html,url,1366);
 try {
   const home=one('#welcome');
   if (!offline) {
     const notice=one('.project-notice',d);
     assert.equal(notice.textContent,fs.readFileSync('README.md','utf8').split('\n\n')[1].slice(2));
     assert(notice.compareDocumentPosition(home) & 4);
   }
   if(!offline){
     const guideLink=one('a[href$="/blob/example-03-tetralogy-of-fallot/docs/rehearse.md"]',home);
     assert.equal(guideLink.rel,'noreferrer');
     const downloadLink=one('a[href$="/releases/download/v1.0.0-rc.4.1/LongitudinalHealthVisualizer-v1.0.0-rc.4.html"]',home);
     assert.equal(downloadLink.rel,'noreferrer');
     assert.match(downloadLink.textContent,/Download the blank viewer/);
     assert.match(guideLink.textContent,/Read the guide and Python examples/);
     assert(home.textContent.includes('Get started'));
     assert(home.textContent.includes('The download is approximately 62 MB.'));
     assert(!downloadLink.hasAttribute('target'));
     assert(home.textContent.includes('Graph your health data over time'));
     assert(home.textContent.includes('See how your lab results changed over time'));
   }
   const cases=[...home.querySelectorAll('button[data-case]')];
   assert.deepEqual(cases.map(b=>b.dataset.case).sort(),Object.keys(examples).sort());
   const cards=cases.map(b=>b.closest('article').textContent);
   // The public page and empty starter both expose the publisher notice.
   one('[data-action=about]').click();
   assert.match(dialog.textContent,/Regenstrief Institute/);
   const terms=one('a[href^="https://loinc.org/kb/license"]',dialog);
   assert.equal(terms.rel,'noreferrer');
   assert.match(terms.textContent,/section 10[.]1/);
   click('Done',dialog);

   // Both pages must expose the same public prompt even without clipboard
   // permission. Simulate copying only in memory, without reading a clipboard.
   const expected=fs.readFileSync(path.join(root,'PROMPT.txt'),'utf8');
   one('details summary',home).click();
   click('View prompt',home);
   assert.equal(one('.gallery-prompt',dialog).textContent,expected);
   click('Done',dialog);
   const writes=[];
   const clipboard={writeText:async text=>{writes.push(text);}};
   Object.defineProperty(dom.window.navigator,'clipboard',{value:clipboard});
   click('Copy AI prompt',home);
   await wait(()=>one('#toast').textContent.includes('Prompt copied'));
   assert.deepEqual(writes,[expected]);
   clipboard.writeText=async()=>{throw Error('Unavailable')};
   click('Copy AI prompt',home);
   await wait(()=>dialog.open);
   assert.equal(dom.window.getSelection().toString(),expected);
   click('Done',dialog);
   assert(!dialog.open && !downloads.length);

   const isolated=()=>{
     assert(!d.querySelector('input[type=file],input[type=password]'));
     const actions=[...d.querySelectorAll('[data-action=guide],[data-action=new],[data-action=open],[data-action=rehearsal]')];
     if(offline) {
       assert.deepEqual(actions.map(b=>b.dataset.action).sort(),['guide','new','open','rehearsal']);
       for(const b of actions) assert(home.contains(b) && !!b.closest('[hidden]')===home.hidden);
     } else {
       assert(!actions.length);
       const notice=one('aside.gallery-privacy',d);
       assert(notice.textContent.includes('Cloudflare') && notice.textContent.includes('IP address'));
       assert.equal(one('a',notice).rel,'noreferrer');
       assert(!notice.closest('[hidden]'));
     }
     assert(![...d.querySelectorAll('button')].some(b=>!actions.includes(b) &&
       ['My focus','Get started','Import medical records','Open a saved dashboard','Practice a protected save','Save','Add data','Export all results',
         'Export for re-import','Export comparison','Correct result','Add note','Edit note','Add a visit question',
         'Link to a visit','Change visit link','Choose mapping file'].includes(b.textContent.trim())));
   };
   // Revisit the first case in the same document to detect stale search and selection state.
   for(const button of [...cases,cases[0]]){
     assert(!home.hidden && dash.hidden);
     isolated();
     const id=button.dataset.case, question=one('#gallery-'+id,home).textContent;
     assert.equal(question,examples[id].question);
     const title=one('.gallery-meta strong',button.closest('article')).textContent;
     button.click();
     assert(!dash.hidden && home.hidden);
     assert.equal(one('h1',dash).textContent,title);
     assert(dash.textContent.includes(examples[id].results+' results'));
     assert.equal(one('nav [aria-current=page]',dash).textContent,'Care timeline');
     assert.equal(one('#visit-count',dash).textContent,'0');
     const search=one('#jy-visits input[type=search]',dash);
     assert.equal(search.value,'');
     search.value='zz-invented-unmatched-filter';
     search.dispatchEvent(event('input'));
     assert(one('#jy-detail',dash).textContent.includes('No visits match'));
     click('Show all visits',dash);
     assert.equal(search.value,'');
     const stories=dash.querySelectorAll('.jy-story');
     assert(stories.length>=3);
     stories[1].click();
     assert.equal(one('.jy-story[aria-pressed=true]',dash).textContent,stories[1].textContent);
     click('Compare dates',one('#jy-detail',dash));
     assert(one('#jy-detail select',dash).options.length>1);
     one('#jy-detail .visit-check',dash).click();
     assert.equal(one('#visit-count',dash).textContent,'1');
     tab('Changes');isolated();
     click('See source and math',dash);
     assert(dialog.textContent.includes('Source and classification'));
     const span=one('select[aria-label="Prior calendar days"]',dialog);
     for(const option of span.options){
       span.value=option.value;span.dispatchEvent(event('change'));
       assert(span.closest('details').textContent.includes('excluded readings'));
     }
     isolated();click('Close',dialog);
     compare(id);isolated();
     assert(one('.ep-cards .ep-card',dash));
     tab('History');
     assert(dash.textContent.includes(id==='gut'?'Earlier results':'No replaced results'));
     if(id==='gut')history();
     medication(id,true);isolated();
     for(const label of ['Clinical Notes','Calculations','About this site','Results']) {
       tab(label);isolated();
     }
     // Read-only result details and linked visits must never expose editing.
     one('tbody tr td:nth-child(2) button',dash).click();
     assert.equal(one('h2',dialog).textContent,'Result details');
     isolated();click('Done',dialog);
     click('View linked visit',dash);
     assert(dialog.open);isolated();click('Done',dialog);
     await brief(id,true);isolated();
     scatter(id);
     assert(dash.textContent.includes(question));
     isolated();
     tab('Care timeline');
     const previous=one('#jy-visits input[type=search]',dash);
     previous.value='zz-filter-not-to-be-retained';
     previous.dispatchEvent(event('input'));
     click('Back to gallery');
     assert.equal(d.activeElement.dataset.case,id);
     assert.equal(dash.textContent,'');
     assert.equal(one('#record-actions').textContent,'');
     assert(!dialog.open);
     assert.equal(errors.length,0);
   }
   assert.equal(downloads.length,4);
   assert.equal(requests.length,0);
   console.log(offline?'Embedded gallery':'Practice gallery','passed prompt copy, manual fallback, all three cases, return visits and state isolation.');
   return cards;
 } finally {dom.window.close();}
}

async function simulate(html,url,id,width) {
 const {dom,d,event,errors,requests,downloads,dialog,dash,one,click,tab,closed,startImport,setFile,submit,checkFiles,importRecords,downloadRecord,verifyAndLock,brief,medication,compare,scatter,history}=screen(html,url,width);
 const {results:count,links,notes,visit}=examples[id];
 const question='What happened near these visits?';
 const first=prep(id,id==='gut'),latest=id==='gut'?prep(id):first;
 const put=async(buf,action)=>{
   if(action==='start')startImport(); else click('Add data');
   await checkFiles(buf);
   assert(dialog.textContent.includes(count+' results'));
   assert(dialog.textContent.includes('Fictional practice'));
   if(id==='gut' && action==='start')assert(dialog.textContent.includes('outdated hemoglobin'));
   assert(dialog.textContent.includes(links+' visit links'));
   const pkg=JSON.parse(buf),entries=count+notes;
   assert.equal(pkg.patient,'Patient/Fiction-'+id+'-v2');
   assert.equal(pkg.issuer,'fiction-'+id+'-v2');
   assert.equal(pkg.results.length,count);
   assert.equal(pkg.notes.length,notes);
   assert.equal(pkg.encounters.length,examples[id].encounters);
   const totals=[...dialog.querySelectorAll('.intake-total')].map(node=>node.textContent);
   const changed=action==='correct'?1:0;
   const added=action==='start'?entries:0;
   assert.deepEqual(totals,[added+' new',changed+' updated',(entries-added-changed)+' unchanged','0 held']);
   if(action==='unchanged'){
     assert(dialog.textContent.includes('The current record is unchanged.'));
     assert(!dialog.querySelector('form,input[type=checkbox]'));
     click('Done',dialog);closed();return;
   }
   // The optional evidence browser limits large result lists. Narrowing
   // the search must find entries beyond the first six without editing any.
   const query=one('input[type=search]',dialog);
   const inspect=query.closest('details');
   inspect.open=true;
   const search=text=>{query.value=text;query.dispatchEvent(event('input'))};
   const matches=()=>[...inspect.querySelectorAll('.intake-evidence')];
   search('');
   assert.equal(matches().length,changed);
   if(changed){
     const evidence=matches()[0].textContent;
     for(const field of ['updated',amendment.notice,amendment.current+' '+amendment.unit,
       amendment.prior+' '+amendment.unit])assert(evidence.includes(field),field);
   }
   search('Observation');
   assert.equal(matches().length,6);
   assert(inspect.textContent.includes('Showing six'));
   const last=pkg.results.at(-1);
   search(last.meta.id);
   assert.equal(matches().length,1);
   assert(matches()[0].textContent.includes(last.row.test));
   search('fictional-no-such-match');
   assert.equal(matches().length,0);
   search('');
   assert.equal(matches().length,changed);
   await importRecords();
   if(action==='start'){
     assert.equal(one('nav [aria-current=page]',dash).textContent,'Trends');
     tab('Changes');
   }
   assert.ok(dash.textContent.includes('How has this changed?'),one('#toast').textContent);
 };
 const restore=async()=>{
   const passwd=web.randomUUID();
   const file=await downloadRecord(passwd);
   assert(/^fictional-practice-record-.+\.html$/.test(file.name));
   const text=await file.blob.text();
   for(const marker of [question,'Patient/Fiction-'+id,passwd])assert(!text.includes(marker));
   await verifyAndLock(file,passwd);
   click('Open a saved dashboard');setFile(text);
   if(id==='heart'){
     one('input[type=password]',dialog).value=web.randomUUID();
     await submit('Unlock',()=>dialog.querySelector('[role=alert]:not([hidden])'));
     assert(dash.hidden && dialog.open);assert.equal(one('input[type=password]',dialog).value,'');
   }
   one('input[type=password]',dialog).value=passwd;
   await submit('Unlock',()=>!dialog.open);
   assert(dash.textContent.includes(question));assert(dash.textContent.includes(count+' results'));
   // A record in use keeps attribution available without a live external link.
   one('[data-action=about]').click();
   assert.match(dialog.textContent,/Regenstrief Institute/);
   assert.match(dialog.textContent,/loinc[.]org[/]kb[/]license/);
   assert(!dialog.querySelector('a[href]'));
   click('Done',dialog);
   assert(one('#record-actions').textContent.includes('Fictional practice'));
 };
 try{
   await put(first,'start');
   assert.equal(one('nav [aria-current=page]',dash).textContent,'Changes');
   click('See source and math',dash);assert(dialog.textContent.includes('Source and classification'));click('Close',dialog);
   assert(one('#record-actions').textContent.includes('Fictional practice'));
   const exportRows=async corrected=>{
     const initial=downloads.length;
     click('Export all results',dash);
     assert.match(dialog.textContent,/automatically.*synced folders and backups/);
     one('input[type=checkbox]',dialog).click();
     await submit('Download unencrypted analysis CSV',()=>downloads.length>initial);
     assert(downloads.at(-1).name.startsWith('fictional-practice-measurements-'));
     const csv=await downloads.at(-1).blob.text();
     assert(csv.includes('"prior_90d_median"') && csv.includes('"linked_visit"'));
     // Check the actual export independently using Python's CSV reader.
     const check=`import csv,sys,json
reader=csv.DictReader(sys.stdin)
rows=list(reader)
assert all(None not in row and None not in row.values() for row in rows)
assert all(row['linked_visit']==row['source_visit'] for row in rows)
assert all(row['fictional_practice']=='Fictional practice' for row in rows)
with open(sys.argv[3],encoding='utf-8') as src: package=json.load(src)
source={item['meta']['id']:item for item in package['results']}
assert len(source)==len(rows)==len({row['source_id'] for row in rows})
for row in rows:
    item=source[row['source_id']]
    assert all(row[key]==value for key,value in item['row'].items())
    assert row['linked_visit']==item['meta'].get('visitId','')
if sys.argv[1]=='gut':
    change=json.loads(sys.argv[4])
    hb, = (r for r in rows if r['date']==change['date'] and r['test']=='Hemoglobin')
    assert hb['time'].startswith(change['time'])
    if sys.argv[2]=='yes':
        assert hb['status']=='corrected' and hb['value']==change['current'] and hb['comparable']=='true'
        assert hb['flag']=='L' and hb['unit']==change['unit']
    else:
        assert hb['status']=='missing' and not hb['value'] and hb['comparable']=='false'
        assert change['prior'] in hb['note'] and not hb['day_median']
    # A separate, later draw with the original number remains eligible.
    later, = (r for r in rows if r['date']=='2022-11-16' and r['test']=='Hemoglobin')
    assert later['value']==change['prior'] and later['comparable']=='true'
assert all(row['calculation_version'] and row['source_id'] for row in rows)
assert any(row['previous_day_value'] for row in rows)
print(len(rows),len(reader.fieldnames),sum(bool(r['linked_visit']) for r in rows))`;
     const src=path.join(temp,id+(id==='gut' && !corrected?'-prior':'')+'.json');
     const result=execFileSync('python3',['-B','-c',check,id,corrected?'yes':'no',src,JSON.stringify(amendment)],{input:csv,encoding:'utf8',stdio:['pipe','pipe','pipe']});
     const [entries,columns,linked]=result.trim().split(' ').map(Number);
     assert.equal(entries,count);
     assert.equal(linked,links);
     return columns;
   };
   const columns=await exportRows(false);
   scatter(id,id==='gut');
   tab('Changes');click('Open trend',dash);
   assert.equal(one('nav [aria-current=page]',dash).textContent,'Trends');
   click('My focus');
   one('textarea',dialog).value=question;
   assert(one('input[type=checkbox]',dialog).checked);
   await submit('Use this view',()=>!dialog.open);
   assert(dash.textContent.includes(question));
   compare(id);const span=one('select[aria-label="Days on each side"]',dash);
   span.value='14';span.dispatchEvent(event('change'));assert.equal(span.value,'14');
   one('.ep-root input[type=checkbox]',dash).click();
   assert(dash.textContent.includes('Linked in visit'));
   // A family can export selected comparisons only from the separate viewer.
   one('.ep-root details summary',dash).click();
   click('Add all matches',dash);
   const n=downloads.length;
   click('Export comparison',dash);
     assert.match(dialog.textContent,/automatically.*synced folders and backups/);
   one('input[type=checkbox]',dialog).click();
   await submit('Download comparison CSV',()=>downloads.length>n);
   assert(downloads.at(-1).name.startsWith('fictional-practice-comparison-'));
   const comparison=await downloads.at(-1).blob.text();
   execFileSync('python3',['-B','-c',`import csv,json,sys
rows=list(csv.DictReader(sys.stdin))
assert rows and all(r['fictional_practice']=='Fictional practice' for r in rows)
visit=json.loads(sys.argv[1])
during=[r for r in rows if r['phase']=='during' and r['start'][:10]==visit['start'] and r['last_date']==visit['end']]
assert all(r['relationship']=='here' and r['eligible']=='true' and r['linked_inside_only']=='true' for r in during)
assert all(r['phase_change']==visit['change'] and all(r[k]==visit[k] for k in ['test','unit','source']) for r in during)
assert [float(r['value']) for r in during]==visit['values']`,JSON.stringify(visit)],{input:comparison});
   assert(comparison.includes('"phase_change"') && !comparison.includes('Patient/Fiction'));
   tab('Care timeline');assert(one('#jy-detail',dash).textContent);
   for(const label of ['Clinical Notes','Medications','Results','History','Calculations','About this site','Trends']) tab(label);
   await restore();
   if(id==='gut'){
     // Cancelling a pending review leaves the unresolved chart intact.
     const opener=[...dash.querySelectorAll('button')].find(b=>b.textContent.trim()==='Add data');
     opener.click();await checkFiles(latest);
     assert(dialog.textContent.includes('1 updated'));
     one('input[type=checkbox][required]',dialog).click();
     dialog.dispatchEvent(event('cancel'));closed();
     assert.equal(d.activeElement,opener);
     tab('History');assert(dash.textContent.includes('No replaced results'));
     await put(latest,'correct');
     history();await restore();history();tab('Changes');
     assert.equal(await exportRows(true),columns);
   }
   medication(id,false);await brief(id,false);tab('Changes');
   await put(latest,'unchanged');
   assert.equal(requests.length,0);assert.equal(errors.length,0,errors[0]);
   console.log(id, 'DOM checks passed',count,'rows',columns,'columns',downloads.filter(x=>x.name.startsWith('fictional-practice-record-')).length,'saves',errors.length,'errors',requests.length,'requests');
 } catch(e) {
   console.error(id,'DOM workflow failed');
   throw e;
 } finally{dom.window.close()}
}
module.exports = {screen};
if (require.main === module) (async()=>{
 temp = fs.mkdtempSync(path.join(parent,'lhv-practice-'));
 const viewerDir = path.join(temp,'viewer');
 try{
   console.log(python('scripts/build.py',viewerDir).trim());
   const gallery=path.join(viewerDir,'Practice-Gallery.html');
   const cards=await practice(fs.readFileSync(gallery,'utf8'),pathToFileURL(gallery).href);
   const file=fs.readdirSync(viewerDir).find(n=>/^Longitudinal.*\.html$/.test(n));
   const built=path.join(viewerDir,file);
   const html=fs.readFileSync(built,'utf8');
   const url=pathToFileURL(built).href;
   assert.deepEqual(await practice(html,url,true),cards);
   for(const [id,width] of [['gut',1366],['heart',390],['move',1024]])await simulate(html,url,id,width);
 } finally {fs.rmSync(temp,{recursive:true,force:true})}
})().catch(err=>{console.error(err.name,err.stack?.match(/workflow\.cjs:\d+/g));process.exitCode=1;});
