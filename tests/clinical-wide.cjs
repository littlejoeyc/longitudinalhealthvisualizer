// SPDX-License-Identifier: 0BSD
// Independently invented findings. Public identifiers below test dictionary integrity.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const src=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical']
 .map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n;\n')
 .replace('/*@@CLINICAL@@*/ null',()=>fs.readFileSync('resources/clinical.json','ascii'))
 .replace('@@LABDATA@@',()=>fs.readFileSync('resources/labs.b64','ascii'));
const {Clinical:C,PackageReview:P,Enrich:E}=vm.runInNewContext(src+';({Clinical,PackageReview,Enrich})',
 {crypto,atob,btoa,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,CompressionStream,setTimeout});
const patient={reference:'Patient/Invented'},date='2025-06-10',loinc='http://loinc.org';
const term=(system,code,display)=>({coding:[{system,code,display}]});
const obs=(id,code,display,value)=>({resourceType:'Observation',id,subject:patient,status:'final',effectiveDateTime:date,
 code:term(loinc,code,display),...value});
const raw=items=>JSON.stringify({resourceType:'Bundle',type:'collection',entry:items.map(resource=>({resource}))});
const opts={issuer:'Invented service',enrich:true};
(async()=>{
  const tag='http://purl.obolibrary.org/obo/uberon.owl',id='UBERON:0002113';
  const one=obs('a','2823-3','Potassium',{valueQuantity:{value:4,unit:'mmol/L'},bodySite:term(tag,id,'Example site')});
  const two=obs('b','2951-2','Sodium',{valueQuantity:{value:140,unit:'mmol/L'},bodySite:{text:'Example ['+tag+'|'+id+']'}});
  const dev=(id,issuer)=>({resourceType:'Device',id,patient,status:'active',udiCarrier:[{deviceIdentifier:'fiction-'+id,issuer}]});
  const proc={resourceType:'Procedure',id:'p',subject:patient,status:'completed',performedDateTime:date,
    code:term('http://www.cms.gov/Medicare/Coding/ICD10','0016070','Example procedure'),usedReference:[{reference:'Device/a'},{reference:'Device/b'}]};
  const panel=obs('parent','24323-8','Example panel',{hasMember:[{reference:'Observation/a'},{reference:'Observation/b'}]});
  const report={resourceType:'DiagnosticReport',id:'rep',subject:patient,status:'final',effectiveDateTime:date,
    code:term(loinc,'24323-8','Report'),result:[{reference:'Observation/parent'}],conclusion:'Fictional report.'};
  const {_evidence,...pkg}=await P.decode(raw([one,two,panel,report,dev('a','urn:one'),dev('b','urn:two'),proc]),opts);
  const plan=await P.prepare({rows:[],history:[],notes:[]},[pkg]);
  const book=E.merge(E.empty(),plan,[_evidence]),data=plan.next;
  const rows=C.materialize(data,book);
  assert(!rows.find(r=>r.name==='Sodium').lookups.some(x=>x[0]==='Anatomy'));
  assert(rows.find(r=>r.name==='Potassium').lookups.some(x=>x[0]==='Anatomy'&&x[1]===id));
  const devices=rows.find(r=>r.domain==='Procedure').lookups.filter(x=>x[0]==='Device DI');
  assert.equal(JSON.stringify(devices),JSON.stringify([['Device DI','fiction-a','urn:one'],['Device DI','fiction-b','urn:two']]));
  const parent=rows.find(r=>r.domain==='Observation panel');
  assert.equal(parent.links.filter(x=>x.role==='hasMember'&&x.target).length,2);
  assert(rows.find(r=>r.domain==='DiagnosticReport').links.some(x=>x.role==='result'&&x.target===parent));
  assert.equal(rows.find(r=>r.domain==='Procedure').links.filter(x=>x.role==='device'&&x.target).length,2);
  assert.equal(C.tables(rows).get('Measurements').length,2);
  assert.equal(rows.filter(r=>r.record.test).length,2);
  const prior=JSON.stringify(book);
  const info=await C.prepare(book,data);
  assert.equal(info.unavailable,0);
  assert.equal(info.checked,4);
  assert.equal(JSON.stringify(book),prior);
  const ready=C.materialize(data,book);
  assert(ready.find(r=>r.name==='Potassium').matches.join(' ').includes('kidney'));
  assert(ready.find(r=>r.domain==='Procedure').matches.join(' ').includes('Medical and Surgical'));
  const legacy=JSON.parse(prior);
  for(const f of legacy.facts)if(f[1]==='Extended'&&f[2]==='Procedure')
    f[5]=f[5].replace(/linkedDevice\[\d+\]/g,'linkedDevice');
  assert(!C.materialize(data,legacy).find(r=>r.domain==='Procedure').lookups.some(x=>x[0]==='Device DI'));
  const lexical=JSON.parse(prior);
  lexical.facts.push([lexical.facts.find(f=>f[2]==='Procedure')[0].slice(1),'','Procedure','','','',[['Performer','Reported text · NPI 1003000126','','','']]]);
  assert(!C.materialize(data,lexical).find(r=>r.domain==='Procedure').lookups.some(x=>x[0]==='NPI'));
  const reduced=C.materialize({...data,rows:data.rows.filter(r=>r.test!=='Sodium')},book);
  assert(reduced.find(r=>r.domain==='Observation panel').links.some(x=>x.role==='hasMember'&&!x.target));
  console.log('Typed links, source evidence, device issuers and batched local references passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
