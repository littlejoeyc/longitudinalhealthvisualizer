// SPDX-License-Identifier: 0BSD
// Structured CDA entries only. Document safety and chart identity are checked by the caller.
const CdaResults=(()=>{
  'use strict';
  const ns='urn:hl7-org:v3',loinc='http://loinc.org',xsi='http://www.w3.org/2001/XMLSchema-instance';
  class Skip extends Error {}
  function requireField(ok,why){if(!ok)throw new Skip(why);}
  function children(node,name){
    const out=[];
    for(let e=node?.firstElementChild;e;e=e.nextElementSibling)
      if(e.namespaceURI===ns&&e.localName===name)out.push(e);
    return out;
  }
  // Traverse once, without repeatedly indexing live XML collections.
  function* descendants(parent){
    for(let e=parent.firstElementChild;e;e=e.nextElementSibling){
      yield e;
      yield* descendants(e);
    }
  }
  function one(node,name){
    const list=children(node,name);
    requireField(list.length<=1,'multiple fields');
    return list[0];
  }
  const attr=(n,k)=>(n?.getAttribute(k)||'').trim();
  // Only an absent nil marker or an explicit XML false permits using content.
  const nil=n=>n?.hasAttributeNS(xsi,'nil')&&!['false','0'].includes(n.getAttributeNS(xsi,'nil').trim());
  const qualified=n=>n.hasAttribute('comparator')||n.hasAttribute('operator');
  const completed=n=>attr(n,'code')==='completed'&&!nil(n)&&!n.hasAttribute('nullFlavor');
  function literal(node){
    return node&&!node.children.length?node.textContent.trim():'';
  }
  // Resolve only bounded inline text from a unique fragment inside this section.
  // Never follow a URL, read a neighboring cell or interpret narrative as a number.
  function fragments(section){
    const map=new Map();
    for(const text of children(section,'text')){
      for(const target of descendants(text)){
        if(target.namespaceURI!==ns)continue;
        const id=attr(target,'ID');
        if(id)map.set(id,map.has(id)?null:target);
      }
    }
    return map;
  }
  function original(n,refs){
    const text=one(n,'originalText');
    if(!text)return '';
    if(Array.from(text.children).some(e=>e.namespaceURI!==ns||e.localName!=='reference'))return '';
    const value=Array.from(text.childNodes).filter(e=>e.nodeType===3||e.nodeType===4)
      .map(e=>e.nodeValue).join('').replace(/\s+/g,' ').trim();
    if(value)return value;
    const ref=attr(one(text,'reference'),'value');
    if(!refs||!/^#[^#\s]+$/.test(ref))return '';
    const target=refs.get(ref.slice(1));
    if(!target||!['content','td','th','paragraph','item','caption'].includes(target.localName)||
       Array.from(target.getElementsByTagName('*')).some(e=>e.namespaceURI!==ns||e.localName!=='content'))return '';
    return target.textContent.replace(/\s+/g,' ').trim();
  }
  function label(n,refs){
    return attr(n,'displayName')||original(n,refs)||attr(n,'code');
  }
  function bounded(s,max=512){
    requireField(s.length<=max&&!/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(s),'unsupported text');
    return s;
  }
  // Keep the single-ID key stable. A set of aliases must match in full,
  // regardless of order. Never select an arbitrary identifier as the winner.
  function identifiers(node){
    const keys=new Map();
    for(const id of children(node,'id')){
      if(nil(id)||attr(id,'nullFlavor'))continue;
      const root=bounded(attr(id,'root')),part=bounded(attr(id,'extension'));
      requireField(root&&(!keys.has(root)||keys.get(root)===part),'ambiguous identifier');
      keys.set(root,part);
      requireField(keys.size<=16,'too many identifiers');
    }
    return [...keys].sort(([a],[b])=>a<b?-1:a>b?1:0);
  }
  async function panelAccession(ctx,org,issues,resultId){
    try{
      const ids=identifiers(org);
      if(ids.length<2)return ids[0]?.[1]||'';
    }catch(error){
      if(!(error instanceof Skip))throw error;
    }
    // A panel accession is optional. Its ambiguity says nothing about the
    // separately identified observation under that panel.
    issues.push('ambiguous panel accession omitted');
    // Separate conflicting versions without letting the panel supply a
    // matching accession to the calculator or to another observation.
    const tokens=children(org,'id').map(id=>JSON.stringify([attr(id,'root'),attr(id,'extension'),attr(id,'nullFlavor')]));
    return 'unresolved-'+await ctx.digest('panel context',resultId,tokens.sort());
  }
  function system(node){
    const s=attr(node,'codeSystem');
    if(['2.16.840.1.113883.6.1','urn:oid:2.16.840.1.113883.6.1','https://loinc.org'].includes(s))return loinc;
    return /^\d+(?:\.\d+)+$/.test(s)?'urn:oid:'+s:s;
  }
  function coding(node){
    const id=attr(node,'code'),sys=system(node);
    requireField(!nil(node)&&!(id+sys).includes('|')&&!(id&&attr(node,'nullFlavor')),'ambiguous code');
    return {id,sys,key:id&&sys?sys+'|'+id:id,version:bounded(attr(node,'codeSystemVersion'),160)};
  }
  function timestamp(raw){
    const m=/^(\d{4})(\d{2})(\d{2})(?:([01]\d|2[0-3])([0-5]\d)([0-5]\d(?:\.\d{1,9})?)?(Z|[+-](?:(?:0\d|1[0-3])[0-5]\d|1400))?)?$/.exec(raw);
    requireField(m&&m[7]!=='-0000','invalid time');
    const [,year,month,day,h,min,sec,zone]=m,date=year+'-'+month+'-'+day;
    requireField(Intake.calendar(date),'invalid date');
    if(!h)return {date,time:'',iso:date};
    const clock=h+':'+min+(sec?':'+sec:'')+(!zone?'':zone==='Z'?zone:zone.slice(0,3)+':'+zone.slice(3));
    return {date,time:!!sec===!!zone?clock:'',iso:date+'T'+clock};
  }
  function when(node){
    const stamp=one(node,'effectiveTime');
    if(!stamp)return '';
    requireField(!nil(stamp)&&!qualified(stamp)&&!attr(stamp,'nullFlavor'),'unknown time');
    const point=attr(stamp,'value'),lower=one(stamp,'low'),upper=one(stamp,'high');
    const low=attr(lower,'value'),high=attr(upper,'value');
    requireField(!Array.from(stamp.children).some(c=>c.namespaceURI!==ns||!['low','high'].includes(c.localName)||
      nil(c)||qualified(c)||!attr(c,'value')||attr(c,'nullFlavor')||!['','true','1'].includes(attr(c,'inclusive'))),'ambiguous time');
    requireField(!point||!lower&&!upper,'competing times');
    requireField(!upper||high===low,'interval time');
    return point||low;
  }
  function valueType(node){
    const parts=(node.getAttributeNS(xsi,'type')||'').split(':');
    if(parts.length>1&&!(parts.length===2&&parts[0]&&parts[1]&&node.lookupNamespaceURI(parts[0])===ns))return null;
    return parts.at(-1);
  }
  function unitless(raw,meta,notes){
    // Never turn an omitted unit into an explicit unit of 1.
    requireField(/^(?:[<>]=?)?[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw),'invalid number');
    meta.representation='String';
    meta.qualitative=bounded(raw+' (unit not reported)');
    notes.push('Reported quantity · '+meta.qualitative);
    return {status:'missing'};
  }
  // ED links are evidence only. Resolve a single local fragment in this section,
  // never a URI, attachment, table, reference chain or active document.
  function excerpt(value,refs){
    const ref=one(value,'reference'),link=attr(ref,'value');
    requireField(value.children.length===1&&ref&&!ref.children.length&&!attr(ref,'nullFlavor')&&
      /^#[^#\s]+$/.test(link)&&['','TXT'].includes(attr(value,'representation'))&&
      ['','text/plain'].includes(attr(value,'mediaType'))&&!attr(value,'compression')&&
      !attr(value,'integrityCheck')&&!attr(value,'code'),'unsupported report link');
    const target=refs.get(link.slice(1));
    requireField(target&&['content','td','th','paragraph','item','caption'].includes(target.localName),'unresolved report link');
    const parts=[];
    let length=0;
    function collect(el){
      requireField(el.namespaceURI===ns&&!attr(el,'nullFlavor')&&!attr(el,'revised')&&
        (el===target||['content','paragraph','br','sup','sub','list','item'].includes(el.localName)),'unsupported report markup');
      const block=['paragraph','br','list','item'].includes(el.localName);
      if(block)parts.push(' ');
      for(const child of el.childNodes){
        if(child.nodeType===1)collect(child);
        else if(child.nodeType===3||child.nodeType===4){
          length+=child.nodeValue.length;
          requireField(length<=8192,'oversized report excerpt');
          parts.push(child.nodeValue);
        }
      }
      if(block)parts.push(' ');
    }
    collect(target);
    const prose=parts.join('').replace(/\s+/g,' ').trim();
    requireField(prose,'empty report excerpt');
    const inline=Array.from(value.childNodes).filter(n=>n.nodeType===3||n.nodeType===4)
      .map(n=>n.nodeValue).join('').replace(/\s+/g,' ').trim();
    const text=[inline&&inline!==prose?inline:'',prose].filter(Boolean).join(' · ');
    return bounded('Source excerpt only · '+text);
  }
  function measure(value,meta,notes,refs){
    requireField(!nil(value)&&!value.hasAttribute('operator')&&
      !children(value,'translation').some(t=>nil(t)||qualified(t)||attr(t,'nullFlavor')&&(attr(t,'code')||attr(t,'value'))),
      'ambiguous or nil answer');
    const type=valueType(value);
    requireField(type!==null,'foreign answer type');
    const raw=attr(value,'value'),unit=attr(value,'unit'),absent=attr(value,'nullFlavor');
    const comp=attr(value,'comparator');
    if(absent){
      requireField(!raw&&!literal(value)&&!attr(value,'code')&&!value.children.length&&!comp,'ambiguous missing value');
      meta.absent=bounded(absent);
      notes.push('Missing · '+absent);
      return {status:'missing',unit};
    }
    if(['PQ','REAL','INT'].includes(type)||(!type&&unit)){
      requireField(raw&&!attr(value,'operator')&&!attr(value,'code')&&!literal(value)&&
        Array.from(value.children).every(c=>c.namespaceURI===ns&&c.localName==='translation')&&
        (!comp||/^[<>]=?$/.test(comp)&&!/[<>]/.test(raw)),'ambiguous quantity');
      requireField(type!=='INT'||/^(?:[<>]=?)?[+-]?\d+$/.test(raw),'invalid integer');
      if(!unit)return unitless(comp+raw,meta,notes);
      if(type==='INT'&&unit==='1'&&!comp&&/^-?\d+$/.test(raw))meta.representation='Integer';
      return {value:comp+raw,unit};
    }
    // A one-sided interval expresses a bound. Never select either end of a two-sided range.
    if(type==='IVL_PQ'||type==='IVL_REAL'){
      const edges=Array.from(value.children);
      requireField(!raw&&!comp&&!unit&&!attr(value,'operator')&&edges.length>=1&&edges.length<=2&&
        edges.every(e=>e.namespaceURI===ns&&['low','high'].includes(e.localName)&&!e.children.length&&
        !e.textContent.trim()&&!nil(e)&&!qualified(e)),'ambiguous bound');
      const finite=edges.filter(e=>!attr(e,'nullFlavor'));
      requireField(finite.length===1,'ambiguous bound');
      const [edge]=finite,side=edge.localName,scale=attr(edge,'unit');
      const open=edges.find(e=>e!==edge);
      // Only a correctly oriented, explicitly infinite endpoint may be
      // discarded. An unknown or withheld endpoint is not an infinity.
      if(open)requireField(open.localName!==side&&!attr(open,'value')&&
        attr(open,'nullFlavor')===(side==='high'?'NINF':'PINF')&&
        ['false','0'].includes(attr(open,'inclusive'))&&(!attr(open,'unit')||attr(open,'unit')===scale),'ambiguous bound');
      requireField(/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(attr(edge,'value'))&&
        ['true','false','0','1'].includes(attr(edge,'inclusive')),'ambiguous bound');
      const sign=(side==='low'?'>':'<')+(['true','1'].includes(attr(edge,'inclusive'))?'=':'');
      const number=sign+attr(edge,'value');
      return scale?{value:number,unit:scale}:unitless(number,meta,notes);
    }
    requireField(!unit&&!comp,'ambiguous value');
    if(type==='ED'){
      requireField(!raw,'ambiguous report link');
      meta.representation='String';
      meta.qualitative=excerpt(value,refs);
    }else if(['CD','CE','CV'].includes(type)){
      const term=coding(value),name=label(value,refs)||literal(value);
      requireField(name&&!raw,'ambiguous answer');
      meta.representation='CodeableConcept';
      meta.qualitative=name+(term.key?' ['+term.key+']':'');
      if(term.sys&&term.id)meta.answerCode=bounded(term.key);
      if(term.version)meta.answerVersion=term.version;
    }else if(type==='BL'){
      requireField(['false','true','1','0'].includes(raw)&&!literal(value)&&!value.children.length,'invalid boolean');
      meta.representation='Boolean';
      meta.qualitative=raw==='1'?'true':raw==='0'?'false':raw;
    }else{
      requireField(type==='ST'&&!value.children.length&&!(raw&&literal(value)),'unsupported answer');
      meta.representation='String';
      meta.qualitative=literal(value)||raw;
    }
    requireField(bounded(meta.qualitative),'empty answer');
    notes.push('Reported text · '+meta.qualitative);
    return {status:'missing'};
  }
  function answers(values,meta,notes,refs){
    if(values.length===1)return measure(values[0],meta,notes,refs);
    requireField(values.length>=2&&values.length<=16,'missing or excessive answers');
    const parts=[];
    for(const value of values){
      const part={};
      measure(value,part,[],refs);
      requireField(part.representation==='CodeableConcept','mixed or repeated values');
      parts.push(part.qualitative+(part.answerVersion?' (version '+part.answerVersion+')':''));
    }
    // Preserve every coded answer, in order, without selecting one for a singular lookup.
    meta.representation='String';
    meta.qualitative=bounded(parts.map((s,i)=>(i+1)+'. '+s).join(' · '));
    notes.push('Multiple coded answers · '+meta.qualitative);
    return {status:'missing'};
  }
  // Text may corroborate an inclusive structured pair. It never supplies a limit.
  // Compare decimal strings exactly, including signs, without rounding to binary floats.
  function canonical(number){
    const [whole,fraction='']=number.replace(/^[+-]/,'').split('.');
    return (number.startsWith('-')?'-':'')+(whole||'0')+'.'+fraction.replace(/0+$/,'');
  }
  function agrees(texts,edges,unit){
    if(!texts.length)return true;
    let raw=literal(texts[0]);
    if(texts.length!==1||!raw||raw.length>160||texts[0].children.length||attr(texts[0],'nullFlavor'))return false;
    // Only a separate, exact unit token may follow the numeric limits.
    // Dimensionless 1 must never be removed from the end of a number.
    if(unit&&raw.endsWith(unit)&&/\s/.test(raw[raw.length-unit.length-1]||'')){
      raw=raw.slice(0,-unit.length).trimEnd();
    }
    if(edges.length===1){
      const edge=edges[0],single=/^(<=|>=|≤|≥)\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/.exec(raw);
      return !!single&&['1','true'].includes(attr(edge,'inclusive'))&&
        (edge.localName==='low'?['>=','≥']:['<=','≤']).includes(single[1])&&
        canonical(single[2])===canonical(attr(edge,'value'));
    }
    if(edges.length!==2)return false;
    const match=/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*[-–—]\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/.exec(raw);
    return !!match&&edges.every(edge=>canonical(attr(edge,'value'))===canonical(match[edge.localName==='low'?1:2]));
  }
  function reference(ctx,node,row,locator,issues){

    const list=children(node,'referenceRange');
    if(!list.length)return;
    const ranges=list.flatMap(x=>children(x,'observationRange'));
    const values=ranges.flatMap(x=>children(x,'value')),edges=Array.from(values[0]?.children||[]);
    const flags=children(ranges[0],'interpretationCode'),texts=ranges.flatMap(r=>children(r,'text'));
    const only=(el,allowed)=>Array.from(el?.children||[]).every(c=>c.namespaceURI===ns&&allowed.includes(c.localName));
    const skip=()=>{
      if(row.value&&row.unit){
        ctx.count('Intervals skipped · ambiguous');
        issues.push('numeric result retained without a verified reference interval');
        ctx.warn('Check conditional, text or mismatched reference limits in the original CDA.');
      }else{
        ctx.count('Reference data for non-numeric or unitless answers');
        issues.push('reference text or limits alongside a non-numeric or unitless answer');
      }
      const sourceText=texts.map(literal).filter(Boolean).join(' · ').replace(/\s+/g,' ');
      if(sourceText&&sourceText.length<=300&&!/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(sourceText)){
        (ctx.resultEvidence ||= new Map()).set(locator,sourceText);
      }
    };
    if(list.length!==1||ranges.length!==1||values.length!==1||!row.value||!row.unit||!edges.length||
       [...list,...ranges,...flags,...values,...texts,...edges].some(e=>nil(e)||qualified(e))||
       !only(list[0],['observationRange'])||!only(ranges[0],['value','interpretationCode','text'])||
       !event(list[0])||!event(ranges[0],'EVN.CRT')||!agrees(texts,edges,row.unit)||
       !['','IVL_PQ'].includes(valueType(values[0]))||flags.length>1||flags.length&&
         (attr(flags[0],'code')!=='N'||attr(flags[0],'nullFlavor')||flags[0].children.length||
          !['','normal'].includes(attr(flags[0],'displayName').toLowerCase()))||
       attr(values[0],'nullFlavor')||attr(values[0],'value')||attr(values[0],'operator')||
       new Set(edges.map(x=>x.localName)).size!==edges.length||
       edges.some(e=>e.namespaceURI!==ns||!['low','high'].includes(e.localName)||!attr(e,'value')||
         attr(e,'unit')!==row.unit||e.children.length||attr(e,'nullFlavor')||!['','true','1'].includes(attr(e,'inclusive'))))
      return skip();
    const limits=Object.fromEntries(edges.map(e=>[e.localName,attr(e,'value')]));
    try{Intake.row({...row,...limits});}catch{return skip();}
    Object.assign(row,limits);
  }
  function sample(node,org){
    const labels=new Set();
    for(const parent of [node,org]){
      for(const specimen of children(parent,'specimen')){
        const term=one(one(one(specimen,'specimenRole'),'specimenPlayingEntity'),'code');
        if(label(term))labels.add(label(term));
      }
    }
    requireField(labels.size<=1,'different specimens');
    return labels.values().next().value||'';
  }
  function event(n,mood='EVN'){
    return n.namespaceURI===ns&&!nil(n)&&!attr(n,'nullFlavor')&&['',mood].includes(attr(n,'moodCode'))&&
      ['','true','1'].includes(attr(n,'contextConductionInd'))&&
      ['','false','0'].includes(attr(n,'negationInd'))&&['','false','0'].includes(attr(n,'inversionInd'))&&
      !children(n,'subject').length&&!children(n,'uncertaintyCode').some(u=>nil(u)||attr(u,'code')!=='S'||attr(u,'nullFlavor'))&&
      !children(n,'participant').some(p=>nil(p)||attr(p,'nullFlavor')||['','SBJ','BEN','UNK','OTH'].includes(attr(p,'typeCode')));
  }
  // Match CdaNotes patient-context checks, including ancestors outside the current section.
  // Cache per document so a large panel checks each wrapper only once.
  function contextGuard(){
    const checked=new WeakMap();
    function safe(node){
      if(!node)return true;
      if(!checked.has(node))checked.set(node,event(node)&&safe(node.parentElement));
      return checked.get(node);
    }
    return safe;
  }
  async function extract(ctx,node,org,visitId,lab,ordinal,refs,issues){
    requireField(completed(one(node,'statusCode')),'nonfinal observation');
    const term=one(node,'code'),values=children(node,'value');
    const primary=coding(term),translations=children(term,'translation');
    requireField(translations.length<=15,'too many translations');
    const all=[term,...translations].map(t=>({...coding(t),label:label(t,refs)}));
    const ln=all.filter(t=>t.sys===loinc&&t.id);
    requireField(ln.length<=1,'competing LOINC codes');
    const alternatives=all.slice(1).filter(t=>t.sys&&t.id);
    const code=ln[0]||(!primary.id&&alternatives.length===1?alternatives[0]:all[0]);
    const test=label(term,refs)||code.label;
    requireField(test&&values.length,'missing test or answer');
    const ids=identifiers(node),key=ids.length>1?ids:ids[0];
    if(ids.length>1)issues.push('matched by complete identifier set');
    const raw=when(one(node,'effectiveTime')?node:org);
    requireField(raw,'missing time');
    const {date,time,iso}=timestamp(raw),specimen=sample(node,org),notes=[];
    if(!time&&raw.length>8){
      notes.push('Original observation timestamp '+raw);
      issues.push('partial time precision');
      ctx.warn('Some CDA clocks remain in comments. Check precision before comparing.');
    }
    const meta={
      document:ctx.docId,locator:ctx.docId+'/observation/'+ordinal,issued:ctx.issued?timestamp(ctx.issued).iso:'',
      revision:bounded(attr(one(ctx.root,'versionNumber'),'value')),effective:iso,
      accession:'',method:bounded(label(one(node,'methodCode'))),
      system:bounded(code.sys),visitId,lab:lab&&!!specimen
    };
    if(code.version)meta.codeVersion=code.version;
    if(translations.length)meta.translations=bounded(JSON.stringify(all.map(c=>[c.key,c.version,c.label])),8192);
    const site=one(node,'targetSiteCode');
    if(site)meta.bodySite=bounded(label(site));
    const flag=one(node,'interpretationCode');
    const fields=answers(values,meta,notes,refs);
    const obj={...fields,patient:ctx.patient,date,time,test,source:ctx.issuer,flag:attr(flag,'code')||label(flag),
      note:notes.join(' · '),code:code.id,specimen,panel:label(one(org,'code'),refs)};
    if(obj.unit)meta.unitCode=obj.unit;
    reference(ctx,node,obj,meta.locator,issues);
    let row;
    try{row=Intake.row(obj);}catch{throw new Skip('invalid quantity, range or text');}
    if(values.length===1&&meta.representation==='String'&&
       ['PQ','INT','REAL','IVL_PQ','IVL_REAL'].includes((values[0].getAttributeNS(xsi,'type')||'').split(':').at(-1))){
      ctx.count('Quantities without units · text only');
      issues.push('unit not reported · text only');
      ctx.warn('Quantities without reported units appear as text only. Check the original for units.');
    }
    if(values.length===1&&valueType(values[0])==='ED'&&meta.qualitative)issues.push('source excerpt only');
    if(lab&&!specimen)ctx.warn('CDA results without a reported specimen remain outside confirmed lab measurements.');
    if(!key){
      issues.push('document-local result identifier');
      ctx.warn('Some results have only document-local IDs. Check overlapping exports for repeats.');
    }
    // An organizer ID can be reused for distinct component measurements.
    const identity=code.id?['code',code.sys,code.id]:['label',test];
    meta.id=key?await ctx.digest(ctx.issuer,'cda-observation',key,identity):await ctx.digest(ctx.issuer,'cda-local',ctx.docId,ordinal);
    meta.accession=await panelAccession(ctx,org,issues,meta.id);
    return {row,meta,domain:lab?'Results':'Vital signs'};
  }
  // A direct COMP is source evidence under its exact parent. It cannot
  // borrow the parent's time, unit, identity or status to create a reading.
  function attach(ctx,node,byNode,refs){
    const relation=node.parentElement,parent=byNode.get(relation.parentElement);
    if(!parent||relation.localName!=='entryRelationship'||attr(relation,'typeCode')!=='COMP')return false;
    const statuses=children(node,'statusCode');
    requireField(statuses.length<=1&&(!statuses.length||completed(statuses[0])),'nonfinal detail');
    const value=one(node,'value');
    requireField(value&&!nil(value)&&!attr(value,'nullFlavor'),'unsupported detail');
    const type=valueType(value),name=label(one(node,'code'),refs),meta={};
    let answer;
    if(type==='ST'&&!value.children.length&&!attr(value,'unit')&&!attr(value,'value')){
      answer=literal(value);
    }else if(['ST','CD','CE','CV','BL','PQ','INT','REAL'].includes(type)){
      const fields=measure(value,meta,[],refs);
      answer=meta.qualitative||(fields.value&&fields.unit?fields.value+' '+fields.unit:'');
    }
    requireField(answer&&answer.trim(),'unsupported detail');
    const text=bounded([name,answer].filter(Boolean).join(' · ').replace(/\s+/g,' ').trim(),2000);
    const details=(ctx.resultComponents ||= new Map());
    if(!details.has(parent))details.set(parent,[]);
    const items=details.get(parent);
    requireField(items.length<256,'too many details');
    items.push(text);
    return true;
  }
  const sectionTypes=new Map([['2.16.840.1.113883.10.20.22.2.3.1','30954-2'],['2.16.840.1.113883.10.20.22.2.4.1','8716-3']]);
  function kind(section){
    const codes=children(section,'code'),id=attr(codes[0],'code');
    const templates=new Set(children(section,'templateId').filter(t=>!nil(t)).map(t=>sectionTypes.get(attr(t,'root'))).filter(Boolean));
    if(nil(codes[0])||codes.length>1||templates.size>1||id&&(system(codes[0])!==loinc||templates.size&&!templates.has(id)))return '';
    return id||templates.values().next().value||'';
  }
  async function read(ctx){
    const seen=new Map(),safe=contextGuard(),byNode=new WeakMap();
    let ordinal=0;
    for(const section of ctx.sections){
      const type=kind(section);
      if(type!=='30954-2'&&type!=='8716-3')continue;
      const lab=type==='30954-2',refs=fragments(section),domain=lab?'Results':'Vital signs';
      for(const entry of children(section,'entry')){
        const encounters=children(entry,'encounter'),encounter=encounters[0],visitId=encounter?ctx.visits.get(encounter):'';
        const eligible=!encounter||encounters.length===1&&visitId;
        const parents=eligible?(encounter?children(encounter,'entryRelationship').filter(e=>attr(e,'typeCode')==='COMP'):[entry]):[];
        const candidates=new Map();
        for(const parent of parents){
          for(const n of children(parent,'observation'))candidates.set(n,null);
          for(const org of children(parent,'organizer')){
            const statuses=children(org,'statusCode');
            if(statuses.length>1||statuses.length&&!completed(statuses[0]))continue;
            for(const component of children(org,'component')){
              if(attr(component,'typeCode')&&attr(component,'typeCode')!=='COMP')continue;
              for(const n of children(component,'observation'))candidates.set(n,org);
            }
          }
        }
        for(const node of descendants(entry)){
          if(node.namespaceURI!==ns||node.localName!=='observation')continue;
          ordinal++;
          const locator='observation '+ordinal,issues=[];
          const skip=reason=>{
            ctx.count('Results skipped · '+reason);
            ctx.skip?.(domain,reason,locator);
          };
          if(!safe(node)){skip('uncertain context');continue;}
          let pair;
          try{
            if(!candidates.has(node)){
              if(attach(ctx,node,byNode,refs)){
                ctx.count('Attached result details');
                ctx.component?.('Result details','linked observation component',locator);
              }else skip('unsupported relationship');
              continue;
            }
            pair=await extract(ctx,node,candidates.get(node),visitId,lab,ordinal,refs,issues);
          }
          catch(error){
            if(!(error instanceof Skip))throw error;
            skip(error.message);
            continue;
          }
          const {id}=pair.meta;
          if(seen.has(id)){
            const prior=seen.get(id);
            if(JSON.stringify(prior.row)===JSON.stringify(pair.row)&&
               JSON.stringify({...prior.meta,locator:''})===JSON.stringify({...pair.meta,locator:''})){
              ctx.count('Repeated results');
              ctx.repeat?.(domain,pair);
              byNode.set(node,prior.meta.locator);
              continue;
            }
            ctx.count('Conflicting results');
            ctx.warn('Different CDA results share an identifier and test. Review both source entries.');
          }
          if(ctx.results.length>=100000)throw Error('Use a smaller CDA document with at most 100,000 results.');
          for(const reason of issues)ctx.issue?.(domain,reason,locator);
          byNode.set(node,pair.meta.locator);
          seen.set(id,pair);
          ctx.results.push(pair);
          ctx.count(lab?'Structured results':'Vital signs');
        }
      }
    }
  }
  return Object.freeze({read});
})();
