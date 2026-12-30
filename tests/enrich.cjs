// SPDX-License-Identifier: 0BSD
// Invented single-person reference set. Expected counts are specified separately.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const source=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n;\n');
const {PackageReview,Enrich,Vault,Agent,Catalog}=vm.runInNewContext(source.replace('@@RXNAMES@@',fs.readFileSync('resources/rxnames.b64','ascii'))+';({PackageReview,Enrich,Vault,Agent,Catalog})',{crypto,atob,btoa,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,CompressionStream,setTimeout});
const subject={reference:'Patient/ExampleOne'},who={reference:'PractitionerRole/d1'};
const make=(resourceType,id,attrs)=>({resourceType,id,...attrs});
const time='2020-07-11',rx='http://www.nlm.nih.gov/research/umls/rxnorm',icd='http://hl7.org/fhir/sid/icd-10-cm';
const obs=(id,test)=>make('Observation',id,{subject,status:'final',effectiveDateTime:time,code:{text:test},valueQuantity:{value:4,unit:'mmol/L'},basedOn:[{reference:'ServiceRequest/o1'}]});
const med=(id,code,system=rx)=>make('MedicationRequest',id,{subject,status:'active',intent:'order',requester:who,authoredOn:time,medicationCodeableConcept:{text:'Fictional '+id,coding:[{system,code}]}});
const doc=(id,contentType,text)=>make('DocumentReference',id,{subject,status:'current',date:time,author:[who],description:'Synthetic report',content:[{attachment:{contentType,data:btoa(text)}}]});
const resources=[
 make('Practitioner','p1',{name:[{family:'Example',given:['Doctor']}]}),
 make('PractitionerRole','d1',{practitioner:{reference:'Practitioner/p1'},specialty:[{text:'Example specialty'}]}),
 make('ServiceRequest','o1',{subject,requester:who}),
 obs('one','Hgb'),obs('two','Unlisted example assay'),
 med('a','44'),med('b','999999999999'),med('c','44','urn:example:other'),
 make('Condition','c1',{subject,recordedDate:time,code:{text:'Invented finding',coding:[{system:icd,code:'Z99.89'}]}}),
 make('Condition','c2',{subject,recordedDate:time,code:{text:'Unclassified example'}}),
 doc('t','text/plain','No fictional symptom. <b>Inert</b>'),doc('u','text/html','<script>never run</script>'),
 make('UnknownType','unused',{})];
