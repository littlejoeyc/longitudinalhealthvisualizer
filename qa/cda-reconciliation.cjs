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
const extra=(src,body)=>src.replace('</structuredBody>',body+'</structuredBody>');
const input=(path,text,group='')=>({path,group,size:Buffer.byteLength(text),read:async()=>Buffer.from(text)});
const scan=(...texts)=>X.inspect(texts.map((s,i)=>input('DOC'+i+'.xml',s)));
const named=(number,org='Invented Cedar Clinic')=>doc(number)
  .replace('<patient>','<patient><name><given>Fixture</given><family>Sample</family></name>')
  .replace('</recordTarget>','</recordTarget><custodian><assignedCustodian><representedCustodianOrganization>'+
    '<id root="2.25.910" extension="fictional-center"/><name>'+org+'</name>'+
    '<addr><city>ExcludedAddress</city></addr></representedCustodianOrganization></assignedCustodian></custodian>');
async function sourceChecks(){
  const xml=named(1),next=named(2);
  const files=await X.inspect([input('DOC.xml',xml),input('COPY.xml',xml,'other'),input('Other.xml','<Other/>')]);
  let calls=0;
  for(const d of files.documents){
    const run=d.root;
    d.root=(...args)=>{calls++;return run(...args);};
  }
  const initial=JSON.stringify(files);
  const source=await A.prepareSource(files,empty());
  assert.equal(JSON.stringify(files),initial);
  assert.equal(calls,0);
  assert.equal(source.documents,1);
  assert.equal(source.organization,'Invented Cedar Clinic');
  assert.match(source.issuer,/^cda-org-[a-f0-9]{64}$/);
  assert.equal(source.name,'Fixture Sample');
  assert.equal(source.birthDate,'2001-01-01');
  assert.equal(source.matched,false);
  assert(!JSON.stringify(source).includes('ExcludedAddress'));
  await assert.rejects(A.convert(files,{source,issuer:'Other'}),/selection changed/);
  await assert.rejects(A.convert(files,{source:{...source}}),/selection changed/);
  const {_evidence,...pkg}=await A.convert(files,{source});
  assert.equal(calls,3);
  assert.equal(_evidence.documents,1);
  await assert.rejects(A.convert(files,{source}),/selection changed/);
  assert.equal(new Map(files.counts).get('Exact duplicate CDA files'),1);
  assert.equal(files.identity.unlinked,1);
  assert.equal(files.statuses[2].status,'Other XML');
  const data=V.record((await P.prepare(empty(),[pkg])).next);
  for(const v of ['Fixture Sample','Invented Cedar Clinic','2001-01-01','ExcludedAddress','fictional-center'])
    assert(!JSON.stringify([data,_evidence]).includes(v));
  const replay=async(existing,content)=>{
    const inventory=await scan(content);
    const decision=await A.prepareSource(inventory,existing);
    assert.equal(decision.matched,true);
    assert.equal(decision.issuer,existing.ledger.issuer);
    const {_evidence,...again}=await A.convert(inventory,{source:decision});
    assert.equal(again.patient,existing.patient);
    assert.equal(again.results[0].meta.id,existing.ledger.results[0].meta.id);
    const plan=await P.prepare(existing,[again]);
    assert.equal(plan.next.rows.length,1);
    assert.equal(plan.stats.held,0);
    assert.equal(plan.next.ledger.origins,undefined);
  };
  await replay(data,xml);
  await replay(data,xml.replace('Invented Cedar Clinic','Invented Cedar Clinic Center'));
  const custom='My old clinic label';
  const {_evidence:oldReview,...old}=await convert([xml],{issuer:custom});
  const saved=V.record((await P.prepare(empty(),[old])).next);
  await replay(saved,xml.replace('<patientRole>','<patientRole><id root="2.25.1" extension="new"/>'));
  await replay(saved,xml.replace('2.25.41','URN:OID:2.25.41'));
  const alternate=xml.replace('2.25.41','urn:oid:2.25.41').replace('<id root="2.25.42" extension="a"/>','');
  const {_evidence:priorReview,...prior}=await convert([alternate],{issuer:custom});
  await replay((await P.prepare(empty(),[prior])).next,xml);
  const sources=[{patient:saved.patient,issuer:custom},{patient:data.patient,issuer:data.ledger.issuer}];
  await assert.rejects(A.prepareSource(await scan(xml),{ledger:{origins:{sources}}}),/More than one saved chart/);
  const other=xml.replace('patient1','unrelated').replace('2.25.41','2.25.83').replace('2.25.42','2.25.84');
  const {_evidence:secondReview,...second}=await convert([other],{issuer:'Another invented clinic'});
  const merged=(await P.prepare(empty(),[old,second])).next;
  const multiFiles=await scan(xml);
  const multi=await A.prepareSource(multiFiles,merged);
  assert.equal(multi.issuer,custom);
  assert.equal(multi.matched,true);
  const {_evidence:repeatReview,...repeat}=await A.convert(multiFiles,{source:multi});
  const repeated=await P.prepare(merged,[repeat]);
  assert.equal(repeated.next.rows.length,2);
  assert.equal(repeated.stats.held,0);
  assert.equal(repeated.next.ledger.origins.sources.length,2);
  const plain=await scan(doc(1));
  const fallback=await A.prepareSource(plain,empty());
  assert.equal(fallback.issuer,'');
  assert.equal(fallback.name,'');
  assert.equal((await A.convert(plain,{source:fallback,issuer:custom})).issuer,custom);
  assert.equal((await A.prepareSource(await scan(named(1),named(2,'Other Clinic')),empty())).issuer,'');
  assert.equal((await A.prepareSource(await scan(xml.replace('2.25.910','not-an-oid')),empty())).issuer,'');
  const opaque=s=>s.replace('2.25.41','internal').replace('2.25.42','local');
  assert.equal((await A.prepareSource(await scan(opaque(xml)),empty())).issuer,'');
  await assert.rejects(A.prepareSource(await scan(opaque(xml),opaque(next)),empty()),/authority/);
  await assert.rejects(A.prepareSource(await scan(xml,next.replace('fictional-center','other-center')),empty()),/different custodians/);
  const partial=await A.prepareSource(await scan(xml,next.replace(/<patient>.*?<\/patient>/,'')),empty());
  assert.equal(partial.birthDate,'2001-01-01');
  assert.equal(partial.name,'Fixture Sample');
  assert(partial.warnings.length>=2);
  const names=await A.prepareSource(await scan(xml,next.replace('Fixture','Different')),empty());
  assert(!names.name&&names.warnings.some(s=>s.includes('Names vary')));
  const alias={name:'My alias',birthDate:'',aliasOnly:true,helping:false};
  const user={...empty(),profile:alias};
  const snapshot=JSON.stringify(user);
  await A.prepareSource(await scan(xml),user);
  assert.equal(JSON.stringify(user),snapshot);
  await assert.rejects(A.prepareSource(await scan(xml,next.replace('20010101','20020101')),empty()),/Birth dates/);
  await assert.rejects(A.prepareSource(await scan(xml,next.replace('patient1','another')),empty()),/identifiers/);
  await assert.rejects(A.prepareSource(await scan(xml,next.replace('2.25.41','URN:OID:2.25.41').replace('patient1','other')),empty()),/identifiers/);
  await assert.rejects(A.prepareSource(await scan(xml,next.replace('2.25.41','2.25.71').replace('2.25.42','2.25.72')),empty()),/identifiers/);
  await assert.rejects(A.prepareSource(await scan(xml.replace('patient1','another')),data),/different chart/);
  await assert.rejects(A.prepareSource(await scan(xml),empty(),{current:()=>false}),/stopped/);
  const mutable=input('DOC.xml',xml);
  const stale=await X.inspect([mutable]);
  const before=await A.prepareSource(stale,empty());
  mutable.read=async()=>Buffer.from(next);
  await assert.rejects(A.convert(stale,{source:before}),/file changed/);
  const field=(k,s)=>'<Slot name="'+k+'"><ValueList><Value>'+s+'</Value></ValueList></Slot>';
  const index=(filename,s)=>'<ExtrinsicObject>'+field('URI',filename)+s+'</ExtrinsicObject>';
  const withIndex=async fieldText=>X.inspect([input('METADATA.XML',
    '<RegistryObjectList xmlns="urn:oasis:names:tc:ebxml-regrep:xsd:rim:3.0">'+
    index('DOC.xml',field('sourcePatientId','patient1^^^&amp;2.25.41&amp;ISO'))+
    index('COPY.xml',fieldText)+'</RegistryObjectList>'),input('DOC.xml',xml),input('COPY.xml',xml)]);
  const different=await A.prepareSource(await withIndex(field('authorInstitution','Different Clinic')),empty());
  assert(!different.issuer);
  await assert.rejects(A.prepareSource(await withIndex(field('sourcePatientInfo','PID-7|20020101')),empty()),/Birth dates/);
  await assert.rejects(A.prepareSource(await withIndex(field('sourcePatientInfo','PID-3|wrong^^^&amp;2.25.42&amp;ISO')),empty()),/patient/);
  // Independently invented, integrity-linked audit snapshot: the reader
  // reaches review without claiming that the index verified ownership.
  const indexed='<RegistryObjectList xmlns="urn:oasis:names:tc:ebxml-regrep:xsd:rim:3.0">'+
    index('DOC.xml',field('sourcePatientId','LocalIndex^^^&amp;2.25.51&amp;ISO')+
      '<ExternalIdentifier identificationScheme="urn:uuid:58a6f841-87b3-4a3e-92fd-a8ffeff98427" value="TransferIndex^^^&amp;2.25.52&amp;ISO"/>'+
      field('sourcePatientInfo','PID-3|HistoricalAlias^^^&amp;2.25.41&amp;ISO')+
      field('size',Buffer.byteLength(xml))+field('hash',require('node:crypto').createHash('sha256').update(xml).digest('hex')))+
    '</RegistryObjectList>';
  const archive=await X.inspect([input('METADATA.XML',indexed),input('DOC.xml',xml)]);
  const verified=await A.prepareSource(archive,empty());
  assert(verified.warnings.some(w=>w.includes('demographic audit identifier')));
  assert.equal(verified.documents,1);
  const converted=await A.convert(archive,{source:verified,issuer:verified.issuer||custom});
  assert.equal(converted._evidence.review.identity.matched,0);
  assert.equal(converted._evidence.review.identity.different,1);
  assert(converted._evidence.counts.some(([k])=>k.includes('demographic audit identifier')));

}
const section=(code,content)=>'<component><section><code codeSystem="2.16.840.1.113883.6.1" code="'+code+'"/>'+content+'</section></component>';
const procedure=name=>section('47519-4','<entry><procedure moodCode="EVN"><id root="2.25.60" extension="same"/><code code="practice" displayName="'+name+'"/><statusCode code="completed"/><effectiveTime value="20240201"/></procedure></entry>');
function balanced(v){
  for(const r of [v.totals,...v.categories]){
    assert.equal(r.found,r.repeated+r.ready+r.held+r.skipped);
  }
  for(const key of Object.keys(v.totals))assert.equal(v.categories.reduce((n,r)=>n+r[key],0),v.totals[key]);
  assert.equal(v.summary.observations+v.summary.clinical+v.summary.components,v.totals.ready);
  assert.equal(v.issues.filter(v=>v.skipped).reduce((n,r)=>n+r.count,0),v.totals.skipped);
}
(async()=>{
  await sourceChecks();
  // A previous parser retained the coded statement without the extra product name.
  const statement=async (name='',dose='5',translation='',hasLabel=true)=>{
    const entry='<entry><substanceAdministration moodCode="EVN"><id root="2.25.500" extension="event"/>'+
      '<statusCode code="completed"/><effectiveTime value="20240202"/><doseQuantity value="'+dose+'" unit="mg"/>'+
      '<consumable><manufacturedProduct><manufacturedMaterial>'+
      '<code codeSystem="2.16.840.1.113883.6.88" code="12345" displayName="Example">'+translation+'</code>'+name+
      '</manufacturedMaterial></manufacturedProduct></consumable></substanceAdministration></entry>';
    const xml=hasLabel?entry:entry.replace(' displayName="Example"','');
    const {_evidence,...pkg}=await convert([extra(doc(1),section('10160-0',xml))]);
    if(!hasLabel&&name)assert(JSON.stringify(_evidence).includes('manufacturedMaterial.name'));
    assert.equal(pkg.notes[0].kind,'Medication statement');
    return pkg;
  };
  const earlier=(await P.prepare(empty(),[await statement()])).next;
  const productName='<name>Example</name>',expanded=await statement(productName);
  const upgraded=await P.prepare(earlier,[expanded]);
  assert.equal(upgraded.stats.held,0);
  assert.equal(upgraded.stats.updated,1);
  assert.equal(upgraded.next.ledger.priorNotes.length,1);
  assert.equal((await P.prepare(upgraded.next,[expanded])).stats.updated,0);
  assert.equal((await P.prepare(earlier,[JSON.parse(JSON.stringify(expanded))])).stats.held,1);
  assert.equal((await P.prepare(earlier,[await statement(productName,'6')])).stats.held,1);
  assert.equal((await P.prepare(earlier,[await statement(productName,'5','<translation codeSystem="2.16.840.1.113883.6.88" code="999"/>')])).stats.held,1);

  const codeOnly=(await P.prepare(empty(),[await statement('','5','',false)])).next;
  const withName=await statement(productName,'5','',false);
  const addedName=await P.prepare(codeOnly,[withName]);
  assert.equal(addedName.stats.held,0);
  assert.equal(addedName.stats.updated,1);
  assert.equal(addedName.next.notes[0].text,codeOnly.notes[0].text);
  assert.equal(addedName.next.notes[0].topic,'12345');
  assert.equal((await P.prepare(addedName.next,[await statement('<name>Different</name>','5','',false)])).stats.held,1);

  const files=Array.from({length:13},(_,i)=>extra(doc(1).replace('doc1','doc'+(i+1)),procedure(i?'Later':'Earlier')));
  const compare=async docs=>{
    const {_evidence:ev,...pkg}=await convert(docs);
    const review=ev.review;
    balanced(review);
    assert.equal(review.identity.unlinked,13);
    const byName=new Map(review.categories.map(v=>[v.domain,v]));
    assert.deepEqual({...byName.get('Procedure')},{domain:'Procedure',found:13,repeated:11,ready:0,held:2,skipped:0});
    assert.deepEqual({...byName.get('Results')},{domain:'Results',found:13,repeated:12,ready:1,held:0,skipped:0});
    assert.equal(review.conflicts.length,1);
    assert.equal(pkg.notes.length,0);
    assert.equal(pkg.results.length,1);
    const plan=await P.prepare(empty(),[pkg]);
    const book=E.merge(E.empty(),plan,[ev]);
    const saved=E.readReview(book.batches[0]);
    assert.match(JSON.stringify(saved.conflicts),/Later/);
    assert.match(JSON.stringify(saved.conflicts),/Earlier/);
    assert(!JSON.stringify(saved).includes('DOC1.XML'));
    return JSON.stringify(saved.conflicts);
  };
  assert.equal(await compare(files),await compare(files.slice().reverse()));
  const direct=doc(1);
  const entry=direct.match(/<entry>[\s\S]*?<\/entry>/)[0];
  const multi=extra(doc(1,{duplicate:entry}),section('unsupported','<text>Fictional text</text><entry><act/></entry>')+
    '<component><section nullFlavor="UNK"><entry><act/></entry></section></component>');
  const c=await convert([multi]);
  balanced(c._evidence.review);
  assert.equal(c._evidence.review.totals.skipped,2);
  assert.equal(c._evidence.review.totals.repeated,1);
  assert.equal(c._evidence.review.summary.observations,1);
  assert.equal(c._evidence.review.summary.clinical,1);
  const markers=await convert([doc(1,{test:'55764-5',name:'Gene tested'}).replace('<value xsi:type="PQ" value="4.25" unit="mmol/L"/>','<value xsi:type="ST">Example</value>'),
    doc(2,{test:'98979-8',name:'eGFR',draw:'draw2'}).replace('mmol/L','mL/min/1.73m2')]);
  balanced(markers._evidence.review);
  assert.equal(markers._evidence.review.categories.find(r=>r.domain==='Molecular genetics').ready,1);
  assert.equal(markers._evidence.review.summary.textOnly,1);
  assert.equal(markers._evidence.review.summary.numeric,1);
  const disagree=await convert([doc(1),doc(2,{value:'4.4'}),doc(3)]);
  balanced(disagree._evidence.review);
  assert.equal(disagree._evidence.review.totals.held,2);
  assert.equal(disagree._evidence.review.totals.repeated,1);
  assert.equal(disagree._evidence.review.summary.numeric,0);
  const name=(number,value)=>doc(number).replace('<patient>','<patient><name><given>'+value+'</given><family>Example</family></name>');
  const person=await convert([name(1,'Demo'),name(2,'Another')]);
  assert.equal(person._evidence.checkNames,true);
  assert(!JSON.stringify(person._evidence.review).includes('Another'));
  const previous=await convert([files[0]]);
  const {_evidence,...one}=previous;
  const old=await P.prepare(empty(),[one]);
  const book=E.merge(E.empty(),old,[_evidence]);
  let retained;
  await P.stage({data:old.next,checkAlias(){},validateSize(){},report(plan,evidence){
    retained=E.merge(book,plan,evidence);
  }},await convert([files[1]]));
  const before=E.readReview(retained.batches[0]);
  assert.equal(before.conflicts.length,1);
  assert.match(JSON.stringify(before.conflicts),/Earlier/);
  assert.match(JSON.stringify(before.conflicts),/Later/);
  console.log('PASS CDA reconciliation, conflicts, source categories, repeated copies, coded genetics, name checks and incremental review');
})().catch(e=>{console.error(String(e.stack).slice(0,800));process.exitCode=1;}).finally(()=>window.close());
