// SPDX-License-Identifier: 0BSD
// Optional DOM exercise with invented CDA, a local ZIP and a simulated folder picker.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const {screen}=require('./workflow.cjs');
const html=fs.readFileSync('offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html','utf8');
const {dom,dash,dialog,event,errors,requests,one,click,tab,startImport,setFile,wait,submit,importRecords,downloadRecord,verifyAndLock}=
  screen(html,pathToFileURL('fictional.html').href,1200);
Object.assign(dom.window,{Response,DecompressionStream,CompressionStream,ReadableStream});
const xml=`<?xml version="1.0" encoding="UTF-8"?>
<ClinicalDocument xmlns="urn:hl7-org:v3" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
 <id root="2.25.10001" extension="fiction-document"/>
 <code code="34133-9" codeSystem="2.16.840.1.113883.6.1"/>
 <effectiveTime value="20250304"/>
 <recordTarget><patientRole><id root="2.25.10002" extension="fiction-person"/></patientRole></recordTarget>
 <component><structuredBody><component><section>
  <code code="30954-2" codeSystem="2.16.840.1.113883.6.1"/>
  <entry><observation classCode="OBS" moodCode="EVN">
   <id root="2.25.10003" extension="fiction-draw"/>
   <code code="2823-3" codeSystem="2.16.840.1.113883.6.1" displayName="Potassium"/>
   <statusCode code="completed"/><effectiveTime value="20250303"/>
   <value xsi:type="PQ" value="4.27" unit="mmol/L"/>
  </observation></entry>
 </section></component></structuredBody></component>
</ClinicalDocument>`;
const issuer='Invented East Practice';
const complete=xml.replace('</patientRole>',
  '<patient><name><given>Fictional</given><family>Example</family></name><birthTime value="19920101"/></patient></patientRole>')
  .replace('</recordTarget>',`</recordTarget>
 <custodian><assignedCustodian><representedCustodianOrganization>
 <id root="2.25.10005" extension="example-east"/><name>${issuer}</name>
 </representedCustodianOrganization></assignedCustodian></custodian>`);
