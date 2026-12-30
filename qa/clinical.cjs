// SPDX-License-Identifier: 0BSD
const fs=require('fs'),assert=require('assert/strict');
const {screen}=require('./workflow.cjs');
const subject={reference:'Patient/Fictional'};
const resources=[['variant','55764-5',{valueString:'Detected'}],['filter','98979-8',{valueQuantity:{value:91,unit:'mL/min/1.73m2'}}]].map(([id,code,value])=>({resourceType:'Observation',subject,id,status:'final',code:{coding:[{system:'http://loinc.org',code,display:'EGFR'}]},effectiveDateTime:'2025-01-10',...value}));
resources.push({resourceType:'Immunization',patient:subject,id:'im',status:'completed',occurrenceDateTime:'2023-09-01',vaccineCode:{coding:[{system:'http://hl7.org/fhir/sid/cvx',code:'03',display:'Fictional'}]}});
const bundle={resourceType:'Bundle',type:'collection',entry:resources.map(resource=>({resource,fullUrl:'https://example.invalid/fhir/'+resource.resourceType+'/'+resource.id}))};
const html=fs.readFileSync('offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html','utf8');
const {dom,dash,event,errors,requests,click,tab,checkFiles,wait,importRecords}=screen(html,require('node:url').pathToFileURL('fictional.html').href,1200);
Object.assign(dom.window,{Response,DecompressionStream,CompressionStream,ReadableStream});
(async()=>{
  click('Import medical records');
  await checkFiles(new File([JSON.stringify(bundle)],'case.json',{type:'application/json'}));
  await importRecords();tab('Record review');
  const panel=[...dash.querySelectorAll('summary')].find(v=>v.textContent.startsWith('Clinical findings')).parentElement;
  panel.open=true;
  await wait(()=>panel.querySelector('select[aria-label="Domain"]'));
  const control=panel.querySelector('select[aria-label="Domain"]');
  for(const domain of ['Molecular genetics','Kidney function','Immunization']){
    control.value=domain;control.dispatchEvent(event('change'));
    assert(panel.textContent.includes('1 matching entr'),domain);
  }
  const entry=panel.querySelector('details');
  entry.open=true;
  await wait(()=>entry.textContent.includes('MMR'));
  click('Search reference names too',panel);
  await wait(()=>panel.textContent.includes('Reference search enabled'));
  const input=panel.querySelector('input[placeholder="Exact code, symbol or term"]');
  for(const [type,q,term] of [['Gene','HGNC:3236','epidermal growth factor receptor'],['UCUM','g','gram'],['NPI','1003000126','NPPES · December 14']]){
    panel.querySelector('select[aria-label="Reference"]').value=type;
    input.value=q;click('Look up',panel);
    await wait(()=>panel.textContent.includes(type==='UCUM'?'gram':term));
  }
  assert(!requests.length&&!errors.length);
  console.log('PASS interactive synthetic clinical review, CVX, gene, UCUM and provider. No requests.');
})().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(()=>dom.window.close());
