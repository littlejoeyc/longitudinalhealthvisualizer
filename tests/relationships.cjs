// SPDX-License-Identifier: 0BSD
// Synthetic reference, attachment and panel cases for the browser-only importer.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const code=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical']
  .map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n;\n');
const {P,E,C}=vm.runInNewContext(code+';({P:PackageReview,E:Enrich,C:Clinical})',
  {crypto,atob,btoa,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,CompressionStream,setTimeout});
const subject={reference:'Patient/fiction'},day='2025-04-07';
const ref=reference=>({reference});
const obs=(id,code,extra)=>({resourceType:'Observation',id,subject,status:'final',effectiveDateTime:day,
  code:{coding:[{system:'http://loinc.org',code}]},...extra});
const panel=obs('group','24323-8',{hasMember:[ref('Observation/child')]});
const sodium=obs('child','2951-2',{valueQuantity:{value:142,unit:'mmol/L'},performer:[ref('Practitioner/doc')]});
const doctor={resourceType:'Practitioner',id:'doc',name:[{text:'Invented clinician'}],
  identifier:[{system:'http://hl7.org/fhir/sid/us-npi',value:'1234567890'}]};
const derived=obs('derived','unlisted',{valueString:'Reported',derivedFrom:[ref('Observation/child'),ref('Observation/missing')]});
const device=id=>({resourceType:'Device',id,status:'active',patient:subject,udiCarrier:[{deviceIdentifier:id,issuer:'urn:'+id}]});
const procedure={resourceType:'Procedure',id:'test',subject,status:'completed',performedDateTime:day,usedReference:[ref('Device/a'),ref('Device/b')]};
const report={resourceType:'DiagnosticReport',id:'test',subject,status:'final',effectiveDateTime:day,code:{text:'Summary'},
  result:[ref('Observation/group')],conclusion:'Invented conclusion',presentedForm:[{contentType:'application/pdf'}]};
const doc=(id,attachment)=>({resourceType:'DocumentReference',id,subject,date:day,status:'current',description:'Example',
  content:[{attachment}]});
const raw=items=>JSON.stringify({resourceType:'Bundle',type:'collection',entry:items.map(resource=>({resource}))});
const decode=items=>P.decode(raw(items),{issuer:'Example chart',enrich:true});
async function assemble(items,base={rows:[],notes:[],history:[]},previous=E.empty()){
  const {_evidence,...pkg}=await decode(items);
  const plan=await P.prepare(base,[pkg]);
  const book=E.merge(previous,plan,[_evidence]);
  return {data:plan.next,book,rows:C.materialize(plan.next,book),counts:new Map(_evidence.counts)};
}
(async()=>{
  const items=[panel,sodium,doctor,derived,device('a'),device('b'),procedure,report,
    doc('good',{contentType:'text/plain',data:btoa('Fictional text')}),
    doc('external',{contentType:'text/plain',url:'https://example.invalid/never-fetch'}),
    doc('unsupported',{contentType:'text/html',data:btoa('No text imported')})];
  const {data,book,rows,counts}=await assemble(items);
  assert.equal(data.rows.length,2);
  const fields=source=>new Map(rows.find(r=>r.record.source===source).fields);
  assert.equal(fields('Observation/group').get('link.hasMember[0]'),'Observation/child');
  assert.equal(fields('DiagnosticReport/test').get('link.result[0]'),'Observation/group');
  const tests=rows.filter(r=>r.record.test);
  assert(tests.some(r=>new Map(r.fields).get('link.derivedFrom[0]')==='Observation/child'));
  assert(tests.some(r=>new Map(r.fields).get('provider[0].npi')==='1234567890'));
  assert.equal(counts.get('Document bodies searchable'),1);
  assert.equal(counts.get('Document bodies skipped · external or referenced content'),1);
  assert.equal(counts.get('Document bodies skipped · unsupported type'),1);
  assert.equal(counts.get('Report attachments skipped'),1);
  assert.equal(counts.get('Report conclusions searchable'),1);
  assert.equal(counts.get('References missing in this file'),1);
  assert(!JSON.stringify(book).includes('never-fetch'));
  const checkDevices=rows=>{
    const req=rows.find(r=>r.record.source==='Procedure/test').lookups.filter(a=>a[0]==='Device DI');
    assert.equal(req.length,2);
    for(const [,id,issuer] of req)assert.equal(issuer,'urn:'+id);
  };
  checkDevices(rows);
  checkDevices((await assemble([device('a'),device('b'),{...procedure,usedReference:[...procedure.usedReference].reverse()}])).rows);
  const replay=await assemble(items,data,book);
  assert.equal(replay.data.rows.length,2);
  assert.equal(replay.data.notes.length,data.notes.length);
  const cancel={resourceType:'Observation',id:'group',subject,status:'cancelled'};
  const after=await assemble([cancel],data,book);
  assert.equal(after.data.rows.length,2);
  assert(after.data.notes.some(n=>n.source==='Observation/group'&&n.kind==='Withdrawal'));
  assert(!after.rows.some(r=>r.record.source==='Observation/group'));
  assert.equal(after.data.ledger.priorNotes.filter(p=>p.note.source==='Observation/group').length,1);
  const late=await assemble([panel],after.data,after.book);
  assert(!late.rows.some(r=>r.record.source==='Observation/group'));
  await assert.rejects(assemble([{...panel,valueInteger:7}],data,book),/grouping panel/);
  const site='http://purl.obolibrary.org/obo/uberon.owl',siteCode='UBERON:0002107';
  const fake=await assemble([{...sodium,bodySite:{text:'Example ['+site+'|'+siteCode+']'}}]);
  assert(!fake.rows.some(r=>r.lookups.some(t=>t[0]==='Anatomy')));
  const specimen={resourceType:'Specimen',id:'sample',subject,type:{text:'Example sample'},
    collection:{bodySite:{coding:[{system:site,code:siteCode}]}}};
  const real=await assemble([{...sodium,specimen:ref('Specimen/sample')},specimen]);
  assert(real.rows.some(r=>r.lookups.some(t=>t[0]==='Anatomy'&&t[1]===siteCode)));
  await assert.rejects(decode([panel,{...sodium,subject:ref('Patient/other')}]));
  await assert.rejects(decode([{...panel,hasMember:[ref('https://example.invalid/Observation/child')]},sodium]));
  console.log('PASS grouping panels, typed provider and device evidence, local references and document coverage');
})().catch(e=>{console.error(e);process.exitCode=1});
