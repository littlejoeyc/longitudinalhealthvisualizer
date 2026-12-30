// SPDX-License-Identifier: 0BSD
// Reference data is public. Private lookup keys live only with the active evidence array.
const Clinical=(()=>{
  'use strict';
  const library=/*@@CLINICAL@@*/ null;
  const cache=new Map(), blocks=new Map();
  async function inflate(encoded){
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  async function decode(encoded){return JSON.parse(new TextDecoder().decode(await inflate(encoded)));}
  function section(key){
    if(!cache.has(key))cache.set(key,decode(['provider','devices'].includes(key)?library[key][0]:library[key]));
    return cache.get(key);
  }
  function block(list,key){
    let low=0,high=list.length;
    while(low<high){
      const m=(low+high)>>1;
      if(list[m][0]<=key)low=m+1;else high=m;
    }
    return list[low-1];
  }
  function reader(bytes,p=0){
    return ()=>{
      let n=0,mul=1,b;
      do{
        if(p>=bytes.length||mul>2**49)throw Error('Reference block is incomplete.');
        b=bytes[p++]; n+=(b&127)*mul; mul*=128;
      }while(b&128);
      return n;
    };
  }
  function cached(b,load){
    if(!blocks.has(b)){
      if(blocks.size>=6)blocks.delete(blocks.keys().next().value);
      blocks.set(b,load());
    }
    return blocks.get(b);
  }
  const taxonomy=new Map();
  async function loadTaxonomy(file){
    if(!file||file.size!==529245)throw Error('Select the original NUCC 26.1 CSV.');
    const bytes=await file.arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
    if(hash!=='0615cce1dac2fae75e8a0497657fd3ad81f9505c829fb6129a6551583f4fe0fb')throw Error('Select the original NUCC 26.1 CSV.');
    const parsed=new Map();
    for(const line of new TextDecoder().decode(bytes).trimEnd().split(/\r?\n/).slice(1)){
      const values=Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),m=>(m[1]||m[2]||'').replace(/""/g,'"'));
      parsed.set(values[0],values.slice(1,4).filter(Boolean).join(' · '));
    }
    if(parsed.size!==883)throw Error('Incomplete taxonomy.');
    for(const [key,v] of parsed)taxonomy.set(key,v);
    return taxonomy.size;
  }
  function npiCheck(id){
    return /^\d{10}$/.test(id)&&(24+[...id].reduce((n,s,i)=>{
      const v=Number(s)*(i%2?1:2);return n+v-(v>9?9:0);
    },0))%10===0;
  }
  async function provider(id){
    if(!npiCheck(id))return ['Invalid NPI check digit or format.'];
    const key=Number(id.slice(0,9)),b=block(library.provider[1],key);
    if(!b)return [];
    const [first,count,a,c,packed]=b;
    const [combos,dates,parents]=await section('provider');
    const table=await cached(b,async()=>{
      const data=await inflate(packed),next=reader(data),rank=reader(data,a);
      const rows=new Map();
      let x=first,pos=a+c+count;
      for(let i=0;i<count;i++){
        const n=data[a+c+i];
        x+=next();rows.set(x,[rank(),pos,n]);pos+=n;
      }
      return {rows,data};
    });
    const row=table.rows.get(key);
    if(!row)return [];
    const [rank,pos,n]=row;
    const next=reader(table.data.slice(pos,pos+n));
    const [type,part,...specialties]=combos[rank].split(' ');
    const fields=[],bytes=table.data.slice(pos,pos+n);
    for(const byte of bytes)if(byte<128)fields.push(next());
    const [start,end,resumed,replacement,parent]=fields;
    return ['NPPES · December 14, 2026 · '+id,
      type==='1'?'Individual':type==='2'?'Organization':'Entity type unavailable',
      part!=='-'&&'Organization subpart · '+part,
      ...specialties.map(v=>{const [code,flag]=v.split(':');return pair(code,taxonomy.get(code))+' · '+(flag==='Y'?'Primary':flag==='N'?'Secondary':'Priority unspecified');}),
      start&&'Enumerated · '+dates[start],end&&'Deactivated · '+dates[end],resumed&&'Reactivated · '+dates[resumed],
      replacement&&'Replacement NPI · '+replacement,parent&&'Parent organization · '+parents[parent]].filter(Boolean);
  }
  async function device(id,issuer=''){
    const gs=/^\d{14}$/.test(id)&&[...id].reduce((s,c,i)=>s+Number(c)*(i%2?1:3),0)%10===0;
    const found=[];
    for(const key of gs?['0'+id,'1'+id]:['1'+id]){
      const b=block(library.devices[1],key);
      if(!b)continue;
      const rows=await cached(b,async()=>{
        const [,count,numbers,other,groups]=b;
        const delta=reader(await inflate(numbers)),run=reader(await inflate(groups)),ids=await decode(other);
        let x=0,left=0,rank;
        const map=new Map();
        for(let i=0;i<count+ids.length;i++){
          if(!left){rank=run();left=run();}
          left--;
          const k=i<count?'0'+String(x+=delta()).padStart(13,'0'):'1'+ids[i-count];
          if(!map.has(k))map.set(k,[]);
          map.get(k).push(rank);
        }
        return map;
      });
      for(const rank of rows.get(gs&&key[0]==='0'?key.slice(0,-1):key)||[]){
        const v=(await section('devices'))[rank];
        if(!issuer||v[0]===issuer)found.push(v);
      }
    }
    if(found.length!==1)return found.length?['Multiple device identifiers. Check the issuer.']:[];
    const [agency,brand,company,status,mri,codes]=found[0];
    const [products]=await section('clinical');
    return ['AccessGUDID · December 1, 2026 · '+agency+' · '+id,brand,company,status,
      mri&&'Reported MRI labeling · '+mri,'Check current manufacturer instructions. This cannot establish MRI safety or recall status.',
      ...codes.split(' ').filter(Boolean).map(c=>product(products,c))].filter(Boolean);
  }
  // Public reference indexes retain multiple candidates, never last-wins.
  const byCode=new WeakMap();
  function exact(rows,code){
    if(!byCode.has(rows)){
      const index=new Map();
      for(const row of rows)add(index,row[0],row);
      byCode.set(rows,index);
    }
    return byCode.get(rows).get(code)||[];
  }
  function product(products,code){
    const [r]=exact(products,code);
    return r?[r[0],r[1],'FDA class '+r[2],r[3],r[4]&&'Implant flag '+r[4],r[5]].filter(Boolean).join(' · '):code;
  }
  const pair=(a,b)=>a&&b?a+' · '+b:a||b||'';
  function add(map,key,value){
    if(!key)return;
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(value);
  }
  async function gene(id,field='any'){
    const [genes,old,extra,validity,pairs]=await section('genes');
    if(!cache.has('geneMap')){
      const map=new Map();
      for(const r of genes){
        for(const [key,value] of [['hgnc',r[0]],['symbol',r[1]],['ncbi',r[12]],['ensembl',r[13]]])add(map,key+':'+value,r);
        for(const word of [r[6],r[8]].join('|').split('|'))if(word)add(map,'alias:'+word,r);
      }
      cache.set('geneMap',map);
    }
    const map=cache.get('geneMap');
    const candidates=new Set((field==='any'?['hgnc','symbol','ncbi','ensembl','alias']:[field]).flatMap(k=>map.get(k+':'+id)||[]));
    const archived=old.filter(v=>field==='hgnc'?v[0]===id:field==='any'&&[v[0],v[2]].includes(id));
    if(archived.length)return ['Historical symbol or identifier. Review before linking.',...archived.map(r=>r.join(' · '))];
    if(!candidates.size)return extra.filter(r=>field==='ncbi'?r[0]===id:field==='any'&&r.slice(0,2).includes(id)).map(r=>'NCBI Gene · '+r.join(' · '));
    if(candidates.size>1)return ['Ambiguous gene name. No automatic link.',...[...candidates].map(r=>pair(r[0],r[1]))];
    const r=[...candidates][0];
    return [r.slice(0,3).join(' · '),...['Locus group','Type','Location','Aliases','Alternative names','Previous symbols','Previous names','Gene groups','Group IDs','NCBI Gene','Ensembl','RefSeq','UniProt','MANE Select'].map((label,i)=>r[i+3]&&pair(label,r[i+3])),
      ...validity.filter(v=>v[1]===r[0]).map(v=>'ClinGen association · '+[v[2],v[3],v[4],v[6],v[8],v[9]].join(' · ')),
      ...pairs.filter(v=>v[0]===r[1]).map(v=>'CPIC reference · '+v[1]+' · Guideline '+v[2]+' · Level '+v[4])].filter(Boolean);
  }
  async function lookup(type,id){
    id=id.trim();
    if(!id||!library)return [];
    if(type==='NPI')return provider(id);
    if(type==='Device DI')return device(id);
    if(type==='Gene')return gene(id);
    if(type==='UCUM'){
      const xml=new TextDecoder().decode(await inflate(library.ucum));
      const doc=new DOMParser().parseFromString(xml,'application/xml');
      return [...doc.querySelectorAll('unit,base-unit,prefix')].filter(n=>n.getAttribute('Code')===id)
        .map(n=>[id,n.localName,...[...n.querySelectorAll('name,property')].map(v=>v.textContent)].join(' · '));
    }
    if(type==='Terminology'){
      const [mesh,med,abbr,spell,plural]=await section('words');
      const hits=abbr.filter(r=>r[0]===id);
      const same=s=>s.toLowerCase()===id.toLowerCase();
      return [...hits.map(r=>'Possible expansion · '+r[1]),
        ...mesh.filter(r=>r.slice(2).some(same)).map(r=>'MeSH · '+r.join(' · ')),
        ...med.filter(r=>r.slice(1).some(same)).map(r=>'MedlinePlus · '+r.join(' · ')),
        ...[...spell,...plural].filter(r=>r.some(same)).map(r=>'Spelling or form · '+r.join(' · '))];
    }
    if(type==='Anatomy'){
      const anatomy=await section('anatomy');
      const terms=/^UBERON:\d+$/.test(id)?exact(anatomy,id):anatomy.filter(r=>r.some(s=>s.toLowerCase()===id.toLowerCase()));
      return terms.map(r=>r.map(s=>pair(s,exact(anatomy,s.split(' ').at(-1))[0]?.[1])).join(' · '));
    }
    if(type==='ICD-10-PCS'||type==='HCPCS II'){
      const index=type==='ICD-10-PCS'?0:1;
      const [item]=exact((await section('procedures'))[index],id);
      return item?[type+' · '+id,...[item[1]].flat()]:[];
    }
    const [products,[cvx,mvx,groups,brands,vis,ndcs],social,pos]=await section('clinical');
    if(type==='FDA product')return exact(products,id).length?[product(products,id)]:[];
    if(type==='Place of service')return pos.filter(v=>v[0]===id).map(r=>r.join(' · '));
    if(type==='Social category')return social.filter(v=>v.code===id).map(v=>v.display);
    if(type==='MVX')return mvx.filter(r=>r[0]===id).map(r=>r.join(' · '));
    if(type==='Vaccine NDC'){
      const matches=[...new Set(ndcs.filter(v=>/^\d{5}-\d{4}-\d{2}$/.test(id)&&[v[0],v[1]].includes(id)).map(r=>r[2]))];
      return matches.length===1?lookup('CVX',matches[0]):matches.length?['Multiple CVX candidates. Check the product.']:[];
    }
    if(type==='CVX')return [...cvx.filter(r=>r[0]===id).map(r=>r.join(' · ')),
      ...groups.filter(r=>r[1]===id).map(r=>'Group · '+r[3]),
      ...brands.filter(r=>r[2]===id).map(r=>'Listed product · '+pair(r[0],r[4])),
      ...vis.filter(r=>r[0]===id).map(r=>'VIS · '+r.slice(3).join(' · '))];
    return [];
  }
  const systems=new Map([
    ['http://hl7.org/fhir/sid/cvx','CVX'],['http://hl7.org/fhir/sid/mvx','MVX'],
    ['http://hl7.org/fhir/sid/ndc','Vaccine NDC'],['http://www.cms.gov/Medicare/Coding/ICD10','ICD-10-PCS'],
    ['http://www.cms.gov/Medicare/Coding/HCPCSReleaseCodeSets','HCPCS II'],
    ['https://www.cms.gov/Medicare/Coding/place-of-service-codes/Place_of_Service_Code_Set','Place of service'],
    ['http://hl7.org/fhir/us/sdoh-clinicalcare/CodeSystem/SDOHCC-CodeSystemTemporaryCodes','Social category'],
    ['http://purl.obolibrary.org/obo/uberon.owl','Anatomy']
  ]);
  const classes=new Map(Object.entries({AMB:'Ambulatory',EMER:'Emergency',FLD:'Field',HH:'Home health',IMP:'Inpatient',
    ACUTE:'Acute inpatient',NONAC:'Non-acute inpatient',OBSENC:'Observation',PRENC:'Pre-admission',SS:'Short stay',VR:'Virtual'}));
  function parse(body){
    const fields=JSON.parse(body);
    if(!Array.isArray(fields)||fields.length>512||fields.some(v=>!Array.isArray(v)||v.length!==2||
      v.some(s=>typeof s!=='string'||s.length>4000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s))))throw Error('Check the saved clinical details.');
    return fields;
  }
  function requests(fields,kind){
    const map=new Map(),want=[];
    for(const [k,v] of fields)map.set(k,map.has(k)?null:v);
    for(const [key,id] of fields){
      if(key.endsWith('.code')){
        const system=map.get(key.slice(0,-4)+'system');
        if(system==='http://terminology.hl7.org/CodeSystem/v3-ActCode'&&classes.has(id))want.push(['Encounter class',id]);
        const type=systems.get(system);
        if(type==='Anatomy'&&!/^UBERON:\d+$/.test(id))continue;
        if(type&&(!(type==='Vaccine NDC'||type==='CVX')||kind.startsWith('Immunization')))want.push([type,id]);
      }
      if(/^provider\[\d+\]\.npi$/.test(key)&&/^\d{10}$/.test(id)&&map.get(key)===id)want.push(['NPI',id]);
      if(key.endsWith('.deviceIdentifier')){
        const issuer=map.get(key.slice(0,-16)+'issuer');
        if(issuer!==null&&map.get(key)===id)want.push(['Device DI',id,issuer||'']);
      }
      if(key==='manufacturer.MVX')want.push(['MVX',id]);
    }
    return want;
  }
  function geneRequest(d,m){
    if(!d.molecular||d.conflict||d.identifier!=='48018-6')return;
    const [sys,id,extra]=(m.answerCode||'').split('|');
    if(extra!==undefined)return;
    if(sys==='http://www.genenames.org/geneId'&&/^HGNC:\d+$/.test(id))return ['Gene',id,'hgnc'];
    if(sys==='http://www.ncbi.nlm.nih.gov/gene'&&/^\d+$/.test(id))return ['Gene',id,'ncbi'];
  }
  // Requested keys depend on this private revision. They must not outlive it.
  const prepared=new WeakMap();
  async function prepare(book,data){
    const info={checked:0,unavailable:0};
    if(!library||!book?.facts)return info;
    try{
      if(book.facts.some(r=>r[1]==='Medication'))await Enrich.rxNames();
      const pending=new Map(),refs=new Map();
      const queue=request=>pending.set(JSON.stringify(request),request);
      for(const f of book.facts)if(f[1]==='Extended')for(const request of requests(parse(f[5]),f[2]))queue(request);
      if(data)for(const row of data.rows){
        const m=Ledger.meta(data,row);
        if(!m.answerCode)continue;
        const request=geneRequest(Dimensions.coding(row,m),m);
        if(request)queue(request);
      }
      info.checked=pending.size;
      // Codes sorted within a vocabulary reuse adjacent packed NPI and device blocks.
      const ordered=[...pending].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
      const procedures=['ICD-10-PCS','HCPCS II'];
      for(const [column,type] of procedures.entries()){
        const wanted=new Map();
        for(const [key,[kind,id]] of ordered)if(kind===type)wanted.set(id,key);
        if(!wanted.size)continue;
        try{
          const rows=(await section('procedures'))[column];
          for(const [id,parts] of rows){
            const key=wanted.get(id);
            if(key)refs.set(key,[type+' · '+id,...[parts].flat()]);
          }
          for(const key of wanted.values())if(!refs.has(key))refs.set(key,[]);
        }catch{info.unavailable+=wanted.size;}
      }
      let done=0;
      for(const [key,request] of ordered){
        if(procedures.includes(request[0]))continue;
        try{refs.set(key,await resolve(request));}catch{info.unavailable++;}
        if(++done%100===0)await new Promise(finish=>setTimeout(finish,0));
      }
      prepared.set(book.facts,{refs,taxonomySize:taxonomy.size});
    }catch{info.unavailable++;}
    return info;
  }
  function ready(book){
    const value=prepared.get(book.facts);
    return value?.taxonomySize===taxonomy.size?value.refs:new Map();
  }
  // A resource may contain many component facts, but each reference targets
  // the parent only once. Never pick one of several active revisions.
  function connect(rows){
    const nodes=new Map(),heads=new Map();
    if(!rows.some(row=>row.fields.some(([k])=>k.startsWith('link.'))))return;
    for(const row of rows){
      if(!row.path)continue;
      const id=JSON.stringify([...row.scope,row.path]);
      if(!heads.has(row.event))heads.set(row.event,row);
      else{
        const head=heads.get(row.event);
        if(!head.components)head.components=[head.record];
        head.components.push(row.record);
      }
      if(!nodes.has(id))nodes.set(id,row);
      else if(nodes.get(id)?.event!==row.event)nodes.set(id,null);
    }
    for(const row of heads.values())for(const [name,path] of row.fields){
      const role=/^link\.(result|hasMember|derivedFrom|encounter|device|report)\[\d+\]$/.exec(name)?.[1];
      if(!role)continue;
      const target=nodes.get(JSON.stringify([...row.scope,path]));
      const peer=target&&target.event!==row.event?target:null;
      row.links.push({role,path,target:peer});
      if(peer)peer.links.push({role:'Referenced by '+role,path:row.path,target:row});
    }
    for(const row of rows)if(row.path)row.links=heads.get(row.event).links;
  }
  // A row belongs to exactly one source event. Gene attributes are shared only
  // within a single Observation, never by date, name, or a neighboring record.
  function relate(rows){
    const panels=new Map();
    for(const row of rows)if(row.domain==='Molecular genetics')add(panels,row.event,row);
    for(const items of panels.values()){
      const genes=items.flatMap(v=>v.lookups.filter(x=>x[0]==='Gene'));
      const labels=[...new Set(genes.map(v=>v[1]))];
      for(const row of items){
        if(labels.length===1){
          row.gene=labels[0];
          if(!row.lookups.some(v=>v[0]==='Gene'))row.lookups.push(genes[0]);
        }else if(labels.length>1)row.extra.push('Multiple genes in this observation. No single gene assigned.');
        row.facet=({
          '48018-6':'Gene studied','53037-8':'Clinical significance','48004-6':'DNA change',
          '48005-3':'Protein change','48002-0':'Genomic source class','48013-7':'Reference sequence',
          '48019-4':'Change type','48001-2':'Chromosomal location','81258-6':'Allele fraction',
          '69548-6':'Variant assessment','81252-9':'Discrete variant'
        })[row.code]||'Molecular finding';
      }
    }
    return rows;
  }
  function tables(rows){
    const groups=new Map();
    for(const r of rows){
      const key=r.domain==='Molecular genetics'?
        (r.facet==='Clinical significance'?'Reported interpretations':'Molecular findings'):
        r.domain==='DiagnosticReport'?'Reports':r.record.test?
        (r.representation==='Quantity'||r.representation==='Integer'?'Measurements':
          r.representation==='String'?'Text results':r.representation==='Reason absent'||r.representation==='Missing'?'Absent results':'Categorical results'):r.domain;
      add(groups,key,r);
    }
    return groups;
  }
  function materialize(data,book,rules){
    const facts=new Map(book.facts.map(r=>[r[0],r])),out=[];
    function push(record,key,domain,name,representation,answer,lookups,extra=[]){
      const fact=facts.get('x'+key);
      const fields=fact?.[1]==='Extended'?parse(fact[5]):[];
      const [issuer,patient]=JSON.parse(key);
      const source=issuer||record.source;
      const meta=record.test?Ledger.meta(data,record):{};
      const event=record.test&&!meta.locator?record:key;
      const code=record.test?Dimensions.coding(record,meta).identifier:'';
      const origin=facts.get(key);
      const participants=origin?.[6]||[];
      for(const participant of participants)extra.push(participant.filter(Boolean).join(' · '));
      const path=issuer&&patient?(record.test?meta.locator?.split('/component/')[0]:record.source):'';
      const identity=record.test?JSON.stringify([meta.system||Dimensions.coding(record,meta).codingSystem,code,meta.codeVersion||'']):
        JSON.stringify([origin?.[3]||'',origin?.[4]||'',fields.find(p=>p[0].endsWith('.version'))?.[1]||'']);
      if(origin?.[1]==='Medication'){
        const rx=Enrich.medication(origin[3],origin[4],origin[2]);
        if(rx)extra.push(...rx.lines);
      }
      if(origin?.[1]==='Condition'){
        const dx=Enrich.condition(Enrich.conceptKey(origin[1],origin[3],origin[4]));
        if(dx.title)extra.push(dx.title,...dx.lines);
        if(origin[7])extra.push(origin[7].filter(Boolean).join(' · '));
      }
      const requested=[...lookups,...requests(fields,fact?.[2]||'')];
      out.push({record,event,code:code||origin?.[4]||'',identity,gene:'',facet:'',domain,name,representation,answer,source,date:record.date||'',fields,extra,
        path,scope:[issuer,patient],links:[],participants,lookups:[...new Map(requested.map(r=>[JSON.stringify(r),r])).values()]});
    }
    for(const n of data.notes){
      if(n.review||n.kind==='Withdrawal'||!n.revision)continue;
      const key=Enrich.noteKey(data,n),extended=facts.get('x'+key),f=facts.get(key);
      if(!extended&&!f)continue;
      const domain=extended?.[2]==='Observation'?'Observation panel':extended?.[2]||f?.[1]||n.kind;
      push(n,key,domain,n.topic||n.source,n.kind,n.status||'',[],[n.source,f?.[3],f?.[4]].filter(Boolean));
    }
    for(const r of data.rows){
      const m=Ledger.meta(data,r),d=Dimensions.describe(r,m,rules);
      const domain=d.conflict?'Needs review':d.molecular?'Molecular genetics':m.categoryCode==='social-history'?'Social history':
        d.domain||d.expected&&'Laboratory'||'Other observation';
      const value=m.qualitative||m.absent||(m.representation==='Integer'?r.value:[r.value,r.unit].filter(Boolean).join(' '));
      const kind=m.absent?'Reason absent':m.representation||(m.qualitative?'Qualitative':r.value?'Quantity':'Missing');
      const gene=geneRequest(d,m),req=gene?[gene]:[];
      const navigation=d.group&&d.group!=='Other'?[d.group,d.specialty,...d.secondary,d.system,d.subgroup,d.basis]:[];
      push(r,Enrich.resultKey(data,r),domain,r.test,kind,value,req,[r.panel,r.code,m.translations,m.answerVersion&&'Answer version '+m.answerVersion,m.codeVersion&&'Code version '+m.codeVersion,
        ...navigation,d.issue,d.ref?.name,m.method,m.bodySite,r.specimen,m.locator,m.visitId,m.issued].filter(Boolean));
    }
    relate(out);
    connect(out);
    const refs=ready(book);
    for(const row of out)if(row.lookups.length)row.matches=row.lookups.flatMap(req=>refs.get(JSON.stringify(req))||[]);
    return out;
  }
  async function resolve([type,id,field]){
    if(type==='Encounter class')return [classes.get(id)];
    if(type==='Gene')return gene(id,field);
    if(type==='Device DI'){
      const issuer=new Map([['http://hl7.org/fhir/NamingSystem/gs1-di','GS1'],['http://hl7.org/fhir/NamingSystem/hibcc-di','HIBCC'],
        ['http://hl7.org/fhir/NamingSystem/iccbba-di','ICCBBA']]).get(field);
      if(field&&!issuer)return ['Check the unrecognized identifier issuer.'];
      return device(id,issuer);
    }
    return lookup(type,id);
  }
  function panel(x,book){
    const {el,line,div,field,input,button,select,join,pager}=x;
    if(!library)return line('Extended reference dictionaries are available in the offline viewer.');
    const area=div('stack'),result=div('stack'),data=x.data;
    const page=el('details',{},el('summary',{},'Clinical findings and offline dictionaries'),area);
    const notice='Reference matches are for navigation. An association does not establish a diagnosis, treatment, dose or device safety. Check dates and the original report.';
    function init(){
      if(!page.open||area.childElementCount)return;
      const types=['Gene','Terminology','NPI','CVX','MVX','Vaccine NDC','Device DI','FDA product','ICD-10-PCS','HCPCS II','Place of service','Anatomy','UCUM','Social category'];
      const choice=select('Reference',types,'Gene'),term=input('search',{maxlength:160,placeholder:'Exact code, symbol or term'});
      let ticket=0;
      async function find(){
        const request=++ticket;
        result.replaceChildren(line('Checking offline…'));
        try{
          const hits=await lookup(choice.value,term.value);
          if(request!==ticket||!area.isConnected||x.data!==data)return;
          result.replaceChildren(line(hits.length?hits.length+' reference lines. Check competing meanings.':'No exact match in this edition. Keep the original.'),
            ...hits.slice(0,120).map(t=>line(t)),hits.length>120?line('Showing the first 120 lines.'):'');
        }catch{if(area.isConnected&&request===ticket)result.replaceChildren(line('Cannot read this reference in this browser.'));}
      }
      const taxonomyFile=input('file',{accept:'.csv'}),status=line('');
      taxonomyFile.addEventListener('change',async()=>{
        try{
          const n=await loadTaxonomy(taxonomyFile.files[0]);
          refs.clear();for(const row of records)row.matches=[];draw();
          status.textContent=n+' specialty labels available for this session. Reopen a finding or repeat the lookup.';
        }catch(e){status.textContent=e.message;}
        taxonomyFile.value='';
      });
      const records=materialize(data,book,x.state?.rules),byType=tables(records);
      const typesOfResult=select('Record type',['All',...byType.keys()],'All',()=>draw());
      const facets=select('Molecular attribute',['All',...new Set(records.map(v=>v.facet).filter(Boolean))],'All',()=>draw());
      const medications=new Set(book.facts.filter(r=>r[1]==='Medication'&&r[3]==='http://www.nlm.nih.gov/research/umls/rxnorm').map(r=>'RxNorm:'+r[4]));
      const indexed=div('stack');
      const load=button('Search reference names too',async()=>{
        load.disabled=true;
        try{
          const pending=new Map();
          for(const row of records)for(const request of row.lookups){
            const key=JSON.stringify(request);
            if(!pending.has(key))pending.set(key,request);
          }
          let count=0;
          for(const [key,request] of pending){
            if(!area.isConnected||x.data!==data)return;
            if(!refs.has(key))refs.set(key,resolve(request));
            await refs.get(key);
            if(++count%100===0){
              indexed.replaceChildren(line('Checked '+count+' of '+pending.size+' codes.'));
              await new Promise(done=>setTimeout(done,0));
            }
          }
          for(const row of records)row.matches=(await Promise.all(row.lookups.map(request=>refs.get(JSON.stringify(request))))).flat();
          if(!area.isConnected||x.data!==data)return;
          indexed.replaceChildren(line('Reference search enabled for '+count+' distinct lookups. Associations are separate from reported findings.'));
          draw();
        }catch{indexed.replaceChildren(line('Some reference names could not be indexed.'));load.disabled=false;}
      },'small');
      const search=input('search',{maxlength:160,placeholder:'Term, code, source or result'});
      const list=div('stack'),domains=['All',...new Set(records.map(r=>r.domain).sort())];
      const filter=select('Domain',domains,'All',()=>draw());
      const sort=select('Sort',['Newest','Oldest','Name','Source','Result type','Result','Gene','Code','Molecular attribute'],'Newest',()=>draw());
      const refs=new Map(ready(book));
      function card(row){
        const details=div('stack',line(join([row.source,...row.extra])),...row.fields.map(([key,v])=>line(pair(key,v))),
          button('Open source entry',()=>row.record.test?x.detail(row.record):x.noteDetail(row.record),'small'));
        if(row.links.length){
          const linked=div('stack');
          function show(p){
            const nav=pager(p,row.links.length,10,show);
            linked.replaceChildren(...row.links.slice(p*10,p*10+10).map(({role,path,target})=>{
              if(!target)return line(join([role,path,'No unique active record in this source.']));
              if(!target.components)return button(join([role,target.name,path]),()=>target.record.test?x.detail(target.record):x.noteDetail(target.record),'small');
              const children=div('stack'),group=el('details',{},el('summary',{},join([role,path,target.components.length+' components'])),children);
              function reveal(part){
                const pages=pager(part,target.components.length,10,reveal);
                children.replaceChildren(...target.components.slice(part*10,part*10+10).map(r=>button(r.test,()=>x.detail(r),'small')));
                if(pages)children.append(pages);
              }
              group.addEventListener('toggle',()=>{if(group.open)reveal(0);});
              return group;
            }));
            if(nav)linked.append(nav);
          }
          show(0);
          details.append(el('strong',{},'Related records · '+row.links.length),linked);
        }
        const panel=el('details',{},el('summary',{},join([row.date||'Undated',row.domain,row.facet,row.name,row.representation,row.answer])),details);
        panel.addEventListener('toggle',async()=>{
          if(!panel.open||panel.dataset.loaded)return;
          panel.dataset.loaded='yes';
          try{
            for(const req of row.lookups){
              const key=JSON.stringify(req);
              if(!refs.has(key))refs.set(key,resolve(req));
              const lines=await refs.get(key);
              if(!panel.isConnected||x.data!==data)return;
              if(req[0]==='Gene'){
                const overlap=lines.filter(s=>s.startsWith('CPIC reference')&&medications.has(s.split(' · ')[1]));
                if(overlap.length)details.append(line('A medication identifier also occurs in this record. Check its dates, status and the report. A match cannot establish a drug response.','notice'),
                  ...overlap.map(t=>line(t)));
              }
              details.append(el('strong',{},pair(req[0],req[1])),...(lines.length?lines:['No exact reference match.']).map(t=>line(t)));
            }
          }catch{details.append(line('Reference unavailable. Check the original.'));}
        });
        return panel;
      }
      function draw(){
        const q=search.value.trim().toLowerCase();
        const pool=typesOfResult.value==='All'?records:byType.get(typesOfResult.value);
        const rows=pool.filter(r=>(facets.value==='All'||facets.value===r.facet)&&(filter.value==='All'||filter.value===r.domain)&&(!q||
          [r.name,r.source,r.answer,r.domain,r.facet,r.gene,...(r.matches||[]),...r.extra,...r.fields.flat(),...r.lookups.flat()].some(t=>String(t).toLowerCase().includes(q))));
        const key=({Gene:'gene',Code:'code','Molecular attribute':'facet',Name:'name',Source:'source','Result type':'representation',Result:'answer'})[sort.value]||'date';
        rows.sort((a,b)=>(sort.value==='Newest'?-1:1)*a[key].localeCompare(b[key]));
        function render(p){
          const nav=pager(p,rows.length,15,render);
          list.replaceChildren(line(rows.length+(rows.length===1?' matching entry':' matching entries')),...rows.slice(p*15,p*15+15).map(card));
          if(nav)list.append(nav);
        }
        render(0);
      }
      if(refs.size)indexed.replaceChildren(line('Automatic reference search · '+refs.size+' distinct lookups. Associations are separate from reported findings.'));
      search.addEventListener('change',draw);
      area.append(line(notice,'notice'),field('Domain',filter),field('Record type',typesOfResult),facets.options.length>1&&field('Molecular attribute',facets),field('Sort',sort),field('Find in imported findings',search),button('Filter findings',()=>draw(),'small'),load,indexed,list,
        el('h3',{},'Look up a reference offline'),field('Dictionary',choice),field('Exact identifier or term',term),button('Look up',find,'small'),result,
        line('Codes and abbreviations can have several meanings. No search changes your record. Use a hyphenated 11-digit vaccine NDC.'),
        el('details',{},el('summary',{},'Optional specialty names'),
          line('Provider records include the reported taxonomy codes. If authorized, load the original NUCC 26.1 CSV for local labels. These labels last until you close the file.'),
          field('Public NUCC taxonomy CSV',taxonomyFile),status),
        line('MeSH and SPECIALIST 2027 · MedlinePlus English topics · Selected names only. NLM references can change and may be incomplete.'),
        line('2026 snapshots · NPPES, AccessGUDID, FDA, CDC, CMS, AHRQ, NLM, HGNC, ClinGen (accessed December 19), CPIC and HL7 Gravity. Uberon human view, adapted under CC BY 3.0. UCUM © Regenstrief Institute, Inc. License and disclaimer of warranties at https://ucum.org/license. See third-party notices.'));
      draw();
    }
    page.addEventListener('toggle',init);
    return page;
  }
  const social=code=>library&&Object.hasOwn(library.social,code)?library.social[code]:'';
  return Object.freeze({clearLookups:()=>blocks.clear(),panel,lookup,prepare,materialize,tables,resolve,npiCheck,parse,social});
})();
