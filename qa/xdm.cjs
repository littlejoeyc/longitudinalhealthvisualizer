// SPDX-License-Identifier: 0BSD
// Synthetic XML and local folder paths only. Uses the optional developer DOM.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto,createHash}=require('node:crypto');
const {JSDOM}=require('jsdom');
const {window}=new JSDOM('');
const {inspect,parse}=vm.runInNewContext(fs.readFileSync('src/xdm.js','utf8')+';Xdm',
  {crypto:webcrypto,TextDecoder,DOMParser:window.DOMParser});
const xml='<ClinicalDocument xmlns="urn:hl7-org:v3"><id root="2.25.400"/>'+
  '<recordTarget><patientRole><id root="2.25.12" extension="Fictional"/>'+
  '<id root="2.25.13" extension="SecondDomain"/></patientRole></recordTarget></ClinicalDocument>';
const digest=createHash('sha1').update(xml).digest('hex');
const slot=(name,value)=>'<Slot name="'+name+'"><ValueList><Value>'+value+'</Value></ValueList></Slot>';
const meta='<SubmitObjectsRequest xmlns="urn:oasis:names:tc:ebxml-regrep:xsd:lcm:3.0">'+
  '<RegistryObjectList xmlns="urn:oasis:names:tc:ebxml-regrep:xsd:rim:3.0">'+
  '<ExtrinsicObject id="Document1" mimeType="text/xml">'+slot('URI','DOC.XML')+
  slot('sourcePatientId','Fictional^^^&amp;2.25.12&amp;ISO')+slot('hash',digest)+slot('size',Buffer.byteLength(xml))+
  '</ExtrinsicObject></RegistryObjectList></SubmitObjectsRequest>';
