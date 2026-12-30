// SPDX-License-Identifier: 0BSD
// Exercise the unmodified offline viewer with an invented R4 collection only.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {webcrypto} = require('node:crypto');
const {pathToFileURL} = require('node:url');
const {screen} = require('./workflow.cjs');

const issuer='https://fiction.example/fhir', subject={reference:'Patient/Synthetic'};
const start='2025-01-01', end='2025-02-05';
function collection() {
  const resources=[
    {resourceType:'EpisodeOfCare',id:'arc',status:'finished',patient:subject,period:{start,end}}
  ];
  for (const [id,code,date,value] of [['arrival','EMER',start,13],['return','AMB',end,21]]) {
    resources.push({resourceType:'Encounter',id,subject,status:'finished',period:{start:date,end:date},
      class:{system:'http://terminology.hl7.org/CodeSystem/v3-ActCode',code},
      episodeOfCare:[{reference:'EpisodeOfCare/arc'}]},
    {resourceType:'Observation',id,subject,status:'final',effectiveDateTime:date,
      encounter:{reference:'Encounter/'+id},performer:[{display:'Fiction Lab'}],
      category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:'laboratory'}]}],
      bodySite:{text:'Right sample hand'},code:{text:'Test panel'},component:['Alpha','Beta'].map((text,i)=>({
        code:{text},valueQuantity:{value:value+i,unit:'g'}
      }))});
  }
  const med={subject,status:'completed',medicationCodeableConcept:{text:'Fictional preparation'}};
  const encounter={reference:'Encounter/arrival'};
  resources.push({...med,resourceType:'MedicationRequest',id:'order',intent:'order',authoredOn:start,encounter},
    {...med,resourceType:'MedicationAdministration',id:'given',effectiveDateTime:start,context:encounter});
  return JSON.stringify({resourceType:'Bundle',type:'collection',entry:resources.map(resource=>({
    resource,fullUrl:[issuer,resource.resourceType,resource.id].join('/')
  }))});
}

