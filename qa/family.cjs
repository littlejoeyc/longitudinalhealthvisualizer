// SPDX-License-Identifier: 0BSD
// Synthetic inputs only. Exercise build.render() with the public workflow's offline DOM harness.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {screen} = require('./workflow.cjs');
const {pathToFileURL} = require('node:url');
const {createHash,webcrypto:web} = require('node:crypto');
const html = execFileSync('python3',['-B','-c','import sys; sys.path.insert(0,"scripts"); import build; sys.stdout.buffer.write(build.render())'],{encoding:'utf8',maxBuffer:100e6});
// Only execute our own in-memory test download. Check the executable bytes
// first. jsdom itself doesn't enforce the browser's Content Security Policy.
async function portable(){
 const source=screen(html,pathToFileURL('fictional.html').href,1200);
 const {dom,dash,dialog,one,click,downloads,setFile,wait,submit,typePassword,downloadRecord,verifyAndLock}=source;
 const alias='Portable-fiction-AB', test='Staged <fiction-check>', lab='Sample station North';
 const csv='patient,date,test,value,unit,source\r\n'+[alias,'2025-05-03',test,42,'g',lab].join(',');
 const sample=new File([csv],'made-up-source.csv',{type:'text/csv'});
 const password=web.randomUUID(), replacement=web.randomUUID();
 const app=one('script').textContent.replace(/\/\*LHV-SAMPLES-BEGIN\*\/[\s\S]*?\/\*LHV-SAMPLES-END\*\//,'');
 const inspect=async download=>{
   const text=await download.blob.text();
   for(const hidden of [sample.name,alias,'fiction-check',lab,password,replacement])
     assert(!(download.name+text).includes(hidden),'Plaintext in saved dashboard');
   const parsed=new dom.window.DOMParser().parseFromString(text,'text/html');
   assert.equal(parsed.scripts.length,1);
   const script=parsed.scripts[0];
   assert(!script.src && script.textContent===app,'Unexpected saved application');
   const hash=createHash('sha256').update(script.textContent).digest('base64');
   const policy=one('meta[http-equiv="Content-Security-Policy"]',parsed).content;
   const directives=policy.split(';').map(s=>s.trim());
   for(const rule of ["default-src 'none'","connect-src 'none'","form-action 'none'","script-src 'sha256-"+hash+"'"])
     assert(directives.includes(rule),rule);
   const payload=one('#lhv-data[hidden]',parsed).textContent;
   assert.equal(JSON.parse(payload).format,'lhv-1');
   assert.equal(parsed.querySelectorAll('#lhv-data').length,1);
   assert(!parsed.querySelector('fiction-check, [data-case], input[type=password]'));
   return {text,payload};
 };
 let reopened;
 try {
   click('Import medical records');
   assert.equal(one('h2',dialog).textContent,'Import medical records');
   assert.equal(one('.tabs [aria-current=true]',dialog).textContent,'EHR files');
   assert.match(one('#intake-help',dialog).textContent,/CSV/);
   // A CSV can be reviewed alone. Mixed batches must not commit a subset.
   setFile(sample,new File(['{}'],'other.json'));
   await wait(()=>dialog.querySelector('[role=alert]:not([hidden])'));
   assert.match(one('[role=alert]',dialog).textContent,/CSV/i);
   assert(dash.hidden && !dash.textContent && !downloads.length);
   setFile(sample);
   await wait(()=>dialog.querySelector('h2')?.textContent==='Confirm results file');
   const confirm=one('input[type=checkbox][required]',dialog);
   assert(!confirm.checked && dialog.textContent.includes(alias));
   click('Import results',dialog);
   assert(confirm.isConnected && dash.hidden && !downloads.length);
   confirm.click();
   await submit('Import results',()=>dialog.querySelector('h2')?.textContent==='Protect your record');
   const file=await downloadRecord(password);
   const {text,payload}=await inspect(file);
   // The same encrypted envelope in a modified page must fail verification.
   const changed=new File([text.replace('<title>','<TITLE>')],file.name);
   assert(changed.size===file.blob.size && text.includes('<title>'));
   setFile(changed);
   const field=one('input[type=password]',dialog);
   typePassword(field,password);
   await submit('Verify and lock',()=>dialog.querySelector('[role=alert]:not([hidden])'));
   assert(!field.value && !dash.hidden && one('#record-actions').textContent.includes('Unsaved changes'));
   const originalReceipt=await verifyAndLock(file,password);
   const originalId = createHash('sha256').update(payload).digest('hex').slice(0,12);
   assert(originalReceipt.includes(originalId));
   assert.equal(downloads.length,1);

   for(const hosted of [text,html]) for(const location of ['https://hosted.example.invalid/preview','blob:https://hosted.example.invalid/preview','about:srcdoc']){
     const remote=screen(hosted,location,375);
     assert(remote.d.body.textContent.includes('unavailable on this web page'));
     assert(!remote.d.querySelector('[data-action=guide],[data-action=new],[data-action=unlock],[data-action=open],input[type=password],input[type=file]'));
     assert(!remote.dialog.open && !remote.requests.length && !remote.errors.length);
     remote.dom.window.close();
   }
   reopened=screen(text,pathToFileURL(file.name).href,375);
   const copy=reopened;
   const prompt=()=>copy.one('input[type=password]',copy.dialog);
   const locked=()=>{
     assert(copy.dash.hidden && !copy.dash.textContent && !copy.one('#record-actions').textContent);
     assert(!copy.d.querySelector('input[type=file], [data-action=new], [data-action=open]'));
     assert(!copy.d.body.textContent.includes(alias));
   };
   const unlock=async pass=>{
     const input=prompt();
     assert(!input.value);
     copy.typePassword(input,pass);
     await copy.submit('Unlock',()=>!copy.dialog.open);
     assert(!input.value && !copy.dash.hidden);
     assert(copy.one('#record-actions').textContent.includes(originalId));
     copy.tab('Results');
     assert.equal(copy.one('h1',copy.dash).textContent,alias);
     assert(copy.dash.textContent.includes(test) && !copy.dash.querySelector('fiction-check'));
     assert(copy.dash.textContent.includes('42 g'));
   };
   await copy.wait(()=>copy.dialog.open);
   assert.equal(copy.one('h2',copy.dialog).textContent,'Unlock dashboard');
   assert.equal(copy.d.activeElement,prompt());
   locked();
   const cancelled=prompt();
   copy.typePassword(cancelled,password);
   copy.click('Cancel',copy.dialog);
   locked();
   assert(!cancelled.value && !copy.dialog.open);
   copy.click('Unlock dashboard',copy.one('#welcome'));
   copy.typePassword(prompt(),replacement);
   await copy.submit('Unlock',()=>copy.dialog.querySelector('[role=alert]:not([hidden])'));
   locked();
   assert(!prompt().value);
   await unlock(password);
   assert.equal(copy.one('#visit-count').textContent,'0');
   copy.one('.visit-check',copy.dash).click();
   const updated=await copy.downloadRecord(replacement);
   const next=await inspect(updated);
   assert(!next.text.includes(payload),'Earlier encrypted record retained');
   assert(text.replace(payload,'')===next.text.replace(next.payload,''),'Viewer changed on second save');
   const updatedReceipt=await copy.verifyAndLock(updated,replacement);
   const currentId = createHash('sha256').update(next.payload).digest('hex').slice(0,12);
   assert.notEqual(currentId,originalId);
   assert(updatedReceipt.includes(currentId));
   locked();
   // After the receipt closes, a warning identifies the earlier version
   // without exposing the name of the new private download.
   assert.match(copy.one('.locked-home').textContent,/earlier copy/);
   assert(!copy.d.body.textContent.includes(updated.name));
   copy.click('Unlock earlier copy',copy.one('#welcome'));
   assert.match(copy.dialog.textContent,/earlier copy/);
   assert(!copy.dialog.textContent.includes(updated.name));
   await unlock(password);
   assert.equal(copy.one('#visit-count').textContent,'0');
   copy.click('Lock');copy.click('Lock and close',copy.dialog);
   locked();
   // An ordinary viewer can also open the new page as a data file.
   click('Open a saved dashboard');
   setFile(new File([updated.blob],'renamed.html'));
   typePassword(one('input[type=password]',dialog),replacement);
   await submit('Unlock',()=>!dialog.open);
   assert.equal(one('#visit-count').textContent,'1');
   assert(one('#record-actions').textContent.includes(currentId));
   for(const view of [source,copy]) {
     assert.deepEqual(view.requests,[]);assert.deepEqual(view.errors,[]);
     assert.equal(view.downloads.length,1);
   }
   console.log('PASS CSV auto-review, protected HTML, original script hash, exact download, direct unlock, lock, re-save and reopen');
 } finally {reopened?.dom.window.close();dom.window.close();}
}
const qa=async(width)=>{
 const {dom,d,event,errors,requests,downloads,dialog,dash,one,click,tab,moreWays,setFile,submit,downloadRecord,verifyAndLock}=screen(html,pathToFileURL('fictional.html').href,width);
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
   click('Import medical records'); moreWays('Note');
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
   moreWays('Manual');
   assert.equal(one('.tabs [aria-current=true]',dialog).textContent,'Manual');
   for(const [label,v] of [['Source or lab *','Test lab'],['Collection date *','2025-01-10'],['Test name *','Count A'],['Result *','22'],['Unit *','g']])field(label).value=v;
   await submit('Review result',()=>dialog.querySelector('button[type=submit]')?.textContent==='Apply reviewed results');
   one('input[type=checkbox]',dialog).click();
   await submit('Apply reviewed results',()=>dialog.querySelector('h2')?.textContent==='Protect your record');
   click('Cancel',dialog);
   assert(!dialog.open && one('#record-actions').textContent.includes('Unsaved changes'));
   assert.equal(where(),'Trends');
   assert.match(one('.focus-bar',dash).textContent,/Shortened text/);
   assert(!one('aside',dash).textContent.includes('false'));
   tab('Results');
   assert.equal(one('th',dash).textContent,'Summary');
   assert.equal(buttons('Link to a visit').length,0);
   assert.match(dash.textContent,/Visit or Episode note with an exact date/);
   tab('Changes');
   click('Export for re-import',dash);
   assert.match(dialog.textContent,/automatically.*synced folders and backups/);
   click('Cancel',dialog);
   one('#visit-count',dash).parentElement.click();
   click('Add a visit question',dash);
   question().value='Temporary wording before an edit';
   await save('Include question');
   assert.equal(count(),'1');
   tab('Results');
   click('Add note',dash);
   await note('Visit','Documented fiction','2025-01-10');
   assert.equal(count(),'0');
   assert.match(one('#temporary-questions').textContent,/set aside/);
   one('#visit-count',dash).parentElement.click();
   assert.match(dash.textContent,/Temporary wording before an edit/);
   click('Include question 1',dash);
   assert.equal(count(),'1');
   click('Print brief',dash);
   const temporary=one('[aria-label="Visit summary print preview"]',dialog).shadowRoot;
   assert.match(temporary.textContent,/Temporary wording before an edit/);
   click('Back',dialog);
   tab('Results');
   const row=()=>one('tbody tr',dash);
   assert.equal(count(),'1');
   one('.visit-check',row()).click();
   assert.equal(count(),'2');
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
   click('Review one-page brief',dash);
   const briefSave=[...dialog.querySelectorAll('button')].find(b=>b.textContent==='Download one-page brief');
   assert(briefSave.disabled);
   one('.approve-readable',dialog).click(); assert(!briefSave.disabled);
   one('.approve-readable',dialog).click(); assert(briefSave.disabled);
   click('Back',dialog);
   click('Print brief',dash);
   assert.match(dialog.textContent,/automatically.*synced folders and backups/);
   const reviewed=one('[aria-label="Visit summary print preview"]',dialog).shadowRoot;
   assert(!reviewed.textContent.includes('Temporary wording before an edit'));
   const approval=one('.approve-readable',dialog);
   const saveSummary=[...dialog.querySelectorAll('button')].find(b=>b.textContent==='Download summary');
   assert(saveSummary.disabled && !approval.checked);
   approval.click(); assert(!saveSummary.disabled);
   click('Download summary',dialog);
   assert.equal(downloads.length,1);
   const brief=await downloads[0].blob.text();
   assert(brief.includes('Count A'));
   const exported=new dom.window.DOMParser().parseFromString(brief,'text/html');
   assert(reviewed.querySelector('body').isEqualNode(exported.body));
   assert(reviewed.querySelector('style').isEqualNode(exported.querySelector('style')));
   for(const s of ['Which results arrived',short,long,'Documented fiction','Family-test'])assert(!brief.includes(s),s);
   const disposable=web.randomUUID();
   const file=await downloadRecord(disposable);
   await verifyAndLock(file,disposable);
   click('Open a saved dashboard');setFile(file.blob);one('input[type=password]',dialog).value=disposable;
   await save('Unlock');
   assert(!one('#temporary-questions').textContent);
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
// Keep every secret and captured download in memory. The two downloads with
// the same password are both valid, but only the current one may be verified.
async function protection(view) {
 const {dom,dash,dialog,downloads,one,click,setFile,submit,typePassword,downloadRecord}=view;
 const before=dash.textContent;
 const unchanged=dirty=>{
   assert(!dash.hidden && dash.textContent===before);
   const exit=new dom.window.Event('beforeunload',{cancelable:true});
   dom.window.dispatchEvent(exit);
   assert.equal(exit.defaultPrevented,dirty);
   assert(one('#record-actions').textContent.includes(dirty?'Unsaved changes':'No new changes'));
 };
 const rejected=async(action,reason)=>{
   const count=downloads.length;
   const alert='[role=alert]:not([hidden])';
   await submit(action,()=>dialog.querySelector(alert));
   assert.match(one(alert,dialog).textContent,reason);
   assert.equal(downloads.length,count);
   assert(dialog.open);
   unchanged(true);
 };
 click('Use my own password',dialog);
 const first=one('.protect-password',dialog),repeat=one('.protect-repeat',dialog),saved=one('.protect-saved',dialog);
 const password=web.randomUUID().slice(0,15),short=password.slice(1);
 typePassword(first,short);typePassword(repeat,short);
 await rejected('Save dashboard',/15 characters/);
 typePassword(first,password);typePassword(repeat,web.randomUUID());
 saved.click();
 await rejected('Save dashboard',/match/);
 typePassword(repeat,password);
 assert(!saved.checked);
 await rejected('Save dashboard',/separately/);
 saved.click();
 await submit('Save dashboard',()=>downloads.length===1);
 const old=downloads[0];
 assert(!first.value && !repeat.value);
 unchanged(true);
 const cancel=one('input[type=password]',dialog);
 assert(!cancel.value);
 typePassword(cancel,password);
 click('Retry download',dialog);
 const retry=downloads.at(-1);
 assert.equal(downloads.length,2);
 assert(retry.name!==old.name && dialog.textContent.includes(retry.name));
 assert(await retry.blob.text()===await old.blob.text());
 assert(!cancel.value);
 typePassword(cancel,password);
 click('Start over',dialog);
 assert(!cancel.value && !dialog.querySelector('input[type=password]'));
 assert.equal(one('h2',dialog).textContent,'Protect your record');
 click('Create a password for me',dialog);
 const abandoned=one('.protect-generated',dialog);
 click('Show password',dialog);
 dialog.dispatchEvent(new dom.window.Event('cancel',{cancelable:true}));
 assert(!dialog.open && !abandoned.value && abandoned.type==='password');
 unchanged(true);

 click('Lock');click('Save first',dialog);
 const current=await downloadRecord(password);
 const confirm=one('input[type=password]',dialog);
 // The wrong bytes must fail even if the size, name and password are correct.
 assert.equal(old.blob.size,current.blob.size);
 setFile(new File([old.blob],current.name));
 typePassword(confirm,password);
 await rejected('Verify and lock',/file|download/i);
 assert(!confirm.value);
 setFile(new File([current.blob],current.name));
 typePassword(confirm,web.randomUUID());
 await rejected('Verify and lock',/password/i);
 assert(!confirm.value);
 typePassword(confirm,password);
 await submit('Verify and lock',()=>!dialog.open);
 assert(!confirm.value);
 assert(dash.hidden && !one('#verified').hidden);
 assert(one('#verified').textContent.includes(current.name));
 view.returnToStart();
 // Opening the earlier file independently proves the rejected file was valid.
 click('Open a saved dashboard');setFile(old.blob);
 typePassword(one('input[type=password]',dialog),password);
 await submit('Unlock',()=>!dialog.open);
 assert(!dash.hidden);
 console.log('PASS password length, mismatch, separate storage, cancelled save, stale file, wrong password and verified continuation');
}
async function generatedPassword(view) {
 const {dom,dialog,dash,downloads,one,click,submit,verifyAndLock,setFile,typePassword}=view;
 click('Save');
 click('Create a password for me',dialog);
 const generated=one('.protect-generated',dialog),saved=one('.protect-saved',dialog);
 assert(generated.readOnly && generated.type==='password' && saved.disabled);
 const count=downloads.length;
 await submit('Save dashboard',()=>dialog.querySelector('[role=alert]:not([hidden])'));
 assert.match(one('[role=alert]',dialog).textContent,/Show password/);
 assert.equal(downloads.length,count);
 click('Show password',dialog);
 assert(generated.type==='text' && !saved.disabled && !saved.checked);
 click('Select password',dialog);
 const password=generated.value;
 assert(/^(?:[A-Z2-9]{4}-){4}[A-Z2-9]{4}$/.test(password));
 assert(generated.selectionStart===0 && generated.selectionEnd===password.length);
 dom.window.dispatchEvent(new dom.window.Event('blur'));
 assert(generated.type==='password' && one('.protect-select',dialog).hidden);
 click('Show password',dialog);click('Hide password',dialog);
 assert.equal(generated.type,'password');
 saved.click();
 await submit('Save dashboard',()=>downloads.length===count+1);
 const file=downloads.at(-1);
 assert(!generated.value && !dialog.textContent.includes(password));
 assert(!one('input[type=password]',dialog).value);
 const serialized=file.name+await file.blob.text();
 for(const item of [password,'Test encounter','Patient/Synthetic'])assert(!serialized.includes(item));
 await verifyAndLock(file,password);
 click('Open a saved dashboard');setFile(file.blob);
 typePassword(one('input[type=password]',dialog),password);
 await submit('Unlock',()=>!dialog.open);
 assert(!dash.hidden && one('#verified').hidden);
 console.log('PASS generated password reveal, selection, masking, download, verification, lock and reopen');
}
// Pause the read until after cancellation or page exit. A late result must
// neither dismiss a newer dialog nor show a receipt for an abandoned check.
async function interruptedVerification(view,action) {
 const {dom,dash,dialog,one,click,setFile,typePassword,downloadRecord}=view;
 const before=dash.textContent;
 const password=web.randomUUID(),file=await downloadRecord(password);
 const pending=new File([file.blob],file.name);
 let finish;
 pending.arrayBuffer=()=>new Promise(resolve=>{finish=resolve;});
 setFile(pending);
 const pass=one('input[type=password]',dialog);
 typePassword(pass,password);
 click('Verify and lock',dialog);
 assert(pass.disabled && finish);
 let next;
 if(action==='pagehide') {
   dom.window.dispatchEvent(new dom.window.Event('pagehide'));
   assert(!dialog.open && dash.hidden && !dash.textContent);
 } else {
   if(action==='cancel')click('Cancel',dialog);
   else dialog.dispatchEvent(new dom.window.Event('cancel',{cancelable:true}));
   assert(!dialog.open && !dash.hidden && dash.textContent===before);
   assert(one('#record-actions').textContent.includes('Unsaved changes'));
   click('Save');
   next=one('form',dialog);
 }
 assert(!pass.value);
 finish(await file.blob.arrayBuffer());
 await new Promise(resolve=>setImmediate(resolve));
 assert(one('#verified').hidden);
 if(next) {
   assert(dialog.open && next.isConnected && !dash.hidden && dash.textContent===before);
   assert(one('#record-actions').textContent.includes('Unsaved changes'));
   assert(!dialog.querySelector('[role=alert]:not([hidden])'));
   click('Cancel',dialog);
 } else assert(!dialog.open && dash.hidden && !dash.textContent);
}
async function rehearsal(){
 const view=screen(html,pathToFileURL('fictional.html').href,375);
 const {dom,dash,errors,requests,downloads,dialog,one,click,setFile,submit,typePassword,downloadRecord,verifyAndLock}=view;
 const note='Practice only. Can I reopen my encrypted record?';
 const checkSample=()=>{
   assert(!dash.hidden && dash.textContent.includes(note));
   assert(dash.textContent.includes('0 results · 1 note'));
   assert(one('#record-actions').textContent.includes('Fictional practice'));
 };
 try {
   one('#welcome [data-action=rehearsal]').closest('details').querySelector('summary').click();
   click('Practice a protected save',one('#welcome'));
   checkSample();
   assert(dialog.open && dialog.textContent.includes('Fictional practice'));
   assert(one('button[type=submit]',dialog).hidden);
   assert.equal(downloads.length,0);
   const password=web.randomUUID(),file=await downloadRecord(password,{dataOnly:true});
   assert.match(file.name,/^fictional-practice-record-.+\.lhv$/);
   const body=await file.blob.text();
   for(const value of [note,password,'Patient/Fiction-Password'])assert(!body.includes(value));
   const drop = files => {
     const event = new dom.window.Event('drop',{bubbles:true,cancelable:true});
     Object.defineProperty(event,'dataTransfer',{value:{files,types:['Files']}});
     one('.record-drop',dialog).dispatchEvent(event);
     assert(event.defaultPrevented && dialog.open);
   };
   const dismissPicker = () => {
     const picker=one('input[type=file]',dialog);
     picker.dispatchEvent(new dom.window.Event('cancel',{bubbles:true}));
     assert(dialog.open && picker.isConnected && !picker.disabled);
   };
   dismissPicker();
   assert(dialog.textContent.includes(file.name));
   await verifyAndLock(file,password);
   click('Open a saved dashboard');dismissPicker();
   const localFile = new File([file.blob],file.name);
   drop([localFile,localFile]);assert(one('input[type=file]',dialog).required);
   drop([localFile]);assert(!one('input[type=file]',dialog).required);
   assert(dialog.textContent.includes(file.name));
   typePassword(one('input[type=password]',dialog),password);
   await submit('Unlock',()=>!dialog.open);
   checkSample();

   one('.visit-check',dash).click();
   for(const action of ['cancel','escape'])await interruptedVerification(view,action);
   // Browsers can use the first submit button for Enter. jsdom does not
   // synthesize that keystroke. Also exercise submission without a submitter.
   const next=await downloadRecord(password);
   assert.match(next.name,/^fictional-practice-record-.+\.html$/);
   drop([new File([next.blob],next.name)]);
   const form=one('form',dialog),first=one('button[type=submit]',form);
   assert(!first.hidden && !first.disabled && first.textContent==='Verify and view my results');
   const field=one('input[type=password]',form);
   field.focus();typePassword(field,password);
   let submitter;
   form.addEventListener('submit',event=>{submitter=event.submitter;},{once:true});
   form.requestSubmit();
   assert.equal(submitter,null);
   for(let i=0;i<500 && dialog.open;i++){
     assert(!form.querySelector('[role=alert]:not([hidden])'));
     await new Promise(resolve=>setTimeout(resolve,20));
   }
   assert(!dialog.open && !field.value && !one('#verified').hidden);
   assert(dash.hidden && one('#verified').textContent.includes(next.name));
   view.returnToStart();
   click('Open a saved dashboard');setFile(next.blob);
   typePassword(one('input[type=password]',dialog),password);
   await submit('Unlock',()=>!dialog.open);
   checkSample();
   assert(one('.visit-check',dash).checked);
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   console.log('PASS fictional practice from home, verified reopen, busy cancel and Escape, implicit submission locks and reopen retains selections');
 } finally {dom.window.close();}
}
async function fromPackage(){
 const view=screen(html,pathToFileURL('fictional.html').href,1200);
 const {dom,dash,errors,requests,dialog,one,click,tab,checkFiles,importRecords}=view;
 const patient='Patient/Synthetic',date='2024-09-25';
 const pkg={format:'lhv-intake-1',issuer:'Example source',patient,notes:[{id:'visit1',revision:'v1',kind:'Visit',date,text:'Test encounter'}],encounters:[],warnings:[],results:[{
   row:{patient,date,test:'Test X',value:'2',unit:'u',source:'Center'},
   meta:{id:'Observation/test',lab:true,visitId:'visit1',revision:'v1'}
 }]};
 try{
  click('Import medical records');
  await checkFiles(JSON.stringify(pkg));
  assert(dash.hidden);
  await importRecords({keepPrompt:true});
  await protection(view);
  await generatedPassword(view);
  tab('Results');
  const row=one('tbody tr',dash);
  assert(!row.textContent.includes('Change visit link'));
  click('View linked visit',row);assert(dialog.textContent.includes('Test encounter'));click('Close',dialog);
  click('My focus',dash);assert(!dialog.querySelector('select[aria-label="Saved question"]'));click('Cancel',dialog);
  await interruptedVerification(view,'pagehide');
  assert.equal(errors.length,0);assert.equal(requests.length,0);
  console.log('PASS source visit opens read-only, no picker without questions, interrupted verification clears the page');
 }finally{dom.window.close();}
}
// Two issuing systems can reuse the same observation ID and collection
// details. A later unresolved change must affect only its own chart.
async function combined(){
 const {dom,dash,errors,requests,downloads,dialog,one,click,tab,setFile,wait,submit,checkFiles,importRecords,downloadRecord,verifyAndLock}=
   screen(html,pathToFileURL('fictional.html').href,375);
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
   await wait(()=>dialog.querySelector('[role=alert]:not([hidden])'));
   const alert=one('[role=alert]',dialog).textContent;
   assert.match(alert,reason);
   assert.match(alert,/No changes were made/);
   assert.equal(dash.textContent,before);
   assert(!dialog.querySelector('input[type=checkbox]'));
   click('Cancel',dialog);
 };
 try {
   click('Import medical records');
   await failed(/File 2 of 2.*invalid JSON/,a,'{');
   assert(dash.hidden);
   click('Import medical records');
   await failed(/mismatched local agent labels/,b,wrapper('Potassium'));
   assert(dash.hidden);
   click('Import medical records');
   await checkFiles(b,a,a);
   assert.equal(dialog.querySelectorAll('.intake-chart').length,2);
   for(const item of ['3 files','2 source charts','Patient/A','Patient/B','Example A','Example B',
     '2 new','1 unchanged','0 held','Agent labels · 2'])assert(dialog.textContent.includes(item),item);
   click('Cancel',dialog);
   assert(dash.hidden && dash.textContent==='');
   click('Import medical records');
   click('Help me get my records',dialog);
   click('I already have files',dialog);
   await checkFiles(wrapper('Sodium'),b,a);
   const windows=[...dialog.querySelectorAll('.guide-window')];
   assert.equal(windows.length,2);
   const windowsBySource=new Map(windows.map(node=>[one('bdi',node).textContent,node]));
   one('.guide-through',windowsBySource.get('Example A')).value='2025-05-31';
   one('.guide-through',windowsBySource.get('Example B')).value='2025-07-31';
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
   const file=await downloadRecord(pass,{dataOnly:true});
   const saved=await file.blob.text();
   for(const item of ['Example A','Example B','Patient/A','Patient/B'])assert(!saved.includes(item));
   await verifyAndLock(file,pass);
   click('Open a saved dashboard');setFile(saved);one('input[type=password]',dialog).value=pass;
   await submit('Unlock',()=>!dialog.open);
   tab('History');
   assert.equal(dash.querySelectorAll('.list-item').length,2);
   for(const value of ['134 mmol/L','138 mmol/L'])assert(dash.textContent.includes(value));
   tab('Results');
   assert.equal(rows().length,1);
   assert(rows()[0].textContent.includes('135 mmol/L'));
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(downloads.length,1);
   click('Add data');click('Help me get my records',dialog);
   const cards=[...dialog.querySelectorAll('.guide-cards .guide-window')];
   assert.equal(cards.length,2);
   const plans=new Map(cards.map(node=>[one('bdi',node).textContent,one('.guide-next',node).textContent]));
   assert.match(plans.get('Example A'),/2025-05-01/);
   assert.match(plans.get('Example B'),/2025-07-01/);
   console.log('PASS batch rollback, checked labels, chart confirmation, repeats, conflicts, blocked replay, independent dates and encrypted history');
 } catch(e) {console.error(dialog.querySelector('[role=alert]:not([hidden])')?.textContent);throw e;}
 finally{dom.window.close();}
}
async function guided(width) {
 const v=screen(html,pathToFileURL('starter.html').href,width);
 const {dom,d,errors,requests,downloads,dialog,dash,one,click,event,setFile,wait,checkFiles,importRecords,downloadRecord,verifyAndLock}=v;
 const guide='Help me get my records';
 const entered='Patient/Invented-Guide';
 const data=JSON.stringify({format:'lhv-intake-1',issuer:'Example clinic',patient:entered,
   notes:[],encounters:[],warnings:['Invented omission'],results:[{
     row:{patient:entered,date:'1961-03-12',test:'Sample',unit:'u',value:'8',source:'Sample clinic'},meta:{id:'sample',lab:true}
   }]});
 const file=new File([data],'fictional-source.json');
 try {
   v.startImport('Someone I help');
   click(guide,dialog);
   const portal=one('select',dialog);
   assert.equal(portal.options.length,11);
   for(let i=1;i<=10;i++){
     portal.value=String(i);portal.dispatchEvent(event('change'));
     assert(portal.options[i].textContent.endsWith(one('.guide-directions h3',dialog).textContent));
     assert.match(dialog.textContent,/Example downloads/);
   }
   portal.value='1';portal.dispatchEvent(event('change'));
   assert.match(dialog.textContent,/Document Center/);
   one('.guide-request summary',dialog).click();
   click('Select request text',dialog);
   const request=one('textarea',dialog);
   assert(request.readOnly && request.value.includes('FHIR R4 JSON'));
   assert.match(request.value,/all available dates/);
   assert.equal(request.selectionEnd,request.value.length);
   assert.equal(request.selectionStart,0);
   click('Check my files',dialog);
   setFile(file,new File(['%PDF-1.4'],'<invented-file>.pdf'),new File(['PK\u0003\u0004'],'download.zip'));
   await wait(()=>dialog.querySelector('[role=alert]:not([hidden])'));
   assert.equal(dialog.querySelectorAll('.guide-files li').length,3);
   assert(!dialog.querySelector('invented-file'));
   assert(one('.guide-files',dialog).textContent.includes('<invented-file>.pdf'));
   assert(dash.hidden && !downloads.length);
   setFile(file,new File(['PK\u0003\u0004'],'bad.zip'));
   await wait(()=>dialog.querySelector('[role=alert]:not([hidden])')?.textContent.includes('File 2'));
   assert(!one('.guide-files',dialog).hidden && one('.guide-files',dialog).textContent.includes('bad.zip'));
   click(guide,dialog);
   assert.equal(one('select',dialog).value,'1');
   click('I already have files',dialog);
   assert.equal(one('input[type=file]',dialog).files.length,0);
   await checkFiles(file);
   assert(one('.intake-warnings',dialog).open);
   assert.match(dialog.textContent,/What I found/);
   assert.match(dialog.textContent,/No clinical entries/);
   const end = '1961-03-31';
   one('.guide-through',dialog).value=end;
   assert.equal(one('.guide-from',dialog).value,'');
   await importRecords({keepPrompt:true});
   assert.match(one('.protection-step',dialog).textContent,/1 of 2/);
   assert(!dialog.textContent.includes('Step 5 of 5'));
   const key=web.randomUUID(),copy=await downloadRecord(key),text=await copy.blob.text();
   for (const value of [entered,file.name,'<invented-file>',key,end,'Example clinic'])assert(!text.includes(value));
   await verifyAndLock(copy,key);
   click('Open a saved dashboard');setFile(text);
   one('input[type=password]',dialog).value=key;
   await v.submit('Unlock',()=>!dialog.open);
   const showPlan=()=>{click('Add data');click(guide,dialog);};
   showPlan();
   assert(one('.guide-cards',dialog).textContent.includes('Example clinic'));
   assert.match(one('.guide-next',dialog).textContent,/1961-03-01/);
   const overlap=one('.guide-plan input[type=number]',dialog);
   overlap.value='7';overlap.dispatchEvent(event('input'));
   assert.match(one('.guide-next',dialog).textContent,/1961-03-24/);
   overlap.value='-1';overlap.dispatchEvent(event('input'));
   assert.equal(one('.guide-next',dialog).textContent,'');
   assert.match(one('[role=alert]',dialog).textContent,/whole number/);
   overlap.value='30';overlap.dispatchEvent(event('input'));
   click('I already have files',dialog);
   await checkFiles(file);
   assert.match(dialog.textContent,/No clinical changes/);
   assert(!dialog.textContent.includes('After you confirm'));
   click('Done',dialog);
   assert.equal(downloads.length,1);
   showPlan();click('I already have files',dialog);await checkFiles(file);
   click('Save export dates',dialog);
   const from=one('.guide-from',dialog),through=one('.guide-through',dialog);
   one('input[type=checkbox][required]',dialog).click();
   from.value='1961-06-01';through.value='1961-05-31';
   await v.submit('Save export dates',()=>dialog.querySelector('[role=alert]:not([hidden])'));
   assert.match(one('[role=alert]',dialog).textContent,/on or before/);
   from.value='1961-05-01';
   await v.submit('Save export dates',()=>dialog.querySelector('h2')?.textContent==='Protect your record');
   const updated=await downloadRecord(key);
   await verifyAndLock(updated,key);
   click('Open a saved dashboard');setFile(await updated.blob.text());
   one('input[type=password]',dialog).value=key;
   await v.submit('Unlock',()=>!dialog.open);
   showPlan();
   assert.match(one('.guide-next',dialog).textContent,/1961-05-01/);
   assert.match(one('.guide-cards',dialog).textContent,/1961-04-01 to 1961-04-30/);
   assert.match(one('.guide-cards',dialog).textContent,/Recorded requests \(2\)/);
   const toggle=[...dialog.querySelectorAll('summary')].find(s=>s.textContent==='Optional reminder');
   toggle.click();
   assert.equal(downloads.length,2);
   click('Download calendar event',dialog);
   const reminder=downloads.at(-1);
   assert.equal(reminder.name,'reminder.ics');
   const eventText=await reminder.blob.text();
   assert.match(eventText,/SUMMARY:Review saved files/);
   for (const value of [entered,file.name,key,end,'Example clinic']) assert(!eventText.includes(value));
   assert.equal(downloads.length,3);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   console.log('PASS guided setup',width,'ten portal routes, mixed rejection, protected export windows, overlap, gaps, replay and generic reminder');
 } finally {dom.window.close()}
}

async function autoSave(){
 const page=screen(html,pathToFileURL('fictional.html').href,1200);
 const {dom,dialog,one,click,wait,submit,typePassword,downloads}=page;
 let bytes='',pending='';
 const handle={name:'fictional.html',getFile:async()=>new Blob([bytes]),
  requestPermission:async()=> 'granted',
  createWritable:async()=>({write:async b=>{pending=b},close:async()=>{bytes=pending},abort:async()=>{}})};
 const secret=web.randomUUID();
 const status=()=>one('#record-actions').textContent;
 try{
  dom.window.showSaveFilePicker=async()=>handle;
  dom.window.showOpenFilePicker=async()=>[handle];
  one('#welcome [data-action=rehearsal]').closest('details').querySelector('summary').click();
  click('Practice a protected save',one('#welcome'));
  click('Use my own password',dialog);
  for(const field of ['.protect-password','.protect-repeat'])typePassword(one(field,dialog),secret);
  one('.protect-saved',dialog).click();
  await submit('Save and enable AutoSave',()=>dialog.textContent.includes('Verify and enable AutoSave'));
  const password=one('input[type=password]',dialog);
  typePassword(password,web.randomUUID());
  await submit('Verify and enable AutoSave',()=>dialog.querySelector('[role=alert]:not([hidden])'));
  assert(!password.value && !status().includes('AutoSave on'));
  typePassword(password,secret);
  await submit('Verify and enable AutoSave',()=>!dialog.open);
  assert(status().includes('AutoSave on') && !bytes.includes(secret));
  const original=bytes;
  click('Save As');click('Cancel',dialog);
  assert(status().includes('AutoSave on'));
  click('Create Backup');await wait(()=>downloads.length===1);
  assert.equal(await downloads[0].blob.text(),original);
  click('Pause AutoSave');click('Enable AutoSave');
  await wait(()=>status().includes('AutoSave on'));
  click('My focus');
  const q=one('textarea',dialog);
  q.value='Fictional question about a test';
  q.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  one('form',dialog).requestSubmit();
  await wait(()=>!dialog.open);
  assert(status().includes('Unsaved changes'));
  click('Lock');click('Cancel',dialog);
  await wait(()=>bytes!==original && !status().includes('Unsaved changes'));
  assert(!bytes.includes('Fictional question about a test'));
  const reopened=screen(bytes,pathToFileURL(handle.name).href,1200);
  try{
   reopened.typePassword(reopened.one('input[type=password]',reopened.dialog),secret);
   await reopened.submit('Unlock',()=>!reopened.dialog.open);
   reopened.click('My focus');
   assert.equal(reopened.one('textarea',reopened.dialog).value,'Fictional question about a test');
  } finally {reopened.dom.window.close();}
  assert.deepEqual(page.requests,[]);
  console.log('PASS simulated handles, password retry, cancel, backup, reconnect, timed save and encrypted reopening');
 } finally {dom.window.close();}
}

async function recordReview(){
 const a=screen(html,pathToFileURL('blank.html').href,1280);
 const secret=web.randomUUID();
 try{
   Object.assign(a.dom.window,{Response,DecompressionStream});
   a.startImport();
   const fake=JSON.parse(require('../tests/enrich.cjs').raw());
   const med=structuredClone(fake.entry.find(e=>e.resource.resourceType==='MedicationRequest'));
   med.resource.id='demo-product';
   med.resource.medicationCodeableConcept={text:'Synthetic combo',coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'979466'}]};
   fake.entry.push(med);
   const lab=fake.entry.find(e=>e.resource.resourceType==='Observation').resource;
   lab.code={text:'Hemoglobin',coding:[{system:'http://loinc.org',code:'718-7'}]};
   lab.valueQuantity.unit='g/dL';
   for(const e of fake.entry)e.fullUrl='https://example.invalid/fhir/'+e.resource.resourceType+'/'+e.resource.id;
   await a.checkFiles(new File([JSON.stringify(fake)],'test.json'));
   assert(a.dialog.textContent.includes('Import and enrichment report'));
   await a.importRecords();a.tab('Record review');
   assert(a.dash.textContent.includes('Doctor Example'));
   assert(a.dash.textContent.includes('mesna'));
   assert(a.dash.textContent.includes('ATC subgroup · C09'));
   assert(a.dash.textContent.includes('FY 2027 · Z99.89'));
   assert(a.dash.textContent.includes('LOINC 718-7 · Hemoglobin [Mass/volume] in Blood'));
   const terms=a.one('input[aria-label="Search record terms"]');
   terms.value='losartan';terms.dispatchEvent(a.event('input'));
   assert(a.dash.textContent.includes('Synthetic combo'));
   terms.value='';terms.dispatchEvent(a.event('input'));
   assert(a.dash.textContent.includes('1 of 2 with readable'));
   a.one('input[aria-label="Search note passages"]').value='fictional symptom';
   a.click('Find passages',a.dash);
   assert(a.dash.textContent.includes('<b>Inert</b>'));
   assert(!a.dash.querySelector('b'));
   a.click('Look up codes offline',a.dash);
   a.setFile(new File(['Z9989    Synthetic description\n'],'icd10cm_codes_2027.txt'));
   a.one('input[type=text]',a.dialog).value='Synthetic edition';
   await a.submit('Review matching names',()=>a.dialog.textContent.includes('Keep new matches'));
   a.one('input[type=checkbox]',a.dialog).click();
   await a.submit('Keep new matches',()=>!a.dialog.open);
   assert(a.dash.textContent.includes('Synthetic description'));
   const search=a.one('input[aria-label="Search record terms"]');
   search.value='Unlisted example assay';search.dispatchEvent(a.event('input'));
   a.click('Add search label',a.dash);
   const fields=a.dialog.querySelectorAll('input[type=text]');
   fields[0].value='Invented navigation group';fields[1].value='Synthetic lab index';
   a.one('input[type=checkbox]',a.dialog).click();
   await a.submit('Keep reviewed label',()=>!a.dialog.open);
   const f=await a.downloadRecord(secret),bytes=await f.blob.text();
   for(const term of ['Doctor Example','Synthetic description','Invented navigation group','fictional symptom'])assert(!bytes.includes(term));
   await a.verifyAndLock(f,secret);
   const b=screen(bytes,pathToFileURL(f.name).href,1280);
   try{
     Object.assign(b.dom.window,{Response,DecompressionStream});
     b.typePassword(b.one('input[type=password]',b.dialog),secret);
     await b.submit('Unlock',()=>!b.dialog.open);
     b.tab('Record review');
     await b.wait(()=>b.dash.textContent.includes('ATC subgroup · C09'));
     assert(b.dash.textContent.includes('FY 2027 · Z99.89'));
     assert(b.dash.textContent.includes('LOINC 718-7 · Hemoglobin [Mass/volume] in Blood'));
     for(const term of ['Doctor Example','Synthetic description','Invented navigation group','mesna'])assert(b.dash.textContent.includes(term),term);
     assert.deepEqual(b.requests,[]);
   }finally{b.dom.window.close();}
   assert.deepEqual(a.requests,[]);
   console.log('PASS review screen, terminology, plain text, custom labels, encrypted persistence and zero network requests');
 }finally{a.dom.window.close();}
}

