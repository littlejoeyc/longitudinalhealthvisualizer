// SPDX-License-Identifier: 0BSD
// Fictional CDA fragments only. No file/network references are followed.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),crypto=require('node:crypto');
const source=['import','catalog','agent','vault','withdraw','ledger','fhir','combine','package','treatments','dimensions','enrich','clinical','cda-notes']
  .map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n;\n');
const {C,E,T,P,N}=vm.runInNewContext(source+';({C:Clinical,E:Enrich,T:Treatments,P:PackageReview,N:CdaNotes})',
  {crypto:crypto.webcrypto,TextEncoder,TextDecoder,atob,btoa,Response,Blob,DecompressionStream,CompressionStream,setTimeout});
const oid='2.16.840.1.113883.';
const term=(key,id,system,label)=>'<'+key+' codeSystem="'+oid+system+'" code="'+id+'" displayName="'+label+'"/>';
const section=(id,detail)=>'<section>'+term('code',id,'6.1','Demo section')+detail+'</section>';
const event=(name,id,text,attrs='')=>'<entry><'+name+' moodCode="EVN" '+attrs+'><id root="1.2.3" extension="'+id+'"/><statusCode code="completed"/>'+
  '<effectiveTime><low value="20250302140200-0800"/><high value="20250303"/></effectiveTime>'+text+'</'+name+'></entry>';
const product=(id,system,label)=>'<consumable><manufacturedProduct><manufacturedMaterial>'+term('code',id,system,label)+
  '</manufacturedMaterial></manufacturedProduct></consumable>';
const dose='<doseQuantity value="2" unit="mg"/><routeCode displayName="Oral"/>';
const template=n=>'<templateId root="'+oid+'10.20.22.4.'+n+'"/>';
const problem='<entry><act moodCode="EVN"><entryRelationship typeCode="SUBJ"><observation moodCode="EVN">'+template(4)+
  '<id root="1.2" extension="sample"/><statusCode code="completed"/>'+term('value','J45.909','6.90','Example diagnosis')+
  '</observation></entryRelationship></act></entry>';
const allergy=event('observation','allergy',template(7)+'<participant typeCode="CSM"><participantRole><playingEntity>'+
  term('code','example','6.96','Example allergen')+'</playingEntity></participantRole></participant>');
