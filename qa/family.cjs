// SPDX-License-Identifier: 0BSD
// Synthetic inputs only. Exercise build.render() with the public workflow's offline DOM harness.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process'), web = require('node:crypto').webcrypto;
const {screen} = require('./workflow.cjs');
const html = execFileSync('python3',['-B','-c','import sys; sys.path.insert(0,"scripts"); import build; sys.stdout.buffer.write(build.render())'],{encoding:'utf8',maxBuffer:20e6});
const qa=async(width)=>{
 const {dom,d,event,errors,requests,downloads,dialog,dash,one,click,tab,closed,setFile,submit}=screen(html,require('node:url').pathToFileURL('fictional.html').href,width);
 const change=(ctrl,value)=>{ctrl.value=value;ctrl.dispatchEvent(event('change'));assert.equal(errors.length,0,errors[0]);};
 const field=label=>{
   const el=[...dialog.querySelectorAll('label')].find(n=>n.firstElementChild?.textContent===label);
   assert(el,label); return one('input,textarea,select',el);
 };
 const buttons=(name,scope=dash)=>[...scope.querySelectorAll('button')].filter(n=>n.textContent.trim()===name);
 const first='Which results arrived? <sample>';
 const long='A'.repeat(650)+' full question';
 const short='Shortened text';
 const count=()=>one('#visit-count',dash).textContent;
 const save=async(what)=>await submit(what,()=>!dialog.open);
 const note=async(kind,text,date='')=>{
   change(one('select[aria-label="Note type"]',dialog),kind);
   field('When (optional)').value=date;
   field('Note').value=text;
   await save('Add note');
 };
 const question=()=>one('textarea',dialog);
 const picker=()=>one('select[aria-label="Saved question"]',dialog);
 const where=()=>one('nav [aria-current=page]',dash).textContent;
 try {
   click('Start a record'); click('Note',dialog);
   field('Record alias *').value='Family-test';
   await note('Question',first);
   assert.equal(where(),'Clinical Notes');
   for(const b of ['Add note','Add data','My focus'])assert.equal(buttons(b).length,1,b);
   click('My focus',dash);
   assert.equal(question().value,'');
   assert.equal(picker().options.length,1);
   click('Copy to focus',dialog);
   assert.equal(question().value,first);
   assert.equal(d.activeElement,question());
   await save('Use this view');
   assert.equal(count(),'0');
   assert.equal(downloads.length,0);
   click('Add note',dash);
   await note('Question',long);
   click('Add note',dash);
   await note('Visit','No exact date','last winter');
   click('My focus',dash);
   assert.equal(question().value,first);
   assert.equal(picker().options.length,2);
   assert(!dialog.querySelector('sample'));
   change(picker(),'0');
   assert.equal(question().value,first);
   click('Copy to focus',dialog);
   assert.equal(question().value,long);
   await submit('Use this view',()=>dialog.querySelector('[role=alert]:not([hidden])'));
   assert.match(one('[role=alert]',dialog).textContent,/600 characters/);
   click('Cancel',dialog);
   click('My focus',dash);
   assert.equal(question().value,first);
   click('Copy to focus',dialog);question().value=short;
   await save('Use this view');
   assert(dash.textContent.includes(long));
   assert(dash.textContent.includes(first));
   click('My focus',dash); assert.equal(question().value,short);
   change(picker(),'1'); assert.equal(question().value,short);
   click('Copy to focus',dialog);assert.equal(question().value,first);
   click('Cancel',dialog);
   click('Add data',dash);
   assert.equal(one('.tabs [aria-current=true]',dialog).textContent,'EHR files');
   click('Manual',dialog);
   assert.equal(one('.tabs [aria-current=true]',dialog).textContent,'Manual');
   for(const [label,v] of [['Source or lab *','Test lab'],['Collection date *','2025-01-10'],['Test name *','Count A'],['Result *','22'],['Unit *','g']])field(label).value=v;
   await submit('Review result',()=>dialog.querySelector('button[type=submit]')?.textContent==='Apply reviewed results');
   one('input[type=checkbox]',dialog).click();
   await save('Apply reviewed results');
   assert.equal(where(),'Trends');
   assert.match(one('.focus-bar',dash).textContent,/Shortened text/);
   assert(!one('aside',dash).textContent.includes('false'));
   tab('Results');
   assert.equal(one('th',dash).textContent,'Summary');
   assert.equal(buttons('Link to a visit').length,0);
   assert.match(dash.textContent,/Visit or Episode note with an exact date/);
   click('Add note',dash);
   await note('Visit','Documented fiction','2025-01-10');
   tab('Results');
   const row=()=>one('tbody tr',dash);
   assert.equal(count(),'0');
   one('.visit-check',row()).click();
   assert.equal(count(),'1');
   click('Link to a visit',row());
   const menu=()=>one('select[aria-label="Confirmed visit"]',dialog);
   assert.equal(menu().value,'');assert.equal(menu().options.length,2);
   change(menu(),menu().options[1].value);
   await save('Apply link');
   assert.equal(where(),'Care timeline');assert.equal(count(),'1');
   tab('Results');assert(one('.visit-check',row()).checked);
   click('Change visit link',row());assert(menu().value);click('Cancel',dialog);
   one('.visit-check',row()).click();assert.equal(count(),'0');
   click('Change visit link',row());assert(menu().value);click('Cancel',dialog);
   one('.visit-check',row()).click();
   one('#visit-count',dash).parentElement.click();
   assert(!dash.textContent.includes(first));
   assert(!dash.textContent.includes(long));
   assert(!dash.textContent.includes(short));
   assert(!dash.textContent.includes('Documented fiction'));
   click('Print brief',dash);click('Download summary',dialog);
   assert.equal(downloads.length,1);
   const brief=await downloads[0].blob.text();
   assert(brief.includes('Count A'));
   for(const s of ['Which results arrived',short,long,'Documented fiction','Family-test'])assert(!brief.includes(s),s);
   const disposable=web.randomUUID();
   click('Save encrypted file');
   for(const field of dialog.querySelectorAll('input[type=password]'))field.value=disposable;
   await submit('Download .lhv',()=>downloads.length===2);
   const file=await downloads[1].blob.text();
   click('File saved',dialog);click('Lock');click('Lock and close',dialog);
   assert.equal(dash.textContent,'');
   click('Open encrypted file');setFile(file);one('input[type=password]',dialog).value=disposable;
   await save('Unlock');
   assert.equal(count(),'1');
   assert.equal(one('.focus-bar strong',dash).textContent,short);
   tab('Results');assert.equal(one('.visit-check',row()).checked,true);
   click('Change visit link',row());assert(menu().value);change(menu(),'');
   await save('Apply link');
   tab('Results');assert.equal(buttons('Link to a visit',row()).length,1);assert.equal(count(),'1');
   assert.equal(errors.length,0);
   assert.equal(requests.length,0);
   console.log('PASS width '+width+' · note-only → focus (short, long, multiple, cancel) → add data → summary / links → brief exclusion → encrypted round trip → unlink');
 } catch(e) {console.error(dialog.querySelector('[role=alert]:not([hidden])')?.textContent); throw e;} finally {dom.window.close();}
};
async function fromPackage(){
 const {dom,dash,errors,requests,dialog,one,click,tab,checkFiles,importRecords}=screen(html,require('node:url').pathToFileURL('fictional.html').href,1200);
 const patient='Patient/Synthetic',date='2024-09-25';
 const pkg={format:'lhv-intake-1',issuer:'Example source',patient,notes:[{id:'visit1',revision:'v1',kind:'Visit',date,text:'Test encounter'}],encounters:[],warnings:[],results:[{
   row:{patient,date,test:'Test X',value:'2',unit:'u',source:'Center'},
   meta:{id:'Observation/test',lab:true,visitId:'visit1',revision:'v1'}
 }]};
 try{
  click('Start a record');
  await checkFiles(JSON.stringify(pkg));
  assert(dash.hidden);
  await importRecords();
  tab('Results');
  const row=one('tbody tr',dash);
  assert(!row.textContent.includes('Change visit link'));
  click('View linked visit',row);assert(dialog.textContent.includes('Test encounter'));click('Close',dialog);
  click('My focus',dash);assert(!dialog.querySelector('select[aria-label="Saved question"]'));click('Cancel',dialog);
  assert.equal(errors.length,0);assert.equal(requests.length,0);
  console.log('PASS source visit opens read-only, no picker without questions');
 }finally{dom.window.close();}
}
// Two issuing systems can reuse the same observation ID and collection
// details. A later unresolved change must affect only its own chart.
async function combined(){
 const {dom,dash,errors,requests,downloads,dialog,one,click,tab,setFile,submit,checkFiles,importRecords}=
   screen(html,require('node:url').pathToFileURL('fictional.html').href,375);
 const pkg=(system,value,patient='Patient/'+system)=>JSON.stringify({
   format:'lhv-intake-1',issuer:'Example '+system,patient,notes:[],encounters:[],warnings:[],results:[{
     row:{patient,date:'2025-05-10',time:'11:00',source:'Sample lab',test:'Sodium',value,unit:'mmol/L'},
     meta:{id:'Observation/same',lab:true}
   }]
 });
 const a=pkg('A','134'),b=pkg('B','135'),conflict=pkg('A','138');
 const wrapper=label=>JSON.stringify({format:'lhv-agent-1',engine:'local-model-1',package:JSON.parse(a),
   labels:[{id:'Observation/same',test:'Sodium',label,group:'Electrolytes',evidence:'Sodium'}]});
 const rows=()=>[...dash.querySelectorAll('tbody tr')];
 const failed=async(reason,...inputs)=>{
   const before=dash.textContent;
   setFile(...inputs);
   await submit('Check files',()=>dialog.querySelector('[role=alert]:not([hidden])'));
   const alert=one('[role=alert]',dialog).textContent;
   assert.match(alert,reason);
   assert.match(alert,/No changes were made/);
   assert.equal(dash.textContent,before);
   assert(!dialog.querySelector('input[type=checkbox]'));
   click('Cancel',dialog);
 };
 try {
   click('Start a record');
   await failed(/File 2 of 2.*invalid JSON/,a,'{');
   assert(dash.hidden);
   click('Start a record');
   await failed(/mismatched local agent labels/,b,wrapper('Potassium'));
   assert(dash.hidden);
   click('Start a record');
   await checkFiles(b,a,a);
   assert.equal(dialog.querySelectorAll('.intake-chart').length,2);
   for(const item of ['3 files','2 source charts','Patient/A','Patient/B','Example A','Example B',
     '2 new','1 unchanged','0 held','Agent labels · 2'])assert(dialog.textContent.includes(item),item);
   click('Cancel',dialog);
   assert(dash.hidden && dash.textContent==='');
   click('Start a record');
   await checkFiles(wrapper('Sodium'),b,a);
   await importRecords();
   tab('Results');
   assert.equal(rows().length,2);
   const changed=rows().find(r=>r.textContent.includes('134 mmol/L'));
   assert(changed);
   one('.visit-check',changed).click();
   assert.equal(one('#visit-count',dash).textContent,'1');
   click('Add data',dash);
   await failed(/patient reference/,b,pkg('A','138','Patient/Different'));
   assert.equal(rows().length,2);
   assert.equal(one('#visit-count',dash).textContent,'1');
   click('Add data',dash);
   await checkFiles(conflict);
   assert(dialog.textContent.includes('1 held'));
   assert(dialog.textContent.includes('Source versions go to History'));
   await importRecords();
   tab('Results');
   assert.equal(rows().length,1);
   assert(rows()[0].textContent.includes('135 mmol/L'));
   assert.equal(one('#visit-count',dash).textContent,'0');
   tab('History');
   const history=[...dash.querySelectorAll('.list-item')];
   assert.equal(history.length,2);
   assert(history.every(n=>n.textContent.includes('Conflicting versions') && n.textContent.includes('Example A')));
   for(const value of ['134 mmol/L','138 mmol/L'])assert(dash.textContent.includes(value));
   click('Add data',dash);
   await checkFiles(a);
   assert(dialog.textContent.includes('The current record is unchanged.'));
   click('Done',dialog);
   tab('Results');
   assert.equal(rows().length,1);
   assert(rows()[0].textContent.includes('135 mmol/L'));
   assert.equal(downloads.length,0);
   const pass=web.randomUUID();
   click('Save encrypted file');
   for(const field of dialog.querySelectorAll('input[type=password]'))field.value=pass;
   await submit('Download .lhv',()=>downloads.length===1);
   const saved=await downloads[0].blob.text();
   for(const item of ['Example A','Example B','Patient/A','Patient/B'])assert(!saved.includes(item));
   click('File saved',dialog);click('Lock');click('Lock and close',dialog);
   click('Open encrypted file');setFile(saved);one('input[type=password]',dialog).value=pass;
   await submit('Unlock',()=>!dialog.open);
   tab('History');
   assert.equal(dash.querySelectorAll('.list-item').length,2);
   for(const value of ['134 mmol/L','138 mmol/L'])assert(dash.textContent.includes(value));
   tab('Results');
   assert.equal(rows().length,1);
   assert(rows()[0].textContent.includes('135 mmol/L'));
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(downloads.length,1);
   console.log('PASS batch rollback, checked labels, chart confirmation, repeats, conflicts, blocked replay and encrypted history');
 } catch(e) {console.error(dialog.querySelector('[role=alert]:not([hidden])')?.textContent);throw e;}
 finally{dom.window.close();}
}
(async()=>{await qa(1366);await qa(375);await fromPackage();await combined()})().catch(e=>{console.error(e);process.exitCode=1});
