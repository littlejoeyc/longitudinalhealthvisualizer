// SPDX-License-Identifier: 0BSD
// Bounded CDA subset. Section text is searchable evidence only. Never follow
// references, execute markup or infer dates, administrations or diagnoses.
const CdaNotes=(()=>{
  'use strict';
  // Only a live parser result can attest to the earlier statement projection.
  const earlierStatements=new WeakMap();
  const ns='urn:hl7-org:v3',oid='2.16.840.1.113883.';
  const systems=new Map([
    ['6.1','http://loinc.org'],['6.88','http://www.nlm.nih.gov/research/umls/rxnorm'],
    ['6.96','http://snomed.info/sct'],['6.90','http://hl7.org/fhir/sid/icd-10-cm'],
    ['6.4','http://www.cms.gov/Medicare/Coding/ICD10'],['6.285','http://www.cms.gov/Medicare/Coding/HCPCSReleaseCodeSets'],
    ['6.69','http://hl7.org/fhir/sid/ndc'],['12.292','http://hl7.org/fhir/sid/cvx']
  ].map(([tail,url])=>[oid+tail,url]));
  const sections=new Map([
    ['46240-8','Encounter'],['85847-2','Care team'],['18776-5','Plan'],
    ['47420-5','Functional status'],['10190-7','Mental status'],['29299-5','Reason for visit'],['10164-2','Present illness'],['30954-2','Results'],['8716-3','Vital signs'],
    ['10160-0','Medication'],['10183-2','Medication'],['29549-3','Medication'],
    ['66149-6','Medication'],['11348-0','Condition'],['29762-2','Social history'],
    ['11450-4','Condition'],['48765-2','Allergy'],['11369-6','Immunization'],['47519-4','Procedure']
  ]);
  const templates=new Map(['10160-0','11369-6','30954-2','8716-3','11450-4','48765-2','47519-4'].map((id,i)=>[oid+'10.20.22.2.'+(i+1)+'.1',id]));
  templates.set(oid+'10.20.22.2.22.1','46240-8');
  templates.set(oid+'10.20.22.2.500','85847-2');
  templates.set(oid+'10.20.22.2.10','18776-5');
  const reports=new Set(['18748-4','11502-2','30954-2','28570-0','11504-8','18842-5']);
  function children(node,name){
    const out=[];
    for(let c=node?.firstElementChild;c;c=c.nextElementSibling)if(c.namespaceURI===ns&&c.localName===name)out.push(c);
    return out;
  }
  const one=(node,name)=>{const list=children(node,name);return list.length===1?list[0]:undefined;};
  const attr=(node,key)=>(node?.getAttribute(key)||'').trim();
  const nil=node=>!!node&&(node.hasAttribute('nullFlavor')||
    ![null,'false','0'].includes(node.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance','nil')));
  const reportedStatus=node=>{
    const status=one(node,'statusCode');
    return !status||nil(status)?'':attr(status,'code');
  };
  // Once a containing entry changes (or obscures) its subject, none of its
  // children can be attributed to the chart owner by this limited reader.
  function contextGuard(){
    const checked=new WeakMap();
    function safe(node,exception=false){
      if(!node)return true;
      if(!exception&&checked.has(node))return checked.get(node);
      // Intent applies only to the selected medication activity. Ancestors
      // must pass ordinary checks and never inherit this exception.
      const mood=attr(node,'moodCode');
      const ok=node.namespaceURI===ns&&!nil(node)&&
        (exception==='plan'?['INT','RQO','PRP','ARQ','APT'].includes(mood):
          exception?node.localName==='substanceAdministration'&&mood==='INT':['','EVN'].includes(mood))&&
        ['','true','1'].includes(attr(node,'contextConductionInd'))&&
        ['','false','0'].includes(attr(node,'negationInd'))&&['','false','0'].includes(attr(node,'inversionInd'))&&
        !children(node,'subject').length&&!children(node,'uncertaintyCode').some(u=>attr(u,'code')!=='S'||attr(u,'nullFlavor'))&&
        !children(node,'participant').some(p=>attr(p,'nullFlavor')||['','SBJ','BEN','UNK','OTH'].includes(attr(p,'typeCode')))&&
        safe(node.parentElement);
      if(!exception)checked.set(node,ok);
      return ok;
    }
    return safe;
  }
  const valid=s=>!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(s);
  function code(node){
    const raw=attr(node,'codeSystem');
    const system=systems.get(raw.replace(/^urn:oid:/,''))||(raw==='https://loinc.org'?'http://loinc.org':'')||(/^\d+(?:\.\d+)+$/.test(raw)?'urn:oid:'+raw:raw);
    const id=attr(node,'nullFlavor')?'':attr(node,'code');
    const label=attr(node,'displayName')||one(node,'originalText')?.textContent.trim()||id;
    return {system,id,label};
  }
  function iso(raw){
    const m=/^(\d{4})(\d\d)(\d\d)(?:([01]\d|2[0-3])([0-5]\d)(?:([0-5]\d(?:\.\d{1,9})?))?(Z|[+-](?:(?:0\d|1[0-3])[0-5]\d|1400))?)?$/.exec(raw);
    if(!m||m[7]==='-0000')return '';
    const day=m.slice(1,4).join('-');
    if(!Intake.calendar(day))return '';
    return day+(m[4]?'T'+m[4]+':'+m[5]+(m[6]?':'+m[6]:'')+(m[7]||'').replace(/(\d\d)(\d\d)$/,'$1:$2'):'');
  }
  function timing(node){
    const times=children(node,'effectiveTime').filter(c=>attr(c,'value')||one(c,'low')||one(c,'high'));
    const t=times.length===1?times[0]:null;
    const point=attr(t,'value'),begin=attr(one(t,'low'),'value');
    if(times.length>1||point&&begin&&point!==begin||attr(t,'nullFlavor')||children(t,'low').length>1||children(t,'high').length>1)
      return {invalid:true,date:'',start:'',end:'',low:'',high:''};
    const low=point||begin,high=attr(one(t,'high'),'value');
    const start=iso(low),end=iso(high);
    const zoned=stamp=>/(?:[+-]\d\d:\d\d|Z)$/.test(stamp);
    const comparable=start.includes('T')&&end.includes('T')&&zoned(start)===zoned(end);
    const instant=stamp=>Date.parse(zoned(stamp)?stamp:stamp+'Z');
    const invalid=!!(start&&end&&(end.slice(0,10)<start.slice(0,10)||comparable&&instant(end)<instant(start)));
    return {invalid,low,high,start,end,date:start.slice(0,10)};
  }
  function keyOf(node){
    const keys=new Map();
    for(const item of children(node,'id')){
      const key=[attr(item,'root'),attr(item,'extension')];
      if(key[0]&&!attr(item,'nullFlavor'))keys.set(JSON.stringify(key),key);
    }
    return keys.size===1?[...keys.values()][0]:null;
  }
  // Keep prose, visual row boundaries and cell separators. No element,
  // destination, external content or executable value enters the viewer.
  function plain(node){
    const parts=[];
    function append(v){
      if(v.nodeType===3||v.nodeType===4){parts.push(v.nodeValue);return;}
      if(v.nodeType!==1||v.namespaceURI!==ns)return;
      const name=v.localName;
      if(['renderMultiMedia','reference','observationMedia','script','style'].includes(name))return;
      if(['paragraph','br','tr','item','caption','list','table'].includes(name))parts.push('\n');
      if(name==='td'||name==='th')parts.push('\t');
      for(let child=v.firstChild;child;child=child.nextSibling)append(child);
      if(['paragraph','tr','item','caption','table'].includes(name))parts.push('\n');
    }
    append(node);
    return parts.join('').replace(/\n{3,}/g,'\n\n').trim();
  }
  async function read(ctx){
    const {issuer,patient,docId,digest,notes,encounters,visits,evidence,count,warn}=ctx;
    const seen=new Map(),active=contextGuard();
    let available=8*1024*1024;
    // Reading is sequential. Only ordinal positions go into coverage notices.
    // A skipped field on a retained record is not another rejected record.
    let category='Other entries',locator='';
    function at(domain,where){category=domain;locator=where;}
    function omitted(reason){
      count('Skipped · '+reason);
      warn('Some CDA content was skipped. Check the coverage counts and original document.');
    }
    function skip(reason){omitted(reason);ctx.skip?.(category,reason,locator);}
    function issue(reason){omitted(reason);ctx.issue?.(category,reason,locator);}
    function report(reason){ctx.issue?.(category,reason,locator);}
    // Explicit associations only. Keep an organization alongside its named
    // participant and never substitute the organization's ID for a person's.
    const byParent=new WeakMap();
    function participants(owner,role,source=docId){
      if(byParent.has(owner))return byParent.get(owner);
      const performer=role==='Encounter performer'||role==='Care team member',people=[],typed=[],seenPeople=new Set();
      const text=node=>node&&!attr(node,'nullFlavor')?node.textContent.trim().replace(/\s+/g,' '):'';
      for(const link of children(owner,performer?'performer':'author')){
        if(people.length>=20){issue('additional CDA participants');break;}
        const assigned=one(link,performer?'assignedEntity':'assignedAuthor');
        if(!assigned||!active(assigned)||children(assigned,'assignedAuthoringDevice').length||
          (performer?!['','PRF','PPRF','SPRF'].includes(attr(link,'typeCode')):!['','AUT'].includes(attr(link,'typeCode'))))continue;
        const person=one(assigned,'assignedPerson'),nameNode=one(person,'name');
        const organization=one(assigned,'representedOrganization');
        const org=attr(organization,'nullFlavor')?'':text(one(organization,'name'));
        if(children(assigned,'assignedPerson').length>1||attr(person,'nullFlavor')||children(person,'name').length>1)continue;
        const name=attr(nameNode,'nullFlavor')?'':nameNode?.firstElementChild?
          ['prefix','given','family','suffix'].flatMap(k=>children(nameNode,k).map(text)).filter(Boolean).join(' '):text(nameNode);
        const ids=new Set(children(assigned,'id').filter(id=>attr(id,'root')===oid+'4.6'&&!attr(id,'nullFlavor')).map(id=>attr(id,'extension')));
        const candidate=ids.size===1?[...ids][0]:'';
        const npi=typeof Clinical!=='undefined'&&Clinical.npiCheck(candidate)?candidate:'';
        if(ids.size&&!npi)issue('ambiguous or invalid participant NPI');
        if(!name&&!org&&!npi)continue;
        if([name,org].some(v=>!valid(v)||v.length>500)){issue('unsupported participant name');continue;}
        const path=npi?'NPI '+npi:'CDA/'+source+'/'+role+'/'+people.length;
        const token=JSON.stringify([name,org,npi]);
        if(seenPeople.has(token))continue;
        seenPeople.add(token);
        const i=people.length;
        people.push([role,path,name,'',org]);
        if(npi)typed.push(['provider['+i+'].npi',npi],['provider['+i+'].role',role]);
      }
      const team={people,typed};
      byParent.set(owner,team);
      return team;
    }
    // A local author declaration overrides inheritance, even when unreadable.
    const inherited=new WeakMap();
    function authors(node){
      if(!node)return;
      if(!inherited.has(node)){
        const local=(node===ctx.root||node.localName==='section')&&children(node,'author').length;
        inherited.set(node,local?participants(node,node===ctx.root?'Document author':'Section author'):authors(node.parentElement));
      }
      return inherited.get(node);
    }
    async function save(n,domain,fields,term={},body='',encounter,team){
      if(!n.text||n.text.length>4000||n.topic?.length>160||n.status?.length>80||
          [n.topic,n.status].some(x=>x&&/[\r\n\t\u2028\u2029]/.test(x))||
          fields.some(([,v])=>v.length>4000||!valid(v))||!valid(n.text)||!valid(body)||
          [term.system,term.label,term.id].some(s=>s?.length>500||s&&!valid(s))){
        skip('unsupported text or length');return false;
      }
      if(n.topic&&!valid(n.topic)||n.status&&!valid(n.status)||JSON.stringify(fields).length>65536){skip('invalid CDA fields');return false;}
      const snapshot=JSON.stringify([n,fields,term,body,encounter]);
      if(!seen.has(n.id))seen.set(n.id,new Set());
      const revisions=seen.get(n.id);
      const bucket=n.source.startsWith('CDA/MedicationIntent/')?'Medication intent':domain;
      if(revisions.has(snapshot)){count('Repeated entries');ctx.repeat?.(bucket);return true;}
      // The document reviewer holds *all* conflicting revisions and removes
      // encounter links. Never resolve disagreement by traversal order.
      revisions.add(snapshot);
      if(notes.length>=100000)throw Error('Too many CDA entries. Select a smaller export.');
      if(!n.revision)n.revision=await digest('cda-note',snapshot);
      notes.push(n);ctx.category?.(n,bucket);
      if(encounter)encounters.push(encounter);
      const key=JSON.stringify([issuer,patient,n.id,n.revision]);
      const kind=['Medication','Condition'].includes(domain)?domain:'';
      const people=team?.people||[];
      const extras=JSON.stringify(team?.typed.length?[...fields,...team.typed]:fields);
      evidence.push(['x'+key,'Extended',domain,'','',extras,[]]);
      if(kind||body||people.length){
        const fact=[key,kind,term.label||n.topic||'',term.system||'',term.id||'',body,people];
        if(kind==='Condition')fact.push(['not supplied','not supplied','']);
        evidence.push(fact);
      }
      count(bucket+' entries');
      return true;
    }
    async function visit(node){
      const key=keyOf(node),status=reportedStatus(node);
      const unreported=!children(node,'statusCode').length&&attr(node,'moodCode')==='EVN'&&
        children(node,'templateId').some(t=>attr(t,'root')===oid+'10.20.22.4.49');
      const {invalid,low,high,start,end,date}=timing(node);
      const kind=code(one(node,'code')).label||'Other';
      if(invalid||!active(node)||(!unreported&&!['completed','active'].includes(status))||
        (!key&&attr(node,'moodCode')!=='EVN')||!start||(high&&!end)||
        kind.length>120||/[\r\n\t\u2028\u2029]/.test(kind)){
        skip('unsupported encounter');return;
      }
      const id=key?await digest(issuer,'cda-visit',key):await digest(issuer,'cda-local-visit',docId,locator);
      if(!key){
        report('document-local encounter identifier');
        warn('A visit lacked one stable identifier. It may repeat across documents. Check the source.');
      }
      if(unreported)report('encounter status not supplied');
      const broad=['Clinic','Therapy','Urgent','Emergency','Admission','Surgery','Follow-up','Telehealth'].includes(kind)?kind:'Other';
      // Match the local helper's encounter identity and revision.
      const n={id,revision:await digest(id,kind,low,high),date,text:kind,kind:'Visit',source:issuer,encounterKind:broad};
      if(end)n.through=end.slice(0,10);
      if(await save(n,'Encounter',[['CDA encounter',kind],['status',status||'not supplied'],['effectiveTime',low],['end',high]],{},'',{id,kind,start,end,episodeId:''},participants(node,'Encounter performer',id)))visits.set(node,id);
    }
    async function narrative(section,sectionCode,title,index){
      const texts=children(section,'text');
      if(!texts.length)return;
      const node=texts[0],report=reports.has(sectionCode);
      const bucket=report?'DiagnosticReport':'DocumentReference';
      const place='section/'+(index+1)+'/narrative/';
      at(bucket,place+'1');
      if(texts.length!==1||attr(node,'nullFlavor')||attr(node,'representation')==='B64'||
        attr(node,'mediaType')&&!['text/plain','text/x-hl7-text+xml'].includes(attr(node,'mediaType'))){
        skip('unsupported section narrative');return;
      }
      const body=plain(node);
      if(!body)return skip('empty section narrative');
      if(!valid(body))return skip('unsupported narrative characters');
      const topic=title&&title.length<=160?title:'Section narrative';
      const team=authors(section);
      let pos=0,part=0;
      while(pos<body.length){
        at(bucket,place+(part+1));
        if(available<=0){skip('narrative exceeds document budget');return;}
        let end=Math.min(pos+65536,pos+available,body.length);
        if(end<body.length){
          const line=body.lastIndexOf('\n',end-1);
          if(line>pos+32000)end=line+1;
          if(/[\ud800-\udbff]/.test(body[end-1]))end--;
        }
        if(end<=pos){skip('narrative exceeds document budget');return;}
        const chunk=body.slice(pos,end);
        const id=await digest(issuer,'cda-section',docId,index,part);
        const n={id,date:'',kind:report?'Report':'Clinical note',topic,source:'CDA/'+docId+'/section/'+index+'/'+part,
          text:'CDA section · '+topic+(part>0||end<body.length?' · part '+(part+1):'')+'\nSource narrative only. Dates and findings require review in the original.'};
        const fields=[['CDA document',docId],['CDA section',String(index)],['LOINC',sectionCode],['document issued',ctx.issued||''],['text offset',String(pos)]];
        if(!await save(n,report?'DiagnosticReport':'DocumentReference',fields,{},chunk,undefined,team))return;
        available-=chunk.length;
        pos=end;part++;
      }
      count('Searchable section narratives');
      if(part>1)warn('Long narratives were split into searchable parts. Check wording across boundaries in the original.');
    }
    let currentSection,fragments;
    // Read a literal or a unique local reference to one inline element.
    // Fragment identifiers and source language never become receipt labels.
    function literal(text,narrativeOnly=false){
      if(!text||nil(text)||attr(text,'representation')==='B64'||attr(text,'mediaType')&&attr(text,'mediaType')!=='text/plain')return '';
      if(!text.firstElementChild)return text.textContent.trim();
      const id=attr(one(text,'reference'),'value');
      if(nil(one(text,'reference'))||!/^#[^#\s]+$/.test(id)||text.textContent.trim()||text.firstElementChild!==text.lastElementChild)return '';
      if(!fragments){
        fragments=new Map();
        function walk(parent){
          for(let e=parent.firstElementChild;e;e=e.nextElementSibling){
            const key=attr(e,'ID');
            if(key)fragments.set(key,fragments.has(key)?null:e);
            walk(e);
          }
        }
        const narrative=one(currentSection,'text');
        if(narrative&&!nil(narrative)&&attr(narrative,'representation')!=='B64'&&
          ['','text/plain','text/x-hl7-text+xml'].includes(attr(narrative,'mediaType')))walk(narrative);
      }
      const target=fragments.get(id.slice(1));
      if(!target||target.namespaceURI!==ns||nil(target)||
          !['content','paragraph','td','th','item','caption'].includes(target.localName))return '';
      // Formatted narrative excerpts have a broader allowlist than code labels.
      // No resolving chains, URLs, media, table neighbors or unknown children.
      function safeText(parent){
        for(let child=parent.firstElementChild;child;child=child.nextElementSibling){
          if(child.namespaceURI!==ns||nil(child)||child.localName!=='content'&&
             (!narrativeOnly||!['paragraph','list','item','br','caption','sub','sup'].includes(child.localName))||!safeText(child))return false;
        }
        return true;
      }
      return safeText(target)?(narrativeOnly?plain(target):target.textContent.trim()):'';
    }
    // Descriptive records stay undated, with no medication, diagnosis, visit
    // or observation keys. A plan and an executed procedure are never merged.
    async function sourceOnly(node,kind,detail,domain,team,rawTerm){
      const title=kind+' · source only',status=reportedStatus(node);
      const mood=attr(node,'moodCode'),{low,high,invalid}=timing(node);
      if(!detail||!valid(detail)||detail.length>3500||invalid)return skip('unsupported source text or timing');
      const fields=[['CDA document',docId],['source position',locator],['mood',mood],['reported status',status],
        ['reported start',low],['reported end',high]].filter(([,v])=>v);
      if(rawTerm){
        const alternatives=children(rawTerm,'translation');
        for(const t of alternatives.slice(0,16)){
          const {system,id,label}=code(t);
          if(id)fields.push(['Reported alternative',[system,id,label].filter(Boolean).join(' · ')]);
        }
        if(alternatives.length>16)issue('additional source alternatives');
      }
      const id=await digest(issuer,'cda-text-only',docId,locator,domain);
      const n={kind:'Clinical note',date:'',id,source:'CDA/'+docId+'/'+locator,topic:title,
        text:[title,detail,domain==='Plan'?'Reported plan only. Completion is unverified.':'Check the original for context.'].join('\n')};
      await save(n,domain,fields,{},'',undefined,team);
    }
    async function event(node,domain,local){
      if(domain==='Medication'&&attr(node,'moodCode')==='INT')category='Medication intent';
      const status=reportedStatus(node);
      const {invalid,low,high,date}=timing(node);
      if(invalid)return skip('inconsistent event timing');
      const intent=domain==='Medication'&&node.localName==='substanceAdministration'&&attr(node,'moodCode')==='INT';
      const inactiveIntent=intent&&['cancelled','held','obsolete'].includes(status);
      if(!active(node,intent)||(!intent&&attr(node,'moodCode')!=='EVN')||!inactiveIntent&&!['completed','active','suspended','aborted'].includes(status)||
        (['Immunization','Procedure'].includes(domain)&&status!=='completed')){
        skip('uncertain, planned or negated activity');return;
      }
      const consumable=one(node,'consumable'),manufactured=one(consumable,'manufacturedProduct');
      const material=one(manufactured,'manufacturedMaterial');
      if((domain==='Medication'||domain==='Immunization')&&(!material||[consumable,manufactured,material].some(nil)||
        children(material,'code').length>1))return skip('ambiguous medication product');
      const termNode=domain==='Medication'||domain==='Immunization'?one(material,'code'):
        domain==='Allergy'?one(one(one(one(node,'participant'),'participantRole'),'playingEntity'),'code'):
        domain==='Condition'?one(node,'value'):one(node,'code');
      if(nil(termNode)&&(attr(termNode,'code')||!attr(termNode,'nullFlavor')||
          ['true','1'].includes(termNode.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance','nil'))))
        return skip('inconsistent product or event code');
      const term=code(termNode);
      // Original text alone remains searchable, never a product or diagnosis.
      if(termNode&&attr(termNode,'nullFlavor')&&!attr(termNode,'code')&&
        ['OTH','UNK','NI'].includes(attr(termNode,'nullFlavor'))){
        const original=literal(one(termNode,'originalText'));
        const hasRx=domain==='Medication'&&attr(termNode,'nullFlavor')==='OTH'&&
          children(termNode,'translation').some(t=>code(t).system===systems.get(oid+'6.88'));
        if(original&&!hasRx){
          report('uncoded original text');
          return sourceOnly(node,category,original,'Source text',undefined,termNode);
        }
      }
      if(inactiveIntent){
        const label=literal(one(termNode,'originalText'))||term.label;
        return sourceOnly(node,'Medication intent · '+status,label,'Source text',undefined,termNode);
      }
      const medicationFields=[];
      let reference=term;
      if(domain==='Medication'){
        if(!['','OTH'].includes(attr(termNode,'nullFlavor')))return skip('ambiguous medication product');
        const product=one(material,'name');
        const reported=product&&!nil(product)?product.textContent.trim():'';
        if(reported)medicationFields.push(['manufacturedMaterial.name',reported]);
        // Keep a coded EVN's original label (or code) stable across imports.
        // A material name is separate evidence, not a replacement code label.
        if(reported&&(intent||!term.id)&&!attr(termNode,'displayName')&&(!term.label||term.label===term.id))term.label=reported;
        const translations=children(termNode,'translation');
        if(translations.length>16)return skip('too many medication translations');
        const rx=systems.get(oid+'6.88');
        const alternatives=translations.map(t=>nil(t)?{system:code(t).system,id:'',label:''}:code(t));
        for(const [i,t] of alternatives.entries()){
          const prefix='translation['+i+'].';
          medicationFields.push([prefix+'system',t.system],[prefix+'code',t.id],[prefix+'display',t.label],
            [prefix+'version',attr(translations[i],'codeSystemVersion')]);
        }
        const candidates=[term,...alternatives].filter(t=>t.system===rx);
        const unique=new Set(candidates.map(t=>t.id));
        if(candidates.length&&(unique.size!==1||!/^\d+$/.test(candidates[0].id))){
          // No competing code is privileged. Preserve all codes for review.
          reference={system:'',id:'',label:term.label};
          medicationFields.push(['classification','Unresolved RxNorm identifiers']);
          report('unresolved RxNorm identifiers');
          warn('Some medication entries have conflicting or incomplete RxNorm identifiers. Automatic classification was withheld.');
        }else if(candidates.length&&term.system!==rx){
          if(!term.label)term.label=candidates[0].label;
          reference={system:rx,id:candidates[0].id,label:term.label};
          medicationFields.push(['classification','Reported RxNorm translation']);
        }
      }
      if(!term.label||domain!=='Medication'&&nil(termNode))return skip('missing or ambiguous event code');
      if(domain==='Condition'&&!children(node,'templateId').some(t=>attr(t,'root')===oid+'10.20.22.4.4')){
        skip('unsupported problem observation');return;
      }
      if(domain==='Allergy'&&(!children(node,'templateId').some(t=>attr(t,'root')===oid+'10.20.22.4.7')||
          attr(one(node,'participant'),'typeCode')!=='CSM'))return skip('unsupported allergy observation');
      const key=keyOf(node);
      const identity=intent?'MedicationIntent':domain;
      const id=key?await digest(issuer,'cda-event',identity,key):await digest(issuer,'cda-local-event',identity,docId,local);
      if(!key){
        report('document-local identifier');
        warn('Some CDA entries use document-local identifiers. Check repeated entries across exports.');
      }
      const kind=intent?'Order':domain==='Medication'?'Medication statement':domain==='Procedure'?'Procedure':'Clinical note';
      const source='CDA/'+identity+'/'+id;
      const fields=[['source',source],['status',status],['effectiveTime',low],['end',high],['reported name',term.label]];
      if(intent)fields.push(['moodCode','INT']);
      fields.push(...medicationFields);
      if(key)fields.push(['identifier.root',key[0]],['identifier.extension',key[1]]);
      const prefix=domain==='Immunization'?'vaccineCode':'concept';
      if(term.id)fields.push([prefix+'.coding[0].system',term.system],[prefix+'.coding[0].code',term.id],
        [prefix+'.coding[0].version',attr(termNode,'codeSystemVersion')]);
      const lines=[(intent?'CDA medication intent':'CDA '+domain)+' · '+status,term.label,[term.system,term.id].filter(Boolean).join(' · ')];
      if(low)lines.push('Effective time · '+low);
      if(high)lines.push('End · '+high);
      if(domain==='Medication'||domain==='Immunization'){
        const dose=one(node,'doseQuantity'),value=attr(dose,'value'),unit=attr(dose,'unit');
        const routeNode=one(node,'routeCode'),route=nil(routeNode)?'':code(routeNode).label;
        if(dose&&!nil(dose)&&/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)&&
          !children(dose,'low').length&&!children(dose,'high').length&&!attr(dose,'comparator')){
          fields.push(['dose.value',value],['dose.unit',unit]);
          lines.push('Dose · '+[value,unit].filter(Boolean).join(' '));
        }else if(children(node,'doseQuantity').length)issue('unknown or ambiguous dosage');
        if(route){fields.push(['route',route]);lines.push('Route · '+route);}
        else if(children(node,'routeCode').length)issue('unknown or ambiguous route');
        if(!intent&&reference!==term)lines.push(reference.id?'Reported RxNorm translation · '+reference.id:'Unresolved RxNorm identifiers. Review the original.');
        if(intent){
          lines.push('Reported intent only. Dispensing, administration and actual use are unverified.');
          if(reference!==term)lines.push(reference.id?'Reported RxNorm translation · '+reference.id:'Unresolved RxNorm identifiers. Review the original.');
          const text=one(node,'text');
          if(text&&!attr(text,'nullFlavor')&&!attr(text,'representation')&&!attr(text,'mediaType')){
            const instruction=plain(text);
            if(instruction&&instruction.length<=2000&&valid(instruction)){
              fields.push(['reported instruction text',instruction]);
              lines.push('Instructions from source · '+instruction);
            }else if(instruction)issue('long or unsupported medication instructions');
          }
        }else if(domain==='Medication')lines.push('Reported medication entry. Actual use is unverified.');
      }
      if(domain==='Condition'||domain==='Allergy')lines.push('Check clinical status, history and supporting details in the source.');
      if(domain==='Social history'){
        const answer=one(node,'value'),a=code(answer);
        const value=attr(answer,'nullFlavor')||attr(answer,'value')||a.label||answer?.textContent.trim();
        if(!value)return skip('social entry without a single answer');
        const unit=attr(answer,'unit');
        fields.push(['answer',value],['answer.unit',unit],['answer.system',a.system],['answer.code',a.id]);
        lines.push('Answer · '+[value,unit].filter(Boolean).join(' '));
      }
      const n={id,kind,date,source,text:lines.filter(Boolean).join('\n'),status,topic:term.label.length>160?domain:term.label};
      const recorded=fields.filter(([,v])=>v);
      // RC2 omitted the product name and alternative codings on EVN statements.
      // Never project a changed classification or substitute an uncoded product.
      const compatible=domain==='Medication'&&!intent&&term.id&&!nil(termNode)&&reference===term&&medicationFields.length;
      const legacy=compatible&&JSON.stringify([n,recorded.filter(pair=>!medicationFields.includes(pair)),term,'',undefined]);
      await save(n,domain,recorded,reference);
      if(legacy&&n.revision)earlierStatements.set(n,Object.freeze({
        before:await digest('cda-note',legacy),after:n.revision
      }));
    }
    for(const [s,section] of ctx.sections.entries()){
      const where='section/'+(s+1);
      currentSection=section;fragments=undefined;
      const term=code(one(section,'code'));
      const hints=new Set(children(section,'templateId').map(t=>templates.get(attr(t,'root'))).filter(Boolean));
      const sectionCode=children(section,'code').length>1||hints.size>1||term.id&&(term.system!=='http://loinc.org'||hints.size&&!hints.has(term.id))?
        '':term.id||hints.values().next().value||'';
      const title=(one(section,'title')?.textContent||term.label).trim().replace(/\s+/g,' ');
      const domain=sections.get(sectionCode),entries=children(section,'entry');
      const labs=domain==='Results'||domain==='Vital signs';
      if(!active(section)){
        omitted('unsupported section context');
        if(children(section,'text').length)ctx.skip?.(reports.has(sectionCode)?'DiagnosticReport':'DocumentReference','unsupported section context',where+'/narrative/1');
        for(const [i,e] of entries.entries())if(!labs||children(e,'encounter').length)
          ctx.skip?.(labs?'Encounter':domain||'Other entries','unsupported section context',where+'/entry/'+(i+1));
        continue;
      }
      await narrative(section,sectionCode,title,s);
      if(!domain){
        if(entries.length){
          count('Structured entries skipped · unsupported section',entries.length);
          for(let i=0;i<entries.length;i++)ctx.skip?.('Other entries','unsupported section',where+'/entry/'+(i+1));
          warn('Some CDA sections are searchable as text only when their narrative is available.');
        }
        count('Sections without structured support');continue;
      }
      for(const [i,entry] of entries.entries()){
        const path=where+'/entry/'+(i+1);
        const encounter=one(entry,'encounter');
        if(labs&&!children(entry,'encounter').length)continue;
        const intent=domain==='Medication'&&attr(one(entry,'substanceAdministration'),'moodCode')==='INT';
        at(labs?'Encounter':intent?'Medication intent':domain,path);
        if(!active(entry)){skip('entry context');continue;}
        if(encounter&&(domain==='Encounter'||labs))await visit(encounter);
        if(labs&&!encounter)skip('unsupported encounter structure');
        if(domain==='Encounter'){
          if(!encounter)skip('unsupported encounter structure');
          else if(children(encounter,'entryRelationship').length){
            if(visits.has(encounter))report('nested encounter details');
            warn('Review nested encounter details separately in the source document.');
          }
          continue;
        }
        if(domain==='Results'||domain==='Vital signs')continue;
        if(['Functional status','Mental status'].includes(domain)){
          const obs=one(entry,'observation'),answer=one(obs,'value');
          if(!obs||!active(obs)||attr(obs,'moodCode')!=='EVN'||reportedStatus(obs)!=='completed'||
             !answer||nil(answer)||attr(answer,'representation')==='B64'||attr(answer,'mediaType')){
            skip('unsupported status observation');continue;
          }
          const question=one(obs,'code');
          const label=literal(one(question,'originalText'))||code(question).label;
          const raw=literal(one(answer,'originalText'))||attr(answer,'displayName')||attr(answer,'value')||literal(answer)||attr(answer,'code');
          if(!label||!raw){skip('missing status question or answer');continue;}
          await sourceOnly(obs,domain,label+' · '+[raw,attr(answer,'unit')].filter(Boolean).join(' '),domain,undefined,answer);
          continue;
        }
        if(['Reason for visit','Present illness'].includes(domain)){
          const acts=children(entry,'act'),observations=children(entry,'observation');
          const act=acts[0]||observations[0];
          if(acts.length+observations.length!==1||!active(act)||attr(act,'moodCode')!=='EVN'||reportedStatus(act)!=='completed'){
            skip('unsupported narrative activity');continue;
          }
          if(observations.length){
            const value=one(act,'value');
            if(!value||nil(value)||attr(value,'representation')==='B64'||attr(value,'mediaType')){
              skip('unknown or unsupported narrative answer');continue;
            }
            const detail=literal(one(value,'originalText'),true)||attr(value,'displayName')||literal(value,true);
            await sourceOnly(act,domain,detail,domain,undefined,value);
          }else await sourceOnly(act,domain,literal(one(act,'text'),true),domain);
          continue;
        }
        if(domain==='Plan'){
          const planned=['encounter','observation','procedure','act'].flatMap(name=>children(entry,name));
          if(planned.length!==1||!active(planned[0],'plan')||reportedStatus(planned[0])!=='active'){
            skip('unsupported plan structure or status');continue;
          }
          const item=planned[0],term=code(one(item,'code'));
          const appointment=item.localName==='encounter'&&attr(item,'moodCode')==='APT';
          const detail=literal(one(item,'text'))||literal(one(one(item,'code'),'originalText'))||term.label||
            (appointment&&timing(item).date?'Reported appointment · '+timing(item).low:'');
          await sourceOnly(item,appointment?'Appointment':'Planned '+item.localName,detail,'Plan');
          continue;
        }
        if(domain==='Care team'){
          const organizer=one(entry,'organizer');
          const members=children(organizer,'component');
          if(!organizer||!active(organizer)||attr(organizer,'moodCode')!=='EVN'||!members.length||
            !children(organizer,'templateId').some(t=>attr(t,'root')===oid+'10.20.22.4.500')){
            skip('unsupported care team structure');continue;
          }
          for(const [j,part] of members.entries()){
            at(domain,path+'/member/'+(j+1));
            const member=one(part,'act');
            if(!member||!active(member)||attr(member,'moodCode')!=='EVN'||
              !children(member,'templateId').some(t=>attr(t,'root')===oid+'10.20.22.4.500.1')||
              !['active','completed'].includes(reportedStatus(member))||children(member,'performer').length!==1){
              skip('unsupported care team member');continue;
            }
            const team=participants(member,'Care team member',docId+'/'+locator);
            if(!team.people.length){skip('missing care team member');continue;}
            const [,ref,name,,org]=team.people[0];
            await sourceOnly(member,'Care team member',[name,org].filter(Boolean).join(' · ')||ref,domain,team);
          }
          continue;
        }
        const name=domain==='Medication'||domain==='Immunization'?'substanceAdministration':
          domain==='Procedure'?'procedure':'observation';
        let nodes=children(entry,name);
        const wrapper=one(entry,'act');
        if(!nodes.length&&wrapper&&active(wrapper)&&['Condition','Allergy','Medication','Immunization'].includes(domain)){
          const medication=name==='substanceAdministration';
          const eligible=!medication||attr(wrapper,'moodCode')==='EVN'&&reportedStatus(wrapper)==='completed';
          if(eligible)nodes=children(wrapper,'entryRelationship').filter(r=>attr(r,'typeCode')==='SUBJ'&&active(r))
            .flatMap(r=>children(r,name));
        }
        if(!nodes.length){skip('unsupported structured entry');continue;}
        for(const [j,node] of nodes.entries()){
          at(domain,path+'/activity/'+(j+1));
          await event(node,domain,[s,i,j]);
        }
      }
    }
  }
  return Object.freeze({read,earlierStatement:n=>earlierStatements.get(n)});
})();