const med=event('substanceAdministration','med',product('12345','6.88','Sample product')+dose);
const encounter=event('encounter','visit',term('code','custom','6.96','Clinic'));
const digest=async(...parts)=>crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
async function read(xml,docId='a'.repeat(64)){
  const dom=new JSDOM('<ClinicalDocument xmlns="urn:hl7-org:v3">'+xml+'</ClinicalDocument>',{contentType:'application/xml'});
  const root=dom.window.document.documentElement,counts=new Map(),warnings=new Set();
  const rejected=[],issues=[],categories=new Map(),repeats=[];
  const ctx={rejected,issues,categories,repeats,
    skip:(...v)=>rejected.push(v),issue:(...v)=>issues.push(v),category:(n,d)=>categories.set(n,d),repeat:d=>repeats.push(d),
    root,docId,issued:'20250303',issuer:'Example service',patient:'Patient/Invented',sections:[...root.children].filter(n=>n.localName==='section'),
    results:[],notes:[],encounters:[],evidence:[],visits:new Map(),digest,
    count:(key,n=1)=>counts.set(key,(counts.get(key)||0)+n),warn:v=>warnings.add(v)};
  try{await N.read(ctx);}finally{dom.window.close();}
  return {...ctx,counts,warnings:[...warnings]};
}
(async()=>{
  const xml=section('46240-8',encounter)+section('30954-2',encounter)+section('11450-4',problem)+section('48765-2',allergy)+
    section('10160-0',med+med+event('substanceAdministration','unused',product('10','6.88','not taken'),'negationInd="true"'))+
    section('11369-6',event('substanceAdministration','vaccine',product('03','12.292','Sample immunization')))+
    section('47519-4',event('procedure','procedure',term('code','0016070','6.4','Example procedure')))+
    section('29762-2',event('observation','social',term('code','local','6.1','Sample survey')+'<value value="false"/>'))+
    section('18748-4','<text><paragraph>Invented report.</paragraph><linkHtml href="https://example.invalid">Example</linkHtml></text>')+
    section('unknown','<text>'+('a'.repeat(65535))+'🔎 Fictional note</text><entry/>');
  const ctx=await read(xml),{issuer,patient,results,notes,encounters,warnings,counts}=ctx;
  assert.equal(encounters.length,1);
  assert.equal(ctx.visits.size,2);
  assert.equal(encounters[0].start,'2025-03-02T14:02:00-08:00');
  assert.equal(counts.get('Medication entries'),1);
  assert.equal(counts.get('Repeated entries'),2);
  assert.equal(counts.get('Structured entries skipped · unsupported section'),1);
  assert.equal(counts.get('Skipped · uncertain, planned or negated activity'),1);
  assert(!JSON.stringify(ctx.evidence).includes('example.invalid'));
  assert(!JSON.stringify(notes).includes('not taken'));
  assert(!notes.some(T.completed));
  const pkg={issuer,patient,results,notes,encounters,warnings,format:'lhv-intake-1'};
  const plan=await P.prepare({rows:[],notes:[],history:[]},[pkg]);
  const book=E.merge(E.empty(),plan,[{rows:ctx.evidence,counts:[...counts]}]);
  const rows=C.materialize(plan.next,book);
  assert.equal(rows.length,10);
  for(const domain of ['Encounter','Medication','Condition','Allergy','Immunization','Procedure','Social history','DiagnosticReport','DocumentReference'])
    assert(rows.some(r=>r.domain===domain),domain);
  assert(rows.find(r=>r.domain==='Immunization').lookups.some(r=>r[0]==='CVX'&&r[1]==='03'));
  assert(rows.find(r=>r.domain==='Procedure').lookups.some(r=>r[0]==='ICD-10-PCS'&&r[1]==='0016070'));
  assert(E.passages(plan.next,book).some(p=>p.text.includes('🔎 Fictional note')));
  assert.equal((await read(section('10160-0',med),'b'.repeat(64))).notes[0].id,notes.find(n=>n.kind==='Medication statement').id);
  assert.equal((await read(section('11450-4',problem.replace('EVN','INT')))).notes.length,0);
  assert.equal((await read(section('48765-2',allergy.replace('CSM','OTHER')))).notes.length,0);
  const conflict=await read(section('46240-8',encounter+encounter.replace('20250303','20250304')+encounter));
  assert.equal(conflict.notes.length,2);
  assert.equal(conflict.notes[0].id,conflict.notes[1].id);
  assert.notEqual(conflict.notes[0].revision,conflict.notes[1].revision);
  const person='<id root="2.16.840.1.113883.4.6" extension="1234567893"/>'+
    '<assignedPerson><name><given>Example</given><family>Writer</family></name></assignedPerson>'+
    '<representedOrganization><name>Invented practice</name></representedOrganization>';
  const author='<author><assignedAuthor>'+person+'</assignedAuthor></author>';
  const performer='<performer><assignedEntity>'+person.replace('Writer','Clinician')+'</assignedEntity></performer>';
  const report=section('18748-4','<text>Fictional imaging report.</text>');
  const linked=await read(author+author+report+section('46240-8',encounter.replace('</encounter>',performer+'</encounter>'))+section('10160-0',med));
  const linkedPlan=await P.prepare({rows:[],notes:[],history:[]},[{...pkg,notes:linked.notes,encounters:linked.encounters}]);
  const linkedBook=E.merge(E.empty(),linkedPlan,[{rows:linked.evidence,counts:[...linked.counts]}]);
  const attributed=C.materialize(linkedPlan.next,linkedBook);
  const doc=attributed.find(r=>r.domain==='DiagnosticReport'),visit=attributed.find(r=>r.domain==='Encounter');
  assert.equal(doc.participants.length,1);
  assert.equal(doc.participants[0][0],'Document author');
  assert.equal(doc.participants[0][2],'Example Writer');
  assert.equal(doc.participants[0][4],'Invented practice');
  assert(doc.lookups.some(x=>x[0]==='NPI'&&x[1]==='1234567893'));
  assert.equal(visit.participants[0][0],'Encounter performer');
  assert.equal(visit.participants[0][2],'Example Clinician');
  assert(!attributed.find(r=>r.domain==='Medication').participants.length);
  const conflicting=author.replace('<assignedPerson>','<id root="2.16.840.1.113883.4.6" extension="1234567890"/><assignedPerson>');
  const ambiguous=await read(author+report.replace('<text>',conflicting.replace('Writer','Reviewer')+'<text>'));
  assert.equal(ambiguous.evidence.find(f=>f[6].length)[6][0][2],'Example Reviewer');
  assert(!JSON.stringify(ambiguous.evidence).includes('1234567893'));
  assert.equal((await read(section('10160-0',med.replace('20250303','20250301')))).notes.length,0);
  assert.equal((await read(section('10160-0',med.replace('<statusCode','<uncertaintyCode code="U"/><statusCode')))).notes.length,0);
  assert.equal((await read(section('10160-0','<participant typeCode="SBJ"/>'+med))).notes.length,0);
  // INT records describe source intent even when marked completed.
  const intent=med.replace('EVN','INT').replace('<doseQuantity','<text>Example instruction only</text><doseQuantity');
  const mixed=await read(section('10160-0',med+intent+intent));
  assert.equal(mixed.notes.length,2);
  assert.equal(new Set(mixed.notes.map(n=>n.id)).size,2);
  const order=mixed.notes.find(n=>n.kind==='Order');
  assert.match(order.source,/^CDA\/MedicationIntent\//);
  assert.match(order.text,/Reported intent only/);
  assert.match(order.text,/Example instruction only/);
  assert.equal(order.topic,'Sample product');
  assert(!T.completed(order));
  assert(!T.roles(order).includes('administration'));
  assert.equal(mixed.counts.get('Medication intent entries'),1);
  const mixedPkg={...pkg,notes:mixed.notes,encounters:[]};
  const mixedPlan=await P.prepare({rows:[],notes:[],history:[]},[mixedPkg]);
  const mixedBook=E.merge(E.empty(),mixedPlan,[{rows:mixed.evidence,counts:[...mixed.counts]}]);
  const observed=C.materialize(mixedPlan.next,mixedBook).find(r=>r.record.kind==='Order');
  assert.equal(observed.domain,'Medication');
  assert.equal(new Map(observed.fields).get('moodCode'),'INT');
  assert.equal(observed.code,'12345');
  const replay=await P.prepare(mixedPlan.next,[mixedPkg]);
  assert.equal(replay.next.notes.length,2);
  assert.equal(replay.stats.unchanged,2);
  const translated=intent.replace('6.88','6.123').replace('code="12345"','code="LOCAL"')
    .replace('displayName="Sample product"/>','displayName="Sample product">'+term('translation','567','6.88','Translated product')+'</code><name>Fictional brand</name>');
  const trans=await read(section('10183-2',translated));
  const fields=new Map(JSON.parse(trans.evidence.find(r=>r[1]==='Extended')[5]));
  assert.equal(fields.get('manufacturedMaterial.name'),'Fictional brand');
  assert.equal(fields.get('concept.coding[0].code'),'LOCAL');
  assert.equal(fields.get('translation[0].code'),'567');
  const fact=trans.evidence.find(r=>r[1]==='Medication');
  assert.equal(fact[2],'Sample product');
  assert.equal(fact[3],'http://www.nlm.nih.gov/research/umls/rxnorm');
  assert.equal(fact[4],'567');
  const competition=translated.replace('</code>',term('translation','999','6.88','Other product')+'</code>');
  const noChoice=await read(section('10160-0',competition));
  assert.equal(noChoice.evidence.find(r=>r[1]==='Medication')[4],'');
  assert(noChoice.warnings.some(w=>w.includes('withheld')));
  const rxConflict=med.replace('displayName="Sample product"/>','displayName="Sample product">'+term('translation','678','6.88','Different product')+'</code>');
  const noEvChoice=await read(section('10160-0',rxConflict));
  assert.equal(noEvChoice.evidence.find(r=>r[1]==='Medication')[4],'');
  assert(noEvChoice.warnings.some(w=>w.includes('withheld')));
  assert(noEvChoice.notes[0].text.includes('Unresolved RxNorm'));
  for(const activity of [med,intent]){
    for(const bad of ['nullFlavor="UNK"','xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:nil="true"']){
      for(const tag of ['consumable','manufacturedProduct','manufacturedMaterial','statusCode']){
        const absent=await read(section('10160-0',activity.replace('<'+tag,'<'+tag+' '+bad)));
        assert.equal(absent.notes.length,0,tag);
        assert.equal(absent.rejected.length,1,tag);
      }
      const partial=await read(section('10160-0',activity.replace('<doseQuantity','<doseQuantity '+bad).replace('<routeCode','<routeCode '+bad)));
      assert.equal(partial.notes.length,1);
      assert(!partial.notes[0].text.includes('2 mg'));
      assert(!partial.notes[0].text.includes('Oral'));
      assert(!JSON.stringify(partial.evidence).includes('dose.value'));
      assert.equal(partial.issues.length,2);
    }
  }
  for(const wrong of [section('11369-6',intent),section('47519-4',intent),section('29762-2',intent),
    section('10160-0',intent.replace('<entry>','<entry moodCode="INT">')),
    section('10160-0',intent.replace('moodCode="INT"','moodCode="INT" negationInd="true"')),
    section('10160-0',intent.replace('<statusCode','<participant typeCode="SBJ"/><statusCode'))])
    assert.equal((await read(wrong)).notes.length,0);
  assert.equal(ctx.categories.size,ctx.notes.length);
  assert.equal(ctx.rejected.length,2);
  assert(ctx.rejected.some(([d])=>d==='Other entries'));
  assert(ctx.rejected.some(([d])=>d==='Medication'));
  assert.equal(ctx.repeats.join(','),'Encounter,Medication');
  assert.equal(mixed.categories.get(order),'Medication intent');
  assert.equal(ambiguous.rejected.length,0);
  assert(ambiguous.issues.some(([,reason])=>reason.includes('NPI')));
  const unsupported=await read(section('unknown','<entry/><entry/><entry/>'));
  assert.equal(unsupported.rejected.length,3);
  assert.equal(new Set(unsupported.rejected.map(r=>r[2])).size,3);
  assert(unsupported.rejected.every(([domain,,locator])=>domain==='Other entries'&&/^section\/1\/entry\/\d+$/.test(locator)));
  const local=await read(section('46240-8',encounter.replace('<id','<id root="1.2.4" extension="visit"/><id')));
  assert.equal(local.encounters.length,1);
  assert.equal(local.issues.length,1);
  const noStatus=encounter.replace('<statusCode code="completed"/>',template(49));
  assert.equal((await read(section('46240-8',noStatus))).encounters.length,1);
  assert.equal((await read(section('46240-8',noStatus.replace('EVN','INT')))).encounters.length,0);
  const wrapped=med.replace('<entry>','<entry><act moodCode="EVN"><statusCode code="completed"/><entryRelationship typeCode="SUBJ">').replace('</entry>','</entryRelationship></act></entry>');
  assert.equal((await read(section('10160-0',wrapped))).categories.size,1);
  assert.equal((await read(section('10160-0',wrapped.replace('SUBJ','RSON')))).categories.size,0);
  const original=med.replace(term('code','12345','6.88','Sample product'),'<code nullFlavor="OTH"><originalText><reference value="#frag"/></originalText></code>');
  const fragment='<content ID="frag">Example reported text</content>';
  const sourceOnly=await read(section('10160-0','<text>'+fragment+'</text>'+original));
  assert(sourceOnly.notes.some(n=>sourceOnly.categories.get(n)==='Source text'&&n.text.includes('Example reported text')));
  assert.equal(sourceOnly.notes.filter(n=>n.date||T.completed(n)).length,0);
  assert(!sourceOnly.evidence.some(r=>r[1]==='Medication'));
  assert.equal((await read(section('10160-0','<text>'+fragment+fragment+'</text>'+original))).rejected.length,1);
  const future=encounter.replace('EVN','INT').replace('completed','active');
  const plans=await read(section('18776-5',future));
  assert.equal(plans.categories.get(plans.notes[0]),'Plan');
  assert.equal(plans.notes[0].date,'');
  assert.equal(plans.encounters.length,0);
  const appointment=await read(section('18776-5',future.replace('INT','APT')));
  assert.equal(appointment.encounters.length,0);
  assert.equal(appointment.notes[0].date,'');
  assert.equal(appointment.categories.get(appointment.notes[0]),'Plan');
  const wrappedIntent=await read(section('10160-0',wrapped.replace('substanceAdministration moodCode="EVN"','substanceAdministration moodCode="INT"')
    .replace('<statusCode code="completed"/><effectiveTime>','<statusCode code="aborted"/><effectiveTime>')));
  assert.equal(wrappedIntent.notes[0].status,'aborted');
  assert.equal(wrappedIntent.categories.get(wrappedIntent.notes[0]),'Medication intent');
  assert(!T.completed(wrappedIntent.notes[0]));
  assert.equal((await read(section('18776-5',future.replace('INT','EVN')))).rejected.length,1);
  const teamXml='<entry><organizer moodCode="EVN">'+template(500)+'<component><act moodCode="EVN">'+template('500.1')+'<statusCode code="active"/>'+performer+'</act></component></organizer></entry>';
  const teamDoc=await read(section('85847-2',teamXml));
  assert.equal(teamDoc.categories.get(teamDoc.notes[0]),'Care team');
  assert.equal(teamDoc.evidence.find(f=>f[6].length)[6][0][0],'Care team member');
  assert.equal((await read(section('85847-2',teamXml.replace('EVN','INT')))).rejected.length,1);
  const statusObs=event('observation','sample',term('code','survey','6.1','Example question')+'<value value="7" unit="1"/>');
  const descriptive=await read(section('47420-5',statusObs)+section('10190-7',statusObs)+
    section('29299-5',event('act','reported','<text>Source detail</text>'))+section('10164-2',event('act','history','<text>Example history</text>')));
  assert.equal(descriptive.notes.length,4);
  assert(!descriptive.results.length&&!descriptive.encounters.length);
  assert(descriptive.notes.every(n=>!n.date&&n.kind==='Clinical note'));
  const canceled=await read(section('10160-0',intent.replace('completed','cancelled')));
  assert.equal(canceled.categories.get(canceled.notes[0]),'Source text');
  assert(!T.records(canceled.notes).length);
  const why=event('observation','reason',term('value','example','6.96','Fictional indication'));
  const historyItem='<item ID="sample-item"><paragraph>Fictional <content>event history</content></paragraph></item>';
  const historyRef=event('act','history','<text><reference value="#sample-item"/></text>');
  const histories=await read(section('10164-2','<text><list>'+historyItem+'</list></text>'+historyRef)+section('29299-5',why));
  const recovered=histories.notes.filter(n=>['Present illness','Reason for visit'].includes(histories.categories.get(n)));
  assert.equal(recovered.length,2);
  assert(recovered.every(n=>!n.date&&n.kind==='Clinical note'));
  assert(recovered.some(n=>n.text.includes('event history')));
  assert(recovered.some(n=>n.text.includes('Fictional indication')));
  assert(!histories.evidence.some(f=>f[1]==='Condition'||f[1]==='Medication'));
  const uncertain=await read(section('29299-5',why.replace('<value','<value nullFlavor="UNK"')));
  assert.equal(uncertain.notes.length,0);
  assert.equal(uncertain.rejected.length,1);
  for(const invalid of [historyItem+historyItem,historyItem.replace('event history','<reference value="#another"/>')]){
    const refused=await read(section('10164-2','<text>'+invalid+'</text>'+historyRef));
    assert.equal(refused.rejected.length,1);
  }
  const crossSection=await read(section('10164-2','<text>'+historyItem+'</text>')+section('10164-2',historyRef));
  assert.equal(crossSection.rejected.length,1);
  console.log('PASS CDA scoped callbacks, undated plans, local references, visit identity, care teams and ACT wrappers.');
  console.log('PASS CDA medication intents, translations, scoped authors, performers, visits, coded events, narrative chunks, repeats, disagreement handoff and unsupported entries.');
})().catch(e=>{console.error(e);process.exitCode=1;});