const raw=(rows=resources)=>JSON.stringify({resourceType:'Bundle',type:'collection',entry:rows.map(resource=>({resource}))});
async function run(rows,original,book,issuer='Fictional source'){
 const {_evidence,...pkg}=await PackageReview.decode(raw(rows),{issuer,enrich:true});
 const plan=await PackageReview.prepare(original||{rows:[],history:[],notes:[]},[pkg]);
 const updated=await Enrich.automatic(Enrich.merge(book||Enrich.empty(),plan,[_evidence]));
 return {data:plan.next,book:updated,report:Enrich.index(plan.next,updated),warnings:plan.warnings};
}
module.exports={raw};
if(require.main===module)(async()=>{
 const first=await run(resources);
 const {data,book,report:r,warnings}=first;
 assert.equal((await Enrich.rxNames()).size,82013);
 const rxView=(id,name='')=>Enrich.medication(rx,id,name).lines.join(' ');
 const combo=rxView('979466');
 for(const v of ['979464','C09','hydrochlorothiazide','12.5 MG','losartan potassium','100 MG','[EPC]','[MoA]','[PE]','[TC]','Hyzaar 100/12.5'])assert(combo.includes(v),v);
 assert(rxView('1923428').includes('S01'));
 assert(!rxView('1923428').includes('ATC subgroup · C'));
 assert(rxView('1000406').includes('Historical'));
 assert(!rxView('1000406').includes('ATC'));
 assert(!rxView('979466','mesna').includes('ATC'));
 assert(Enrich.medication('','','Hyzaar 100/12.5 Oral Tablet').lines[0].includes('Unverified'));
 const ndc='http://hl7.org/fhir/sid/ndc';
 for(const code of ['71335-0947','71335-0947-1','71335094701'])assert.equal(Enrich.medication(ndc,code,'').id,'904467');
 for(const code of ['71335-0947-99','7133509471','904467'])assert(!Enrich.medication(ndc,code,'').id);
 assert(!Enrich.medication('urn:wrong','979466','').id);
 const label={openfda:{product_ndc:['71335-0947'],rxcui:['904467']},set_id:'example',effective_time:'20250101',
  boxed_warning:['Example one'],contraindications:['Example two'],warnings_and_cautions:['Example three']};
 assert.equal(Enrich.labelSections({results:[label]},'904467','71335094701').length,4);
 assert.throws(()=>Enrich.labelSections(label,'904467','00000-0000'));
 assert.throws(()=>Enrich.labelSections(label,'979466'));
 assert.throws(()=>Enrich.labelSections({results:[label,label]},'904467'));
 const product=med('package','71335-0947-1',ndc);
 const problem=med('conflict','979466');
 problem.medicationCodeableConcept.text='mesna';
 const fresh=await run([product,problem]);
 assert.equal(fresh.book.labels.length,1);
 assert.equal(fresh.book.labels[0][0],'NDC 71335-0947-1');
 assert(fresh.book.labels[0][1].includes('pravastatin'));
 assert.equal(r.classified,1);assert.equal(r.unknown,1);
 assert.equal(r.people.length,1);assert.equal(r.people[0].links.length,7);
 assert.equal(r.people[0].name,'Doctor Example');assert.equal(r.people[0].specialty,'Example specialty');
 assert.equal(r.items.filter(t=>t.kind==='Medication').length,3);
 assert.equal(r.items.filter(t=>t.kind==='Condition').length,2);
 assert.equal(r.targets.size,3);assert.equal(r.documents.length,2);assert.equal(r.attached,1);
 assert.equal(r.documents.find(d=>d.body).body,'No fictional symptom. <b>Inert</b>');
 assert(!JSON.stringify(book).includes('never run'));
 assert.equal(book.labels.length,1);assert.equal(book.labels[0][0],'RxNorm 44');
 assert(warnings.some(w=>w.includes('UnknownType')));
 assert.equal((await Enrich.match('Z9989  Synthetic text\nZ9989  Conflict\n',r.targets)).length,0);
 assert.equal((await Enrich.match('Z9989  Synthetic text\n',r.targets)).length,1);
 const replay=await run(resources,data,book);
 assert.equal(replay.book.facts.length,book.facts.length);
 assert.equal(replay.data.rows.length,2);
 const update=await run([obs('next','Unknown second')],data,book);
 assert.equal(update.data.rows.length,3);assert.equal(update.report.attached,1);
 const other=await run([obs('different','Unlisted example assay')],data,book,'Other example source');
 assert.equal(other.report.attached,1);assert.equal(other.report.people[0].name,'Doctor Example');
 const clash=await run([doc('t','text/plain','Contradictory text')],data,book);
 assert.equal(clash.book.conflicts.length,1);assert.equal(clash.report.attached,0);
 assert.throws(()=>Enrich.validate({...book,labels:[['incomplete']]}));
 await assert.rejects(PackageReview.decode('{"_evidence":{}}',{}));
 const key=crypto.randomUUID(),secret=await Vault.seal({...data,enrichment:book},key);
 assert(!secret.includes('Example specialty'));
 const copy=await Vault.open(secret,key);
 assert.equal(Enrich.index(copy,copy.enrichment).attached,1);
 console.log('PASS generated reference set, exact and unknown terms, evidence conflicts, updates, multi-source identity, lock and restore',Catalog.examples.length);
})().catch(e=>{console.error(e);process.exitCode=1});