const file=(path,body,group='a')=>({path:'IHE_XDM/SUBSET01/'+path,group,size:Buffer.byteLength(body),read:async()=>Buffer.from(body)});
const input=(index=meta)=>[file('MeTaDaTa.Xml',index),file('doc.xml',xml)];
async function read(items){
  const inventory=await inspect(items);
  for(const d of inventory.documents)await d.root();
  return inventory;
}
(async()=>{
  const result=await read(input());
  assert.equal(result.omissions.length,0);
  assert.equal(new Map(result.counts).get('CDA documents read'),1);
  assert.equal(result.statuses[0].status,'Metadata');
  assert.equal(result.statuses[1].status,'CDA');
  const state=(inventory,outcome)=>{
    const expected={matched:0,absent:0,unrecognized:0,different:0,unlinked:0};
    expected[outcome]=1;
    assert.deepEqual({...inventory.identity},expected);
    assert.equal(inventory.statuses.find(s=>s.status==='CDA').identity,outcome);
  };
  state(result,'matched');
  const patientField='Fictional^^^&amp;2.25.12&amp;ISO';
  const custom=field=>meta.replace(patientField,field);
  state(await read(input(meta.replace(slot('sourcePatientId',patientField),''))),'absent');
  state(await read(input(custom('Fictional'))),'unrecognized');
  state(await read(input(custom('Fictional^^^Local'))),'unrecognized');
  state(await read(input(custom('Fictional^^^&amp;local&amp;ISO'))),'unrecognized');
  state(await read(input(custom('Fictional^^^&amp;2.25.12&amp;UUID'))),'unrecognized');
  state(await read(input(custom('Fictional^^^&amp;2.25.987&amp;ISO'))),'different');
  state(await read(input(custom('Fictional^1^M10^Clinic&amp;URN:OID:2.25.12&amp;ISO^MR'))),'matched');
  await assert.rejects(read(input(custom('fictional^^^Clinic&amp;urn:oid:2.25.12&amp;ISO'))),/patient/);
  await assert.rejects(read(input(custom('Fictional^^^Clinic&amp;urn:oid:2.25.13&amp;ISO'))),/patient/);
  const uuid='aabbccdd-eeff-4000-8000-001122334455';
  const uuidInput=(id,value)=>{
    const body=xml.replace('2.25.12',id);
    const md=custom(value).replace(digest,createHash('sha1').update(body).digest('hex'))
      .replace('>'+Buffer.byteLength(xml)+'<','>'+Buffer.byteLength(body)+'<');
    return [file('metadata.xml',md),file('doc.xml',body)];
  };
  const uuidField='Fictional^^^Clinic&amp;urn:uuid:'+uuid+'&amp;UUID^MR';
  state(await read(uuidInput(uuid.toUpperCase(),uuidField)),'matched');
  state(await read(uuidInput('URN:UUID:'+uuid.toUpperCase(),uuidField.replace('urn:uuid:',''))),'matched');
  await assert.rejects(read(uuidInput(uuid,uuidField.replace('Fictional','Other'))),/patient/);
  state(await read([file('doc.xml',xml)]),'unlinked');
  const owner='<ExternalIdentifier identificationScheme="urn:uuid:58a6f841-87b3-4a3e-92fd-a8ffeff98427" value="';
  const withOwner=(md,id)=>md.replace('</ExtrinsicObject>',owner+id+'"/></ExtrinsicObject>');
  state(await read(input(withOwner(custom('unsupported'),patientField))),'matched');
  await assert.rejects(read(input(withOwner(meta,'Other^^^Lab&amp;urn:oid:2.25.12&amp;ISO'))),/patient/);
  // Invented audit snapshot with an obsolete local identifier. Both
  // document-level metadata IDs are independent of the clinical chart.
  const snapshot=(md,value)=>md.replace('</ExtrinsicObject>',
    slot('sourcePatientInfo','PID-3|'+value)+'</ExtrinsicObject>');
  const historical='ArchiveAlias^^^&amp;2.25.12&amp;ISO';
  const indexed=snapshot(withOwner(custom('TransferID^^^&amp;2.25.88&amp;ISO'),
    'IndexID^^^&amp;2.25.89&amp;ISO'),historical);
  const review=await inspect(input(indexed));
  assert.equal((await review.documents[0].peek()).auditMismatch,true);
  await review.documents[0].root();
  state(review,'different');
  assert(review.omissions.some(s=>s.includes('demographic audit identifier')));
  // An incomplete index or unloaded/unlinked copy cannot use this exception.
  for(const md of [indexed.replace(slot('hash',digest),''),
    indexed.replace(slot('size',Buffer.byteLength(xml)),''),
    indexed.replace(/<ExternalIdentifier[^>]+\/>/,''),
    indexed.replace(slot('sourcePatientId','TransferID^^^&amp;2.25.88&amp;ISO'),'')]){
    await assert.rejects(read(input(md)),/patient/);
  }
  await assert.rejects(read([...input(indexed),file('unlinked.xml',xml,'b')]),/patient/);
  // Disagreement between primary identifiers still stops. Conflicting
  // snapshot identifiers also stop; the exception does not mix people.
  await assert.rejects(read(input(indexed.replace('2.25.88','2.25.12'))),/patient/);
  const differentSnapshot=indexed.replace('ArchiveAlias','OtherAlias');
  await assert.rejects(read([...input(indexed),...input(differentSnapshot).map(f=>({...f,group:'b'}))]),/patient/);
  // Matching snapshot is informational and does not itself confer a match.
  const sameSnapshot=indexed.replace('ArchiveAlias','Fictional');
  assert.equal((await (await inspect(input(sameSnapshot))).documents[0].peek()).auditMismatch,false);
  state(await read(input(sameSnapshot)),'different');
  const longDigest=createHash('sha256').update(xml).digest('hex').toUpperCase();
  assert.equal((await read(input(meta.replace(digest,longDigest)))).omissions.length,0);
  await assert.rejects(read(input(meta.replace(digest,'0'.repeat(64)))),/metadata/);
  await assert.rejects(read(input(meta.replace(digest,'0'.repeat(48)))),/metadata/);
  assert.throws(()=>parse('<r>'+'<e/>'.repeat(250000)+'</r>'),/limits/);
  const pkg=(domain,id)=>meta.replace('</RegistryObjectList>','<RegistryPackage id="set">'+
    '<ExternalIdentifier identificationScheme="urn:uuid:6b5aea1a-874d-4603-a4bc-96a0a7b38446" value="'+id+
    '^^^&amp;'+domain+'&amp;ISO"/></RegistryPackage></RegistryObjectList>');
  await assert.rejects(read(input(pkg('2.25.12','Mismatch'))),/patient/);
  await assert.rejects(read(input(pkg('2.25.13','Mismatch'))),/patient/);
  await read(input(pkg('2.25.12','Fictional')));
  await read(input(pkg('2.25.14','Fictional')));
  const extra=index=>input(index).map(item=>({...item,group:'other'}));
  await assert.rejects(read([...input(pkg('2.25.14','Alpha')),...extra(pkg('2.25.14','Beta'))]),/patient/);
  await read([...input(pkg('2.25.14','Alpha')),...extra(pkg('2.25.15','Beta'))]);
  const misc=await read([file('A.xml',xml),file('B.cda',xml),file('D.xml','<Other/>'),
    {...file('fax.pdf','skip'),read:async()=>assert.fail('Non-XML content read')}]);
  state(misc,'unlinked');
  assert.equal(new Map(misc.counts).get('Exact duplicate CDA files'),1);
  assert.equal(misc.omissions.length,2);
  assert.equal(misc.statuses[1].status,'Duplicate');
  assert.equal(misc.statuses[2].status,'Other XML');
  assert.equal(misc.statuses[3].status,'Other file');
  const sameDomain=custom('A^^^Label&amp;urn:oid:2.25.199&amp;ISO');
  const alias=custom('B^^^OtherLabel&amp;2.25.199&amp;ISO');
  await assert.rejects(read([...input(sameDomain),...extra(alias)]),/patient/);
  const scoped=await read([file('METADATA.XML',meta),file('DOC.XML',xml,'b')]);
  assert.equal(new Map(scoped.counts).get('XDM references missing from the selection'),1);
  assert.equal(parse('<?xml version="1.0"?><?xml-stylesheet type="text/xsl" href="ignored.xsl"?>'+xml).localName,'ClinicalDocument');
  assert.equal(parse('<x><!-- note --><![CDATA[<xml>]]></x>').textContent,'<xml>');
  for(const value of ['<bad>','<x>&missing;</x>','<!DOCTYPE x><x/>','<!ENTITY x "test"><x/>',
    '<?xml version="1.0" encoding="UTF-16"?><a/>','<?directive x?><x/>','<x>\0</x>',
    '<x>'.repeat(81)+'</x>'.repeat(81),'<x '+Array.from({length:81},(_,i)=>'a'+i+'=""').join(' ')+'/>',
    Buffer.from([0xc0,0x81])])assert.throws(()=>parse(value));
  for(const uri of ['../DOC.XML','%2e%2e/DOC.XML','/doc.xml','https://example.invalid/x.xml','a%2fb','x%5cy'])
    await assert.rejects(read(input(meta.replace('DOC.XML',uri))),/path/);
  await assert.rejects(read(input(meta.replace('Fictional','Mismatch'))),/patient/);
  await assert.rejects(read(input(meta.replace(digest,'0'.repeat(40)))),/metadata/);
  await assert.rejects(read(input(meta.replace('>'+Buffer.byteLength(xml)+'<','>7<'))),/metadata/);
  await assert.rejects(read([file('DOC.xml',xml),file('Doc.XML',xml)]),/path/);
  await assert.rejects(read([file('DOC.xml',xml),file('Two.XML',xml+' ')]),/identifier/);
  await assert.rejects(read([file('DOC.xml',xml.replace('urn:hl7-org:v3','urn:other'))]),/namespace/);
  await assert.rejects(read([file('DOC.xml',xml.replace('2.25.13','2.25.12'))]),/patient/);
  await assert.rejects(inspect(input(),{current:()=>false}),/stopped/);
  await assert.rejects(inspect([{...file('doc.xml',xml),size:32*1024*1024+1}]),/limits/);
  console.log('PASS bounded XML, XDM metadata, patient and integrity checks, scoped file paths, cancellation and omissions');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>window.close());
