// SPDX-License-Identifier: 0BSD
// Independently invented findings. Public identifiers below test dictionary integrity.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const src=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical']
 .map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n;\n')
 .replace('/*@@CLINICAL@@*/ null',()=>fs.readFileSync('resources/clinical.json','ascii'))
 .replace('@@LABDATA@@',()=>fs.readFileSync('resources/labs.b64','ascii'));
const {Clinical:C,Dimensions:D,PackageReview:P,Enrich:E,Vault:V,Catalog}=vm.runInNewContext(src+';({Clinical,Dimensions,PackageReview,Enrich,Vault,Catalog})',
 {crypto,atob,btoa,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,CompressionStream,setTimeout});
const patient={reference:'Patient/Invented'},date='2025-06-10',loinc='http://loinc.org';
const term=(system,code,display)=>({coding:[{system,code,display}]});
const obs=(id,code,display,value)=>({resourceType:'Observation',id,subject:patient,status:'final',effectiveDateTime:date,
 code:term(loinc,code,display),...value});
const raw=items=>JSON.stringify({resourceType:'Bundle',type:'collection',entry:items.map(resource=>({resource}))});
const opts={issuer:'Invented service',enrich:true};
(async()=>{
  const gene=obs('variant','55764-5','EGFR',{valueString:'Detected'});
  const kidney=obs('kidney','98979-8','EGFR',{valueQuantity:{value:94,unit:'mL/min/1.73m2'}});
  const symbol=obs('symbol','48018-6','Gene studied',{valueCodeableConcept:term('http://www.genenames.org/geneId','HGNC:3236','EGFR')});
  const misleading=obs('text','48018-6','Gene studied',{valueString:'EGFR [http://www.genenames.org/geneId|HGNC:3236]'});
  const textOnly=await P.decode(raw([misleading]),opts);
  assert(!textOnly.results[0].meta.answerCode);
  const score=obs('score','unlisted','Score',{valueInteger:4});
  score.code.coding[0].version='fiction';
  const absent=obs('absent','unlisted','Answer',{dataAbsentReason:term('http://terminology.hl7.org/CodeSystem/data-absent-reason','asked-declined','Declined')});
  const translation=JSON.parse(JSON.stringify(kidney));
  translation.code.coding.unshift({system:'urn:example:local',code:'LOCAL-ID'});
  const translated=await P.decode(raw([translation]),opts);
  assert(translated.results[0].meta.translations.includes('LOCAL-ID'));
  assert.equal(translated.results[0].row.code,loinc+'|98979-8');
  translation.code.coding[0].system=loinc;
  await assert.rejects(P.decode(raw([translation]),opts));
  const shot={resourceType:'Immunization',id:'v',patient,status:'completed',occurrenceDateTime:date,vaccineCode:term('http://hl7.org/fhir/sid/cvx','03','Example vaccine')};
  const device={resourceType:'Device',id:'d',patient,status:'active',modelNumber:'Fictional Model',udiCarrier:[{deviceIdentifier:'ZBAC1401'}]};
  const proc={resourceType:'Procedure',id:'p',subject:patient,status:'completed',performedDateTime:date,
    code:term('http://www.cms.gov/Medicare/Coding/ICD10','0016070','Example procedure'),usedReference:[{reference:'Device/d'}]};
  const screen={resourceType:'QuestionnaireResponse',id:'q',subject:patient,status:'completed',authored:date,
    item:[{linkId:'abc',text:'Fictional item',answer:[{valueBoolean:false}]}]};
  const items=[gene,kidney,symbol,score,absent,shot,device,proc,screen];
  const {_evidence,...pkg}=await P.decode(raw(items),opts);
  const plan=await P.prepare({rows:[],history:[],notes:[]},[pkg]);
  const book=E.merge(E.empty(),plan,[_evidence]);
  const data=plan.next;
  await D.loadLabs(data.rows);
  assert.equal(D.describe({test:'EGFR',code:'55764-5',specimen:'Blood',unit:''},{system:loinc}).domain,'Molecular genetics');
  assert.equal(D.describe({test:'EGFR',code:'55764-5',specimen:'Blood',unit:''},{system:loinc}).group,'Other');
  assert.equal(D.describe({test:'EGFR',code:'98979-8',specimen:'Serum',unit:'mL/min/1.73m2'},{system:loinc}).group,'Kidney function');
  assert.equal(D.describe({test:'EGFR',code:'LOINC|000000-0',unit:'mL/min/1.73m2'}).group,'Other');
  assert(!Catalog.lookup({test:'EGFR'}));
  assert(D.coding({test:'EGFR',code:'LN|55764-5',unit:'mL/min'}).conflict);
  assert.notEqual(D.key(kidney,{codeVersion:'A'}),D.key(kidney,{codeVersion:'B'}));
  const rows=C.materialize(data,book);
  assert.equal(rows.length,9);
  assert.equal(C.tables(rows).get('Molecular findings').length,2);
  assert.equal(C.tables(rows).get('Measurements').length,2);
  assert.equal(C.tables(rows).get('Absent results').length,1);
  assert.equal(rows.filter(r=>r.domain==='Molecular genetics').length,2);
  assert(rows.some(r=>r.representation==='Reason absent'&&r.answer.includes('asked-declined')));
  assert(rows.some(r=>r.representation==='Integer'&&r.answer==='4'));
  assert(rows.find(r=>r.domain==='QuestionnaireResponse').fields.some(r=>r[1]==='false'));
  const req=rows.flatMap(r=>r.lookups);
  for(const key of ['CVX','ICD-10-PCS','Device DI','Gene']){
    const request=req.find(r=>r[0]===key);
    assert(request,key);
    assert((await C.resolve(request)).length,key);
  }
  assert((await C.lookup('Gene','HGNC:3236')).join(' ').includes('epidermal growth factor receptor'));
  assert((await C.lookup('Gene','HGNC:1')).join(' ').includes('Withdrawn'));
  assert((await C.lookup('HCPCS II','A0428')).join(' ').includes('Ambulance'));
  assert((await C.lookup('Terminology','PT')).length>1);
  assert((await C.lookup('Anatomy','UBERON:0002113')).join(' ').includes('kidney'));
  assert((await C.lookup('NPI','1234567890'))[0].startsWith('Invalid'));
  assert((await C.lookup('NPI','1003000126')).length>1);
  const secret=crypto.randomUUID(),sealed=await V.seal({...data,enrichment:book},secret);
  assert(!sealed.includes('Fictional Model'));
  const copy=await V.open(sealed,secret);
  assert.equal(C.materialize(copy,copy.enrichment).length,9);
  await assert.rejects(P.decode(raw([gene,{...shot,patient:{reference:'Patient/Other'}}]),opts));
  await assert.rejects(P.decode(raw([{...screen,subject:undefined}]),opts));
  console.log('Clinical domains, typed results, references, chart ownership and encrypted round trip passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
