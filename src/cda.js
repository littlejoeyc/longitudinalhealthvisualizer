// SPDX-License-Identifier: 0BSD
// Scoped CDA normalization. Do not run document stylesheets or render source markup.
const Cda=(()=>{
  'use strict';
  const ns='urn:hl7-org:v3';
  function children(n,tag){
    const found=[];
    for(let x=n?.firstElementChild;x;x=x.nextElementSibling)
      if(x.namespaceURI===ns&&x.localName===tag)found.push(x);
    return found;
  }
  const attr=(n,k)=>(n?.getAttribute(k)||'').trim();
  const check=(ok,reason)=>{if(!ok)throw Error(reason);};
  const personError='The CDA patient identifiers differ or are incomplete. Check each original and choose one person from one source.';
  // Use the local converter's stable, length-independent identifier convention.
  async function digest(...parts){
    const encoded=JSON.stringify(parts).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(encoded));
    return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  }
  const identity=n=>[attr(n,'root'),attr(n,'extension')];
  const clean=v=>v.trim().replace(/\s+/g,' ');
  const folded=v=>clean(v).normalize('NFC').toLowerCase();
  const printable=(s,max)=>s&&s.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(s);
  const dateOf=raw=>/^\d{8}(?:\d{2}(?:\d{2}(?:\d{2}(?:\.\d+)?)?)?)?(?:[+-]\d{4})?$/.test(raw)?
    raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6,8):'';
  function nameOf(n){
    const parts=[...children(n,'given'),...children(n,'family')];
    if(attr(n,'nullFlavor')||parts.length<2||parts.length>8||!children(n,'given').length||
      children(n,'family').length!==1||parts.some(p=>p.firstElementChild||attr(p,'nullFlavor')||!p.textContent.trim()))return '';
    const name=clean(parts.map(p=>p.textContent).join(' '));
    return printable(name,100)?name:'';
  }
  function owner(root,profile,warn){
    const targets=children(root,'recordTarget'),roles=children(targets[0],'patientRole');
    check(targets.length===1&&roles.length===1,personError);
    const role=roles[0],ids=new Map();
    for(const n of children(role,'id')){
      if(attr(n,'nullFlavor'))continue;
      const [domain,id]=identity(n);
      if(!domain||!id)continue;
      check(!ids.has(domain)||ids.get(domain)===id,personError);
      ids.set(domain,id);
    }
    check(ids.size&&ids.size<=64,personError);
    const patients=children(role,'patient');
    check(patients.length<=1,personError);
    const p=patients[0],dates=children(p,'birthTime');
    check(dates.length<=1,personError);
    const raw=attr(dates[0],'nullFlavor')?'':attr(dates[0],'value');
    const birth=dateOf(raw);
    if(birth)check(Intake.calendar(birth)&&(!profile?.birthDate||profile.birthDate===birth),
      'Birth dates differ or are invalid. Stop and check the original records and dashboard.');
    else if(profile?.birthDate)warn('Some documents lack a complete birth date. Check the original records.');
    // Compare usable names as an additional warning, never as a join key.
    const firstNames=children(p,'name').map(n=>folded(children(n,'given')[0]?.textContent||'')).filter(Boolean);
    if(profile?.name&&!profile.aliasOnly){
      const names=children(p,'name').flatMap(n=>{
        const family=children(n,'family')[0]?.textContent, given=children(n,'given').map(g=>g.textContent);
        return family&&given.length?[given[0],given.join(' ')].map(g=>folded(g+' '+family)):[];
      });
      if(names.length&&!names.includes(folded(profile.name)))warn('A name differs from the dashboard. Verify the original chart before continuing.');
    }
    const names=children(p,'name').map(nameOf).filter(Boolean);
    return {ids,birth,firstNames,name:names.length&&names.every(n=>folded(n)===folded(names[0]))?names[0]:''};
  }
  // Use the direct CDA custodian only. Provider names, performers, patient
  // addresses and filenames do not establish the issuing organization.
  function custodian(root){
    let n=root;
    for(const key of ['custodian','assignedCustodian','representedCustodianOrganization']){
      const list=children(n,key);
      if(list.length!==1||attr(list[0],'nullFlavor'))return null;
      n=list[0];
    }
    const names=children(n,'name');
    if(names.length!==1||names[0].firstElementChild||attr(names[0],'nullFlavor'))return null;
    const name=clean(names[0].textContent);
    if(!printable(name,160))return null;
    const ids=new Map();
    for(const id of children(n,'id')){
      if(attr(id,'nullFlavor'))continue;
      const [raw,extension]=identity(id),domain=Xdm.authorityKey(raw);
      if(!domain.type||raw.length>256||extension&&!printable(extension,256))continue;
      // A shared registry root alone is not the ID of an individual provider.
      if(!extension&&domain.key==='2.16.840.1.113883.4.6')continue;
      check(ids.size<64,personError);
      ids.set(JSON.stringify([domain.key,extension]),[domain.key,extension]);
    }
    return {name,ids};
  }
  // Only a live selection can authorize reusing a legacy issuer and patient
  // token. Keep names and XML out of the persistent source roster.
  const prepared=new WeakMap();
  const changed='The checked selection changed. Choose the export again.';
  async function prepareSource(inventory,data={},options={}){
    const {current=()=>true,profile=data.profile}=options;
    const active=()=>check(current(),'Import stopped. No changes made.');
    const warnings=new Set(),warn=m=>warnings.add(m);
    const items=inventory.documents;
    check(Array.isArray(items)&&items.length<=5000,'Choose a smaller export.');
    const files=[],seen=new Map(),all=new Map(),spellings=new Map(),orgAuthorities=new Map();
    let common,orgIds,organization='',name='',birthDate='',missingName=false,missingBirth=false;
    let consistent=true,consistentName=true,missingInstitution=false;
    for(const item of items){
      if(files.length&&files.length%8===0)await new Promise(done=>setTimeout(done,0));
      active();
      check(typeof item.peek==='function'&&typeof item.root==='function',changed);
      const {root,fingerprint,hints,auditMismatch}=await item.peek();
      active();
      files.push({item,fingerprint});
      if(root.localName!=='ClinicalDocument')continue;
      const docs=children(root,'id');
      check(docs.length===1&&!attr(docs[0],'nullFlavor')&&attr(docs[0],'root'),'Check the clinical document identifier.');
      const key=JSON.stringify(identity(docs[0]));
      check(!seen.has(key)||seen.get(key)===fingerprint,'Different documents share an identifier. Review the original export.');
      seen.set(key,fingerprint);
      if(auditMismatch)warn('An XDM demographic audit identifier differs from a clinical document. Check the person on every original; the index cannot verify this match.');
      const who=owner(root,profile,warn);
      const here=new Map();
      for(const [raw,id] of who.ids){
        check(printable(raw,512)&&printable(id,512),personError);
        const {key:domain}=Xdm.authorityKey(raw);
        check(!all.has(domain)||all.get(domain)===id,personError);
        all.set(domain,id);
        here.set(domain,id);
        if(!spellings.has(domain))spellings.set(domain,new Set());
        spellings.get(domain).add(raw);
        check(spellings.get(domain).size<=8&&all.size<=4096,personError);
      }
      if(!common)common=here;
      else for(const domain of common.keys())if(!here.has(domain))common.delete(domain);
      check(common.size,personError);
      if(!who.birth)missingBirth=true;
      for(const date of [who.birth,...(hints?.births||[]).map(dateOf)]){
        if(!date)continue;
        check(Intake.calendar(date)&&(!birthDate||birthDate===date)&&(!profile?.birthDate||profile.birthDate===date),
          'Birth dates differ or are invalid. Stop and check the original records and dashboard.');
        birthDate=date;
      }
      if(!who.name)missingName=true;
      else if(!name)name=who.name;
      else if(folded(name)!==folded(who.name))consistentName=false;
      if(who.name&&hints?.names.some(n=>folded(n)!==folded(who.name)))consistentName=false;
      const org=custodian(root);
      if(!org){missingInstitution=true;continue;}
      for(const [authority,id] of org.ids.values()){
        check(!orgAuthorities.has(authority)||orgAuthorities.get(authority)===id,
          'The same organization registry identifies different custodians. Check each provider separately.');
        orgAuthorities.set(authority,id);
      }
      if(!organization)organization=org.name;
      else if(folded(organization)!==folded(org.name))consistent=false;
      if(!orgIds)orgIds=org.ids;
      else for(const id of orgIds.keys())if(!org.ids.has(id))orgIds.delete(id);
      for(const hint of hints?.institutions||[]){
        if(hint.name&&folded(hint.name)!==folded(org.name))consistent=false;
        if(hint.domain&&hint.id&&!org.ids.has(JSON.stringify([hint.domain,hint.id])))consistent=false;
      }
    }
    active();
    check(common?.size,'No supported clinical documents found. Check the export.');
    if(!consistentName)warn('Names vary across these records. Check every original before continuing.');
    if(missingName)warn('Some documents lack a single complete name. Check the person on each original.');
    if(missingBirth)warn('Some documents lack a complete birth date. Check the original records.');
    if(!consistent||missingInstitution||!orgIds?.size)organization='';
    const orgKeys=[];
    if(organization&&orgIds?.size){
      for(const [domain,id] of [...orgIds.values()].sort(byId)){
        orgKeys.push('cda-org-'+await digest('organization',domain,id));
      }
    }
    const candidates=[...common].filter(([domain])=>Xdm.authorityKey(domain).type).sort(byId);
    check(candidates.length||seen.size===1,'The documents have no comparable patient ID authority. Verify the chart and check one document at a time.');
    if(!candidates.length)warn('The issuing authority for the patient ID could not be verified. Check the original document.');
    const roster=data.ledger?.origins?.sources||(data.ledger?[{issuer:data.ledger.issuer,patient:data.patient}]:[]);
    check(roster.length<=20,'Check the saved source charts.');
    const matches=[];
    for(const saved of roster){
      if(!/^Patient\/[a-f0-9]{64}$/.test(saved.patient))continue;
      // RC3 hashed the original assigning root literally. Try each exact
      // spelling and the canonical form, never a display name or birth date.
      for(const [domain,id] of candidates){
        active();
        const roots=new Set([domain,...spellings.get(domain)]);
        const prefix=Xdm.authorityKey(domain).type==='ISO'?'urn:oid:':'urn:uuid:';
        roots.add(prefix+domain);
        roots.add((prefix+domain).toUpperCase());
        const hashes=await Promise.all([...roots].map(raw=>digest(saved.issuer,'cda',raw,id)));
        if(hashes.some(h=>'Patient/'+h===saved.patient)){
          matches.push({saved,domain,id});
          break;
        }
      }
    }
    active();
    check(matches.length<=1,'More than one saved chart matches these records. Stop and check the original charts separately.');
    const match=matches[0],matched=!!match;
    if(match&&orgKeys.length&&/^cda-org-[a-f0-9]{64}$/.test(match.saved.issuer))
      check(orgKeys.includes(match.saved.issuer),'The organization differs from the saved source. Check the original export.');
    check(!roster.some(r=>orgKeys.includes(r.issuer)&&r!==match?.saved),
      'This hospital is already saved with a different chart identifier. Stop and check the original records.');
    let issuer=match?.saved.issuer||(candidates.length&&orgKeys[0])||'';
    if(!matched&&roster.some(r=>/^Patient\/[a-f0-9]{64}$/.test(r.patient)&&!/^cda-org-[a-f0-9]{64}$/.test(r.issuer))){
      issuer='';
      warn('An earlier chart could not be matched. Check the provider and reuse its exact saved source label for an update.');
    }
    if(!orgKeys.length)warn('The files do not consistently identify one issuing organization. Verify the provider on the original export.');
    const source=Object.freeze({issuer,organization,name:consistentName?name:'',
      birthDate,matched,documents:seen.size,warnings:Object.freeze([...warnings])});
    const chosen=match?[match.domain,match.id]:candidates[0]||[...common].sort(byId)[0];
    prepared.set(source,{inventory,files,chosen,patient:match?.saved.patient});
    return source;
  }
  function collectSections(root,count,issue){
    const parts=children(root,'component'),bodies=children(parts[0],'structuredBody');
    if(parts.length!==1||bodies.length!==1){issue('Documents','unsupported body','document');count('Documents skipped · unsupported body');return [];}
    const list=[];
    let ordinal=0;
    const omit=(component,reason)=>{
      const loc='component '+ordinal;
      issue('Sections',reason,loc);
      const entries=component.getElementsByTagNameNS(ns,'entry');
      for(let i=0;i<entries.length;i++)issue('Other entries',reason,loc+'/entry/'+(i+1),true);
    };
    const visit=parent=>{
      for(const component of children(parent,'component')){
        ordinal++;
        const sections=children(component,'section');
        if(sections.length!==1||children(component,'subject').length){omit(component,'ambiguous section');count('Skipped · ambiguous section');continue;}
        const section=sections[0];
        if(children(section,'participant').some(n=>attr(n,'typeCode')==='SBJ')||children(section,'subject').length||attr(section,'nullFlavor')||
          !['','false','0'].includes(attr(section,'negationInd'))){omit(component,'changed subject or empty section');count('Skipped · changed subject or empty section');continue;}
        list.push(section);
        visit(section);
      }
    };
    visit(bodies[0]);
    return list;
  }
  const byId=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0;
  // Count an occurrence once. Warnings about a retained field are independent
  // of its disposition. Group before deciding whether a version is disputed.
  function reconciliation(){
    const rows=new Map(),issues=new Map(),conflicts=[];
    const summary={observations:0,clinical:0,components:0,numeric:0,withRange:0,textOnly:0,unitless:0,missing:0,first:'',last:''};
    const fresh=()=>({found:0,repeated:0,ready:0,held:0,skipped:0});
    const labels=new Map([['DocumentReference','Section text'],['DiagnosticReport','Report text'],
      ['Medication intent','Medication orders'],['Medication','Medication statements']]);
    let candidates=0;
    function add(name,what,n=1){
      if(!n)return;
      const domain=labels.get(name)||name;
      if(!rows.has(domain))rows.set(domain,{domain,...fresh()});
      const row=rows.get(domain);
      row[what]+=n;row.found+=n;
      candidates+=n;
      check(candidates<=2000000,'This import has more than two million entries to review. Select fewer documents.');
    }
    function issue(domain,reason,place,skipped=false){
      if(skipped)add(domain,'skipped');
      domain=labels.get(domain)||domain;
      const key=JSON.stringify([domain,reason,skipped]);
      if(!issues.has(key))issues.set(key,{domain,reason,skipped,count:0,examples:[]});
      const v=issues.get(key);
      v.count++;
      if(place&&v.examples.length<5)v.examples.push(place);
    }
    function date(value){
      if(!value||!Intake.calendar(value))return;
      if(!summary.first||summary.first>value)summary.first=value;
      if(!summary.last||summary.last<value)summary.last=value;
    }
    function observation(domain,row,meta,held,copies){
      if(typeof Dimensions!=='undefined'&&Dimensions.coding){
        const c=Dimensions.coding(row,meta);
        if(c.molecular&&!c.conflict)domain='Molecular genetics';
      }
      add(domain,'repeated',copies-1);
      add(domain,held?'held':'ready');
      if(held)return;
      summary.observations++;date(row.date);
      if(row.value&&row.unit){
        summary.numeric++;
        if(row.low||row.high)summary.withRange++;
      }else if(meta.qualitative){
        summary.textOnly++;
        if(meta.unitMissing||meta.qualitative.endsWith(' (unit not reported)'))summary.unitless++;
      }else summary.missing++;
    }
    function finish(identity,documents){
      const categories=[...rows.values()].sort((a,b)=>byId([a.domain],[b.domain]));
      const totals=fresh();
      for(const row of categories)for(const k in totals)totals[k]+=row[k];
      check(totals.found===totals.ready+totals.repeated+totals.held+totals.skipped&&
        totals.ready===summary.observations+summary.clinical+summary.components&&
        summary.observations===summary.numeric+summary.textOnly+summary.missing,
        'The incoming counts did not reconcile. Check the original files.');
      const ids=identity||{matched:0,absent:0,different:0,unrecognized:0,unlinked:documents};
      check(Object.values(ids).reduce((sum,n)=>sum+n,0)===documents,'The document identity counts did not reconcile.');
      return {categories,totals,summary,identity:{...ids},conflicts,
        issues:[...issues.values()].sort((a,b)=>Number(b.skipped)-Number(a.skipped)||b.count-a.count||byId([a.reason],[b.reason]))};
    }
    return {add,issue,date,observation,finish,summary,conflicts};
  }
  // Only validated, plain-text versions go into the encrypted review.
  // Do not store local paths, raw markup, or the source document itself.
  function conflictLines(domain,id,variants){
    const lines=[domain+' · '+variants.length+' versions · '+id];
    for(const [i,v] of variants.entries()){
      const {n,encounter}=v;
      lines.push(['Version '+(i+1),n.kind,n.date,n.status,n.revision].filter(Boolean).join(' · '));
      const body=[n.topic,n.text,n.through,encounter?.start,encounter?.end,v.details].filter(Boolean).join('\n');
      for(let p=0;p<body.length;){
        let end=Math.min(p+2000,body.length);
        if(end<body.length&&/[\ud800-\udbff]/.test(body[end-1]))end--;
        lines.push(body.slice(p,end));p=end;
      }
    }
    return lines;
  }
  async function convert(inventory,{source,issuer=source?.issuer,profile,progress=()=>{},cancelled=()=>false}={}){
    const plan=source&&prepared.get(source);
    if(source)check(plan&&plan.inventory===inventory&&plan.files.length===inventory.documents.length&&
      (!source.issuer||issuer===source.issuer),changed);
    check(typeof issuer==='string'&&issuer.trim()===issuer&&issuer.length&&issuer.length<=160&&
      !/^(?:combined:|fiction-)/i.test(issuer),'Enter a consistent source label for these records.');
    if(plan)prepared.delete(source);
    check(crypto?.subtle,'Reopen the offline viewer in a desktop browser with Web Crypto.');
    const checkActive=()=>check(!cancelled(),'Import cancelled.');
    const counts=new Map(),warnings=new Set(),warn=m=>warnings.add(m);
    const count=(k,n=1)=>{if(n)counts.set(k,(counts.get(k)||0)+n);};
    const entries=new Map(),visits=new Map(),notes=new Map(),facts=new Map(),readings=new Map();
    const review=reconciliation(),localResults=new Map();
    let detailsSeen=0,sharedNames;
    const seenDocs=new Set(),authorities=new Map();
    let ownerKey,patient,birth='',documents=0,index=0,totalSize=0,occurrences=0;
    for(const item of inventory.documents){
      checkActive();
      const input=plan?.files[index];
      if(plan)check(input?.item===item,changed);
      const root=item.root?await item.root(input?.fingerprint):Xdm.parse(await item.read());
      checkActive();
      progress(++index,inventory.documents.length);
      if(!root)continue;
      check(root.namespaceURI===ns&&root.localName==='ClinicalDocument','Choose supported CDA documents.');
      const who=owner(root,profile,warn);
      if(who.firstNames.length){
        sharedNames=sharedNames?sharedNames.filter(v=>who.firstNames.includes(v)):who.firstNames;
        if(!sharedNames.length)warn('Given names vary across the clinical documents. Verify every document against the correct person before importing.');
      }
      if(!ownerKey){
        ownerKey=plan?.chosen||[...who.ids].sort(byId)[0];
        patient=plan?.patient||'Patient/'+await digest(issuer,'cda',...ownerKey);
      }
      const same=plan?[...who.ids].some(([k,v])=>Xdm.authorityKey(k).key===ownerKey[0]&&v===ownerKey[1]):
        who.ids.get(ownerKey[0])===ownerKey[1];
      check(same&&(!birth||!who.birth||birth===who.birth),personError);
      for(const [k,v] of who.ids){
        check(!authorities.has(k)||authorities.get(k)===v,personError);
        authorities.set(k,v);
      }
      birth=birth||who.birth;
      const ids=children(root,'id');
      check(ids.length===1&&attr(ids[0],'root')&&!attr(ids[0],'nullFlavor'),'Check the document identifier.');
      const docId=await digest('cda-document',identity(ids[0]));
      check(!seenDocs.has(docId),'Repeated document identifier. Choose one export at a time.');
      seenDocs.add(docId);documents++;
      const categories=new WeakMap();
      const file=item.path?.split('/').pop();
      const display=/^doc[0-9]{1,9}\.(?:xml|cda)$/i.test(file)?file:'Document '+index;
      const issue=(d,r,loc,skipped=false)=>review.issue(d,r,display+(loc?' · '+loc:''),skipped);
      const ctx={root,docId,issued:attr(children(root,'effectiveTime')[0],'value'),issuer,patient,
        sections:collectSections(root,count,issue),issue,
        skip:(d,r,loc)=>issue(d,r,loc,true),category:(n,d)=>categories.set(n,d),
        repeat:(d,pair)=>{
          if(pair?.row&&pair?.meta){
            const token=JSON.stringify([d,pair.meta.id]);
            if(!localResults.has(token))localResults.set(token,{domain:d,row:pair.row,meta:pair.meta,n:0});
            localResults.get(token).n++;
          }
          else review.add(d,'repeated');
        },
        component:()=>{detailsSeen++;},
        results:[],notes:[],encounters:[],visits:new Map(),
        evidence:[],digest,count,warn};
      await CdaNotes.read(ctx);
      checkActive();
      await CdaResults.read(ctx);
      checkActive();
      if(!ctx.results.length&&!ctx.notes.length)count('Documents without supported entries');
      occurrences+=ctx.notes.length+ctx.results.length;
      totalSize+=JSON.stringify([ctx.notes,ctx.results,ctx.evidence]).length;
      check(occurrences<=1000000&&totalSize<=256*1024*1024,'This batch is too large. Select fewer XML documents.');
      const encounters=new Map(ctx.encounters.map(v=>[v.id,v]));
      const extra=new Map(ctx.evidence.map(f=>[f[0],f]));
      for(const n of ctx.notes){
        const domain=categories.get(n)||'Other entries';
        if(!notes.has(n.id))notes.set(n.id,new Map());
        const versions=notes.get(n.id);
        const key=JSON.stringify([issuer,patient,n.id,n.revision]);
        const encounter=encounters.get(n.id);
        const fingerprint=JSON.stringify(n);
        if(versions.has(fingerprint)){
          count('Repeated clinical entries');
          review.add(domain,'repeated');
        }else{
          versions.set(fingerprint,{n,domain,encounter,details:extra.get('x'+key)?.[5]});
        }
        check(versions.size<=16,'Too many clinical versions share one ID. Review the originals and choose a smaller selection.');
      }
      for(const f of ctx.evidence){
        if(!facts.has(f[0]))facts.set(f[0],f);
        else if(JSON.stringify(facts.get(f[0]))!==JSON.stringify(f)){
          facts.set(f[0],null);warn('Some conflicting clinical reference fields were omitted. Check the originals.');
        }
      }
      for(const {row,meta,domain} of ctx.results){
        const {locator,document,revision,issued,...details}=meta;
        const short=item.path?.split('/').pop();
        const file=/^doc[0-9]{1,9}\.(?:xml|cda)$/i.test(short)?short:'';
        const id=meta.id;
        if(!readings.has(id))readings.set(id,new Map());
        const versions=readings.get(id);
        const fingerprint=JSON.stringify([row,details]);
        if(!versions.has(fingerprint)){
          check(versions.size<16,'Too many versions of one result. Review the original source.');
          versions.set(fingerprint,{row,meta,domain,refs:new Set(),parts:new Map(),copies:0});
        }
        else count('Repeated observations');
        const v=versions.get(fingerprint),multiplicity=new Map();
        v.copies++;
        for(const part of ctx.resultComponents?.get(locator)||[]){
          const num=(multiplicity.get(part)||0)+1;
          multiplicity.set(part,num);
          if(num>(v.parts.get(part)||0))v.parts.set(part,num);
          else review.add('Result details','repeated');
        }
        v.refs.add([file,locator,issued,revision,ctx.resultEvidence?.get(locator)?'Unplotted reference text · '+ctx.resultEvidence.get(locator):''].filter(Boolean).join(' · '));
      }
      check(notes.size<=100000&&facts.size<=150000,'Too many clinical entries. Select fewer documents.');
      if(index%4===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
    checkActive();
    for(const [key,n] of inventory.counts||[])count(key,n);
    const pkg=()=>({format:'lhv-intake-1',patient,issuer,results:[],notes:[],encounters:[],warnings:[]});
    const main=pkg(),rounds=[];
    for(const [id,variants] of [...notes].sort(byId)){
      const versions=[...variants].sort(byId).map(pair=>pair[1]);
      const {n,domain,encounter}=versions[0],disputed=versions.length>1;
      for(const v of versions)review.add(v.domain,disputed?'held':'ready');
      if(disputed){
        if(versions.every(v=>v.n.kind==='Medication statement'&&v.n.source?.startsWith('CDA/Medication/')||
            v.n.kind==='Order'&&v.n.source?.startsWith('CDA/MedicationIntent/'))){
          count('Medication identifiers with conflicting versions');
          for(let i=1;i<versions.length;i++)(rounds[i-1] ||= pkg()).notes.push(versions[i].n);
        }else{
          count('Conflicting clinical identifiers excluded');
          count('Conflicting clinical versions retained for review',versions.length);
          review.conflicts.push(conflictLines(domain,id,versions));
          warn('Conflicting clinical entries were set aside for review. An earlier saved entry may still be visible. Check the originals.');
          continue;
        }
      }else{
        review.summary.clinical++;review.date(n.date);
      }
      entries.set(id,n);
      if(encounter)visits.set(id,encounter);
    }
    for(const [id,n] of [...entries].sort(byId)){
      if(n.visitId&&!entries.has(n.visitId))delete n.visitId;
      main.notes.push(n);
      if(visits.has(id))main.encounters.push(visits.get(id));
    }
    const evidence=[...facts.values()].filter(Boolean);
    if(typeof Dimensions!=='undefined'&&Dimensions.loadLabs&&readings.size){
      await Dimensions.loadLabs([...readings.values()].map(group=>group.values().next().value.row));
      checkActive();
    }
    for(const {domain,row,meta,n} of localResults.values()){
      const coding=typeof Dimensions!=='undefined'&&Dimensions.coding?.(row,meta);
      review.add(coding?.molecular&&!coding.conflict?'Molecular genetics':domain,'repeated',n);
    }
    for(const [id,versions] of [...readings].sort(byId)){
      if(versions.size>1)count('Measurements with conflicting versions');
      check(versions.size<=16,'Too many versions of one result. Review the original source.');
      let i=0;
      for(const [fingerprint,{row,meta,refs,domain,copies,parts}] of [...versions].sort(byId)){
        const held=versions.size>1;
        review.observation(domain||'Results',row,meta,held,copies);
        if(meta.visitId&&!entries.has(meta.visitId))meta.visitId='';
        // A report's issue time is not a correction timestamp on a copied result.
        // The source locators live in the encrypted evidence, outside the clinical key.
        meta.locator='CDA/'+id;
        meta.document=[...refs].sort()[0].slice(0,512);
        meta.issued='';
        meta.revision=await digest('cda-reading',fingerprint);
        const key='x'+JSON.stringify([issuer,patient,meta.locator,meta.revision,'']);
        const detail=[];
        for(const [value,n] of [...parts].sort(byId)){
          check(detail.length+n<=256,'Too many linked details for one result. Choose fewer documents.');
          for(let j=0;j<n;j++)detail.push(['Reported component',value]);
        }
        review.add('Result details',held?'held':'ready',detail.length);
        if(!held)review.summary.components+=detail.length;
        const fields=[...refs].sort().slice(0,256).map(v=>['CDA source',v]);
        while(fields.length>1&&JSON.stringify(fields.concat(detail)).length>65536)fields.pop();
        check(JSON.stringify(fields.concat(detail)).length<=65536,'Too many linked details to retain for a result. Choose fewer documents.');
        if(fields.length<refs.size)count('Additional source references omitted',refs.size-fields.length);
        check(evidence.length<150000,'This import exceeds 150,000 evidence entries. Select fewer documents.');
        evidence.push([key,'Extended','CDA result','','',JSON.stringify(fields.concat(detail)),[]]);
        if(!i)main.results.push({row,meta});
        else (rounds[i-1] ||= pkg()).results.push({row,meta});
        i++;
      }
    }
    checkActive();
    if(review.conflicts.length&&!main.results.length&&!main.notes.length)
      throw Error('Only disputed clinical entries were found. Nothing was imported. Keep all versions and check the conflict with the source.');
    check(patient&&(main.results.length||main.notes.length),'No supported CDA entries were found. Check the original files and request a structured export.');
    count('Distinct observation identifiers',readings.size);
    count('Distinct clinical entries',entries.size);
    count('Additional versions for conflict review',rounds.reduce((n,r)=>n+r.results.length+r.notes.length,0));
    if([...counts.keys()].some(k=>/skipped|omitted|excluded|without supported/i.test(k)))
      warn('Review the CDA coverage counts. Some information remains only in the original export.');
    main.warnings=[...warnings];
    const result=review.finish(inventory.identity,documents);
    check((result.categories.find(c=>c.domain==='Result details')?.found||0)===detailsSeen,
      'The linked result details did not reconcile. Check the original files.');
    const checkNames=[...warnings].some(m=>m.startsWith('Given names vary')||m.startsWith('A name differs'));
    main._evidence={format:'CDA',documents,rounds,counts:[...counts],rows:evidence,review:result,checkNames};
    return main;
  }
  return Object.freeze({prepareSource,convert,conflictLines});
})();
