// SPDX-License-Identifier: 0BSD
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const source=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n;\n');
const {PackageReview,Enrich,Vault,Agent,Catalog}=vm.runInNewContext(source.replace('@@DXDATA@@',fs.readFileSync('resources/conditions.b64','ascii'))+';({PackageReview,Enrich,Vault,Agent,Catalog})',{crypto,atob,btoa,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,CompressionStream,setTimeout});
const icd='http://hl7.org/fhir/sid/icd-10-cm',id='ExampleConditions',subject={reference:'Patient/'+id};
const status=(type,code)=>({coding:[{system:'http://terminology.hl7.org/CodeSystem/condition-'+type,code}]});
const resources=[{resourceType:'Patient',id,name:[{text:'Fictional Condition Example'}]},
 {resourceType:'Observation',id:'demo',subject,status:'final',effectiveDateTime:'2026-10-01',code:{text:'Example measurement'},valueQuantity:{value:4,unit:'mmol/L'}}];
for(const [system,code,text,v] of [
 [icd,'J45.909','Asthma example','refuted'],[icd,'J45','Category example','provisional'],
 ['http://human-phenotype-ontology.org','HP:0001250','Reported finding','confirmed'],
 ['http://www.orpha.net','ORPHA:14','Rare condition example','differential'],
 ['https://www.ncbi.nlm.nih.gov/medgen','C0000744','Linked record'],
 ['urn:example:local','J45.909','Local identifier'],[icd,'J45.901','Several codes']]){
 const coding=[{system,code}];
 if(text==='Several codes')coding.push({system:icd,code:'J45.909'});
 resources.push({resourceType:'Condition',id:'entry-'+resources.length,subject,recordedDate:'2026-11-0'+resources.length,
  code:{text,coding},...(v?{verificationStatus:status('ver-status',v)}:{}),
  ...(v==='confirmed'?{clinicalStatus:status('clinical','resolved')}:{})});
}
const raw=()=>JSON.stringify({resourceType:'Bundle',type:'collection',entry:resources.map(resource=>({
 fullUrl:'https://example.invalid/fhir/'+resource.resourceType+'/'+resource.id,resource}))},null,2);
module.exports={raw};
if(require.main===module)(async()=>{
 const {_evidence,...pkg}=await PackageReview.decode(raw(),{issuer:'https://example.invalid/fhir',enrich:true});
 const plan=await PackageReview.prepare({rows:[],history:[],notes:[]},[pkg]);
 const book=await Enrich.automatic(Enrich.merge(Enrich.empty(),plan,[_evidence]));
 const items=Enrich.index(plan.next,book).items.filter(t=>t.kind==='Condition');
 const find=n=>items.find(t=>t.name===n);
 assert.equal(items.length,7);
 assert(find('Asthma example').dx.lines.join(' ').includes('Chapter 10'));
 assert([...find('Asthma example').history.values()][0].includes('refuted'));
 assert(find('Category example').dx.review);
 assert.equal(find('Reported finding').group,'Seizure');
 assert([...find('Reported finding').history.values()][0].includes('resolved'));
 assert.equal(find('Rare condition example').group,'Abetalipoproteinemia');
 assert(find('Linked record').dx.lines.join(' ').includes('MONDO:0008692'));
 assert.equal(Enrich.condition('MedGen 1253').title,find('Linked record').group);
 for(const n of ['Local identifier','Several codes'])assert(!find(n).group&&find(n).dx.review);
 assert(find('Several codes').entries[0].text.includes('J45.901'));
 assert(!Enrich.condition('ICD-10-CM A999ZZZ').title);
 assert.equal(Enrich.conceptKey('Condition',icd,'J45909'),'ICD-10-CM J45909');
 const header='id\teffectiveTime\tactive\tmoduleId\tconceptId\tlanguageCode\ttypeId\tterm\tcaseSignificanceId\n';
 const row='1\t20260101\t1\t1\t123456789\ten\t900000000000003001\tFictional term\t1\n';
 const refs=new Set(['SNOMED CT 123456789']);
 assert.equal((await Enrich.match(header+row,refs)).length,1);
 assert.equal((await Enrich.match(header+row+row.replace('term','alternate'),refs)).length,0);
 assert.equal((await Enrich.match(header+row.replace('20260101\t1','20260101\t0'),refs)).length,0);
 console.log('Offline condition checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