const loose=(body=complete)=>new File([body],'DOC.xml',{type:'application/xml'});
const archive=()=>new File([execFileSync('python3',['-c',`import io,sys,zipfile
b=io.BytesIO()
with zipfile.ZipFile(b,'w',compression=zipfile.ZIP_DEFLATED) as z:
 z.writestr('IHE_XDM/SUBSET01/DOC.xml',sys.stdin.buffer.read())
 z.writestr('Instructions.pdf',b'%PDF-1.4 Fiction only')
sys.stdout.buffer.write(b.getvalue())`],{input:complete})],'fiction.zip');
const folder=(root='Fiction')=>{
  const f=loose();
  Object.defineProperty(f,'webkitRelativePath',{value:root+'/IHE_XDM/SUBSET01/DOC.xml'});
  return f;
};
const ready=()=>dialog.querySelector('h2')?.textContent==='Are these the right records?';
const files='input[data-cda-files]',directory='input[webkitdirectory]';
function select(selector,file){
  const picker=one(selector,dialog), isFolder=selector===directory;
  // The visible button must invoke its own picker directly from a click.
  let invoked=false;
  picker.addEventListener('click',e=>{e.preventDefault();invoked=true;},{once:true});
  click(isFolder?'Choose MyChart folder':'Choose ZIP or XML files',dialog);
  assert(invoked && picker.multiple);
  Object.defineProperty(picker,'files',{configurable:true,value:[file]});
  picker.dispatchEvent(event('change'));
}
async function review(selector,file){
  select(selector,file);
  await wait(ready);
  assert(dialog.textContent.includes(issuer));
  assert(dialog.textContent.includes('Fictional Example'));
  assert(!dialog.querySelector('.intake-source'));
  const summary=one('.cda-review',dialog);
  const figures=[...summary.querySelectorAll('.cda-figures dt')].map(node=>node.textContent);
  assert.deepEqual(figures,['Found','Repeats','Ready','Held','Skipped']);
  assert.equal(one('.cda-figures .ready dd',summary).textContent,'1');
  assert.match(summary.textContent,/Check the person on every original/);
  const controls=[...summary.querySelectorAll(':scope > details')];
  assert.deepEqual(controls.map(d=>one('summary',d).textContent),
    ['Review imported information','View excluded information','Show technical details']);
  for(const control of controls){
    assert(!control.open);
    one('summary',control).click();
    assert(control.open);
    for(const list of control.querySelectorAll('.cda-review-list'))assert(list.children.length<=12);
    const next=[...control.querySelectorAll('button')].find(b=>b.textContent==='Next'&&!b.disabled);
    if(next){
      const segment=next.closest('.cda-pages');
      next.click();assert.match(segment.textContent,/Page 2 of/);
      click('Previous',segment);assert.match(segment.textContent,/Page 1 of/);
    }
    one('summary',control).click();
  }
  assert.match(controls[0].textContent,/1 observation/);
  if(file.name.endsWith('.zip')){
    assert.match(controls[1].textContent,/Coverage notice/);
    const gap=one('.intake-summary > .notice',dialog);
    assert(!gap.closest('details,[hidden]'));
    assert.match(gap.textContent,/Files left out · 1 PDF/);
  }
  assert.match(controls[2].textContent,/CDA received/);
  assert(!summary.textContent.includes('CDA review v1 · begin'));
}
(async()=>{
  startImport();
  click('Help me get my records',dialog);
  const portal=one('select',dialog);
  portal.value='1';portal.dispatchEvent(event('change'));
  assert.match(dialog.textContent,/Choose MyChart folder/);
  click('Check my files',dialog);
  // Cancelling while the initial read is in flight must invalidate the result.
  select(files,loose());
  click('Cancel',dialog);
  await new Promise(resolve=>setTimeout(resolve,50));
  assert(!dialog.open && dash.hidden);
  click('Import medical records');
  // A broad parent folder has no permission to inspect even a plausible file.
  let reads=0;
  const broad=folder('Downloads');
  for(const method of ['arrayBuffer','text','slice','stream']){
    const load=broad[method].bind(broad);
    broad[method]=(...args)=>{reads++;return load(...args);};
  }
  select(directory,broad);
  await wait(()=>dialog.querySelector('.guide-files input[type=checkbox]'));
  assert.equal(reads,0);
  assert(!one('.guide-files input[type=checkbox]',dialog).checked);
  await submit('Check files',()=>dialog.querySelector('[role=alert]:not([hidden])'));
  assert(!reads && !ready() && dash.hidden);
  click('Cancel',dialog);

  // Missing source asks exactly once, before any record can be committed.
  click('Import medical records');
  select(files,loose(xml));
  await wait(()=>dialog.querySelector('.intake-source:not([hidden])'));
  const source=one('.intake-source input[type=text]',dialog);
  assert.match(dialog.textContent,/Which hospital or clinic sent these records/);
  assert(!source.value && !dialog.querySelector('input[type=checkbox]') && dash.hidden);
  source.value=issuer;
  source.dispatchEvent(event('input'));
  await submit('Check files',ready);
  assert(dialog.textContent.includes(issuer) && !one('form',dialog).checkValidity());
  click('Cancel',dialog);
  assert(!dialog.open && dash.hidden && !dash.textContent);

  startImport();
  await review(files,archive());
  assert(dash.hidden && !dash.textContent);
  assert.deepEqual([...dialog.querySelectorAll('.intake-identity dd')].map(el=>el.textContent),
    [issuer,'Fictional Example','1992-01-01','2025-03-03']);
  const name=one('.intake-profile input[type=text]',dialog);
  const birth=one('.intake-profile input[type=date]',dialog);
  assert(!name.value && !birth.value && !dialog.querySelector('.guide-window'));
  click('Use details from these records',dialog);
  assert.equal(name.value,'Fictional Example');
  assert.equal(birth.value,'1992-01-01');
  const confirm=one('input[type=checkbox][required]',dialog);
  assert(!confirm.checked);
  birth.value='1992-01-02';
  confirm.click();
  await submit('Yes, add these records',()=>dialog.querySelector('[role=alert]:not([hidden])'));
  assert.match(one('[role=alert]',dialog).textContent,/birth dates differ/i);
  assert(dash.hidden && !dash.textContent);
  confirm.click();
  birth.value='1992-01-01';
  name.value='Example alias';
  await importRecords({keepPrompt:true,cda:true});
  assert.equal(one('h1',dash).textContent,'Example alias');
  assert.equal(one('nav [aria-current=page]',dash).textContent,'Trends');
  // A verified custodian receives a compact display alias, not a long hash.
  const captions=[...dash.querySelectorAll('.tr-choice small,.tr-card summary,.plot-name small')];
  assert(captions.length&&captions.some(n=>/Clinical document source 1/.test(n.textContent)));
  assert(captions.every(n=>!n.textContent.includes('cda-org-')));
  assert([...dash.querySelectorAll('.tr-card details:not([open])')].some(n=>/Original source identifiers · cda-org-[a-f0-9]{64}/.test(n.textContent)));

  const pass=randomUUID(),file=await downloadRecord(pass);
  const text=await file.blob.text();
  for(const value of [issuer,'Fictional Example','Example alias','1992-01-01','fiction-draw','fiction-person',pass])assert(!text.includes(value));
  await verifyAndLock(file,pass);
  click('Open a saved dashboard');setFile(text);
  one('input[type=password]',dialog).value=pass;
  await submit('Unlock',()=>!dialog.open);
  tab('Results');
  assert.match(dash.textContent,/4\.27/);
  tab('Record review');
  assert.match(dash.textContent,/CDA received/);
  for(const [selector,source] of [[directory,folder],[files,loose]]){
    click('Add data');
    await review(selector,source());
    assert.match(dialog.textContent,/current record is unchanged/i);
    assert(!dialog.querySelector('.intake-profile,input[type=checkbox][required]'));
    assert.match(dialog.textContent,/Example alias/);
    click('Done',dialog);
    assert(!dialog.open);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS MyChart guide, cancel, broad folder, missing hospital, automatic ZIP review, save, reopen, folder and XML replay. No requests.');
})().catch(e=>{
  console.error(e,errors,dialog.querySelector('[role=alert]:not([hidden])')?.textContent,dialog.textContent.slice(0,900));
  process.exitCode=1;
}).finally(()=>dom.window.close());
