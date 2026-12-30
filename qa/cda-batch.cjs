// SPDX-License-Identifier: 0BSD
// Independent fictional documents exercise the complete structured intake boundary.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),crypto=require('node:crypto').webcrypto;
const {window}=new JSDOM('');
const code=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical','xdm','cda-notes','cda-results','cda']
  .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;');
const {P,V,E,X,A,L}=vm.runInNewContext(code+';({P:PackageReview,V:Vault,E:Enrich,X:Xdm,A:Cda,L:Ledger})',
  {DOMParser:window.DOMParser,crypto,TextEncoder,TextDecoder,atob,btoa,Blob,Response,CompressionStream,DecompressionStream,setTimeout});
const doc=(number,{value='4.25',test='2823-3',name='Potassium',draw='draw1',extra='a',birth='20010101',time='20240301120000-0700',duplicate=''}={})=>
`<ClinicalDocument xmlns="urn:hl7-org:v3" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<id root="2.25.40" extension="doc${number}"/><effectiveTime value="2024030${number}"/>
<recordTarget><patientRole><id root="2.25.41" extension="patient1"/><id root="2.25.42" extension="${extra}"/>
<patient><birthTime value="${birth}"/></patient></patientRole></recordTarget>
<component><structuredBody><component><section>
<code code="30954-2" codeSystem="2.16.840.1.113883.6.1"/>
<entry><observation moodCode="EVN"><id root="2.25.43" extension="${draw}"/>
<code code="${test}" displayName="${name}" codeSystem="2.16.840.1.113883.6.1"/>
<statusCode code="completed"/><effectiveTime value="${time}"/>
<value xsi:type="PQ" value="${value}" unit="mmol/L"/></observation></entry>${duplicate}
</section></component></structuredBody></component></ClinicalDocument>`;
const empty=()=>({rows:[],history:[],notes:[]});
async function convert(inputs,options={}){
  const files=inputs.map((s,i)=>{
    const bytes=new TextEncoder().encode(s);
    return {path:'DOC'+(i+1)+'.XML',size:bytes.length,read:async()=>bytes};
  });
  return A.convert(await X.inspect(files),{issuer:'Example Hospital',...options});
}
async function batch(inputs,existing=empty(),prev=E.empty()){
  const {_evidence,...one}=await convert(inputs);
  const plan=await P.prepare(existing,[one,..._evidence.rounds]);
  const book=E.merge(prev,plan,[_evidence]);
  const data=V.record({...plan.next,enrichment:book});
  return {data,book,stats:plan.stats};
}
(async()=>{
  await assert.rejects(convert([doc(1),doc(2,{extra:'b'})]),/patient identifiers/);
  await assert.rejects(convert([doc(1),doc(2,{birth:'20010102'})]),/patient identifiers/);
  await assert.rejects(convert([doc(1)],{profile:{birthDate:'2001-02-01'}}),/Birth dates/);
  await assert.rejects(convert([doc(1)],{cancelled:()=>true}),/cancelled/);
  const a=await batch([doc(1),doc(2)]);
  assert.equal(a.data.rows.length,1);
  assert.equal(JSON.parse(a.book.facts[0][5]).length,2);
  assert.equal(a.data.rows[0].value,'4.25');
  const {data,book,stats}=await batch([doc(2),doc(1)],a.data,a.book);
  assert.equal(stats.added+stats.held+stats.updated,0);
  assert.equal(JSON.stringify(a.book.facts),JSON.stringify(book.facts));
  const c=await batch([doc(3)],data,book);
  assert.equal(c.data.rows.length,1);
  assert.equal(JSON.parse(c.book.facts[0][5]).length,3);
  const separate=await batch([doc(1),doc(2,{draw:'draw2'}),doc(3,{name:'Sodium',test:'2951-2',value:'138'})]);
  assert.equal(separate.data.rows.length,3);
  const other=doc(2,{value:'5.1'});
  for(const pair of [[doc(1),other],[other,doc(1)]]){
    const result=await batch(pair);
    assert.equal(result.data.rows.length,0);
    assert.equal(result.data.history.length,2);
    assert.equal(result.data.ledger.held.length,1);
    assert.equal(result.book.facts.length,2);
    assert.equal(new Set(result.data.history.map(r=>L.meta(result.data,r).document)).size,2);
    const testKey=crypto.randomUUID();
    const opened=await V.open(await V.seal(result.data,testKey),testKey);
    assert.equal(opened.history.length,2);
    assert.equal(opened.enrichment.facts.length,2);
    const replay=await batch(pair,opened,opened.enrichment);
    assert.equal(replay.data.rows.length,0);
    assert.equal(replay.data.history.length,2);
  }
  console.log('PASS CDA chart guard, cancellation, cross-document repeats, incremental source links, distinct draws, conflict history and encrypted replay');
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1;}).finally(()=>window.close());
