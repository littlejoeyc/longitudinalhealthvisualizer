// SPDX-License-Identifier: 0BSD
// Derived indexes are rebuilt on demand. Only attributed evidence, reviewed
// navigation labels, bounded import counts and retained review details travel with the encrypted record.
const Enrich = (() => {
  'use strict';
  const empty=()=>({facts:[],labels:[],batches:[],conflicts:[]});
  const safe=(v,n=500)=>typeof v==='string' && v.length<=n &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(v);
  function validate(book){
    const check=ok=>{if(!ok)throw Error('Check the saved record review and its size.');};
    check(book && Object.keys(book).sort().join(',')==='batches,conflicts,facts,labels');
    const list=(a,max)=>Array.isArray(a)&&a.length<=max;
    check(list(book.facts,150000)&&list(book.labels,20000)&&list(book.batches,100)&&list(book.conflicts,150000));
    const keys=new Set();
    for(const row of book.facts){
      check(list(row,8)&&(row.length===7||row.length===8&&row[1]==='Condition'&&list(row[7],3)&&
        row[7].length===3&&row[7].every(s=>safe(s,32))));
      const [id,kind,name,system,code,body,people]=row;
      if(kind==='Extended'){
        check(id?.startsWith?.('x[')&&safe(body,65536)&&typeof Clinical!=='undefined');
        Clinical.parse(body);
      }
      check(safe(id,8192)&&!keys.has(id)&&['','Medication','Condition','Result','Extended'].includes(kind)&&
        [name,system,code].every(x=>safe(x))&&safe(body,65536)&&list(people,20));
      for(const p of people)check(list(p,5)&&p.length===5&&p.every(x=>safe(x)));
      keys.add(id);
    }
    check(book.conflicts.every(x=>safe(x,8192)&&!keys.has(x)));
    keys.clear();
    for(const r of book.labels){
      check(list(r,4)&&r.length===4&&safe(r[0],16384)&&!keys.has(r[0])&&safe(r[1],3000)&&r[1].trim()&&safe(r[2],1000)&&r[2].trim()&&safe(r[3]));
      keys.add(r[0]);
    }
    for(const batch of book.batches){
      if(batch?.length>3000)throw Error(reviewLimit);
      check(list(batch,3000)&&batch.every(s=>safe(s,2300)));
      if(marked(batch))readReview(batch);
    }
    return book;
  }
  function noteKey(data,n){
    const ref=Ledger.origin(data,n.id);
    return JSON.stringify([ref.issuer||data.ledger?.issuer,ref.subject||data.patient,ref.originalId||n.id,n.revision]);
  }
  function resultKey(data,row) {
    const m=Ledger.meta(data,row);
    return JSON.stringify([m.issuer,m.subject||data.patient,m.locator?.split('/component/')[0],m.revision||'',m.updated||'']);
  }
  const labKey=(row,m)=>JSON.stringify(['Lab',m.issuer||'',row.source,row.test,row.code,m.system||'',row.specimen,row.unit,m.method||'',m.bodySite||'',row.panel||'',...(m.codeVersion?[m.codeVersion]:[])]);
  // Keep the original array-of-strings storage and the first two receipt
  // lines. Only our generated heading enables this fixed envelope. Never
  // parse a category, issuer, report body or conflict line as a command.
  const reviewTag=' · CDA review v1', begin='CDA review v1 · begin', end='CDA review v1 · end';
  const reviewLimit='The import review exceeds 3,000 receipt lines or its detail limits. No conflict details were dropped. Keep the original export and your verified dashboard. Try a smaller selection.';
  const totals=['found','repeated','ready','held','skipped'];
  const identityKeys=['matched','absent','different','unrecognized','unlinked'];
  const measureKeys=['observations','clinical','components','numeric','withRange','textOnly','unitless','missing'];
  const marked=b=>/^\d{4}-\d\d-\d\dT[\d:.]+Z · \d+ input files or archive members · CDA review v1$/.test(b[0]);
  function checkReview(ok){if(!ok)throw Error(reviewLimit);}
  function verifyReview(v){
    const number=n=>Number.isSafeInteger(n)&&n>=0;
    const counts=(row,keys)=>row&&keys.every(k=>number(row[k]));
    checkReview(v&&safe(v.issuer,512)&&number(v.replayed)&&counts(v.totals,totals)&&
      counts(v.summary,measureKeys)&&counts(v.identity,identityKeys)&&
      ['first','last'].every(k=>!v.summary[k]||Intake.calendar(v.summary[k])));
    checkReview(Array.isArray(v.categories)&&v.categories.length<=256&&v.categories.every(c=>safe(c?.domain)&&counts(c,totals)));
    checkReview(Array.isArray(v.issues)&&v.issues.length<=3000&&v.issues.every(c=>
      safe(c?.domain)&&safe(c.reason,2100)&&number(c.count)&&typeof c.skipped==='boolean'));
    checkReview(Array.isArray(v.conflicts)&&v.conflicts.every(group=>Array.isArray(group)&&group.length&&
      group.every(text=>safe(text,2100))));
    return v;
  }
  function readReview(batch){
    if(!marked(batch))return null;
    const start=batch.indexOf(begin,2),stop=batch.indexOf(end,start+1);
    checkReview(start>=2&&stop>start+1);
    const parts=batch.slice(start+1,stop);
    checkReview(parts.every(s=>s.startsWith('|')));
    let v;
    try{v=JSON.parse(parts.map(s=>s.slice(1)).join(''));}catch{throw Error('Check the saved CDA import review.');}
    return verifyReview(v);
  }
  function receiptLines(batch){
    if(!marked(batch))return batch.slice(2);
    readReview(batch);
    return batch.slice(2,batch.indexOf(begin,2)).concat(batch.slice(batch.indexOf(end,2)+1));
  }
  function savedReceipts(book,plan,evidence){
    const batch=receipt(plan,evidence);
    const docs=evidence.filter(e=>e.format==='CDA'&&e.review);
    if(docs.length){
      checkReview(docs.length===1);
      const r=docs[0].review,issuer=plan.audit[0]?.origin?.issuer||plan.next.ledger?.issuer||'';
      const seen=new Set();
      if(r.conflicts.length)for(const prior of book.batches){
        const v=readReview(prior);
        if(v?.issuer===issuer)for(const g of v.conflicts)seen.add(JSON.stringify(g));
      }
      const conflicts=[];
      for(const group of r.conflicts){
        const key=JSON.stringify(group);
        if(!seen.has(key)){seen.add(key);conflicts.push(group);}
      }
      const review=verifyReview({issuer,totals:r.totals,categories:r.categories,summary:r.summary,identity:r.identity,
        issues:r.issues.map(({domain,reason,count,skipped})=>({domain,reason,count,skipped})),
        conflicts,replayed:r.conflicts.length-conflicts.length});
      const raw=JSON.stringify(review);
      checkReview(raw.length<=2200*(3000-batch.length-2));
      batch[0]+=reviewTag;
      batch.push(begin);
      for(let i=0;i<raw.length;i+=2200)batch.push('|'+raw.slice(i,i+2200));
      batch.push(end);
      if(conflicts.length)plan.retainReview=true;
    }
    return prependReceipt(book,batch);
  }
  function prependReceipt(book,batch){
    const prior=book.batches.slice();
    // Discard only ordinary receipts at the rolling limit. A version that
    // was kept out of the active record may exist only in this review.
    if(prior.length>=100){
      let i=prior.length-1;
      while(i>=0&&readReview(prior[i])?.conflicts.length)i--;
      if(i<0)throw Error('All 100 saved reviews contain retained conflict details. Keep this verified file and use a separate dashboard for additional records.');
      prior.splice(i,1);
    }
    return [batch,...prior];
  }
  function receipt(plan,evidence){
    const s=plan.stats, counts=new Map(),sources=new Map();
    for(const e of evidence)for(const [k,v] of e.counts){const key=(e.format==='CDA'?'CDA':'FHIR')+' received · '+k;counts.set(key,(counts.get(key)||0)+v);}
    for(const a of plan.audit){
      const r=a.entry.row;
      const source=a.origin?.issuer||plan.next.ledger.issuer;
      const label=source+' · '+(a.entry.type==='result'?'Results':r.kind);
      const v=sources.get(label)||{count:0,early:'',late:'',undated:0};
      v.count++;
      if(!Intake.calendar(r.date))v.undated++;
      else{
        if(!v.early||r.date<v.early)v.early=r.date;
        if(r.date>v.late)v.late=r.date;
      }
      sources.set(label,v);
    }
    const items=[...sources].map(([k,v])=>k+' · '+v.count+' received · '+(v.early?v.early+' – '+v.late:'no exact dates')+' · '+v.undated+' undated');
    return [new Date().toISOString()+' · '+s.files+' input files or archive members',
      s.added+' new · '+s.updated+' updated · '+s.unchanged+' unchanged · '+s.older+' older or blocked · '+s.held+' held · '+s.withdrawn+' withdrawal events · '+s.warnings+' distinct notices',
      ...[...counts].map(([k,n])=>k+' · '+n),...items.slice(0,1800),
      ...(items.length>1800?['Additional source groups omitted. Check the original export.']:[])];
  }
  function merge(book,plan,evidence) {
    const facts=new Map(book.facts.map(row=>[row[0],row])),conflicts=new Set(book.conflicts);
    const live=new Set(plan.next.notes.map(n=>noteKey(plan.next,n)));
    if(book.facts.some(r=>r[1]==='Result'||r[1]==='Extended')||evidence.some(e=>e.rows.some(r=>r[1]==='Result'||r[1]==='Extended'))||conflicts.size)
      for(const r of plan.next.rows)live.add(resultKey(plan.next,r));
    for(const r of plan.next.history||[])
      if(Ledger.meta(plan.next,r).locator?.startsWith('CDA/'))live.add(resultKey(plan.next,r));
    for(const key of [...live])live.add('x'+key);
    for(const key of facts.keys())if(!live.has(key))facts.delete(key);
    for(const key of conflicts)if(!live.has(key))conflicts.delete(key);
    for(const doc of evidence)for(const row of doc.rows){
      const key=row[0];
      if(!live.has(key)||conflicts.has(key))continue;
      if(row.length===8&&facts.get(key)?.length===7&&JSON.stringify(facts.get(key))===JSON.stringify(row.slice(0,7)))facts.set(key,row);
      if(row[1]==='Extended'&&row[2]==='CDA result'&&facts.get(key)?.[2]==='CDA result'){
        const refs=new Map(),merged=[];
        const maximum=new Map();
        for(const fact of [facts.get(key),row]){
          const occurrences=new Map();
          for(const [k,v] of Clinical.parse(fact[5])){
            if(k==='CDA source'){
              const stable=v.replace(/^doc[0-9]{1,9}\.(?:xml|cda) · /i,'');
              if(!refs.has(stable))refs.set(stable,v);
            }else{
              // A document can list the same component several times. A
              // replay must preserve that multiplicity without doubling it.
              const id=JSON.stringify([k,v]),n=(occurrences.get(id)||0)+1;
              occurrences.set(id,n);
              if(n>(maximum.get(id)||0)){merged.push([k,v]);maximum.set(id,n);}
            }
          }
        }
        const fields=[...[...refs.values()].sort().map(v=>['CDA source',v]),...merged];
        const body=JSON.stringify(fields);
        if(fields.length>512||body.length>65536)
          throw Error('Combined CDA evidence exceeds 512 fields or 65,536 characters for one result. No details were removed. Keep the original files and review overlapping exports separately.');
        facts.set(key,[...row.slice(0,5),body,row[6]]);
        continue;
      }
      if(facts.has(key)&&JSON.stringify(facts.get(key))!==JSON.stringify(row)){
        facts.delete(key);conflicts.add(key);
      }else facts.set(key,row);
    }
    if(facts.size>150000||conflicts.size>150000)
      throw Error('The combined dashboard exceeds the limit of 150,000 evidence entries or 150,000 conflicts. Keep your verified file. Choose fewer records or use a separate dashboard for additional years.');
    return validate({facts:[...facts.values()],conflicts:[...conflicts],labels:book.labels,
      batches:savedReceipts(book,plan,evidence)});
  }
  const rx='http://www.nlm.nih.gov/research/umls/rxnorm',icd='http://hl7.org/fhir/sid/icd-10-cm';
  function conceptKey(kind,system,code) {
    if(kind==='Medication'&&system===rx&&/^\d+$/.test(code))return 'RxNorm '+code;
    if(kind==='Medication'&&system===ndc&&/^(?:\d{11}|\d{4,5}-\d{3,4}(?:-\d{1,2})?)$/.test(code))return 'NDC '+code;
    if(kind==='Condition'&&system===icd&&/^[A-Z][0-9A-Z][A-Z0-9](?:\.?[A-Z0-9]{1,4})?$/.test(code))return 'ICD-10-CM '+code.replace('.','');
    if(kind==='Condition'){
      if(system==='http://snomed.info/sct'&&/^[1-9]\d{5,17}$/.test(code))return 'SNOMED CT '+code;
      if(['http://human-phenotype-ontology.org','http://purl.obolibrary.org/obo/hp.owl'].includes(system)&&/^HP:\d{7}$/.test(code))return 'HPO '+code.slice(3);
      if(['http://www.orpha.net','http://www.orpha.net/ORDO'].includes(system)&&/^(ORPHA:)?[1-9]\d{0,8}$/.test(code))return 'ORPHA '+code.replace('ORPHA:','');
      if(/^https?:\/\/www\.ncbi\.nlm\.nih\.gov\/medgen$/.test(system)&&/^(CN?\d+|[1-9]\d*)$/.test(code))return 'MedGen '+code;
      if(system==='http://purl.obolibrary.org/obo/mondo.owl'&&/^MONDO:\d{7}$/.test(code))return 'MONDO '+code.slice(6);
    }
    return '';
  }
  // Never apply approximate brand, ingredient or diagnostic substitutions.
  async function match(raw,targets,current=()=>true){
    const found=new Map(),ambiguous=new Set();
    const rf2=raw.startsWith('id\teffectiveTime\tactive\tmoduleId\tconceptId\tlanguageCode\ttypeId\tterm\tcaseSignificanceId');
    let start=0,lines=0;
    while(start<raw.length){
      let end=raw.indexOf('\n',start);
      if(end<0)end=raw.length;
      if(end-start>65536)throw Error('Unexpected dictionary line length.');
      const s=raw.slice(start,end).trimEnd();
      start=end+1;
      if(++lines%20000===0){await new Promise(done=>setTimeout(done,0));if(!current())return [];}
      let id,label;
      if(rf2){
        const a=s.split('\t');
        if(a.length!==9||a[2]!=='1'||a[5]!=='en'||a[6]!=='900000000000003001')continue;
        id=conceptKey('Condition','http://snomed.info/sct',a[4]);label=a[7];
      }else if(s.includes('|')){
        const a=s.split('|');
        if(a.length<18||a[1]!=='ENG'||a[11]!=='RXNORM'||a[16]!=='N'||['SY','TMSY','PSN','ET'].includes(a[12]))continue;
        id=conceptKey('Medication',rx,a[0]);label=a[14];
      }else{
        const m=/^([A-Z][0-9A-Z][A-Z0-9]{1,5})\s+(.+)$/.exec(s);
        if(!m)continue;
        id=conceptKey('Condition',icd,m[1]);label=m[2];
      }
      if(!id||!targets.has(id)||!safe(label,3000)||!label.trim())continue;
      if(found.has(id)&&found.get(id)!==label)ambiguous.add(id);
      else found.set(id,label);
    }
    return [...found].filter(([id])=>!ambiguous.has(id));
  }
  function index(data,book,rules){
    const facts=new Map(book.facts.map(r=>[r[0],r])),labels=new Map(book.labels.map(r=>[r[0],r]));
    const terms=new Map(),people=new Map(),sources=new Map(),events=[],documents=[],targets=new Set();
    const medications=new Set(Treatments.records(data.notes));
    let classified=0,attached=0,unknown=0;
    function member(issuer,date,kind){
      const k=issuer||'Source unspecified';
      const item=sources.get(k)||{name:k,counts:new Map(),first:'',last:'',undated:0};
      item.counts.set(kind,(item.counts.get(kind)||0)+1);
      if(Intake.calendar(date)){
        if(!item.first||item.first>date)item.first=date;
        if(item.last<date)item.last=date;
      }else item.undated++;
      sources.set(k,item);
    }
    function team(f,issuer,source){
      for(const [role,path,name,specialty,org] of f?.[6]||[]){
        const id=JSON.stringify([issuer,path,name,specialty,org]);
        const item=people.get(id)||{issuer,path,name,specialty,org,links:[]};
        item.links.push({role,source});people.set(id,item);
      }
    }
    function add(key,kind,name,code,group,source,issuer){
      const item=terms.get(key)||{key,kind,name,code,group,label:labels.get(key),entries:[],variants:new Set(),issuers:new Set(),statuses:new Set(),doses:new Set()};
      item.entries.push(source);item.variants.add(name);item.issuers.add(issuer);
      if(source.status)item.statuses.add(source.status);
      if(kind==='Medication')for(const line of source.text.split('\n'))if(/^(Dose|Rate|Route|Directions|Dosage|Instruction)\b/.test(line))item.doses.add(line);
      terms.set(key,item);
    }
    for(const row of data.rows){
      const m=Ledger.meta(data,row),iss=m.issuer||row.source;
      member(iss,row.date,'Results');
      const d=Dimensions.describe(row,m,rules);
      if(d.group!=='Other')classified++;else unknown++;
      const id=labKey(row,m);
      const first=!terms.has(id);
      add(id,'Lab',row.test,row.code,d.group==='Other'?'':d.group+' · '+d.label,row,iss);
      if(first)terms.get(id).lab=Dimensions.laboratory(row,m);
      if(facts.size&&m.locator)team(facts.get(resultKey(data,row)),iss,row);
    }
    for(const n of data.notes){
      const f=facts.get(noteKey(data,n));
      const issuer=Ledger.origin(data,n.id).issuer|| (Ledger.imported(data,n)?data.ledger.issuer:n.source)||'Source unspecified';
      member(issuer,n.date,n.kind);team(f,issuer,n);
      if(n.author){
        const id=JSON.stringify([issuer,n.author,n.specialty,'author']);
        const p=people.get(id)||{issuer,name:n.author,specialty:n.specialty,links:[]};
        p.links.push({role:'Reported author',source:n});people.set(id,p);
      }
      if(n.kind==='Withdrawal'||n.review)continue;
      if(n.source?.startsWith('DocumentReference/')){
        documents.push({n,body:f?.[5]||''});if(f?.[5])attached++;
      }
      const kind=f?.[1]||(medications.has(n)?'Medication':n.source?.startsWith('Condition/')?'Condition':'');
      if(!kind)continue;
      const name=f?.[2]||n.topic||(kind==='Medication'?Treatments.medicationLabel(n):'')||'Unspecified';
      const code=conceptKey(kind,f?.[3],f?.[4]||'');
      if(code)targets.add(code);
      const key=code||JSON.stringify([kind,issuer,f?.[3]||'',f?.[4]||'',name,name==='Unspecified'?n.id:'']);
      add(key,kind,name,code||[f?.[3],f?.[4]].filter(Boolean).join(' · '),'',n,issuer);
      if(kind==='Condition'){
        const item=terms.get(key);
        if(!item.dx){
          item.dx=condition(code);
          item.group=item.dx.title||'';
          item.history=new Map();
        }
        const [verification,clinical,extra]=f?.[7]||['unavailable','unavailable',''];
        const status='Verification · '+verification+' / Clinical status · '+clinical+(extra?' / '+extra:'');
        item.history.set(n,status);item.statuses.add(status);
        if(verification!=='confirmed'||extra||item.variants.size>1||item.statuses.size>1)item.dx.review=true;
      }
      if(kind==='Medication'){
        const item=terms.get(key);
        item.system=f?.[3]||'';item.originalCode=f?.[4]||'';
      }
      events.push(n);
    }
    const items=[...terms.values()].sort((a,b)=>b.entries.length-a.entries.length);
    return {items,people:[...people.values()],sources:[...sources.values()],events,documents,targets,classified,attached,unknown};
  }
  const dxPacked='@@DXDATA@@';
  let dxLoading,dxRows,dxLinks;
  async function loadConditions(book){
    if(!book.facts.some(f=>f[1]==='Condition')||!globalThis.DecompressionStream||!dxPacked||dxPacked.startsWith('@'))return;
    if(!dxLoading)dxLoading=(async()=>{
      const bytes=Uint8Array.from(atob(dxPacked),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const rows=new Map(),links=new Map();
      for(const line of (await new Response(stream).text()).trimEnd().split('\n')){
        const key=line.slice(0,line.indexOf('\t'));
        rows.set(key,line);
        if(key.startsWith('G')){
          const [,uid,...ids]=line.split('\t');
          rows.set(uid,line);
          for(const id of ids){
            if(!links.has(id))links.set(id,[]);
            links.get(id).push(key.slice(1)+' / '+uid.slice(1));
          }
        }
      }
      if(rows.size!==235441)throw Error('Condition reference incomplete');
      dxRows=rows;dxLinks=links;
    })().catch(()=>{dxLoading=undefined;});
    await dxLoading;
  }
  function condition(code){
    const [source,id]=code.split(' ');
    const key=({'ICD-10-CM':'I',HPO:'H',ORPHA:'O',MONDO:'M',MedGen:/^C/.test(id)?'G':'U'})[source]+id;
    const row=dxRows?.get(key);
    if(!row)return {review:true,lines:[source==='SNOMED'?'SNOMED CT · Check the source or a licensed local description.':
      !code?'No single supported code. Check the original entry.':!dxRows?'Offline condition reference unavailable.':'Code absent from this edition. Check the original entry.']};
    const [k,name,...rest]=row.split('\t'),links=dxLinks.get(k);
    const result={title:name,lines:[],review:false};
    const lines=result.lines;
    if(k[0]==='I'){
      result.review=rest[0]!=='1';
      lines.push('US ICD-10-CM · FY 2027 · '+id.replace(/^(.{3})(.+)$/,'$1.$2')+' · '+(result.review?'Category only':'Complete code')+' · Check the edition for the service date.',
        ...rest.slice(1));
      if(/^[RZ]/.test(id))lines.push('This chapter includes findings or reasons for care. Check the context before interpreting the code.');
    }else if(k[0]==='G'){
      result.title='MedGen '+k.slice(1)+' / '+name.slice(1);
      result.review=true;
      lines.push('Linked terms for reference only. Check each source separately.',...rest.map(x=>
        ({O:'ORPHA:',H:'HP:',M:'MONDO:'})[x[0]]+x.slice(1)+' '+dxRows.get(x).split('\t')[1]));
    }else if(k[0]==='H'){
      lines.push('HP:'+id+' · Phenotype. A finding alone does not establish a disease.');
      if(rest[0])lines.push('Exact synonyms · '+rest[0]);
      if(rest[1])lines.push('Broader terms · '+rest[1]);
    }else if(k[0]==='O'){
      lines.push('Orphanet · ORPHA:'+id+' · '+rest[0]);
      if(rest[1])lines.push('Synonyms · '+rest[1]);
    }else lines.push('MONDO:'+id+' · Mondo via MedGen');
    if(links)lines.push('MedGen references · '+links.join(' · '));
    return result;
  }
  const packed='@@RXNAMES@@';
  const edition='NLM RxNorm Current Prescribable Content · 2026-12-07';
  const ndc='http://hl7.org/fhir/sid/ndc';
  const fold=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
  let dictionary,reference;
  function addUnique(map,key,value){
    if(!map.has(key))map.set(key,value);
    else if(map.get(key)!==value)map.set(key,null);
  }
  function parseIndex(text){
    const productCodes=new Map(),names=new Map(),rows=new Map(),byName=new Map(),groups=new Map(),packages=new Map(),history=new Map();
    function packageKey(code,id){addUnique(packages,code,id);}
    for(const line of text.split('\n')){
      if(!line)continue;
      const [tag,id,a,b,c,d,e,f]=line.split('\t');
      if(tag==='R'){
        if(!/^\d+$/.test(id)||!safe(b,3000)||rows.has(id))throw Error('Invalid medication index');
        names.set('RxNorm '+id,b);
        rows.set(id,{type:a,name:b,generic:c,form:d,parts:e,atc:f});
        addUnique(byName,fold(b),id);
      }else if(tag==='A')groups.set(id,a);
      else if(tag==='H')history.set(id,{date:a,name:b});
      else if(tag==='N'){
        const [l,p]=id.split('-');
        packageKey(id,a);
        for(const suffix of b.split(',')){
          packageKey(id+'-'+suffix,a);
          addUnique(productCodes,l.padStart(5,'0')+p.padStart(4,'0')+suffix.padStart(2,'0'),id);
          packageKey(l.padStart(5,'0')+p.padStart(4,'0')+suffix.padStart(2,'0'),a);
        }
      }else{
        const r=rows.get(id);
        if(!r||!['E','M','B','S'].includes(tag))throw Error('Unexpected reference');
        (r[tag]??=[]).push(tag==='M'?b+' · '+a+' · '+c:a);
        if(tag==='S')addUnique(byName,fold(a),id);
      }
    }
    if(names.size!==82013||groups.size!==94)throw Error('Incomplete dictionary');
    return {names,rows,groups,packages,history,byName,productCodes};
  }
  async function rxNames(){
    if(!dictionary)dictionary=(async()=>{
      if(!packed||!globalThis.DecompressionStream)return new Map();
      const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      reference=parseIndex(await new Response(stream).text());
      return reference.names;
    })().catch(()=>new Map());
    return dictionary;
  }
  // Join a drug event to reference facts for display only. Never rewrite a clinical event.
  function medication(system,code,name){
    if(!reference)return null;
    const {rows,groups,packages,history,byName}=reference;
    const id=system===rx?code:system===ndc?packages.get(code):null;
    const r=rows.get(id),old=system===rx&&history.get(code);
    const candidate=byName.get(fold(name||''));
    if(!r){
      if(old)return {lines:['Historical RxNorm name · '+old.date+' · '+old.name,'Absent from this current index. Verify the original edition.']};
      if(!system&&!code&&candidate)return {lines:['Unverified name match · '+rows.get(candidate).name+' · RxNorm '+candidate+'. No classes assigned.']};
      return {lines:['No verified product match. Check the source spelling, coding system and date.']};
    }
    const lines=['RxNorm '+id+' · '+r.name+' · '+r.type];
    if(candidate&&candidate!==id){
      lines.push('Name and code point to different concepts. Classifications withheld. Check the original.');
      return {lines};
    }
    if(system===ndc)lines.push('FDA Directory and RxNorm package match · '+code);
    const describe=i=>{
      const term=rows.get(i);
      if(term?.M)for(const v of term.M)lines.push(term.name+' · '+v);
    };
    if(r.generic){
      if(r.generic!==id)lines.push('Generic product · '+rows.get(r.generic).name+' · RxNorm '+r.generic);
      lines.push('Dose form · '+rows.get(r.form).name);
      if(r.atc)lines.push('ATC subgroup · '+r.atc+' · '+groups.get(r.atc));
      for(const v of r.E||[])lines.push('FDA Directory · '+v);
      for(const part of r.parts.split(';')){
        const [,base,precise,strength]=part.split(',');
        lines.push('Product component · '+rows.get(base).name+(precise?' · '+rows.get(precise).name:'')+' · '+strength);
        describe(base);
        if(precise)describe(precise);
      }
    }
    describe(id);
    for(const member of r.B||[])lines.push('Pack member · '+rows.get(member).name+' · RxNorm '+member);
    if(r.S)lines.push('Other names · '+r.S.join(' · '));
    return {id,lines,product:!!r.generic,ndc:system===ndc?code:''};
  }
  const sections=[['boxed_warning','Boxed warning'],['contraindications','Contraindications'],['warnings_and_precautions','Warnings and precautions'],['warnings_and_cautions','Warnings and cautions'],['warnings','Warnings'],['precautions','Precautions']];
  function labelSections(json,id,sourceCode){
    if(!reference?.rows.get(id)?.generic)throw Error('Check the product code.');
    const results=Array.isArray(json?.results)?json.results:[json];
    const matches=[];
    for(const row of results){
      const f=row?.openfda;
      if(!Array.isArray(f?.rxcui)||f.rxcui.length!==1||f.rxcui[0]!==id)continue;
      const products=f.product_ndc;
      if(!Array.isArray(products)||!products.length||!products.every(p=>reference.packages.get(p)===id))continue;
      if(sourceCode){
        const expected=sourceCode.includes('-')?sourceCode.split('-').slice(0,2).join('-'):reference.productCodes.get(sourceCode);
        if(!expected||!products.includes(expected))continue;
      }
      if(!/^\d{8}$/.test(row.effective_time)||!safe(row.set_id,100)||!row.set_id)continue;
      const out=[];
      for(const [key,heading] of sections){
        if(!(key in row))continue;
        const body=row[key];
        if(!Array.isArray(body)||!body.length||body.some(t=>!safe(t,500000)||!t.trim()))throw Error('Unreadable label. Review the complete original.');
        out.push(heading+'\n'+body.join('\n'));
      }
      if(!out.length)throw Error('No supported sections. Read the original label.');
      matches.push(['Label set '+row.set_id+' · effective '+row.effective_time+' · product '+products.join(', '),...out]);
    }
    if(matches.length!==1)throw Error('Select one product label with a unique matching RxNorm code and confirmed FDA product number. Check the original.');
    return matches[0];
  }
  async function automatic(book){
    await loadConditions(book);
    const keep=new Map(book.labels.map(r=>[r[0],r]));
    const codes=new Set(book.facts.filter(r=>r[1]==='Medication').map(r=>conceptKey(r[1],r[3],r[4])).filter(Boolean));
    if(!book.facts.some(r=>r[1]==='Medication'))return book;
    const names=await rxNames();
    const conflicts=new Set();
    for(const [,kind,name,system,code] of book.facts){
      if(kind!=='Medication')continue;
      const id=conceptKey(kind,system,code);
      const candidate=reference?.byName.get(fold(name));
      if(candidate&&id&&candidate!==(system===ndc?reference.packages.get(code):code))conflicts.add(id);
    }
    let missing=0;
    for(const id of codes){
      if(conflicts.has(id)){
        if(keep.get(id)?.[3]==='Built-in exact code')keep.delete(id);
        continue;
      }
      if(keep.has(id))continue;
      const product=id.startsWith('NDC ')?reference?.packages.get(id.slice(4)):null;
      const label=names.get(product?'RxNorm '+product:id);
      if(label&&keep.size<20000)keep.set(id,[id,label,product?edition+' · FDA NDC 2026-12-18':edition,'Built-in exact code']);
      else missing++;
    }
    if(conflicts.size)book.batches[0].push(conflicts.size+' medication codes have a conflicting name. Review the original.');
    if(missing)book.batches[0].push(missing+' medication codes without a built-in name. Keep the reported names and check the original.');
    book.labels=[...keep.values()];
    return validate(book);
  }
  // Match literal passages, including negations. Never turn text mentions into diagnoses.
  function passages(data,book){
    const facts=new Map(book.facts.map(r=>[r[0],r]));
    const found=[];
    for(const n of data.notes){
      if(n.review||n.kind==='Withdrawal')continue;
      const text=facts.get(noteKey(data,n))?.[5]||'';
      if(text)found.push({n,text,kind:'Attached plain text'});
      if(n.text)found.push({n,text:n.text,kind:'Entry text'});
    }
    return found;
  }
  // Build once per open review. Limit postings, then scan the unindexed tail
  // on demand. Offsets always refer to the original UTF-16 string.
  const tokens=/[\p{L}\p{M}\p{N}_]+|[^\s]/gu;
  const word=/[\p{L}\p{N}]/u;
  function passageIndex(blocks,budget=500000){
    const postings=new Map();
    let tail=0;
    outer:for(;tail<blocks.length;tail++){
      for(const [token] of blocks[tail].text.matchAll(tokens)){
        if(!word.test(token))continue;
        const key=token.toLowerCase(),ids=postings.get(key);
        if(ids?.at(-1)===tail)continue;
        if(!budget||(!ids&&postings.size>=80000))break outer;
        if(ids)ids.push(tail);else postings.set(key,[tail]);
        budget--;
      }
    }
    return function search(terms){
      const root=new Map(),candidates=new Set(),end=Symbol();
      for(const term of terms){
        const parts=Array.from(term.matchAll(tokens),m=>m[0].toLowerCase());
        const key=parts.find(t=>word.test(t));
        if(!key||/[\r\n]/.test(term))continue;
        let node=root;
        for(const part of parts){
          if(!node.has(part))node.set(part,new Map());
          node=node.get(part);
        }
        node.set(end,true);
        for(const id of postings.get(key)||[])candidates.add(id);
      }
      // Retain punctuation, allow spaces between tokens, stop at line breaks.
      // A longer alias wins at the same offset. Other mentions remain visible.
      function* spans(text){
        let active=[];
        for(const token of text.matchAll(tokens)){
          const key=token[0].toLowerCase(),start=token.index,stop=start+token[0].length;
          const next=[];
          if(root.has(key))active.push({node:root,start,stop:start});
          for(const a of active){
            const node=a.node.get(key);
            if(node&&!/[\r\n]/.test(text.slice(a.stop,start))){
              a.node=node;a.stop=stop;
              if(node.has(end))a.last=stop;
              if(node.size>Number(node.has(end))){next.push(a);continue;}
            }
            if(a.last)yield [a.start,a.last];
          }
          active=next;
        }
        for(const a of active)if(a.last)yield [a.start,a.last];
      }
      const hits=[];
      if(root.size){
        for(let i=tail;i<blocks.length;i++)candidates.add(i);
        for(const i of [...candidates].sort((a,b)=>a-b)){
          const block=blocks[i];
          if(!spans(block.text).next().done)hits.push(block);
        }
      }
      return {hits,spans};
    };
  }
  function passageContext(text,start,stop){
    // Lexical cues only. Never infer the subject, date or truth of a mention.
    const boundary=/[,.!?;\r\n]|\b(?:but|however|although|except|yet)\b/i;
    const before=text.slice(Math.max(0,start-100),start).split(boundary).at(-1);
    const after=text.slice(stop,stop+100).split(boundary)[0];
    const heading=Array.from(text.slice(Math.max(0,start-600),start)
      .matchAll(/^[ \t]*([A-Za-z][A-Za-z /-]{1,38}):/gm)).at(-1)?.[1];
    const cues=[];
    if(/\b(?:family history|mother|father|sister|brother|sibling|parent|grandmother|grandfather)\b/i.test(before)||
        /^family history$/i.test(heading||''))cues.push('family wording');
    if(/\b(?:history of|previously|prior|past|remote|resolved)\b/i.test(before))cues.push('past wording');
    if(/\b(?:cannot|can’t|can't|could not|rule out|possible|possibly|suspect(?:ed)?|uncertain|unlikely|if|risk of)\b/i.test(before)||
        /^\s*(?:(?:is|was)\s+)?(?:possible|uncertain|not ruled out|cannot be excluded)\b/i.test(after))cues.push('uncertainty or condition');
    if(/\b(?:no|denies|denied|negative for|without|absent|no evidence of)\b/i.test(before)||
        /^\s*(?:(?:is|was)\s+)?(?:absent|negative|ruled out)\b/i.test(after))cues.push('possible denial');
    if(/^egfr$/i.test(text.slice(start,stop)))cues.push('ambiguous abbreviation · check the test or gene');
    return {heading,cues};
  }
  function view(x,book,save){
    const {data,el,div,line,button,title,join,input,field,form,modal,check,pager}=x;
    const summary=index(data,book,x.state.rules);
    const {items,people,sources,documents,targets,classified,attached,unknown}=summary;
    let searchBlocks;
    function results(terms){
      searchBlocks??=passageIndex(passages(data,book));
      const {hits,spans}=searchBlocks(terms);
      return div('stack',line(hits.length+' matching text blocks'),
        line('Nearby wording can refer to someone else or a different time. Cues can miss or misread a denial. Check each original before drawing conclusions.'),
        list(hits,p=>{
          const out=div('stack');
          let iterator=spans(p.text);
          function show(hit){
            const [start,stop]=hit.value,next=iterator.next();
            const {heading,cues}=passageContext(p.text,start,stop);
            const excerpt=el('div',{class:'pre'},p.text.slice(Math.max(0,start-100),start),
              el('mark',{},p.text.slice(start,stop)),p.text.slice(stop,stop+100));
            out.replaceChildren(line(join([heading&&'Nearby heading · '+heading,...cues])||'Check the surrounding text.'),excerpt);
            if(!next.done)out.append(button('Next mention',()=>show(next),'small'));
            else if(start!==first.value[0])out.append(button('First mention',()=>{iterator=spans(p.text);show(iterator.next());},'small'));
          }
          const first=iterator.next();show(first);
          return div('stack',entry(p.n),line(join([p.kind,p.n.author,p.n.revision&&'Revision '+p.n.revision])),out);
        }));
    }
    function related(item){
      const terms=[...item.variants,item.label?.[1],!item.lab?.issue&&item.lab?.ref?.name]
        .filter(s=>s&&s.length>=3&&s!=='Unspecified');
      modal('Related passages',div('stack',line('Matching whole words from reported names and search labels, ignoring case.'),results(terms)),true);
    }
    const group=(heading,...nodes)=>el('details',{},el('summary',{},heading),div('stack',...nodes));
    const entry=(record,caption)=>button(caption||join([record.date||'Undated',record.test||record.kind,record.source,record.status]),()=>record.test?x.detail(record):x.noteDetail(record),'small');
    function list(rows,card,size=15){
      const out=div('stack');
      function draw(p){
        out.replaceChildren(...rows.slice(p*size,p*size+size).map(card));
        const controls=pager(p,rows.length,size,draw);
        if(controls)out.append(controls);
        if(!rows.length)out.append(line('No entries found in this record.'));
      }
      draw(0);return out;
    }
    function receiptView(batch){
      const v=readReview(batch);
      const counts=group('What arrived',list(receiptLines(batch),text=>line(text)));
      if(!v)return div('stack',line(batch[1]),counts);
      const s=v.summary,identity=v.identity;
      const columns=(name,r)=>el('tr',{},el('th',{scope:'row'},name),totals.map(k=>el('td',{},String(r[k]))));
      const range=[s.first,s.last].filter(Boolean);
      return div('stack intake-review',line(batch[1]),
        title('Clinical document review','h4'),line(v.issuer),
        line('These counts describe the incoming documents before comparison with the dashboard. Ready includes unopposed versions. Held counts each distinct disputed version.'),
        x.table('Incoming clinical entries',['Category','Found','Repeated','Ready','Held','Skipped'],
          [...v.categories.map(c=>columns(c.domain,c)),columns('Total',v.totals)]),
        line('Ready · '+s.observations+' observations · '+s.clinical+' clinical entries · '+s.components+' source-only components'),
        line(s.numeric+' numeric · '+s.withRange+' with a range · '+s.textOnly+' text only · '+s.unitless+' without a unit · '+s.missing+' missing'),
        line(range.length?'Ready entry dates · '+[...new Set(range)].join(' – '):'No exact dates in ready entries.'),
        line('Patient identifier checks in the export index · '+identity.matched+' matched · '+identity.absent+' absent · '+identity.different+' different · '+identity.unrecognized+' unrecognized · '+identity.unlinked+' unlinked. Only matches were verified.'),
        v.issues.length>0&&group('Coverage notes · '+v.issues.length,
          list(v.issues,r=>line(r.domain+' · '+r.reason+' · '+r.count,r.skipped?'notice':'muted'))),
        v.conflicts.length>0&&div('stack',line('Conflicting clinical entries were kept for review. Check the original documents. An earlier dashboard entry may be out of date.','notice'),
          group('Retained conflict details · '+v.conflicts.length,
            list(v.conflicts,lines=>group('Conflicting entry '+(v.conflicts.indexOf(lines)+1),
              list(lines,text=>line(text,'pre'),30)),5))),
        v.replayed>0&&line(v.replayed+' repeated conflict groups already retained. Check previous imports.'),
        v.totals.held>0&&line('For conflicting measurements and medication versions, check History.'),
        counts);
    }
    function previousReceipt(batch){
      // Keep long histories out of the DOM until the reader opens an import.
      const out=div('stack'),details=group(batch[0],out);
      details.addEventListener('toggle',()=>{
        if(details.open)out.replaceChildren(receiptView(batch));
        else out.replaceChildren();
      });
      return details;
    }
    function apply(labels){
      const updated=validate({...book,labels});
      return ()=>save(updated);
    }
    function annotate(item){
      const label=input('text',{maxlength:160,required:true}),evidence=input('text',{maxlength:500,required:true});
      const checked=input('checkbox',{required:true});
      modal('Add a private search label',form('Keep reviewed label',()=>{
        if(!label.value.trim()||!evidence.value.trim()||!checked.checked)throw Error('Check the original and describe the evidence.');
        return apply([...book.labels.filter(r=>r[0]!==item.key),[item.key,label.value.trim(),evidence.value.trim(),'Personal search label']]);
      },line(join([item.kind,item.name,item.code,...item.issuers])),
      line('Applies to this exact code or local term, including future matching entries. Original reports, chart series and calculations stay separate.'),
      field('Search label or group',label),field('Source and edition or date',evidence),check('I checked the original source.',checked)));
    }
    function dictionaryFile(){
      const file=input('file',{accept:'.zip,.rrf,.txt',required:true});
      const version=input('text',{required:true,maxlength:120});
      modal('Look up codes offline',form('Review matching names',async current=>{
        if(!file.files[0]||!version.value.trim())throw Error('Select a dictionary and enter its version.');
        const raw=await PackageReview.terminology(file.files[0],current);
        const matches=await match(raw,targets,current);
        if(!current())return;
        const prior=new Map(book.labels.map(r=>[r[0],r]));
        const fresh=matches.filter(([id])=>!prior.has(id));
        const different=matches.filter(([id,name])=>prior.has(id)&&prior.get(id)[1]!==name);
        if(!fresh.length&&!different.length)throw Error('No new exact matches. Existing labels stay unchanged.');
        const approval=input('checkbox',{required:true});
        return ()=>modal('Review dictionary evidence',form('Keep new matches',()=>{
          if(!fresh.length||!approval.checked)throw Error('Only new, reviewed code matches can be added.');
          return apply([...book.labels,...fresh.map(([id,name])=>[id,name,version.value.trim(),'Local dictionary'])]);
        },line(fresh.length+' new · '+different.length+' different names left unchanged. Review the edition and original wording.'),
        list([...fresh,...different],([id,name])=>line(join([id,name,prior.has(id)&&'Existing label retained · '+prior.get(id)[1]]))),
        check('I checked the source and edition. Use these names only for navigation.',approval)),true);
      },line('Select the official ICD-10-CM code descriptions ZIP or RxNorm Current Prescribable Content ZIP. You can also choose icd10cm_codes_YYYY.txt or RXNCONSO.RRF. For SNOMED CT, select a licensed English RF2 Description Snapshot .txt. Only matching names are kept. No online lookup.'),
      field('Dictionary file',file),field('Source and release date',version)));
    }
    function reviewLabel(id,sourceCode){
      const file=input('file',{accept:'.json',required:true});
      modal('Check a local label',form('Read label sections',async current=>{
        const source=file.files[0];
        if(!source||source.size>8000000)throw Error('Select one openFDA label JSON file up to 8 MB.');
        const text=await source.text();
        if(!current())return;
        let json;
        try{json=JSON.parse(text);}catch{throw Error('Check the JSON file.');}
        const paragraphs=labelSections(json,id,sourceCode);
        return ()=>modal('Selected label sections',div('stack',
          line('Verify the manufacturer, product and date in the complete current label. Missing text does not establish safety. Tables and other sections may be absent. No interaction or patient-specific check.','notice'),
          ...paragraphs.map(v=>line(v,'pre'))),true);
      },line('Use a separately obtained openFDA JSON label. The viewer checks the codes, cannot authenticate the file and does not save its contents. Do not send private information to a lookup service.'),field('Local drug label',file)));
    }
    function term(item){
      const ordered=item.entries.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));
      const reasons=item.dx?[...item.statuses]:[];
      if(!item.label&&!item.group)reasons.push('Original label only');
      if(item.variants.size>1)reasons.push('Different names for one code');
      if(item.kind==='Medication'){
        if(item.statuses.size>1)reasons.push('Different statuses');
        if(item.doses.size>1)reasons.push('Compare directions');
        if(item.statuses.has('unresolved'))reasons.push('Unresolved evidence');
      }
      return group(join([item.name,item.label?.[1]||item.group,item.entries.length+' entries',...reasons]),
        line(join([item.kind,item.code,...item.issuers])),line([...item.variants].join(' · ')),
        item.label&&line(join([item.label[3],item.label[2]]),'notice'),
        item.dx&&group('Condition reference',...item.dx.lines.map(v=>line(v)),line('Dates show when entries were recorded. Check the original wording and status for each entry.')),
        item.lab&&Dimensions.labCard(x,item.lab),
        item.med&&group('Medication details',...item.med.lines.map(v=>line(v)),
          item.med.product&&button('Check a local label',()=>reviewLabel(item.med.id,item.med.ndc),'small')),
        item.kind==='Medication'&&line('Check each order, statement and administration separately. A difference may reflect a change over time. Confirm current use with the source.'),
        [...item.variants].some(s=>s.length>=3&&s!=='Unspecified')&&button('Find related passages',()=>related(item),'small'),
        !x.demo&&(!item.label?button('Add search label',()=>annotate(item),'small'):
          button('Remove search label',()=>apply(book.labels.filter(r=>r[0]!==item.key))(),'small')),
        list(ordered,r=>div('stack',item.dx&&line(item.history.get(r),'notice'),entry(r),item.kind!=='Lab'&&line(r.text,'pre'))));
    }
    const query=input('search',{maxlength:160,placeholder:'Find a test, medicine, code or private label','aria-label':'Search record terms'});
    const matches=div('stack');
    const filter=x.select('Record terms',[['','All terms'],['Lab','Labs'],['loinc','LOINC matches'],['labcheck','Labs to check'],['Medication','Medications'],['Condition','Conditions'],['dxcheck','Conditions to check'],['unknown','Original label only'],['review','Check medication histories']],'',draw);
    function draw(){
      const q=query.value.trim().toLowerCase();
      const subset=items.filter(t=>(!filter.value||t.kind===filter.value||
        filter.value==='dxcheck'&&t.dx?.review||
        filter.value==='loinc'&&t.lab?.ref||
        filter.value==='labcheck'&&t.kind==='Lab'&&(!t.lab?.ref||t.lab.issue)||
        filter.value==='unknown'&&!t.group&&!t.label||
        filter.value==='review'&&t.kind==='Medication'&&(t.variants.size>1||t.doses.size>1||t.statuses.size>1||t.statuses.has('unresolved'))) &&
        (!q||[...t.variants,...t.issuers,...t.statuses,...(t.dx?.lines||[]),...(t.med?.lines||[]),!t.lab?.issue?t.lab?.ref?.terms:undefined,t.group,t.code,t.label?.[1]].some(s=>s?.toLowerCase().includes(q))));
      matches.replaceChildren(line(subset.length+' terms · most frequent first'),list(subset,term));
    }
    const status=line('');
    const meds=items.filter(t=>t.kind==='Medication');
    function attach(){
      let matched=0;
      for(const t of meds){
        t.med=medication(t.system,t.originalCode,t.name);
        if(t.med?.id&&[...t.variants].some(v=>medication(t.system,t.originalCode,v)?.id!==t.med.id))
          t.med={lines:['Conflicting names. Check the original reports. Classes withheld.']};
        if(t.med?.product)matched++;
      }
      status.textContent=reference?matched+' of '+meds.length+' medication terms matched specific products. Search by ingredient, class or other name.':'Medication details unavailable. Check browser decompression support and original reports.';
    }
    if(meds.length){
      if(reference)attach();
      else{
        status.textContent='Reading the offline medication index…';
        rxNames().then(()=>{if(matches.isConnected){attach();draw();}});
      }
    }
    query.addEventListener('input',draw);draw();
    const phrase=input('search',{maxlength:160,placeholder:'Words to find','aria-label':'Search note passages'});
    const snippets=div('stack');
    function find(){
      const q=phrase.value.trim();
      snippets.replaceChildren(word.test(q)?results([q]):line('Enter words to find.'));
    }
    const providerQuery=input('search',{maxlength:120,'aria-label':'Search clinicians and organizations',placeholder:'Name, role, organization or source'});
    const staff=div('stack');
    function directory(){
      const q=providerQuery.value.trim().toLowerCase();
      const filtered=people.filter(p=>[p.issuer,p.name,p.path,p.org,p.specialty,...new Set(p.links.map(l=>l.role))].some(v=>v?.toLowerCase().includes(q)));
      staff.replaceChildren(list(filtered,p=>group(join([p.name||'Name missing',p.specialty,p.org,p.links.length+' links']),
        line(join([p.issuer,p.path])),list(p.links,l=>div('stack',line(l.role),entry(l.source))))));
    }
    directory();providerQuery.addEventListener('input',directory);
    return div('stack panel',title('Record review'),
      typeof Clinical!=='undefined'&&Clinical.panel(x,book),
      line('Counts cover the records you imported. Check missing years, providers and record types against each portal. A successful import cannot establish completeness.','notice'),
      ...book.batches.slice(0,1).map(b=>div('stack',title('Last accepted import','h3'),line(b[0]),receiptView(b))),
      group('Source coverage · '+sources.length,list(sources,s=>div('stack',el('strong',{},s.name),
        line(join([s.first,s.last,s.undated+' undated'])),line([...s.counts].map(([k,v])=>k+' '+v).join(' · ')))),
        line('Dates show the first and last entries. There can be gaps between them.'),
        ...(data.exports||[]).slice(-20).map(r=>line(join(['Requested',r.issuer,r.from||'All dates',r.through])))),
      group('Notices and omissions · '+(data.ledger?.warnings.length||0),list(data.ledger?.warnings||[],v=>line(v)),
        line(book.conflicts.length+' conflicting evidence links withheld. Check the originals.'),button('Open History',()=>x.go('history'),'small')),
      group('Clinical contacts · '+people.length+' source entries',line('These are explicit source links. Different identifiers may describe one person. A test category never assigns a clinician.'),providerQuery,staff),
      group('Documents · '+attached+' of '+documents.length+' with readable embedded text',
        list(documents,d=>entry(d.n,join([d.n.date,d.n.source,d.body?'Plain text':'Description only']))),
        line((documents.length-attached)+' document bodies unavailable. Search reads active entry text and supported plain text only. Use whole words on one line. Case is ignored. Check repeated text against the original.'),
        phrase,button('Find passages',find,'small'),snippets),
      book.batches.length>1&&group('Previous imports',list(book.batches.slice(1),previousReceipt)),
      title('Your vocabulary','h3'),line(classified+' results grouped · '+unknown+' under Other · '+items.filter(t=>t.kind==='Medication').length+' medication terms · '+items.filter(t=>t.kind==='Condition').length+' condition terms'),
      items.some(t=>t.dx)&&line('Choose Conditions to check for uncertain status, unmatched codes or different entries. A reference match cannot confirm a diagnosis.'),
      data.rows.length>0&&line(items.filter(t=>t.lab?.ref).length+' of '+items.filter(t=>t.kind==='Lab').length+' lab terms matched LOINC 2.83. Choose Labs to check for missing codes or review notices. Open a term for its laboratory reference.'),
      line(edition+'. This fixed selection may be outdated or incomplete. Check each suggested name against the report. Source entries and quantities are unchanged.'),
      meds.length>0&&div('stack',status,group('How to read medication details',
        line('Product strength is separate from prescribed or administered dose. ATC shows the product subgroup. TC means therapeutic class, EPC established pharmacologic class, MoA mechanism of action and PE physiologic effect. Ingredient classes describe the named ingredient. They cannot establish why a drug was used or what happened to you.'),
        line('RxNorm December 2026 · NLM ATCPROD 1.2026.9 · MED-RT November 2026 · FDA Directory December 18, 2026. Partial historical coverage. No automatic safety screening.'))),
      !x.demo&&button('Look up codes offline',dictionaryFile,'small'),query,filter,matches);
  }
  return Object.freeze({empty,validate,merge,receiptLines,readReview,prependReceipt,automatic,loadConditions,condition,index,view,match,conceptKey,noteKey,resultKey,labKey,passages,passageIndex,passageContext,rxNames,medication,labelSections});
})();