async function run() {
  const html=execFileSync('python3',['-B','-c','import sys;sys.path.insert(0,"scripts");import build;sys.stdout.buffer.write(build.render())'],
    {encoding:'utf8',maxBuffer:100e6});
  const {dom,dash,dialog,event,errors,requests,downloads,one,click,tab,moreWays,setFile,wait,submit,checkFiles,importRecords,downloadRecord,verifyAndLock}=
    screen(html,pathToFileURL('fictional.html').href,1200);
  const control=name=>one('[aria-label="'+name+'"]',dash);
  function choose(name,match) {
    const select=control(name), option=[...select.options].find(o=>match.test(o.textContent));
    assert(option,name);
    select.value=option.value;
    select.dispatchEvent(event('change'));
  }
  const selected=()=>one('#visit-count',dash).textContent;
  function checkLinks(restored) {
    tab('Results');
    const rows=[...dash.querySelectorAll('tbody tr')];
    assert.equal(rows.length,4);
    for (const [date,id] of [[start,'arrival'],[end,'return']]) {
      const row=rows.find(r=>r.textContent.includes(date) && r.textContent.includes('Beta'));
      assert(row,date);
      const pick=one('.visit-check',row);
      assert.equal(pick.checked,restored && date===end);
      if (!restored && date===end) pick.click();
      click('View linked visit',row);
      assert(dialog.textContent.includes('Encounter/'+id));
      click('Close',dialog);
    }
    assert.equal(selected(),'1');
  }
  function checkPair(restored) {
    tab('Compare visits');
    if (!restored) {
      choose('Measurement',/^Beta/);
      choose('Days on each side',/^7 days$/);
      assert.match(one('.ep-gap',dash).textContent,/Suggested follow-up.*35 calendar days/);
      assert.match(one('.ep-target',dash).textContent,/Outpatient.*Same episode/);
      click('Open episode note',dash);
      assert(dialog.textContent.includes('EpisodeOfCare/arc'));
      click('Close',dialog);
      click('Confirm pair',dash);
    }
    assert.equal(control('Days on each side').value,'7');
    assert.match(control('Measurement').selectedOptions[0].textContent,/^Beta/);
    assert.match(one('.ep-episode',dash).textContent,/Family confirmed.*35 calendar days.*First eligible follow-up result minus first eligible acute result · \+8 g/);
  }
  function checkTreatment(restored) {
    tab('Medications');
    const batch=one('.treatment-batch',dash);
    batch.closest('details').open=true;
    assert(dash.textContent.includes('MedicationRequest/order'));
    assert(dash.textContent.includes('MedicationAdministration/given'));
    if (!restored) {
      choose('Medication label',/^Fictional preparation/);
      choose('First measurement',/^Beta/);
    }
    assert.match(control('First measurement').selectedOptions[0].textContent,/^Beta/);
    assert.match(batch.textContent,/1 completed administration.*1 other record excluded/);
    assert.equal(batch.querySelectorAll('.ep-list input:checked').length,1);
    const consent=control('Confirm administration sources');
    assert(!consent.checked);
    click('Compare administrations',batch);
    assert(!batch.querySelector('.treatment-event'));
    consent.click();
    click('Compare administrations',batch);
    assert.equal(batch.querySelectorAll('.treatment-event').length,1);
    assert.match(one('.treatment-test',batch).textContent,/Beta.*14 g.*35 days later.*22 g/s);
  }
  try {
    // Selecting a complete export reviews the file immediately. Cancelling
    // the review must never start a dashboard or ask for a password.
    click('Import medical records');
    await checkFiles(new File([collection()],'case.json',{type:'application/json'}));
    assert.equal(one('.intake-chart > span > bdi',dialog).textContent,issuer);
    assert(dash.hidden && !one('form',dialog).checkValidity());
    click('Cancel',dialog);
    assert(!dialog.open && dash.hidden && !dash.textContent);

    // A file without a server base needs an explicit, verified source.
    const missing=JSON.parse(collection());
    for(const entry of missing.entry) delete entry.fullUrl;
    click('Import medical records');
    setFile(new File([JSON.stringify(missing)],'no-source.json'));
    await wait(()=>dialog.querySelector('[role=alert]:not([hidden])'));
    assert(dash.hidden && !dash.textContent);
    assert.match(one('[role=alert]',dialog).textContent,/issuing system|server base/i);
    const source=one('details[open] input[type=text]',dialog);
    assert.equal(source.value,'');
    assert(!one('button[type=submit]',dialog).hidden);
    source.value='Previous example source';
    // A replacement drop must not reuse the issuer typed for the earlier
    // selection. The literal file name is untrusted display text.
    const filename='<image-tag>.json';
    const drop=new dom.window.Event('drop',{bubbles:true,cancelable:true});
    Object.defineProperty(drop,'dataTransfer',{value:{
      files:[new File([JSON.stringify(missing)],filename)],types:['Files']
    }});
    one('.intake-picker',dialog).dispatchEvent(drop);
    assert(drop.defaultPrevented);
    await wait(()=>dialog.querySelector('[role=alert]:not([hidden])'));
    assert.equal(source.value,'');
    assert.match(one('[role=alert]',dialog).textContent,/issuing system/i);
    source.value=issuer;
    await submit('Check files',()=>dialog.querySelector('h2')?.textContent==='Confirm source charts');
    assert.equal(one('.intake-chart > span > bdi',dialog).textContent,issuer);
    assert.equal(one('.intake-files li',dialog).textContent,filename);
    assert(!dialog.querySelector('image-tag') && !dialog.textContent.includes('Previous example source'));
    click('Cancel',dialog);
    assert(!dialog.open && dash.hidden && !dash.textContent);

    // Collect only missing FHIR issuers, in selection order. The middle
    // file identifies itself. No chart changes until the one final consent.
    const simple=id=>JSON.stringify({resourceType:'Observation',id,subject,status:'final',
      effectiveDateTime:start,code:{text:'Fictional example'},valueQuantity:{value:7,unit:'g'}});
    const first=new File([simple('a')],'first.json'), second=new File([simple('b')],'<second-file>.json');
    const sourceA='Fictional clinic A', sourceB='Fictional clinic B';
    const alert=()=>dialog.querySelector('[role=alert]:not([hidden])');
    const awaitingSource=async(number,total,name)=>{
      await wait(alert);
      assert.match(alert().textContent,/issuing system/);
      const box=one('.intake-source:not([hidden])',dialog);
      assert.equal(one('label span',box).textContent,'Issuing system for file '+number+' of '+total);
      assert.equal(one('bdi',box).textContent,name);
      const question=one('input[type=text]',box);
      assert.equal(question.value,'');
      assert(!dialog.querySelector('second-file,input[type=checkbox]'));
      assert(dash.hidden && !dash.textContent && !downloads.length);
      return question;
    };
    const verifySource=async(number,total,name,value)=>{
      const question=await awaitingSource(number,total,name);
      question.value=value;
      click('Check files',dialog);
    };
    const ready=()=>dialog.querySelector('h2')?.textContent==='Confirm source charts';
    click('Import medical records');
    setFile(first,new File([collection()],'inferred.json'),second);
    await verifySource(1,3,first.name,sourceA);
    await verifySource(3,3,second.name,sourceB);
    await wait(ready);
    const charts=[...dialog.querySelectorAll('.intake-chart')];
    assert.equal(charts.length,3);
    for(const [i,label] of [sourceA,issuer,sourceB].entries())
      assert(charts.some(el=>el.querySelector(':scope > span > bdi')?.textContent===label && el.textContent.includes('File '+(i+1))));
    assert.equal(dialog.querySelectorAll('input[type=checkbox]').length,1);
    assert(!one('form',dialog).checkValidity() && dash.hidden && !dash.textContent);
    click('Cancel',dialog);

    // Replacement discards the entire unfinished selection. Exact copies
    // cannot be assigned to different issuers even with distinct file names.
    click('Import medical records');
    setFile(first,second);
    await verifySource(1,2,first.name,sourceA);
    (await awaitingSource(2,2,second.name)).value=sourceB;
    const duplicate=new File([simple('a')],'copy.json');
    setFile(first,duplicate);
    await verifySource(1,2,first.name,sourceB);
    await verifySource(2,2,duplicate.name,sourceA);
    await wait(alert);
    assert.match(alert().textContent,/identical.*issuing systems differ/);
    assert(one('.intake-source',dialog).hidden && !one('input[type=text]',dialog).value);
    assert(!dialog.querySelector('input[type=checkbox]') && dash.hidden && !dash.textContent);
    click('Check files',dialog);
    await verifySource(1,2,first.name,sourceA);
    await verifySource(2,2,duplicate.name,sourceA);
    await wait(ready);
    assert.equal(dialog.querySelectorAll('.intake-chart').length,1);
    assert(dialog.textContent.includes('1 new') && dialog.textContent.includes('1 unchanged'));
    assert(!dialog.textContent.includes(sourceB));
    click('Cancel',dialog);
    assert(!dialog.open && dash.hidden && !dash.textContent && !downloads.length);
    console.log('PASS per-file issuer prompts, inferred sources, batch replacement, duplicate protection and retry');

    click('Import medical records');moreWays('FHIR');
    assert.equal(one('select[aria-label="FHIR import type"]',dialog).value,'full');
    setFile(collection());
    await submit('Review file',()=>dialog.querySelector('h2')?.textContent==='Confirm source charts');
    for (const item of [issuer,subject.reference,'4 results','2 visits with details','4 visit links','Episodes of care · 1'])
      assert(dialog.textContent.includes(item),item);
    assert(dash.hidden && !one('form',dialog).checkValidity());
    await importRecords();
    checkLinks(false);checkPair(false);checkTreatment(false);

    assert.equal(downloads.length,0);
    const pass=webcrypto.randomUUID();
    const file=await downloadRecord(pass);
    const saved=await file.blob.text();
    for (const item of [issuer,subject.reference,'Fictional preparation','Encounter/arrival',pass])
      assert(!(file.name+saved).includes(item));
    await verifyAndLock(file,pass);
    click('Open a saved dashboard');setFile(saved);
    one('input[type=password]',dialog).value=pass;
    await submit('Unlock',()=>!dialog.open);
    checkLinks(true);checkPair(true);checkTreatment(true);
    one('#visit-count',dash).parentElement.click();
    assert.match(dash.textContent,/Right sample hand/);
    click('Print brief',dash);
    const preview=one('[aria-label="Visit summary print preview"]',dialog).shadowRoot;
    assert.match(preview.textContent,/Right sample hand/);
    one('.approve-readable',dialog).click();
    click('Download summary',dialog);
    const report=await downloads.at(-1).blob.text();
    const printed=new dom.window.DOMParser().parseFromString(report,'text/html');
    assert(preview.querySelector('body').isEqualNode(printed.body));
    assert.match(printed.body.textContent,/Right sample hand/);
    // A full FHIR file opened first through the dedicated tab is also
    // recognized by the default EHR picker after an encrypted round trip.
    click('Add data',dash);
    await checkFiles(collection());
    for (const item of [issuer,subject.reference,'4 results','4 visit links','The current record is unchanged.'])
      assert(dialog.textContent.includes(item),item);
    assert(!dialog.querySelector('form,input[type=checkbox]'));
    click('Done',dialog);
    assert.equal(selected(),'1');
    // The EHR screen handles an entire withdrawn observation together.
    // Both components and the selected result leave the current record.
    const update=JSON.parse(collection());
    const entry=update.entry.find(e=>e.fullUrl===issuer+'/Observation/return');
    entry.resource.status='entered-in-error';
    update.entry=[entry];
    click('Add data',dash);
    await checkFiles(JSON.stringify(update));
    assert(dialog.textContent.includes('1 withdrawal'));
    assert(dialog.textContent.includes('2 results removed from current views'));
    assert.equal(selected(),'1');
    await importRecords();
    assert.equal(selected(),'0');
    const remaining=()=>{
      tab('Results');
      const rows=[...dash.querySelectorAll('tbody tr')];
      assert.equal(rows.length,2);
      assert(rows.every(r=>r.textContent.includes(start) && !r.textContent.includes(end)));
    };
    remaining();
    tab('History');
    const prior=[...dash.querySelectorAll('.list-item')];
    assert.equal(prior.length,2);
    assert(prior.every(r=>r.textContent.includes(end) && r.textContent.includes('Withdrawn')));
    click('Add data',dash);
    await checkFiles(collection());
    assert(dialog.textContent.includes('2 older or blocked versions'));
    assert(dialog.textContent.includes('The current record is unchanged.'));
    click('Done',dialog);
    remaining();
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS automatic R4 review, dropped file source reset, explicit FHIR tab, linked panels, 35-day follow-up, administration vs order, encrypted selections and panel withdrawal');
  } catch (err) {
    console.error(dialog.querySelector('[role=alert]:not([hidden])')?.textContent);
    throw err;
  } finally { dom.window.close(); }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
