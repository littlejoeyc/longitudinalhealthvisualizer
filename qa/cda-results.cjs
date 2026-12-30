// SPDX-License-Identifier: 0BSD
// Synthetic XML only. The production decoder owns document safety and identity.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {createHash}=require('node:crypto');
const source=['import','vault','ledger','cda-results'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;');
const {CdaResults,Ledger}=vm.runInNewContext(source+';({CdaResults,Ledger})');
const ns='urn:hl7-org:v3',loinc='2.16.840.1.113883.6.1';
const digest=async(...parts)=>createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const section='<code codeSystem="'+loinc+'" code="30954-2"/>';
const value='<value xsi:type="PQ" value="&lt;=6.25" unit="U/L"/>';
const obs=(id,answer=value,time='20240301101520.14-0800')=>'<observation moodCode="EVN">'+
  (id?'<id root="invented-draw" extension="'+id+'"/>':'')+
  '<code displayName="ALT" code="1742-6" codeSystem="'+loinc+'" codeSystemVersion="2.83"/>'+
  '<statusCode code="completed"/><effectiveTime value="'+time+'"/>'+answer+'</observation>';
const entry=o=>'<entry>'+o+'</entry>';
async function read(xml,header=section,linked=false){
  const dom=new JSDOM('<ClinicalDocument xmlns="'+ns+'" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'+
    '<versionNumber value="4"/><component><structuredBody><component><section>'+header+xml+
    '</section></component></structuredBody></component></ClinicalDocument>',{contentType:'application/xml'});
  const root=dom.window.document.documentElement,counts=new Map(),warnings=[];
  const visits=new Map(),skips=[],issues=[],repeats=[],components=[];
  if(linked)visits.set(root.getElementsByTagNameNS(ns,'encounter')[0],'synthetic-visit');
  const ctx={root,issuer:'Training lab',patient:'Patient/Invented',docId:await digest('imaginary'),issued:'20240303',
    sections:[...root.getElementsByTagNameNS(ns,'section')],results:[],visits,digest,
    component:(...a)=>components.push(a),skip:(...a)=>skips.push(a),issue:(...a)=>issues.push(a),repeat:d=>repeats.push(d),
    count:(k,n=1)=>counts.set(k,(counts.get(k)||0)+n),warn:m=>warnings.push(m)};
  try{await CdaResults.read(ctx);}finally{dom.window.close();}
  return {results:ctx.results,warnings,counts,source:ctx.resultEvidence,details:ctx.resultComponents,components,skips,issues,repeats};
}
(async()=>{
  const visit='<encounter><entryRelationship typeCode="COMP"><organizer><id root="panel" extension="alpha"/>'+
    '<code displayName="Test group"/><statusCode code="completed"/>'+
    '<specimen><specimenRole><specimenPlayingEntity><code displayName="Serum"/></specimenPlayingEntity></specimenRole></specimen>'+
    '<component>'+obs('one',value+'<referenceRange><observationRange><value xsi:type="IVL_PQ"><low value="5" unit="U/L"/>'+
    '<high value="8" unit="U/L"/></value></observationRange></referenceRange>')+'</component>'+
    '</organizer></entryRelationship></encounter>';
  assert.equal((await read(entry(visit))).results.length,0);
  const {results}=await read(entry(visit)+entry(obs('two','<value xsi:type="CE" displayName="Not observed" code="N" codeSystem="2.3.4"/>','20240301'))+
    entry(obs('three','<value nullFlavor="UNK"/>','20240301112233')),section,true);
  assert.equal(results.length,3);
  const [{row:r,meta:m},q,gap]=results;
  assert.equal(r.value,'<=6.25');assert.equal(r.unit,'U/L');assert.equal(r.low,'5');assert.equal(r.high,'8');
  assert.equal(r.panel,'Test group');assert.equal(r.specimen,'Serum');assert.equal(r.time,'10:15:20.14-08:00');
  assert.equal(m.id,await digest('Training lab','cda-observation',['invented-draw','one'],['code','http://loinc.org','1742-6']));
  assert.equal(m.accession,'alpha');assert(m.lab);assert.equal(m.visitId,'synthetic-visit');
  assert.equal(m.system,'http://loinc.org');assert.equal(m.codeVersion,'2.83');assert.equal(m.revision,'4');
  assert.equal(m.issued,'2024-03-03');assert.equal(q.row.value,'');assert.equal(q.meta.answerCode,'urn:oid:2.3.4|N');
  assert.equal(gap.meta.absent,'UNK');assert.equal(gap.row.time,'');assert(gap.row.note.includes('20240301112233'));
  assert(!gap.meta.visitId&&!q.meta.visitId);
  const pkg={format:'lhv-intake-1',issuer:'Training lab',patient:r.patient,results:results.map(({row,meta})=>({row,meta})),
    notes:[{id:m.visitId,revision:'1',date:r.date,source:r.source,text:'Training visit',kind:'Visit',encounterKind:'Other'}],
    encounters:[{id:m.visitId,kind:'Visit',start:r.date}],warnings:[]};
  const data=Ledger.apply({rows:[],history:[],notes:[]},pkg);
  assert.equal(data.links.length,1);
  assert(Ledger.preview(data,pkg).entries.every(e=>e.kind==='duplicate'));
  const vital='<templateId root="2.16.840.1.113883.10.20.22.2.4.1"/>';
  const v=await read(entry(obs('four','<value xsi:type="PQ" value="72" unit="/min"/>','202403011422')
    .replace('1742-6','8867-4').replace('ALT','Heart rate')),vital);
  assert.equal(v.results[0].row.time,'14:22');assert(!v.results[0].meta.lab);
  for(const bad of [obs('a').replace('completed','active'),obs('b').replace('EVN','INT'),
    obs('c').replace('moodCode','negationInd="true" moodCode'),obs('d',value+value),
    obs('f',value.replace('6.25','1e4')),obs('g',value,'20240231'),
    obs('h','<value xsi:type="INT" value="1.3" unit="1"/>'),obs('i',value.replace('value="','nullFlavor="UNK" value="')),
    obs('j','<value xsi:type="BL" value="maybe"/>'),obs('k').replace('xsi:type="PQ"','xsi:type="unknown"')]){
    const out=await read(entry(bad));assert.equal(out.results.length,0,bad);
    assert([...out.counts.keys()].some(k=>k.includes('skipped')));
  }
  assert.equal((await read(entry(obs('same'))+entry(obs('same')))).results.length,1);
  const conflict=await read(entry(obs('same'))+entry(obs('same',value.replace('6.25','7.25'))));
  assert.equal(conflict.results.length,2);
  assert.equal(conflict.results[0].meta.id,conflict.results[1].meta.id);
  const panel=await read(entry(obs('same'))+entry(obs('same').replace('1742-6','1920-8').replace('ALT','AST')));
  assert.notEqual(panel.results[0].meta.id,panel.results[1].meta.id);
  const original=(id,text)=>obs(id).replace(/<code .*?\/>/,'<code nullFlavor="OTH"><originalText>'+text+'</originalText></code>');
  const ref='<reference value="#item1"/>';
  const prose=await read(entry(original('a',ref))+entry(original('a','Other test')),section+'<text><content ID="item1">Index one</content></text>');
  assert.equal(prose.results[0].row.test,'Index one');
  assert.notEqual(prose.results[0].meta.id,prose.results[1].meta.id);
  const inline=await read(entry(original('a','Inline name'+ref)),section+'<text><content ID="item1">Narrative summary</content></text>');
  assert.equal(inline.results[0].row.test,'Inline name');
  const duplicate=await read(entry(original('a',ref)),section+'<text><content ID="item1">One</content><content ID="item1">Two</content></text>');
  assert.equal(duplicate.results.length,0);
  const multi=await read(entry(obs('coded','<value xsi:type="CD" code="A" codeSystem="2.3.4"/><value xsi:type="CE" code="B" codeSystem="2.3.5"/>')));
  assert.match(multi.results[0].meta.qualitative,/2.3.4\|A.*2.3.5\|B/);
  assert(!multi.results[0].meta.answerCode);
  assert.equal(multi.results[0].row.value,'');
  assert.equal((await read(entry(obs('a'))+entry(obs('b')))).results.length,2);
  for(const type of ['INT','REAL','PQ']){
    const unlabelled=await read(entry(obs('blank','<value xsi:type="'+type+'" value="72"/>')));
    assert.equal(unlabelled.results[0].row.value,'');
    assert.equal(unlabelled.results[0].row.unit,'');
    assert.match(unlabelled.results[0].meta.qualitative,/72 .*unit not reported/);
    const ratio=await read(entry(obs('ratio','<value xsi:type="'+type+'" value="72" unit="1"/>')));
    assert.equal(ratio.results[0].row.value,'72');
    assert.equal(ratio.results[0].row.unit,'1');
  }
  const bounds=await read(entry(obs('','<value xsi:type="IVL_PQ"><high inclusive="false" value="7" unit="U/L"/></value>')));
  assert.equal(bounds.results[0].row.value,'<7');
  const mixed=await read(entry(visit.replace('value="8" unit="U/L"','value="8" unit="mg/L"')),section,true);
  assert.equal(mixed.results[0].row.low,'');assert.equal(mixed.results[0].row.high,'');
  for(const qualifier of ['<text>Only for children</text>','<interpretationCode code="H"/>']){
    const altered=await read(entry(visit.replace('<observationRange>','<observationRange>'+qualifier)),section,true);
    assert.equal(altered.results[0].row.low,'');assert.equal(altered.results[0].row.high,'');
  }
  const normal='<interpretationCode code="N"/>';
  const paired=(text,base=visit)=>read(entry(base.replace('<observationRange>','<observationRange><text>'+text+'</text>'+normal)),section,true);
  for(const text of ['5 - 8','5-8 U/L','5.000 – 8.00 U/L','5.00-8.00','5–8.0','  5  —  8  ']){
    const {results:[{row}]}=await paired(text);
    assert.equal(row.low,'5',text);assert.equal(row.high,'8');
  }
  const criterion=await read(entry(visit.replace('<observationRange>','<observationRange classCode="OBS" moodCode="EVN.CRT"><text>5-8</text>'+normal)),section,true);
  assert.equal(criterion.results[0].row.low,'5');
  for(const text of ['5 - 9','-5 - 8','5 - 8 if fasting','5-8 u/L','5-8 U/L fasting','5-8 mg/L','5-8U/L','5-9 U/L','5 - 8.0000000000000001','5 - 8 (normal)','5 to 8']){
    const {results:[{row,meta}],source}=await paired(text);
    assert.equal(row.low,'',text);assert.equal(row.high,'');
    assert.equal(row.value,'<=6.25');assert.equal(source.get(meta.locator),text);
    assert(!row.note.includes(text));
  }
  for(const base of [visit.replace('value="8" unit="U/L"','value="8" unit="mg/L"'),
    visit.replace('<low value="5"','<low nullFlavor="UNK" value="5"'),
    visit.replace('value="8" unit="U/L"','value="8" inclusive="false" unit="U/L"'),
    visit.replace('<low value="5" unit="U/L"/>',''),visit.replace('value="8" unit="U/L"','value="8"')]){
    const {results:[{row}]}=await paired('5-8',base);
    assert.equal(row.low,'');assert.equal(row.high,'');
  }
  const negative=await paired('-5.0 - -3.00',visit.replace('<low value="5"','<low value="-5"').replace('<high value="8"','<high value="-3"'));
  assert.equal(negative.results[0].row.low,'-5');
  const translated=obs('translation').replace(/<code .*?\/>/,'<code nullFlavor="OTH"><translation codeSystem="'+loinc+'" code="1742-6" displayName="ALT"/></code>');
  const fromTranslation=await read(entry(translated));
  assert.equal(fromTranslation.results[0].row.test,'ALT');assert.equal(fromTranslation.results[0].row.code,'1742-6');
  const withTime=visit.replace('<organizer>','<organizer><effectiveTime value="20240301"/>');
  for(const substitution of ['<effectiveTime nullFlavor="UNK"/>','<effectiveTime><low value="20240301"/><high nullFlavor="UNK"/></effectiveTime>']){
    const out=await read(entry(withTime.replace('<effectiveTime value="20240301101520.14-0800"/>',substitution)),section,true);
    assert.equal(out.results.length,0);
  }
  assert.equal((await read(entry(withTime.replace('<effectiveTime value="20240301101520.14-0800"/>','')),section,true)).results.length,1);
  // No child can silently regain the chart owner after an ancestor loses context.
  for(const part of ['<participant/>','<participant typeCode="SBJ"/>','<participant typeCode="BEN"/>',
    '<participant typeCode="UNK"/>','<participant typeCode="OTH"/>','<participant typeCode="PRF" nullFlavor="UNK"/>',
    '<subject/>','<uncertaintyCode code="U"/>','<uncertaintyCode code="S" nullFlavor="UNK"/>']){
    assert.equal((await read(entry(obs('x').replace('</observation>',part+'</observation>')))).results.length,0,part);
    assert.equal((await read('<component><section>'+section+entry(obs('x'))+'</section></component>',section+part)).results.length,0,part);
  }
  for(const attr of ['contextConductionInd="false"','contextConductionInd="0"','negationInd="true"','inversionInd="true"','moodCode="INT"']){
    const bad=await read('<entry '+attr+'>'+obs('x')+'</entry>'+entry(obs('y')));
    assert.equal(bad.results.length,1,attr);
    assert([...bad.counts.keys()].some(k=>k.includes('skipped')));
    assert.equal((await read('<component '+attr+'><section>'+section+entry(obs('x'))+'</section></component>')).results.length,0,attr);
  }
  assert.equal((await read(entry(visit.replace('<component>','<component contextConductionInd="false">')),section,true)).results.length,0);
  assert.equal((await read(entry(visit.replace('<organizer>','<organizer><participant typeCode="UNK"/>')),section,true)).results.length,0);
  const normalContext='<participant typeCode="PRF"/><participant typeCode="AUT"/><uncertaintyCode code="S"/>';
  assert.equal((await read('<entry contextConductionInd="true">'+obs('x')+'</entry>',section+normalContext)).results.length,1);
  assert.equal((await read(entry(obs('x').replace('xsi:type="PQ"','xmlns:other="urn:other" xsi:type="other:PQ"')))).results.length,0);
  assert.equal((await read(entry(obs('x').replace('xsi:type="PQ"','xmlns:h="urn:hl7-org:v3" xsi:type="h:PQ"')))).results.length,1);
  const noPanel=await read(entry(visit.replace('<id root="panel" extension="alpha"/>',
    '<id root="panel" extension="alpha"/><id root="panel" extension="beta"/>')),section,true);
  assert.equal(noPanel.results[0].meta.id,m.id);
  assert.match(noPanel.results[0].meta.accession,/^unresolved-[0-9a-f]{64}$/);
  assert.equal(noPanel.results[0].row.note,r.note);
  assert.equal(noPanel.results[0].row.panel,'Test group');
  assert.equal(noPanel.results[0].domain,'Results');
  assert(!('domain' in noPanel.results[0].row)&&!('domain' in noPanel.results[0].meta));
  assert(noPanel.issues.some(([d,reason,l])=>d==='Results'&&reason.includes('panel')&&l==='observation 1'));
  const ids=['<id root="one" extension="123"/>','<id root="two" extension="567"/>'];
  const multiId=x=>entry(obs('').replace('<code ',x+'<code '));
  const reordered=await read(multiId(ids.join(''))+multiId(ids.slice().reverse().join(''))+multiId(ids[0]));
  assert.equal(reordered.results.length,2);
  assert.notEqual(reordered.results[0].meta.id,reordered.results[1].meta.id);
  assert.deepEqual(reordered.repeats,['Results']);
  const unsafe=await read(multiId(ids.join('').replace('root="two"','root="one"')));
  assert.equal(unsafe.results.length,0);
  assert.equal(unsafe.skips.length,1);
  const tally=await read(entry(obs('a').replace('completed','active'))+entry('<act>'+obs('nested')+'</act>')+
    entry(obs('b',value.replace(' unit="U/L"','')))+entry(obs('c').replace('EVN','INT')),vital);
  assert.deepEqual(tally.skips.map(s=>s[2]),['observation 1','observation 2','observation 4']);
  assert(tally.skips.every(s=>s[0]==='Vital signs'&&s.length===3));
  assert.equal(tally.results[0].domain,'Vital signs');
  assert(tally.issues.some(([d,reason,l])=>d==='Vital signs'&&reason.includes('unit')&&l==='observation 3'));
  const noBoundUnit=await read(entry(obs('e','<value xsi:type="IVL_PQ"><low inclusive="true" value="9"/></value>')));
  assert.equal(noBoundUnit.results[0].row.value,'');
  assert.match(noBoundUnit.results[0].meta.qualitative,/^>=9 /);
  const oneSided=await read(entry(visit.replace('<low value="5" unit="U/L"/>','')
    .replace('<high value="8"','<high inclusive="true" value="8"')
    .replace('<observationRange>','<observationRange><text>&lt;=8.0</text>')),section,true);
  assert.equal(oneSided.results[0].row.high,'8');
  assert.equal(oneSided.results[0].row.low,'');
  const wrongSide=await read(entry(visit.replace('<low value="5" unit="U/L"/>','')
    .replace('<high value="8"','<high inclusive="true" value="8"')
    .replace('<observationRange>','<observationRange><text>&gt;=8.0</text>')),section,true);
  assert.equal(wrongSide.results[0].row.high,'');
  assert(wrongSide.issues.some(([d,reason,l])=>d==='Results'&&reason.includes('interval')&&l==='observation 1'));
  const nested=(id,body,role='COMP')=>obs(id).replace('</observation>',
    '<entryRelationship typeCode="'+role+'"><observation><code displayName="Reported finding"/>'+
    body+'</observation></entryRelationship></observation>');
  const detail='<value xsi:type="ST">Additional example</value>';
  const associated=await read(entry(nested('first',detail))+entry(nested('first','<value xsi:type="CD" code="Y"/>'))+
    entry(nested('other',detail,'RSON'))+entry(nested('third','<participant typeCode="UNK"/>'+detail)));
  assert.equal(associated.results.length,3);
  assert.equal(associated.components.length,2);
  assert.equal(associated.skips.length,2);
  assert.equal(associated.details.size,1);
  const attached=associated.details.get(associated.results[0].meta.locator);
  assert.match(attached[0],/Additional example/);assert.match(attached[1],/Y/);
  assert(associated.components.every(([d,reason,l])=>d==='Result details'&&reason&&/^observation [24]$/.test(l)));
  const altPanel=await read(entry(visit.replace('<id root="panel" extension="alpha"/>',
    '<id root="panel" extension="different"/><id root="panel" extension="beta"/>')),section,true);
  assert.notEqual(noPanel.results[0].meta.accession,altPanel.results[0].meta.accession);
  const panelAltChild=await read(entry(visit.replace('<id root="panel" extension="alpha"/>',
    '<id root="panel" extension="alpha"/><id root="panel" extension="beta"/>').replace('extension="one"','extension="another"')),section,true);
  assert.notEqual(noPanel.results[0].meta.accession,panelAltChild.results[0].meta.accession);
  const limit='<value xsi:type="IVL_PQ"><low nullFlavor="NINF" inclusive="false" unit="U/L"/>'+
    '<high value="8" inclusive="false" unit="U/L"/></value>';
  const high=await read(entry(obs('bound',limit)));
  assert.equal(high.results[0].row.value,'<8');
  const dimensionless=limit.replace('IVL_PQ','IVL_REAL').replaceAll(' unit="U/L"','');
  const upper=await read(entry(obs('bound',dimensionless.replace('value="8" inclusive="false"','value="8" inclusive="true"'))));
  assert.equal(upper.results[0].row.value,'');
  assert.match(upper.results[0].meta.qualitative,/^<=8 /);
  assert(upper.issues.some(([,reason])=>reason.includes('unit')));
  for(const bad of [limit.replace('NINF','UNK'),limit.replace('NINF','PINF'),limit.replace('unit="U/L"','unit="g/L"'),
    limit.replace('NINF','MSK'),limit.replace('nullFlavor="NINF"','value="1"'),limit.replace('nullFlavor="NINF"','value="1" nullFlavor="NINF"')]){
    const out=await read(entry(obs('bound',bad)));
    assert.equal(out.results.length,0);
    assert.equal(out.skips.length,1);
  }
  const report=(link='#note',attrs='')=>entry(obs('ed','<value xsi:type="ED" '+attrs+'><reference value="'+link+'"/></value>'));
  const localText='<text><paragraph ID="note">A <content>fictional result</content><br/>8.5</paragraph></text>';
  const ed=await read(report(),section+localText);
  assert.equal(ed.results[0].row.value,'');
  assert.equal(ed.results[0].meta.qualitative,'Source excerpt only · A fictional result 8.5');
  assert(!ed.details);
  assert(ed.issues.some(([,reason])=>reason.includes('excerpt')));
  for(const [input,body] of [[report('other.xml#note'),localText],[report('#note','representation="B64"'),localText],
    [report(),localText+localText],[report(),localText.replace('<br/>','<linkHtml href="other"/>')],
    [report(),localText.replace('<br/>','<script>ignored</script>')],[report(),localText.replace('8.5','x'.repeat(550))],
    [report(),'<text><content ID="note"><reference value="#nested"/></content></text>']]){
    const linked=await read(input,section+body);
    assert(!linked.results.length&&linked.skips.length===1);
  }
  const ended='<statusCode code="completed"/>';
  for(const bad of [obs('nil',value.replace('<value ','<value xsi:nil="true" ')),
    obs('nil',value.replace('/>','><translation xsi:nil="1" value="3"/></value>')),
    obs('nil','<value xsi:type="ST" xsi:nil="1">Suppressed</value>'),
    obs('nil',limit.replace('<high ','<high xsi:nil="true" ')),
    obs('nil',limit.replace('<low ','<low xsi:nil="1" ')),
    obs('nil',limit.replace('<high ','<high comparator="&gt;" ')),
    obs('nil',limit.replace('<high ','<high operator="A" ')),
    obs('nil').replace(ended,'<statusCode code="completed" nullFlavor="UNK"/>'),
    obs('nil').replace(ended,'<statusCode code="completed" xsi:nil="true"/>'),
    obs('nil').replace('<effectiveTime ','<effectiveTime xsi:nil="1" '),
    translated.replace('<translation ','<translation xsi:nil="true" ')]){
    const refused=await read(entry(bad));
    assert.equal(refused.results.length,0,bad);
    assert.equal(refused.skips.length,1);
  }
  for(const flag of ['nullFlavor="UNK"','xsi:nil="true"']){
    const out=await read(entry(visit.replace(ended,'<statusCode code="completed" '+flag+'/>')),section,true);
    assert.equal(out.results.length,0);
  }
  for(const extra of ['comparator="&gt;"','operator="A"','xsi:nil="true"']){
    for(const tag of ['<low value="5"','<high value="8"','<value xsi:type="IVL_PQ"']){
      const out=await read(entry(visit.replace(tag,tag+' '+extra)),section,true);
      assert.equal(out.results[0].row.value,'<=6.25');
      assert.equal(out.results[0].row.low,'');assert.equal(out.results[0].row.high,'');
    }
  }
  const nonNil=await read(entry(obs('ok',value.replace('<value ','<value xsi:nil="false" '))));
  assert.equal(nonNil.results[0].row.value,'<=6.25');
  console.log('PASS synthetic CDA measurements, visit linkage, typing, bounds, ownership of separate draws and replay.');
})().catch(e=>{console.error(e);process.exitCode=1;});