// First save with an optional alias. A checked HTML download can leave the
// record open, but neither selecting the file nor a wrong password is enough.
async function verifyAndView(){
 const v=screen(html,pathToFileURL('blank.html').href,375);
 const {dom,d,dialog,dash,one,click,submit,typePassword,downloads,setFile}=v;
 const password=web.randomUUID(),label='Fictional local alias',birth='1985-03-04';
 const patient='Patient/InventedFirst',pkg={format:'lhv-intake-1',issuer:'Invented Origin',patient,
   notes:[],encounters:[],warnings:[],results:[{row:{patient,date:'2020-05-11',test:'Example count',unit:'u',
     value:'7',source:'Invented Origin'},meta:{id:'first',lab:true}}]};
 try {
   v.startImport('Someone I help');
   click('Enter a name or alias',dialog);
   one('input[type=text]',dialog).value=label;
   one('input[type=checkbox]',dialog).click();
   one('input[type=date]',dialog).value=birth;
   await submit('Continue to records',()=>dialog.querySelector('.intake-picker'));
   assert(!downloads.length && !dialog.querySelector('input[type=password]'));
   assert.equal(one('h1',dash).textContent,label);
   await v.checkFiles(new File([JSON.stringify(pkg)],'example.json'));
   assert(dialog.textContent.includes(label) && dialog.textContent.includes(birth));
   assert([...dialog.querySelectorAll('.guide-window input')].every(input=>!input.value && !input.required));
   await v.importRecords({keepPrompt:true});
   assert.equal(one('nav [aria-current=page]',dash).textContent,'Trends');
   assert.equal(one('h1',dash).textContent,label);
   const file=await v.downloadRecord(password), bytes=await file.blob.text();
   for(const field of [label,birth,patient,password])assert(!(file.name+bytes).includes(field));
   const pass=one('input[type=password]',dialog);
   setFile(new File([file.blob],file.name));
   typePassword(pass,web.randomUUID());
   await submit('Verify and view my results',()=>dialog.querySelector('[role=alert]:not([hidden])'));
   assert(!pass.value && !dash.hidden && one('#record-actions').textContent.includes('Unsaved changes'));
   typePassword(pass,password);
   await submit('Verify and view my results',()=>!dialog.open);
   assert(!pass.value && !dash.hidden && one('#verified').hidden && one('#welcome').hidden);
   assert.equal(one('nav [aria-current=page]',dash).textContent,'Trends');
   assert.equal(one('h1',dash).textContent,label);
   assert(one('#record-actions').textContent.includes('File verified · No new changes'));
   assert(one('#record-actions').textContent.includes(file.name));
   assert(!d.querySelector('input[type=password]'));
   const leaving=new dom.window.Event('beforeunload',{cancelable:true});
   dom.window.dispatchEvent(leaving);
   assert(!leaving.defaultPrevented);
   assert.equal(downloads.length,1);
   click('Lock');click('Lock and close',dialog);
   assert(dash.hidden && !dash.textContent && !one('#record-actions').textContent);
   click('Open a saved dashboard');
   setFile(file.blob);
   typePassword(one('input[type=password]',dialog),password);
   await submit('Unlock',()=>!dialog.open);
   assert.equal(one('h1',dash).textContent,label);
   v.tab('Results');
   assert(dash.textContent.includes('Example count'));
   assert.equal(downloads.length,1);
   assert.deepEqual(v.requests,[]);assert.deepEqual(v.errors,[]);
   console.log('PASS alias before first import, single verified save, open Trends, lock and reopen');
 }finally{dom.window.close();}
}
async function emptyProfile(){
 const a=screen(html,pathToFileURL('blank.html').href,1280);
 const password=web.randomUUID(), label='Invented Profile', birth='1990-01-02';
 try {
   a.startImport();
   a.click('Enter a name or alias',a.dialog);
   a.one('input[type=text]',a.dialog).value=label;
   a.one('input[type=date]',a.dialog).value=birth;
   await a.submit('Save an empty dashboard',()=>a.dialog.querySelector('.protect-file'));
   const file=await a.downloadRecord(password), bytes=await file.blob.text();
   assert(!bytes.includes(label) && !bytes.includes(birth));
   await a.verifyAndLock(file,password);
   const b=screen(bytes,pathToFileURL(file.name).href,1280);
   try {
     b.typePassword(b.one('input[type=password]',b.dialog),password);
     await b.submit('Unlock',()=>!b.dialog.open);
     assert.equal(b.one('h1',b.dash).textContent,label);
     b.click('Add data',b.dash);
     b.click('Help me get my records',b.dialog);
     assert(b.one('select',b.dialog));
     b.click('I already have files',b.dialog);
     assert(b.one('input[type=file]',b.dialog));
     const patient='Patient/Example', record={format:'lhv-intake-1',issuer:'Example clinic',patient,
       notes:[],encounters:[],warnings:[],results:[{row:{patient,date:'2020-03-12',test:'Sample',unit:'u',value:'8',source:'Example clinic'},meta:{id:'sample',lab:true}}]};
     await b.checkFiles(new File([JSON.stringify(record)],'example.json'));
     assert(b.dialog.textContent.includes(label) && b.dialog.textContent.includes(birth));
     await b.importRecords({keepPrompt:true});
     const saved=await b.downloadRecord(password);
     await b.verifyAndLock(saved,password);
     const c=screen(await saved.blob.text(),pathToFileURL(saved.name).href,1280);
     try {
       c.typePassword(c.one('input[type=password]',c.dialog),password);
       await c.submit('Unlock',()=>!c.dialog.open);
       assert.equal(c.one('h1',c.dash).textContent,label);
       c.tab('Results');assert(c.dash.textContent.includes('Sample'));
     }finally{c.dom.window.close();}
     assert.deepEqual(b.requests,[]);
   }finally{b.dom.window.close();}
   console.log('PASS encrypted empty profile, manual verification, reopen and export path');
 }finally{a.dom.window.close();}
}

(async()=>{await verifyAndView();await recordReview();await emptyProfile();await autoSave();await guided(375);await guided(1366);await portable();await rehearsal();await qa(1366);await qa(375);await fromPackage();await combined()})().catch(e=>{console.error(e);process.exitCode=1});
