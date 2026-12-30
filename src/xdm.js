// SPDX-License-Identifier: 0BSD
// Offline CDA discovery and selected IHE ITI-32 metadata checks. No XML
// content is inserted into the viewer DOM. Paths are in-memory keys only.
const Xdm=(()=>{
  'use strict';
  const MAX=32*1024*1024, CDA='urn:hl7-org:v3', RIM='urn:oasis:names:tc:ebxml-regrep:xsd:rim:3.0';
  const invalid='Use a complete UTF-8 XML export without declarations for document types, entities or active content.';
  const complexity='XML exceeds the supported size or complexity limits.';
  const badPath='An unsafe or ambiguous export path prevented import. Keep the original folder structure.';
  const badMeta='Check XDM metadata and its referenced files. This selection could not be verified.';
  const badOwner='The patient identifiers in the document and metadata conflict. Verify the original export.';
  const check=(pass,message=invalid)=>{if(!pass)throw Error(message);};
  const children=(node,name,ns=RIM)=>Array.from(node.children).filter(x=>x.localName===name&&x.namespaceURI===ns);
  const attr=(node,key)=>(node.getAttribute(key)||'').trim();
  function decode(bytes){
    check(bytes.byteLength>0&&bytes.byteLength<=MAX,complexity);
    try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
    catch{throw Error(invalid);}
  }
  // Bound work before allocating the native XML tree. Leave well-formedness
  // and namespace validation to the XML parser. Discard stylesheet hints.
  function parse(xml){
    if(typeof xml!=='string')xml=decode(xml);
    check(xml.length>0&&xml.length<=MAX,complexity);
    if(xml.charCodeAt(0)===0xfeff)xml=xml.slice(1);
    check(!xml.includes('\0'));
    let i=0,depth=0,nodes=0,cut=0,markup=0;
    const fragments=[];
    if(/^<\?xml\s/.test(xml)){
      const end=xml.indexOf('?>');
      check(end>0&&end<=512);
      const decl=xml.slice(0,end);
      check(!/encoding/i.test(decl)||/\sencoding\s*=\s*(['"])utf-?8\1/i.test(decl));
      i=end+2;
    }
    while((i=xml.indexOf('<',i))>=0){
      check(++markup<=550000,complexity);
      const comment=xml.startsWith('<!--',i),cdata=xml.startsWith('<![CDATA[',i);
      if(comment||cdata){
        const end=xml.indexOf(comment?'-->':']]>',i+(comment?4:9));
        check(end>=0);
        i=end+3;
        continue;
      }
      if(xml.startsWith('<?xml-stylesheet',i)){
        check(nodes===0&&/\s/.test(xml[i+16]));
        const end=xml.indexOf('?>',i+16);
        check(end>=0&&end-i<=4096&&fragments.length<32);
        fragments.push(xml.slice(cut,i));
        i=cut=end+2;
        continue;
      }
      check(xml[i+1]!=='!'&&xml[i+1]!=='?');
      const closing=xml[i+1]==='/';
      if(!closing)check(++depth<=80&&++nodes<=250000,complexity);
      let attrs=0;
      while(++i<xml.length&&xml[i]!=='>'){
        if(xml[i]==='"'||xml[i]==="'"){
          i=xml.indexOf(xml[i],i+1);
          check(i>=0);
        }else if(xml[i]==='=')check(++attrs<=80,complexity);
        else check(xml[i]!=='<');
      }
      check(i<xml.length);
      if(closing||xml[i-1]==='/')check(--depth>=0);
      i++;
    }
    check(depth===0&&nodes>0);
    check(typeof DOMParser!=='undefined','Open this export using a desktop browser with XML support.');
    if(cut)xml=fragments.concat(xml.slice(cut)).join(' ');
    let doc;
    try{doc=new DOMParser().parseFromString(xml,'application/xml');}catch{throw Error(invalid);}
    check(doc.documentElement&&!doc.doctype&&!doc.getElementsByTagNameNS('*','parsererror').length);
    return doc.documentElement;
  }
  function pathKey(value){
    check(typeof value==='string'&&value.length>0&&value.length<=2048&&
      !/[\\:\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value)&&
      value.split('/').every(s=>s&&s!=='.'&&s!=='..'&&s===s.trim()),badPath);
    return value.normalize('NFC').toLowerCase();
  }
  function localPath(base,uri){
    check(uri&&!/[?#]|%(?:2f|5c|25)/i.test(uri),badPath);
    let relative;
    try{relative=decodeURIComponent(uri);}catch{throw Error(badPath);}
    if(relative.startsWith('./'))relative=relative.slice(2);
    return base+pathKey(relative);
  }
  const docPatient='urn:uuid:58a6f841-87b3-4a3e-92fd-a8ffeff98427';
  const setPatient='urn:uuid:6b5aea1a-874d-4603-a4bc-96a0a7b38446';
  const docId='urn:uuid:2e82c1f6-a085-4c72-9da3-8640a32e42ab';
  function slot(node,name){
    const matches=children(node,'Slot').filter(s=>attr(s,'name')===name);
    if(!matches.length)return '';
    const values=children(matches[0],'ValueList').flatMap(x=>children(x,'Value'));
    check(matches.length===1&&values.length===1&&!values[0].children.length,badMeta);
    const value=values[0].textContent.trim();
    check(value&&value.length<=2048,badMeta);
    return value;
  }
  function external(node,id){
    const matches=children(node,'ExternalIdentifier').filter(n=>attr(n,'identificationScheme').toLowerCase()===id);
    if(!matches.length)return '';
    const value=attr(matches[0],'value');
    check(matches.length===1&&value&&value.length<=2048,badMeta);
    return value;
  }
  // A document author need not be the custodian. Use explicit institutions
  // to check a suggestion, never to invent one. Ignore addresses and contacts.
  function indexHints(node,remember){
    const institutions=[],births=[],names=[];
    for(const parent of [node,...children(node,'Classification')]){
      for(const field of children(parent,'Slot')){
        const key=attr(field,'name');
        if(key!=='authorInstitution'&&key!=='sourcePatientInfo')continue;
        const values=children(field,'ValueList').flatMap(v=>children(v,'Value'));
        check(values.length<=128,badMeta);
        for(const v of values){
          check(!v.children.length&&v.textContent.length<=2048,badMeta);
          const s=v.textContent.trim();
          if(key==='authorInstitution'){
            const parts=s.split('^'),hd=(parts[5]||'').split('&');
            const domain=hd[1]&&authorityKey(hd[1]);
            const valid=domain?.type&&domain.type===hd[2]?.toUpperCase();
            institutions.push({name:parts[0],domain:valid?domain.key:'',id:parts[9]||parts[2]||''});
          }else if(s.startsWith('PID-3|')){
            for(const id of s.slice(6).split('~'))remember(patientKey(id));
          }else if(s.startsWith('PID-7|'))births.push(s.slice(6));
          else if(s.startsWith('PID-5|')){
            const [family,given]=s.slice(6).split('^');
            if(family&&given)names.push(given+' '+family);
          }
          check(institutions.length+births.length+names.length<=64,badMeta);
        }
      }
    }
    return {institutions,births,names};
  }
  // Normalize the assigning authority only. Preserve every character of
  // the local identifier, including leading zeroes and letter case.
  function authorityKey(raw){
    const oid=/^(?:urn:oid:)?((?:[01]\.(?:[0-9]|[1-3][0-9])|2\.(?:0|[1-9]\d*))(?:\.(?:0|[1-9]\d*))*)$/i.exec(raw);
    if(oid)return {key:oid[1],type:'ISO'};
    const uuid=/^(?:urn:uuid:)?([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.exec(raw);
    if(uuid)return {key:uuid[1].toLowerCase(),type:'UUID'};
    // Retain exact equality for conflict detection only. Never treat an
    // unrecognized local name or opaque string as a verified authority.
    return {key:raw,type:''};
  }
  function patientKey(raw){
    if(!raw)return null;
    const parts=raw.split('^'),value=parts[0],hd=(parts[3]||'').split('&');
    if(!value||hd.length!==3||!hd[1]||!/^(?:ISO|UUID)$/i.test(hd[2]))return null;
    const authority=authorityKey(hd[1]);
    // Read only CX.1 and the universal ID in CX.4. Ignore optional check
    // digits and the descriptive namespace. Do not interpret escaped or
    // repeated CX values as evidence of a match.
    const usable=authority.type===hd[2].toUpperCase()&&!/[~\\]/.test(raw)&&
      !/[&\u0000-\u001f]/.test(value)&&value===value.trim();
    return {authority:authority.key,value,usable};
  }
  function classify(link,ids){
    if(!link)return 'unlinked';
    const keys=[link.owner,link.source].filter(Boolean);
    if(!keys.length)return 'absent';
    let unknown=!ids.size;
    for(const raw of keys){
      const cx=patientKey(raw);
      if(!cx?.usable){unknown=true;continue;}
      if(ids.has(cx.authority)){
        check(ids.get(cx.authority)===cx.value,badOwner);
        return 'matched';
      }
    }
    return unknown?'unrecognized':'different';
  }
  const labels={
    matched:'XDM patient ID matches the clinical document under the same authority',
    different:'XDM and clinical document use different patient ID authorities. Check the person',
    absent:'XDM entry has no document-level patient ID. Check the person',
    unrecognized:'Patient ID format could not be compared. Check the person',
    unlinked:'Clinical document has no XDM index entry'
  };
  async function digest(bytes,algorithm){
    const hash=await crypto.subtle.digest(algorithm,bytes);
    return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  }
  async function inspect(items,options={}){
    const {current=()=>true}=options;
    const active=()=>check(current(),'Import stopped. No changes made.');
    const documents=[],statuses=[],counts=[],omissions=[],groups=new Map(),tally=new Map();
    const identity={matched:0,absent:0,unrecognized:0,different:0,unlinked:0};
    const add=(label,omit=false)=>{
      if(!tally.has(label)){
        const pair=[label,0];
        tally.set(label,pair);
        counts.push(pair);
        if(omit)omissions.push(label);
      }
      tally.get(label)[1]++;
    };
    // Disagreeing identifiers under the same authority anywhere in a
    // selection are a conflict. Separate authorities never prove identity.
    const identities=new Map(),byId=new Map();
    function remember(pair){
      if(!pair)return;
      const {authority,value}=pair;
      check(!identities.has(authority)||identities.get(authority)===value,badOwner);
      identities.set(authority,value);
    }
    let total=0;
    check(items.length<=5000,complexity);
    for(const item of items){
      active();
      const {path,size,group=''}=item;
      if(!groups.has(group))groups.set(group,new Map());
      const files=groups.get(group),key=pathKey(path);
      check(!files.has(key),badPath);
      const xml=/\.(?:xml|cda)$/.test(key),metadata=/(?:^|\/)metadata\.xml$/.test(key);
      const status={path,group,status:metadata?'Metadata':xml?'XML':'Other file'};
      statuses.push(status);
      if(xml)check(Number.isSafeInteger(size)&&size>0&&size<=MAX&&(total+=size)<=512*1024*1024,complexity);
      else add('Other files outside the CDA reader',true);
      files.set(key,{key,item,status,xml,metadata});
    }
    async function bytesOf(file){
      active();
      const bytes=await file.item.read();
      active();
      check(ArrayBuffer.isView(bytes)&&bytes.byteLength===file.item.size,badMeta);
      return bytes;
    }
    for(const [group,files] of groups){
      const metaIds=new Set();
      let hasIndex=false;
      for(const file of files.values()){
        if(!file.metadata)continue;
        const root=parse(await bytesOf(file));
        const objects=Array.from(root.getElementsByTagNameNS(RIM,'ExtrinsicObject'));
        check(objects.length>0&&objects.length<=5000,badMeta);
        hasIndex=true;
        const base=file.key.slice(0,-'metadata.xml'.length);
        for(const pkg of root.getElementsByTagNameNS(RIM,'RegistryPackage')){
          const id=external(pkg,setPatient);
          if(id)remember(patientKey(id));
        }
        for(const node of objects){
          const key=localPath(base,slot(node,'URI')),target=files.get(key);
          const owner=external(node,docPatient),source=slot(node,'sourcePatientId');
          remember(patientKey(owner));
          remember(patientKey(source));
          const id=external(node,docId);
          if(id){
            check(!metaIds.has(id),badMeta);
            metaIds.add(id);
          }
          if(!target){add('XDM references missing from the selection',true);continue;}
          check(!target.metadata&&!target.link,badMeta);
          const size=slot(node,'size'),hash=slot(node,'hash');
          check(!size||(/^\d+$/.test(size)&&Number(size)===target.item.size),badMeta);
          check(!hash||/^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(hash),badMeta);
          target.link={hash,source,owner,hints:indexHints(node,remember)};
          if(target.xml&&(!size||!hash))add('XDM files lacking a size or checksum',true);
        }
        add('XDM indexes read');
      }
      for(const file of files.values()){
        if(!file.xml||file.metadata)continue;
        const {link,status}=file;
        const readBytes=async()=>{
          const bytes=await bytesOf(file);
          if(link?.hash)check(await digest(bytes,link.hash.length===64?'SHA-256':'SHA-1')===link.hash.toLowerCase(),badMeta);
          return bytes;
        };
        // Preflight can be repeated or cancelled. Only root() commits counts,
        // duplicate detection and status changes. No XML tree is cached.
        documents.push({path:status.path,group,read:async()=>decode(await readBytes()),async peek(){
          const bytes=await readBytes(),fingerprint=await digest(bytes,'SHA-256');
          active();
          const root=parse(bytes);
          if(root.localName==='ClinicalDocument'){
            check(root.namespaceURI===CDA,'Check the namespace of the clinical document.');
            for(const target of children(root,'recordTarget',CDA))
              for(const role of children(target,'patientRole',CDA))
                for(const id of children(role,'id',CDA)){
                  if(attr(id,'nullFlavor'))continue;
                  const domain=authorityKey(attr(id,'root')).key,value=attr(id,'extension');
                  if(domain&&value)check(!identities.has(domain)||identities.get(domain)===value,badOwner);
                }
          }
          return {root,fingerprint,hints:link?.hints};
        },async root(expected){
          const bytes=await readBytes(),fingerprint=await digest(bytes,'SHA-256');
          active();
          check(!expected||fingerprint===expected,'A file changed after the check. Choose the export again.');
          const root=parse(bytes);
          if(root.localName!=='ClinicalDocument'){
            status.status='Other XML';
            add('XML outside the CDA subset',true);
            return null;
          }
          check(root.namespaceURI===CDA,'Check the namespace of the clinical document.');
          const owners=children(root,'recordTarget',CDA).flatMap(n=>children(n,'patientRole',CDA));
          check(owners.length===1,badOwner);
          const ids=new Map();
          for(const n of children(owners[0],'id',CDA)){
            if(attr(n,'nullFlavor'))continue;
            const authority=attr(n,'root'),value=attr(n,'extension');
            if(!authority||!value)continue;
            const {key,type}=authorityKey(authority);
            remember({authority:key,value});
            if(type)ids.set(key,value);
          }
          const docIds=children(root,'id',CDA).filter(x=>!attr(x,'nullFlavor'));
          check(docIds.length===1&&attr(docIds[0],'root'),'Check the clinical document identifier.');
          const id=JSON.stringify([attr(docIds[0],'root'),attr(docIds[0],'extension')]);
          active();
          if(byId.has(id)){
            check(byId.get(id)===fingerprint,'Different documents share an identifier. Review the original export.');
            status.status='Duplicate';
            add('Exact duplicate CDA files');
            return null;
          }
          byId.set(id,fingerprint);
          // Only distinct documents affect the patient-check totals. Even
          // duplicate files have already undergone conflict checks above.
          const outcome=classify(link,ids);
          identity[outcome]++;
          status.identity=outcome;
          if(outcome==='unlinked'&&!hasIndex)add('Clinical documents supplied without an XDM index');
          else add(labels[outcome],outcome!=='matched');
          status.status='CDA';
          add('CDA documents read');
          return root;
        }});
      }
    }
    return {documents,counts,omissions,statuses,identity};
  }
  return Object.freeze({inspect,parse,authorityKey});
})();
