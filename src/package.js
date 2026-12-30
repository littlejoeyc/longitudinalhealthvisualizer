// SPDX-License-Identifier: 0BSD
// Prepare a complete candidate in memory. Only the chart confirmation commits it.
const PackageReview = (() => {
  'use strict';
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

  // Compare only timestamps from the same source field. Whole dates can
  // establish distinct publication days. Times need a known offset. Preserve
  // sub-millisecond precision and never order version tokens or filenames.
  const instant = value => {
    const parts = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?(Z|[+-]\d\d:\d\d)$/.exec(value);
    if (!parts || parts[3] === '-00:00' || !Intake.calendar(value.slice(0,10))) return;
    const time = Date.parse(parts[1]+parts[3]);
    if (Number.isFinite(time)) return [time,(parts[2] || '').padEnd(9,'0')];
  };
  function order(a,b) {
    if (!a || !b) return 0;
    if (a.length === 10 && b.length === 10 && Intake.calendar(a) && Intake.calendar(b))
      return a === b ? 0 : a > b ? 1 : -1;
    const left = instant(a), right = instant(b);
    if (!left || !right) return 0;
    for (const i of [0,1]) if (left[i] !== right[i]) return left[i] > right[i] ? 1 : -1;
    return 0;
  }

  const correction = (row,meta)=>row.status==='corrected' || ['amended','corrected'].includes(meta.sourceStatus);
  const evidence = ({document,locator,revision,updated,issued,sourceStatus,...fields}) => fields;
  const matches = (row,meta,other,source) =>
    same(row,other) && same(evidence(meta),evidence(source)) &&
    (!meta.sourceStatus || !source.sourceStatus || meta.sourceStatus===source.sourceStatus);

  // One correction must supersede *every* competing version, whichever
  // file arrived first. In particular an issue-only repeat cannot lend a
  // date to an update-only result or inherit that result's ordering.
  function dominates(row,meta,versions) {
    if (!correction(row,meta) || !versions?.length) return false;
    return versions.every(({row:old,meta:prior})=>{
      if (prior.visitId!==meta.visitId || prior.lab!==meta.lab || prior.bodySite!==meta.bodySite ||
          old.panel!==row.panel || old.test!==row.test || old.specimen!==row.specimen ||
          old.code!==row.code || old.source!==row.source) return false;
      if (meta.revision && meta.revision===prior.revision) {
        // An older viewer may omit new fields from the very same version.
        // Accept enrichment only when all supplied evidence agrees.
        return matches(row,meta,old,prior) &&
          (!prior.updated || meta.updated===prior.updated) && (!prior.issued || meta.issued===prior.issued);
      }
      const revised=order(meta.updated,prior.updated), published=order(meta.issued,prior.issued);
      return (meta.updated && prior.updated ? revised : published)>0 && published>=0;
    });
  }
  // Opposite update and issue orders are contradictory even when the
  // repeated readings agree. Check the complete group, including evidence
  // that arrived while the saved result had only one of the two clocks.
  function crossed(versions) {
    for (const dayOnly of [true,false]) {
      const dated=versions.filter(m=>m.updated && m.issued &&
        (dayOnly ? m.issued.length===10 : m.issued.length>10 && instant(m.issued)));
      dated.sort((a,b)=>order(a.updated,b.updated) || order(a.issued,b.issued));
      if (dated.some((m,i)=>i && order(m.issued,dated[i-1].issued)<0)) return true;
    }
    return false;
  }
  function resolves(row,meta,versions) {
    return dominates(row,meta,versions);
  }
  const medication = n=>Ledger.sourceMedication(n);
  function classify(e,history) {
    const {kind,type,row,prior,meta,priorMeta} = e;
    if (e.panelHold) return 'held';
    if (e.disputed && kind==='conflict' && !e.panelBlocked && !e.blockedBy && resolves(row,meta,e.disputed)) return 'updated';
    if (e.disputed && !e.blockedBy) return 'held';
    if (type === 'note' && kind === 'stale' && prior?.status === 'unresolved' && medication(prior)) return 'held';
    if (kind === 'duplicate') return 'unchanged';
    if (kind === 'stale') return 'older';
    if (type === 'note') {
      if (row.kind === 'Withdrawal' && ['entered-in-error','cancelled'].includes(row.status)) return 'withdrawn';
      const report = n=>n?.kind==='Report' && /^(DiagnosticReport|DocumentReference)\/[A-Za-z0-9.-]+$/.test(n.source) &&
        ['entered-in-error','cancelled'].includes(n.status);
      if (report(prior)) return 'older';
      if (report(row) && (!prior || prior.source===row.source)) return 'withdrawn';
      const medicine = /^Medication(?:Request|Statement|Administration)\/[a-zA-Z0-9.-]+$/;
      if (medicine.test(prior?.source) && prior.status === 'entered-in-error') return 'older';
      if (medicine.test(row.source) && row.status === 'entered-in-error' &&
          (!prior || prior.source === row.source)) return 'withdrawn';
    }
    if (kind === 'new') return 'added';
    if (type === 'note') {
      const changed = order(row.updated, prior.updated);
      const content=({updated,sourceVersion,...fields})=>fields;
      // A version can reappear after an intervening export, including an
      // older one imported out of order. A timestamp cannot settle two
      // incompatible accounts bearing that same source version.
      const reused = old=>row.sourceVersion && old.sourceVersion===row.sourceVersion &&
        !same(content(row),content(old));
      if (prior.status==='unresolved' || reused(prior) ||
          (medication(prior) && history?.some(item=>reused(item.note)))) return 'held';
      if (changed < 0) return 'older';
      if (same(content(row),content(prior)) && same(meta,priorMeta) &&
          !(row.sourceVersion && prior.sourceVersion && row.sourceVersion!==prior.sourceVersion)) {
        return changed>0 || (!prior.updated && row.updated) || (!prior.sourceVersion && row.sourceVersion)
          ? 'updated' : 'unchanged';
      }
      if (changed > 0 && row.revision !== prior.revision && row.kind === prior.kind &&
          row.source === prior.source && row.visitId === prior.visitId && !row.review && !prior.review)
        return 'updated';
      return 'held';
    }
    const revised = order(meta.updated, priorMeta.updated);
    const published = order(meta.issued, priorMeta.issued);
    const direction = meta.updated && priorMeta.updated ? revised : published;
    const unchanged = matches(row,meta,prior,priorMeta);
    const archived = history || [];
    if (!unchanged || archived.some(old=>!matches(row,meta,old.row,old.meta)) ||
        crossed([meta,priorMeta,...archived.map(item=>item.meta)])) {
      if (!unchanged && (e.localLink || e.changedLink)) return 'held';
      // Apply the same proof to the saved and incoming candidates. A
      // previously held item is handled above, with the same proof over
      // its archived versions. Never break ties by arrival order.
      const incoming=dominates(row,meta,[...archived,{row:prior,meta:priorMeta}]);
      const saved=dominates(prior,priorMeta,[...archived,{row,meta}]);
      if (incoming !== saved) return incoming ? 'updated' : 'older';
      if (incoming && unchanged) return 'unchanged';
      return 'held';
    }
    // Only a single clinical reading is present. Keep additional ordering
    // evidence for a future change, even for identical measurements.
    if (direction < 0) return 'older';
    // Retain the more complete copy of the same revision. An issue time
    // cannot establish recency across revisions with different update clocks.
    const addsIssue = meta.issued && !priorMeta.issued && meta.revision &&
      meta.revision===priorMeta.revision && meta.updated===priorMeta.updated;
    if (direction > 0 || addsIssue || (meta.updated && !priorMeta.updated) ||
        (meta.sourceStatus && !priorMeta.sourceStatus)) return 'updated';
    return 'unchanged';
  }

  function decision(e,outcome) {
    if (outcome === 'held') {
      if (e.type === 'result') return 'hold';
      return medication(e.prior) ? 'hold-medication' : 'keep';
    }
    if (outcome === 'updated' && e.disputed) return 'resolve';
    if (outcome === 'updated' && e.localLink) return 'replace-linked';
    if (outcome === 'updated' || outcome === 'withdrawn') return 'replace';
    // A withdrawal remains authoritative even when its matching evidence
    // arrives later. Never restore that evidence to the current chart.
    if (e.lateReading && outcome==='older') return 'archive-withdrawn';
    if (e.kind !== 'conflict') return 'keep';
    if (e.type === 'result') {
      // Preserve distinct versions even when the measurement matches
      // and the source dates do not establish which export came first.
      if (outcome === 'older' || e.meta.updated !== e.priorMeta.updated ||
          e.meta.revision !== e.priorMeta.revision ||
          e.meta.issued !== e.priorMeta.issued) return 'archive';
    } else if (outcome === 'older' && medication(e.prior) && e.prior.source === e.row.source &&
        e.prior.status !== 'entered-in-error' && !e.prior.review && !e.row.review) return 'archive-medication';
    else if (outcome==='older' && e.row.source===e.prior.source && e.row.kind===e.prior.kind &&
        !e.prior.review && !e.row.review) return 'archive-earlier';
    return 'keep';
  }

  // Put one export from every provider in the first pass, establishing the
  // final chart roster once. Repeated exports go through the very same rules
  // as later additions. The order of selection never establishes recency.
  function batches(packages) {
    const rounds = [], seen = new Map();
    for (const item of packages) {
      if (item?.format !== 'lhv-intake-1') throw Error('Choose a FHIR R4 export or a prepared record package.');
      const n = seen.get(item.issuer) || 0;
      seen.set(item.issuer,n+1);
      (rounds[n] ||= []).push(item);
    }
    return rounds;
  }

  function statementUpgrades(packages) {
    const upgrades=new Map(), seen=new Set();
    if(typeof CdaNotes==='undefined'||!CdaNotes.earlierStatement)return upgrades;
    for(const pkg of packages)for(const n of Array.isArray(pkg?.notes)?pkg.notes:[]){
      if(n?.kind!=='Medication statement'||typeof n.source!=='string'||!n.source.startsWith('CDA/Medication/'))continue;
      const pair=CdaNotes.earlierStatement(n);
      if(seen.has(n.source))upgrades.delete(n.source);
      else if(pair&&pair.after===n.revision)upgrades.set(n.source,pair);
      seen.add(n.source);
    }
    return upgrades;
  }
  function statementUpgrade(e,upgrades) {
    const {row,prior}=e;
    if(e.type!=='note'||e.kind!=='conflict'||!prior||e.disputed||e.blockedBy||e.panelHold||
       row.kind!=='Medication statement'||prior.status==='unresolved'||prior.review||row.review)return false;
    const pair=upgrades.get(row.source);
    return pair&&pair.before===prior.revision&&pair.after===row.revision&&same(e.meta,e.priorMeta)&&
      [...new Set([...Object.keys(row),...Object.keys(prior)])].every(k=>k==='revision'||same(row[k],prior[k]));
  }

  async function prepare(original, packages) {
    if (!packages.length) throw Error('Choose one or more record files.');
    let next = original;
    const stats = {files:packages.length,added:0,updated:0,unchanged:0,older:0,held:0,withdrawn:0,
      removed:0,heldNotes:0,warnings:0,heldIds:[],labels:0};
    const audit = [], warnings = new Set(), panels = new Set(), heldMedications = new Set();
    const upgrades=statementUpgrades(packages);
    for (const round of batches(packages)) {
      const item = round[0];
      const direct = round.length === 1 && (item.origins || item.practice || Ledger.practiceAlias(item.patient) ||
        (!next.ledger && !next.patient) || (next.ledger?.issuer === item.issuer && !next.ledger.origins));
      const {data,pkg} = direct ? {data:next,pkg:item} : await Combine.prepare(next,round);
      const plan = Ledger.preview(data,pkg);
      const choices = [];
      for (const message of pkg.warnings) warnings.add(message);
      for (const e of plan.entries) {
        if (e.type==='result' && typeof Dimensions!=='undefined' && Dimensions.coding(e.row,e.meta).conflict)
          warnings.add('Check conflicting test labels, codes or interpretation flags against the original report. Affected readings are excluded from calculations.');
        if (e.type==='note' && e.row.kind==='Withdrawal' && e.row.source?.startsWith('ORU/') &&
            !e.withdrawn?.length && !e.retireIds?.length && !e.prior)
          warnings.add('An ORU withdrawal had no exact prior match. Check for changed identifiers or earlier copies with the issuer before relying on this chart.');
        const upgraded=statementUpgrade(e,upgrades);
        const outcome = upgraded ? 'updated' : classify(e,plan.history(e));
        if(upgraded)warnings.add('A medication statement gained source details. Its earlier fields are unchanged. See History for the previous version.');
        stats[outcome]++;
        audit.push({entry:e,outcome});
        if (outcome === 'withdrawn') stats.removed += e.withdrawn?.length || 0;
        if (outcome === 'older' && e.panelBlocked && !e.disputed && !e.blockedBy)
          warnings.add('A changed panel is already on hold. Additional readings from this panel were skipped. Keep the original report.');
        if (outcome === 'held') {
          if (e.type === 'result') {
            stats.heldIds.push(e.meta.id);
            if (e.extraHeld?.length) stats.heldIds.push(...e.extraHeld.map(item=>item.meta.id));
            if (e.panelHold) panels.add(e.meta.id);
          } else if (medication(e.prior)) heldMedications.add(e.row.id);
          else {
            stats.heldNotes++;
            warnings.add('A conflicting clinical entry was skipped. The earlier entry remains visible and may be out of date. Check the original records.');
          }
        }
        choices.push(decision(e,outcome));
      }
      next = Ledger.apply(data,pkg,choices);
    }
    // Later files can resolve or withdraw a dispute during this same
    // review. Count each result still on hold once in the final summary.
    const pending = new Set(next.ledger.held);
    const unresolved = next.notes.filter(n=>n.status==='unresolved' && heldMedications.has(n.id));
    if (unresolved.length) {
      stats.heldNotes += unresolved.length;
      warnings.add('Conflicting medication evidence was set aside. Open History to see the original versions.');
    }
    stats.heldIds = [...new Set(stats.heldIds)].filter(id=>pending.has(id));
    stats.held = stats.heldIds.length + stats.heldNotes;
    if (stats.heldIds.some(id=>panels.has(id)))
      warnings.add('A panel changed which tests it contains. Its results were set aside together.');
    if (stats.heldIds.length)
      warnings.add('Conflicting results were set aside. Check the original reports before using those measurements.');
    // A temporary hold in an earlier file can remove a saved focus key.
    // Keep it only if that exact series survives the complete review.
    if (original.focus && next.focus && next.focus.keys.length < original.focus.keys.length) {
      const current = new Set(next.rows.map(row=>Ledger.series(next,row)));
      const keys = original.focus.keys.filter(key=>current.has(key));
      if (keys.length > next.focus.keys.length) next = Vault.record({...next,focus:{...original.focus,keys}});
    }
    // A warning can be the only change in an otherwise repeated export.
    if ([...warnings].some(w => !next.ledger.warnings.includes(w))) {
      const all = [...new Set([...next.ledger.warnings,...warnings])];
      next = Vault.record({...next,ledger:{...next.ledger,warnings:all}});
    }
    for (const item of audit) {
      const e = item.entry;
      item.origin = Ledger.origin(next,e.type === 'result' ? e.meta.id : e.row.id);
    }
    stats.warnings = warnings.size;
    return {next,stats,audit,warnings:[...warnings]};
  }

  async function decode(raw, options) {
    // Only use the package parser for package material. FHIR needs its own
    // decimal-preserving decoder, including when the JSON is deeply nested.
    if (/^\s*\{\s*"resourceType"\s*:/.test(raw)) return Fhir.parse(raw,options);
    let doc;
    try { doc = Ledger.parse(raw); }
    catch (err) {
      if (!raw.includes('resourceType')) throw err;
      return Fhir.parse(raw,options);
    }
    if (doc && Object.hasOwn(doc,'_evidence')) throw Error('Choose an original health record export.');
    return doc?.resourceType ? Fhir.parse(raw,options) : doc;
  }

  async function stage(x, files) {
    const wrappers = [], packages = [], evidence=[];
    for (const doc of Array.isArray(files) ? files : [files]) {
      if (doc?.format === 'lhv-agent-1') {
        await Agent.verify(doc);
        wrappers.push(doc);
        packages.push(doc.package);
      } else if(doc?._evidence){
        const {_evidence,...original}=doc;
        evidence.push(_evidence);packages.push(original);
        if (_evidence.format==='CDA' && _evidence.rounds) {
          for (const version of _evidence.rounds) {
            if (version.issuer!==original.issuer || version.patient!==original.patient)
              throw Error('Conflicting document identities. Check the source export.');
            packages.push(version);
          }
        }
      } else packages.push(doc);
    }
    const plan = await prepare(x.data,packages);
    const cda=evidence[0]?.format==='CDA';
    if (cda) {
      const doc=evidence[0];
      plan.stats.files=doc.documents;
      // The batch may be internally consistent yet disagree with a saved
      // clinical note. Keep both versions in the encrypted review.
      if(doc.review && typeof Cda!=='undefined'){
        const collisions=[];
        for(const {entry:e,outcome} of plan.audit){
          if(outcome!=='held'||e.type!=='note'||!e.prior||medication(e.prior))continue;
          collisions.push(Cda.conflictLines('Earlier dashboard and incoming entry',e.row.id,
            [{n:e.prior,encounter:e.priorMeta},{n:e.row,encounter:e.meta}]));
        }
        if(collisions.length)evidence[0]={...doc,review:{...doc.review,
          conflicts:doc.review.conflicts.concat(collisions)}};
      }
    }
    if (x.current && !x.current()) return;
    if (x.enrich) plan.next = await x.enrich(plan.next,wrappers);
    if (x.current && !x.current()) return;
    // The receipt can retain broad counts. Keep file names in this dialog only.
    plan.omissions = (x.omissions || []).slice();
    if(x.report)plan.report=await x.report(plan,evidence);
    plan.stats.labels = plan.next.agentLabels?.length || 0;
    plan.fileMap = new Map();
    if (x.current && !x.current()) return;
    packages.forEach((pkg,i)=>{
      if (cda && i>0) return;
      for (const source of pkg.origins?.sources || [pkg]) {
        if (!plan.fileMap.has(source.issuer)) plan.fileMap.set(source.issuer,[]);
        plan.fileMap.get(source.issuer).push(i+1);
      }
    });
    const {next} = plan;
    const current = x.data.patient || x.data.rows[0]?.patient;
    plan.migration = current && current !== next.patient ? current : '';
    x.checkAlias(next.patient,Ledger.practice(next),!!plan.migration);
    x.validateSize(next);
    return () => confirm(x,plan);
  }

  // Never extract paths, open nested archives or trust MIME types. Even
  // excluded entries must pass the archive checks. All lengths are bounded
  // before expansion, then rechecked while reading the actual output.
  const MiB = 1024*1024, maxFiles = 5000, maxBatch = 2048*MiB, maxJson = 512*MiB;
  const crcTable = Uint32Array.from({length:256},(_,n)=>{
    for (let i=0;i<8;i++) n = (n>>>1) ^ ((n&1) ? 0xedb88320 : 0);
    return n;
  });
  const checkZip = (ok,message) => {
    if (!ok) throw Error(message || 'Incomplete or unsupported ZIP. Choose original files from a trusted export instead.');
  };
  async function zipEntries(file,current,remaining,modeName="strict") {
    const view = async (start,len)=>{
      checkZip(start>=0 && len>=0 && start+len<=file.size);
      return new DataView(await file.slice(start,start+len).arrayBuffer());
    };
    const u16 = (d,i)=>d.getUint16(i,true), u32 = (d,i)=>d.getUint32(i,true);
    const tailLength=Math.min(file.size,65557), tail=await view(file.size-tailLength,tailLength);
    let end=-1;
    for (let i=tailLength-22;i>=0;i--) {
      if (u32(tail,i)===0x06054b50 && i+22+u16(tail,i+20)===tailLength) {
        checkZip(end===-1);
        end=i;
      }
    }
    checkZip(end>=0 && !u32(tail,end+4));
    const count=u16(tail,end+10), length=u32(tail,end+12), offset=u32(tail,end+16);
    checkZip(count && count===u16(tail,end+8) && count<=maxFiles && length<=16*MiB &&
      offset+length===file.size-tailLength+end);
    const directory=await view(offset,length), entries=[], names=new Set();
    let pos=0, expanded=0;
    for (let n=0;n<count;n++) {
      checkZip(pos+46<=length && u32(directory,pos)===0x02014b50 && !u16(directory,pos+34));
      const flags=u16(directory,pos+8), method=u16(directory,pos+10), crc=u32(directory,pos+16),
        compressed=u32(directory,pos+20), size=u32(directory,pos+24), span=u16(directory,pos+28),
        start=u32(directory,pos+42), mode=(u32(directory,pos+38)>>>28);
      const next=pos+46+span+u16(directory,pos+30)+u16(directory,pos+32);
      checkZip(next<=length && span>0 && span<=1024 && start+30+compressed<=offset);
      checkZip((method===0 || method===8) && !(flags & ~0x080e) && (method || compressed===size),
        'Use an unencrypted ZIP containing stored or deflated files, or choose the original files individually.');
      const bytes=new Uint8Array(directory.buffer,pos+46,span);
      checkZip((flags & 0x800) || bytes.every(b=>b<128));
      const name=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
      const folder=name.endsWith('/');
      const path=(folder ? name.slice(0,-1) : name).normalize('NFC').toLowerCase();
      checkZip(!names.has(path) && !/[\\:\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(path) &&
        path.split('/').every(s=>s && s!=='.' && s!=='..') && (!mode || mode===(folder?4:8)));
      names.add(path);
      if (folder) checkZip(!size && !crc && compressed===(method===8 ? 2 : 0));
      else {
        if (modeName==='inventory') {
          checkZip(!path.endsWith('.zip'),'Nested ZIP files are unsupported. Choose original exports separately.');
          checkZip(size || !path.endsWith('.json'),'The archive contains empty JSON. Request a fresh export.');
        }
        checkZip(modeName!=='strict' || (path.endsWith('.json') && size>0),
          'This ZIP includes an empty or non-JSON file. Use only JSON exports here. For XDM ZIP, use “Choose ZIP or XML files”. No files were imported.');
        expanded+=size;
        checkZip(size<=maxJson && expanded<=remaining,
          'Expanded files exceed the 512 MiB JSON or 2 GiB selection limit. Request smaller exports.');
      }
      entries.push({name,folder,start,size,crc,method,flags,compressed,bytes});
      pos=next;
    }
    checkZip(pos===length && expanded>0);
    const files=[];
    entries.sort((a,b)=>a.start-b.start);
    let expected=0;
    for (const {name,folder,start,size,crc,method,flags,compressed,bytes} of entries) {
      if (!current()) return [];
      checkZip(start===expected);
      const local=await view(start,30+bytes.length);
      checkZip(u32(local,0)===0x04034b50 && u16(local,6)===flags && u16(local,8)===method &&
        u16(local,26)===bytes.length && bytes.every((b,i)=>local.getUint8(i+30)===b));
      const begin=start+30+bytes.length+u16(local,28);
      expected=begin+compressed;
      checkZip(expected<=offset);
      const matches=(d,i)=>u32(d,i)===crc && u32(d,i+4)===compressed && u32(d,i+8)===size;
      if (flags&8) {
        const descriptor=await view(expected,16);
        const skip=u32(descriptor,0)===0x08074b50 ? 4 : 0;
        checkZip(matches(descriptor,skip));
        expected+=12+skip;
      } else checkZip(matches(local,14));
      if (folder && method===8) checkZip(u16(await view(begin,2),0)===3);
      if (!folder) files.push({name:(file.name || 'Archive')+' → '+name,path:name,size,crc,method,
        member:file.slice(begin,begin+compressed)});
    }
    checkZip(expected===offset);
    return files;
  }

  async function terminology(file,current) {
    if(file.size>256*MiB)throw Error('Use a vocabulary file under 256 MiB.');
    if(!/\.zip$/i.test(file.name))return readJson(file,current);
    const files=await zipEntries(file,current,2048*MiB,'vocabulary');
    const matches=files.filter(f=>/(?: → |\/)(RXNCONSO\.RRF|icd10cm_codes_\d{4}\.txt)$/i.test(f.name));
    if(matches.length!==1||matches[0].size>160*MiB)throw Error('Choose one RXNCONSO.RRF or ICD-10-CM codes file. Extract the archive first if needed.');
    return readJson(matches[0],current);
  }

  async function expandFiles(files,current,modeName='strict') {
    if (files.length>maxFiles) throw Error('Choose up to 5,000 files per selection.');
    if (files.reduce((n,f)=>n+f.size,0)>maxBatch) throw Error('Choose up to 2 GiB per selection.');
    const output=[];
    let total=0;
    for (const f of files) {
      if (!current()) return [];
      const zip=/\.zip$/i.test(f.name||'') || (await f.slice(0,4).text()).startsWith('PK\x03\x04');
      let expanded;
      try { expanded=zip ? await zipEntries(f,current,maxBatch-total,modeName) : [f]; }
      catch (err) { throw Error('File '+(files.indexOf(f)+1)+' · '+err.message); }
      for (const item of expanded) {
        total+=item.size;
        if (output.length>=maxFiles || total>maxBatch || item.size>maxJson)
          throw Error('Choose up to 5,000 files, 512 MiB per JSON and 2 GiB together after expansion.');
        if (item.member) item.archive = files.indexOf(f);
        output.push(item);
      }
    }
    return output;
  }

  // This inventory classifies filenames for routing only. Every JSON member
  // still has to pass the complete reader and the same source checks.
  function skippedType(name) {
    if (/\.(?:xml|cda)$/i.test(name)) return 'XML excluded here · use “Choose ZIP or XML files” to check clinical documents';
    if (/\.(?:oru|hl7)$/i.test(name)) return 'HL7 messages · check the offline ORU kit';
    if (/\.(?:tsv|tab)$/i.test(name)) return 'Tabular data · possible EHI tables';
    if (/\.csv$/i.test(name)) return 'CSV · choose a supported results table separately';
    if (/\.(?:pdf|png|jpe?g|gif|tiff?|heic|webp)$/i.test(name)) return 'PDF or image';
    if (/\.(?:html?|xsl|css)$/i.test(name)) return 'Web document or stylesheet';
    return 'Other non-JSON file';
  }

  async function inventory(files,current) {
    return jsonInventory(await expandFiles(files,current,'inventory'),current);
  }

  async function jsonInventory(entries,current) {
    const selected=[], skipped=[], counts=new Map();
    if (!current()) return;
    for (const item of entries) {
      if (!current()) return;
      if (!item.member || /\.json$/i.test(item.name)) selected.push(item);
      else {
        // Bound actual decompression and verify length and CRC even for
        // binary members. Never decode, render or retain excluded bodies.
        await readMember(item,current,false);
        if (!current()) return;
        const reason=skippedType(item.name);
        counts.set(reason,(counts.get(reason)||0)+1);
        skipped.push({name:item.name,reason});
      }
    }
    return {selected,skipped,omissions:Array.from(counts,([reason,n])=>reason+' · '+n)};
  }

  const readJson=(f,current)=>readMember(f,current,true);
  async function readMember(f,current,asText) {
    const blob=f.member || f;
    const decoder=new TextDecoder('utf-8',{fatal:true});
    const parts=[];
    const binary=asText==='bytes' ? new Uint8Array(f.size) : null;
    let bytes=0, crc=0xffffffff, lastYield=Date.now();
    const append=chunk=>{
      bytes+=chunk.length;
      checkZip(bytes<=f.size,'More bytes than expected. Request a fresh export.');
      if (f.member) for (let i=0;i<chunk.length;i++) crc=(crc>>>8)^crcTable[(crc^chunk[i])&255];
      if (binary) binary.set(chunk,bytes-chunk.length);
      else if (asText) parts.push(decoder.decode(chunk,{stream:true}));
    };
    if (f.method===8 && (typeof DecompressionStream==='undefined' || !blob.stream))
      throw Error('This browser cannot open deflated ZIP files. Choose original files extracted by a trusted tool.');
    try {
      if (f.method===8) {
        const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        try {
          while (current()) {
            const {done,value}=await reader.read();
            if (done) break;
            append(value);
            if (Date.now()-lastYield>40) {await new Promise(done=>setTimeout(done,0));lastYield=Date.now();}
          }
        } finally { await reader.cancel().catch(()=>{}); }
      } else {
        for (let i=0;current() && i<blob.size;i+=MiB)
          append(new Uint8Array(await blob.slice(i,i+MiB).arrayBuffer()));
      }
      if (asText && !binary) parts.push(decoder.decode());
    } catch {
      if (!asText || binary) throw Error('Could not verify an archive member. Request a fresh export.');
      throw Error('Unable to read complete UTF-8 JSON. Check for a damaged archive or file, or choose the original JSON separately.');
    }
    if (!current()) return '';
    checkZip(bytes===f.size && (!f.member || ((crc^0xffffffff)>>>0)===f.crc),
      'File length or ZIP checksum failed. Request a fresh export.');
    return binary || parts.join('');
  }

  // Folder paths are labels only. They are never navigated, fetched or
  // extracted. Keep archive namespaces separate even when paths coincide.
  async function documentItems(entries,current,progress) {
    const items=[], names=new Set();
    let total=0;
    for (const [index,f] of entries.entries()) {
      if (!current()) return;
      const path=f.member ? f.path : f.webkitRelativePath || f.name;
      if (!path || path.length>1024 || /[\\:\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(path) ||
          path.split('/').some(p=>!p || p==='.' || p==='..'))
        throw Error('Unsafe document path. Choose a fresh export.');
      const group=f.member ? 'archive-'+f.archive : f.webkitRelativePath ? 'folder-'+path.split('/')[0] : 'loose';
      const key=JSON.stringify([group,path.normalize('NFC').toLowerCase()]);
      if (names.has(key)) throw Error('Two files have the same path. Check the originals and try again.');
      names.add(key);
      const xml=/\.(?:xml|cda)$/i.test(path);
      if (xml && (!f.size || f.size>32*MiB || (total+=f.size)>512*MiB))
        throw Error('Choose nonempty XML files up to 32 MiB each and 512 MiB of XML in total.');
      if (!xml && f.member) {
        progress(index+1,entries.length);
        await readMember(f,current,false);
        if (!current()) return;
      }
      items.push({path,group,size:f.size,read:async()=>{
        if (!xml || !current()) throw Error('Document unavailable.');
        const bytes=await readMember(f,current,'bytes');
        if (!current()) throw Error('Document review cancelled.');
        return bytes;
      }});
    }
    if (!total) throw Error('No XML files found. Choose a MyChart clinical document export or use EHR files for JSON.');
    return items;
  }

  function inputForm(x) {
    const {el,div,line,input,form,field} = x;
    const decodeFile = (raw,options)=>{
      options={...options,enrich:true};
      if (x.profile) options={...options,profile:x.profile};
      return raw.length>MiB && x.backgroundDecode ? x.backgroundDecode(raw,options) : decode(raw,options);
    };
    const practice = Ledger.labeled(x.data);
    const file = input('file',{multiple:true,required:true,'aria-describedby':'intake-help'});
    const cdaEnabled = !practice && typeof Xdm!=='undefined' && typeof Cda!=='undefined';
    const cdaFiles = cdaEnabled && input('file',{multiple:true,accept:'.xml,.cda,.zip','data-cda-files':true,
      hidden:true,'aria-label':'ZIP or XML files'});
    const folder = cdaEnabled && input('file',{multiple:true,webkitdirectory:true,hidden:true,
      'aria-label':'MyChart folder'});
    const system = input('text',{maxlength:256,autocapitalize:'off',list:'known-systems'});
    const known = x.data.ledger?.origins?.sources || (x.data.ledger ? [x.data.ledger] : []);
    const systemField = field('Issuing system for a single file',system);
    const sourceFile = el('strong',{class:'intake-source-file',hidden:true});
    const singleHint = 'Verify this file’s issuing system with the provider. The label applies only to this file. Reuse the exact label for updates. Leave out names, passwords and sign-in links. If unsure, stop here.';
    const issuerHint = el('p',{class:'muted'},singleHint);
    const source = div('stack intake-source',
      sourceFile,
      issuerHint,
      systemField,
      el('datalist',{id:'known-systems'},known.filter(s=>!/^cda-org-/i.test(s.issuer)).map(s=>el('option',{value:s.issuer}))));
    source.hidden = true;
    const guidance = div('stack',
        line('Choose FHIR R4 JSON exports or prepared JSON packages, loose or in a ZIP. Review any excluded non-JSON files before continuing. Use up to 5,000 files, 512 MiB each and 2 GiB together before and after expansion. Large histories can exceed available memory or saved-record limits. Start with smaller batches when needed.'),
        line('A single results CSV from Export for re-import or the CSV template can be up to 256 MiB. Import it separately.'),
        line('For supported clinical XML or XDM choose the MyChart controls. For ORU files, a trusted assistant running entirely on this device can prepare a JSON package with the offline kit. Keep private files out of hosted chats and online converters.'),
        line('For PDFs, images or spreadsheets, ask the provider for a FHIR R4 JSON export. To copy one result from a report, open Advanced options and choose Manual.'));
    const options = el('details',{},el('summary',{},'File types and source details'),source,guidance);
    const status = el('p',{class:'muted',role:'status',hidden:true});
    const selectionInfo = el('p',{class:'muted',hidden:true});
    const otherFiles = div('stack',
      field(x.guide ? 'Choose your files' : practice ? 'Matching fictional package (.json)' : 'EHR files',file),
      el('p',{id:'intake-help',class:'muted'},x.guide ? 'Drop your files here or use the button above. You can replace your selection before import.' : practice ? 'Choose a package for this practice case only.'
        : 'Choose or drop FHIR JSON files, prepared packages or a ZIP here. You can also choose one results CSV.'));
    // Native pickers still run directly inside the user's click, including in Safari.
    const picker = div('intake-picker stack',cdaEnabled ? [
      div('intake-choices',
        el('button',{type:'button',class:'btn primary',onclick:()=>folder.click()},'Choose MyChart folder'),
        el('button',{type:'button',class:'btn',onclick:()=>cdaFiles.click()},'Choose ZIP or XML files')),
      line('Select only the folder you downloaded for one person from one hospital. Your browser may say “Upload”. This viewer reads the files on your device.'),
      el('details',{class:'intake-other'},el('summary',{},'Other files · FHIR, JSON or CSV'),otherFiles,
        line('For mixed ZIPs, this option checks JSON. The MyChart buttons check clinical XML. Review exclusions before adding records.')),
      folder,cdaFiles
    ] : otherFiles,selectionInfo);
    let dropped = null, documentPicker = null, selection = 0;
    const fileName = f=>(f.name || '').replace(/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'');
    // A short prefix is enough to explain common unsupported downloads. File
    // names and MIME types never supply identity or bypass the full readers.
    async function fileType(f) {
      if (f.member) return 'json';
      const header = await f.slice(0,4096).text().catch(()=>null);
      if (header === null) throw Error('Cannot read this download. Choose a local copy and try again.');
      const prefix = header.trimStart();
      const name = f.name || '';
      if (/^\{\s*"format"\s*:\s*"lhv-[12]"/.test(prefix) || /^<(?:!doctype\s+html|html\b)/i.test(prefix))
        throw Error('Use “Open a saved dashboard” to reopen an HTML dashboard or .lhv file. Other HTML files cannot be imported.');
      if (!prefix || prefix.startsWith('{') || prefix.startsWith('[')) return 'json';
      if (/^%PDF-/.test(prefix) || /\.(?:pdf|png|jpe?g|gif|tiff?|heic|webp|xlsx?|ods)$/i.test(name))
        throw Error('PDFs, images and spreadsheets need a structured export. Ask for FHIR R4 JSON, or use Advanced options → Manual for one result.');
      if (/^PK[\x03\x05\x07]/.test(prefix) || /\.zip$/i.test(name))
        return 'zip';
      if (/\.(?:tsv|tab)$/i.test(name) || prefix.split(/[\r\n]/,1)[0].includes('\t'))
        throw Error('Tabular exports such as Epic EHI Tables are unsupported. Ask for FHIR R4 JSON.');
      if (/^(?:<|MSH\|)/.test(prefix) || /\.(?:xml|hl7|oru)$/i.test(name))
        throw Error('Use “Choose ZIP or XML files” for supported clinical documents. For ORU messages, prepare a JSON package with the offline kit.');
      if (prefix.split(/[\r\n]/,1)[0].includes(',') || /\.csv$/i.test(name)) {
        Insights.checkCsvHeader(prefix);
        return 'csv';
      }
      if (/\.lhv$/i.test(name)) throw Error('Use “Open a saved dashboard” to reopen a saved .lhv.');
      throw Error('Choose a FHIR R4 JSON export, prepared JSON package or results CSV. Keep the original file private.');
    }
    // Inspect only short prefixes before invoking the existing full readers.
    // Never silently discard an unsupported file or send data to a converter.
    const guide = x.guide;
    const findings = div('guide-files');
    findings.hidden = true;
    async function checkSelection(selected,current) {
      if (selected.length > maxFiles) throw Error('Choose up to 5,000 files at once.');
      const rows = [];
      let blocked = '';
      for (const [i,f] of selected.entries()) {
        if (!current()) return;
        let advice;
        try {
          const type = await fileType(f);
          if (type === 'csv' && (selected.length !== 1 || f.size > 256*MiB)) {
            advice = 'Choose this CSV separately, up to 256 MiB.';
            blocked ||= advice;
          } else advice = type === 'zip' ? 'ZIP · check JSON files and list other files separately.' : type === 'csv' ? 'Results table · needs a full check.' : 'Possible record file · needs a full check.';
        } catch (err) {
          advice = err.message || 'Cannot read this file. Try a fresh local download.';
          blocked ||= advice;
        }
        rows.push(el('li',{},el('bdi',{},fileName(f)||'File '+(i+1)),line(advice)));
      }
      if (!current()) return;
      findings.replaceChildren(el('strong',{},blocked ? 'Choose a new selection' : 'File check'),
        el('ol',{},rows),line('Use the picker again to replace the entire selection. Nothing has been imported.'));
      findings.hidden = false;
      if (blocked) throw Error(blocked+' See the list above. No files were imported.');
    }
    const automatic = typeof HTMLFormElement.prototype.requestSubmit === 'function';
    // Consent and issuer prompts apply only to the exact checked selection.
    const partial = input('checkbox');
    function showInventory(batch) {
      const {selected,skipped,omissions} = batch;
      const available=selected.length>0 && !practice;
      findings.replaceChildren(el('strong',{},available ? 'Review a partial import' : 'Choose a new selection'),
        line(selected.length+' files to check · '+skipped.length+' excluded. Nothing has been imported.'),
        line('Excluded items may contain important records. Their contents will not appear in search, reports or charts. Keep the original export.'),
        line(omissions.join(' / ')),
        el('details',{},el('summary',{},'Files excluded from this import'),
          el('ol',{},skipped.map(f=>el('li',{},el('bdi',{},fileName(f)),line(f.reason))))));
      if (available) {
        partial.checked = false;
        findings.append(el('details',{},el('summary',{},'Files that still need checking'),
          el('ol',{},selected.map(f=>el('li',{},el('bdi',{},fileName(f)))))),
          x.check('I reviewed the exclusions. Continue checking the remaining files only.',partial));
        submit.hidden = false;
      }
      findings.hidden = false;
      return available;
    }
    function folderEntries(original) {
      // Inspect paths and sizes only. Never open an unrelated file to sniff its type.
      if (original.length>maxFiles || original.reduce((n,f)=>n+f.size,0)>maxBatch)
        throw Error('Choose only the downloaded export, up to 5,000 files and 2 GiB together.');
      const entries=original.slice().sort((a,b)=>{
        const left=a.webkitRelativePath||a.name, right=b.webkitRelativePath||b.name;
        return left<right ? -1 : left>right ? 1 : 0;
      });
      const paths=entries.map(f=>f.webkitRelativePath||f.name);
      const xml=paths.filter(path=>/\.(?:xml|cda)$/i.test(path));
      if (!xml.length) throw Error('No XML documents found. Choose the extracted MyChart folder, or choose “Choose ZIP or XML files” for the original ZIP.');
      const roots=new Set(xml.map(path=>path.match(/^(?:.*?\/)?IHE_XDM\//i)?.[0]).filter(Boolean));
      if (roots.size>1) throw Error('This folder contains several exports. Choose one MyChart download at a time.');
      const root=[...roots][0];
      const broad=paths.some(path=>/^(?:downloads?|documents?|desktop|pictures|home|users|library)\//i.test(path));
      if (!broad && root && xml.every(path=>path.startsWith(root))) return entries;
      // A generic folder may be valid, but cannot grant access to unrelated XML.
      partial.checked=false;
      findings.replaceChildren(el('strong',{},'Is this just one MyChart download?'),
        line('This folder may contain unrelated files. Choose only the export folder if you are unsure. No file contents have been read.','notice'),
        line(xml.length+' XML files · '+(paths.length-xml.length)+' other files'),
        el('details',{class:'intake-files'},el('summary',{},'Check selected paths'),
          el('ol',{},paths.map(path=>el('li',{},el('bdi',{},path))))),
        x.check('I checked the folder. Read the XML files for this one person and provider.',partial));
      findings.hidden=submit.hidden=false;
      pending={original,entries,folderCheck:true};
    }
    function askHospital(original,inventory,identity) {
      source.hidden=false;
      options.open=guidance.hidden=true;
      system.maxLength=160;
      // A name without consistent identifiers is a suggestion only. Do not
      // propose a replacement label if this could be a saved chart update.
      if (!known.length && identity.organization) system.value=identity.organization;
      systemField.firstElementChild.textContent='Which hospital or clinic sent these records?';
      issuerHint.textContent='Check the original export. On an update, use the same label as before. Leave out personal details and sign-in links. If unsure, cancel.';
      findings.replaceChildren(...identity.warnings.map(w=>line(w,'notice')));
      findings.hidden=!identity.warnings.length;
      submit.hidden=false;
      pending={original,inventory,identity,needsIssuer:true};
      // The form releases its temporary disabled state before moving focus.
      return ()=>system.focus();
    }
    async function reviewDocuments(resume,manual,current) {
      const progress=(i,total)=>{if (current()) status.textContent='Reading clinical document '+i+' of '+total+'…';};
      try {
        findings.hidden=true;
        status.textContent='Checking XML documents and metadata…';
        let {inventory,identity}=resume;
        if (!inventory) {
          const items=await documentItems(resume.entries,current,(i,total)=>{
            if (current()) status.textContent='Checking archive entry '+i+' of '+total+'…';
          });
          if (!current()) return;
          inventory=await Xdm.inspect(items,{current});
          if (!current()) return;
          if (!inventory.documents.length) throw Error('No supported clinical documents found. Check the export.');
          status.textContent='Checking the person and hospital across the selected records…';
          identity=await Cda.prepareSource(inventory,x.data,{current,profile:x.profile});
          if (!current()) return;
          if (!identity.issuer) return askHospital(resume.original,inventory,identity);
        }
        const issuer=identity.issuer||manual;
        const pkg=await Cda.convert(inventory,{source:identity,issuer,profile:x.profile,progress,cancelled:()=>!current()});
        if (!current()) return;
        const counts=new Map(inventory.counts);
        const omissions=inventory.omissions.map(label=>counts.has(label) ? label+' · '+counts.get(label) : label);
        status.textContent='Checking clinical records, dates and corrections…';
        const info={identity,issuer,statuses:inventory.statuses||[],omissions};
        const show=await stage({...x,cda:info,current,omissions},pkg);
        if (current()) return show;
      } catch (err) {
        if (!current()) return;
        submit.hidden=false;
        throw Error((err.message || 'Could not process these documents.')+' No changes were made. Choose a new export or check the files again.');
      }
    }
    let pending = null;
    function clearSource() {
      pending = null;
      source.hidden = sourceFile.hidden = true;
      sourceFile.replaceChildren();
      options.open = guidance.hidden = false;
      system.value = '';
      system.maxLength=256;
      issuerHint.textContent=singleHint;
      systemField.firstElementChild.textContent = 'Issuing system for a single file';
      submit.hidden = automatic;
      selectionInfo.hidden = !dropped;
      if (dropped) {
        const label = dropped.length === 1 && fileName(dropped[0]) || x.count(dropped.length,'file');
        selectionInfo.replaceChildren('Dropped · ',el('bdi',{},label));
      } else selectionInfo.replaceChildren();
    }
    const review = form('Check files', async connected => {
      const chosenAt=selection;
      const current=()=>connected() && chosenAt===selection;
      const original = dropped || Array.from((documentPicker || file).files);
      const resume = pending;
      const issuer = resume ? system.value.trim() : '';
      if (resume?.folderCheck && !partial.checked)
        throw Error('Check the folder first or choose a different folder.');
      if (resume?.needsIssuer && !issuer)
        throw Error('Enter the verified hospital or clinic, or cancel if you are unsure.');
      if (resume?.partial && !partial.checked)
        throw Error('Review and confirm the exclusions or choose a new selection.');
      clearSource();
      const clinical = cdaEnabled && (documentPicker || original.some(f=>/\.(?:xml|cda)$/i.test(f.name||'')));
      if (!original.length || (!clinical && original.some(f=>!f.size))) throw Error('Choose nonempty local files.');
      if (resume && (resume.original.length !== original.length || original.some((f,i)=>resume.original[i] !== f)))
        throw Error('The selection changed. Choose the files again to check their sources.');
      let selected, omissions=resume?.omissions || [];
      try {
        status.hidden = false;
        status.textContent = 'Checking file types on this device…';
        if (resume?.needsIssuer || resume?.folderCheck) return await reviewDocuments(resume,issuer,current);
        if (documentPicker && documentPicker===folder) {
          const entries=folderEntries(original);
          if (!entries) return;
          return await reviewDocuments({original,entries},'',current);
        }
        if (!resume && !clinical) await checkSelection(original,current);
        if (!current()) return;
        status.textContent = 'Checking downloads and ZIP contents…';
        if (resume) selected = resume.selected;
        else {
          const entries=await expandFiles(original,current,'inventory');
          if (!current()) return;
          if (clinical || (cdaEnabled && entries.length && entries.every(f=>f.member && !/\.json$/i.test(f.name)) &&
              entries.some(f=>/\.(?:xml|cda)$/i.test(f.name)))) return await reviewDocuments({original,entries},'',current);
          const batch = await jsonInventory(entries,current);
          if (!current() || !batch) return;
          selected = batch.selected;
          omissions = batch.omissions;
          if (batch.skipped.length) {
            if (!showInventory(batch)) throw Error('Choose supported JSON records. No files were imported.');
            pending = {original,selected,omissions,partial:true};
            return;
          }
        }
        findings.hidden = true;
        if (!current()) return;
      } finally {status.hidden = true;}
      const docs = resume?.docs || [];
      const verified = resume?.verified || new Map();
      try {
        status.hidden = false;
        if (resume && !resume.partial) {
          status.textContent = 'Checking the source of file '+(docs.length+1)+'…';
          if (!issuer) throw Error('A verified issuing system is required.');
          // Exact copies must never acquire different identities through
          // manual labels. Never infer a source from a name or another file.
          const fingerprint = String(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(resume.raw))));
          if (!current()) return;
          const prior = verified.get(fingerprint);
          if (prior && prior.issuer !== issuer)
            throw Error('This file is identical to file '+prior.number+' but the issuing systems differ. Check the original exports.');
          docs.push(await decodeFile(resume.raw,{issuer}));
          if (!current()) return;
          verified.set(fingerprint,{issuer,number:docs.length});
        }
        while (docs.length < selected.length) {
          const f = selected[docs.length];
          status.textContent = 'Reading file '+(docs.length+1)+' of '+selected.length+'…';
          const type = await fileType(f);
          if (!current()) return;
          if (type === 'csv' && selected.length !== 1)
            throw Error('Choose a results CSV on its own. Add other files separately.');
          if (type === 'csv') return x.stageFlatFile(f,false);
          const raw = await readJson(f,current);
          if (!current()) return;
          try {
            docs.push(await decodeFile(raw,{}));
          } catch (err) {
            if (!current()) return;
            if (err.message.startsWith('Enter a stable issuing system.')) {
              if (practice) throw Error('Choose a matching fictional package for this practice record.');
              pending = {original,selected,docs,verified,raw,omissions};
              const number = (docs.length+1)+' of '+selected.length;
              systemField.firstElementChild.textContent = selected.length === 1
                ? 'Issuing system for a single file' : 'Issuing system for file '+number;
              const name = fileName(f);
              sourceFile.hidden = !name;
              if (name) sourceFile.replaceChildren('File '+number+' · ',el('bdi',{},name));
              options.open = guidance.hidden = true;
              source.hidden = submit.hidden = false;
              throw Error('The file does not identify its issuing system. Your selection is still here. Enter the verified source above and choose Check files.');
            }
            // Only an isolated Observation without an ID can take the basic
            // route. Re-read the exact text with the strict decimal reader.
            if (!omissions.length && selected.length === 1 && f.size <= 4*1024*1024 &&
                err.message === 'A valid FHIR resource ID is needed.') {
              const doc = Ledger.parse(raw);
              if (doc.resourceType === 'Observation' && !Object.hasOwn(doc,'id'))
                return x.stageFlatFile(raw,true);
            }
            throw err;
          }
          if (!current()) return;
        }
        status.textContent = 'Checking sources, repeats and corrections…';
        const fileNames = selected.map(fileName);
        return await stage({...x,fileNames,omissions},docs);
      } catch (err) {
        if (!current()) return;
        let message = err.message;
        if (guide && !pending && !omissions.length && findings.childElementCount) findings.hidden = false;
        if (resume && !pending) {
          submit.hidden = false;
          message += ' Source entries were cleared. Choose Check files to restart this selection.';
        }
        const which = docs.length < selected.length ? 'File '+(docs.length+1)+' of '+selected.length+' · ' : '';
        if (!pending && which && selected.length > 1 && fileName(selected[docs.length])) {
          selectionInfo.hidden = false;
          selectionInfo.replaceChildren('File '+(docs.length+1)+' · ',el('bdi',{},fileName(selected[docs.length])));
        }
        throw Error(which+message+' No changes were made.');
      } finally { status.hidden = true; }
    },line(practice ? 'Keep personal records separate.' : automatic
      ? 'You’ll review the records here before anything is added.'
      : 'Select records for one person and choose Check files. You’ll confirm the person before importing.'),
    picker,status,findings,!practice && options,
    guide?.portalOpened && div('stack',
      line('No automatic uploads. Keep your originals. Unsaved changes are lost when the viewer closes. Never paste portal passwords or sign-in links here.'),
      el('details',{},el('summary',{},'My file won’t open'),
        line('For a saved dashboard, open the latest verified file separately instead of importing it. For a report you can read, enter a result by hand only if the date, value and units are clear.'),
        div('row', !guide.updating && x.button('Open a saved dashboard',guide.reopen,'small'),
          x.button('Enter a result by hand',()=>x.addData('manual'),'small'),
          x.button('Add a note instead',()=>x.addData('note'),'small'))),
      guide.request()),
    line('After import, save an encrypted dashboard to keep your changes. Check the AutoSave status before closing.'));
    const submit = review.querySelector('button[type=submit]');
    submit.hidden = automatic;
    function chosen() {
      selection++;
      partial.checked=false;
      findings.hidden = true;
      findings.replaceChildren();
      clearSource();
      if (automatic && (dropped || documentPicker || file.files.length)) review.requestSubmit();
    }
    function clearPickers(except) {
      if (!cdaEnabled) return;
      for (const c of [file,cdaFiles,folder]) if (c!==except) c.value='';
      documentPicker=null;
    }
    if (cdaEnabled) for (const c of [cdaFiles,folder]) c.addEventListener('change',()=>{
      clearPickers(c);
      dropped=null;
      documentPicker=c;
      file.required=false;
      chosen();
    });
    file.addEventListener('change',()=>{
      if (dropped || documentPicker) file.required=true;
      clearPickers(file);
      dropped = null;
      chosen();
    });
    picker.addEventListener('dragover',event=>event.preventDefault());
    picker.addEventListener('drop',event=>{
      event.preventDefault();
      if (file.disabled) return;
      const items = event.dataTransfer?.files;
      if (!items?.length) return;
      clearPickers();
      dropped = Array.from(items);
      file.value = '';
      file.required = false;
      chosen();
    });
    return review;
  }

  // Optional and read-only. Bound both the amount displayed and the number
  // of DOM nodes, irrespective of the size of the incoming chart.
  function inspect(x, audit) {
    const {el,div,line,input,field,join,valueOf} = x;
    const search = input('search',{maxlength:256,placeholder:'Source ID, test or date'});
    const results = div('stack');
    const describe = (row,meta) => row.test
      ? join([row.date,row.time,row.test,meta.qualitative || valueOf(row),row.status])
      : join([row.date,row.kind,row.source,row.topic]);
    const content = (entry,term) => {
      const {row,meta,prior,priorMeta,withdrawn} = entry;
      const values = [[row,meta],...(prior ? [[prior,priorMeta]] : []),
        ...(withdrawn || []).map(item=>[item.row,item.meta])];
      return values.some(([r,m])=>join([describe(r,m),r.id,m.id,m.locator,r.source]).toLowerCase().includes(term));
    };
    function draw() {
      const q = search.value.trim().toLowerCase();
      const matches = audit.filter(({entry,outcome,origin}) => q
        ? join([origin.issuer,origin.originalId]).toLowerCase().includes(q) || content(entry,q)
        : ['held','withdrawn','updated'].includes(outcome) || entry.blockedBy);
      results.replaceChildren(line(matches.length+' matches'+(matches.length > 6 ? ' · Showing six. Narrow the search to see others.' : '')),
        ...matches.slice(0,6).map(({entry:e,outcome,origin})=>el('details',{class:'intake-evidence'},
          el('summary',{},join([outcome,describe(e.row,e.meta)])),
          origin.originalId && line(join([origin.issuer,origin.originalId])),
          e.blockedBy && line('This observation was withdrawn. The replay stays out of current results.','notice'),
          e.prior && line('Saved · '+describe(e.prior,e.priorMeta)),
          e.withdrawn?.map(item=>line('Removed · '+describe(item.row,item.meta))),
          el('pre',{},JSON.stringify({incoming:e.row,source:e.meta,saved:e.prior,previousSource:e.priorMeta},null,2)))));
    }
    search.addEventListener('input',draw);
    search.addEventListener('keydown',e=>{if(e.key==='Enter') e.preventDefault();});
    const details = el('details',{},el('summary',{},'Inspect changes and source evidence'),
      div('stack',line('Corrections, withdrawals and conflicts appear here. Search across all entries to trace a source.'),
        field('Find an entry',search),results));
    details.addEventListener('toggle',()=>{if(details.open) draw();});
    return details;
  }

  // Identity suggestions live in this review only. The user explicitly chooses
  // what to keep, and an existing profile (including an alias) always wins.
  function documentReview(x,period,changed) {
    const {el,div,line,input,field,button,count,join}=x;
    const {identity,issuer,statuses,omissions}=x.cda;
    const {organization,name,birthDate,matched,documents}=identity;
    const hospital=organization||(!/^cda-org-/i.test(issuer) && issuer)||'Check the hospital on the original';
    const person=name||'Check the name on the original';
    const item=(label,value)=>el('div',{},el('dt',{},label),el('dd',{},el('bdi',{},value)));
    const nameField=input('text',{maxlength:100});
    const birthField=input('date');
    const edit=changed && !x.profile;
    const offer=edit && (name || birthDate) && button('Use details from these records',()=>{
      if(name) nameField.value=name;
      if(birthDate) birthField.value=birthDate;
      nameField.focus();
    },'small');
    function profile() {
      if (!edit) return;
      const label=nameField.value.trim(),date=birthField.value;
      if (birthField.validity.badInput || (date && (!Intake.calendar(date)||new Date(date)>new Date())))
        throw Error('Check the birth date or leave it blank.');
      if (date && birthDate && date!==birthDate)
        throw Error('The birth dates differ. Check the person on the original before continuing.');
      if (date && !label) throw Error('Enter a name or alias to keep the birth date, or leave both blank.');
      if (!label) return;
      return {name:label,birthDate:date,helping:!!x.helping,aliasOnly:label!==name};
    }
    const view=div('stack intake-person',
      line(changed?'Ready to add':'No changes to add','eyebrow'),
      el('dl',{class:'intake-identity'},
        item('Hospital or clinic',hospital),item('Person in the export',person),
        item('Birth date',birthDate||'Unavailable'),item('Dated entries',period||'Unavailable')),
      line(count(documents,'clinical document')+' read. Check the person and hospital against the originals.'),
      matched && line('Matched one saved source. Its existing label will be kept.'),
      x.profile && line('Current dashboard · '+join([x.profile.name,x.profile.birthDate])+'. Your saved profile will stay the same.'),
      edit && div('stack intake-profile',
        div('row between',el('strong',{},'Dashboard details (optional)'),offer),
        div('guide-dates',field('Name or alias',nameField),field('Birth date',birthField)),
        line('Leave both blank to skip. A different name is saved as an alias.')));
    const files=new Map();
    for (const {path} of statuses) {
      if (/\.(xml|cda)$/i.test(path)) continue;
      const type=/\.pdf$/i.test(path)?'PDF':/\.(png|jpg|jpeg|gif|webp|tiff?|heic|svg|bmp|avif)$/i.test(path)?'image':'other file';
      files.set(type,(files.get(type)||0)+1);
    }
    const gaps=[
      files.size>0 && 'Files left out · '+join([...files].map(([type,n])=>count(n,type)))+'. Keep the originals.',
      ...omissions.filter(label=>!files.size||!label.startsWith('Other files outside the CDA reader'))
    ].filter(Boolean);
    const notices=gaps.length>0 && div('notice',el('strong',{},'Check what was left out'),
      el('ul',{},gaps.map(text=>el('li',{},text))));
    const inventory=el('details',{class:'intake-files'},el('summary',{},'Document inventory'),
      el('ol',{},statuses.map(f=>el('li',{},el('bdi',{},f.path),line(f.status)))));
    return {view,profile,inventory,notices};
  }

  function confirm(x,{next,stats:s,audit,warnings,migration,fileMap,report}) {
    const {el,div,line,button,check,input,form,join,count,modal,dismiss} = x;
    const clinical = (n,adjective='') => n+' '+adjective+'clinical '+(n === 1 ? 'entry' : 'entries');
    const {ledger,patient} = next;
    const charts = ledger.origins?.sources || [{issuer:ledger.issuer,patient}];
    const practice = Ledger.labeled(next);
    const heldResults = s.held-s.heldNotes;
    const clinicalCount = next.notes.filter(n=>n.kind!=='Withdrawal').length;
    const results = audit.filter(a=>a.entry.type==='result');
    const notes = audit.filter(a=>a.entry.type==='note' && a.entry.row.kind!=='Withdrawal');
    const episodes = notes.filter(a=>a.entry.row.source?.startsWith('EpisodeOfCare/')).length;
    const visits = notes.filter(a=>a.entry.meta.id).length;
    const links = results.filter(a=>a.entry.meta.visitId).length;
    const totals = (n,label) => div('intake-total',el('strong',{},String(n)),' '+label);
    const dates = audit.map(item=>item.entry.row.date).filter(Intake.calendar).sort();
    const period = !dates.length ? '' : dates[0] === dates.at(-1) ? dates[0] : dates[0]+' to '+dates.at(-1);
    function chartSource(chart,i) {
      const files = fileMap.get(chart.issuer);
      const label = files ? x.cda ? count(s.files,'clinical document') : 'File '+files.join(', ') : 'Saved chart';
      return div('intake-chart',
        el('strong',{},charts.length > 1 && 'Chart '+(i+1)+' · ',el('bdi',{},chart.patient)),
        el('span',{},el('bdi',{},chart.issuer)),
        (charts.length > 1 || s.files > 1) && line(label));
    }
    const clinicalReview=x.cda && documentReview(x,period,next!==x.data);
    if (x.cda) warnings=[...new Set([...x.cda.identity.warnings,...warnings])];
    const chartList=div('intake-charts',line(join([count(s.files,x.cda?'clinical document':'file'),count(charts.length,'source chart')]),'eyebrow'),
        charts.map(chartSource),
        x.fileNames?.some(Boolean) && el('details',{class:'intake-files'},el('summary',{},'Selected file names'),
          el('ol',{},x.fileNames.map(name=>el('li',{},el('bdi',{},name || 'Unnamed file'))))),
        x.data.patient && !migration && line('Open record · '+x.data.patient),
        migration && line('The open record '+migration+' will use the alias '+patient+'. Original source references stay separate.','notice'));
    const summary = div('stack intake-summary',
      clinicalReview && clinicalReview.view,
      clinicalReview && clinicalReview.notices,
      !x.cda && x.omissions?.length>0 && line('Partial import. Excluded files · '+x.omissions.join(' / '),'notice'),
      report && report.preview,
      !x.cda && x.profile && line('Dashboard · '+join([x.profile.name,x.profile.birthDate])+' — Check the person on each original. Files may omit names or birth dates.','notice'),
      x.guide && !x.cda && x.guide.header(4),
      x.guide && !x.cda && div('guide-directions stack',
        el('h3',{},'What I found'),
        line(join([count(results.length,'result'),clinical(notes.length),s.withdrawn && count(s.withdrawn,'withdrawal'),period && 'Dated entries · '+period])),
        line('After import · '+count(next.rows.length,'current result')+' and '+clinical(clinicalCount)+'.'),
        line(s.withdrawn ? 'Check which results are being withdrawn. Verify the updated record against the source before relying on it.' : !results.length ? 'No measurements found in this selection. Check whether you need a separate test results download.'
          : !notes.length ? 'No clinical entries found in this selection. Visits and notes may need another download.'
          : 'Check dates and a familiar result against the original. Counts alone cannot establish that your record is complete.'),
        line(next===x.data ? 'No clinical changes. Choose Save export dates to record a new request window, or Done to leave the saved record unchanged.' : 'After importing, check the save status. If AutoSave is off, save and verify a new copy.')),
      practice && line('Fictional practice · Keep personal information out of this record.','notice'),
      !x.cda && !practice && next !== x.data && line('Check each chart against its original. If you’re unsure who it belongs to, cancel and keep the records separate.'),
      x.cda && migration && line('This adds a separate source chart. Original identifiers are retained. Confirm it belongs to the same person.','notice'),
      !x.cda && chartList,
      x.cda && el('h3',{},'Changes to this dashboard'),
      div('intake-totals',totals(s.added,'new'),totals(s.updated,'updated'),totals(s.unchanged,'unchanged'),totals(s.held,'held')),
      x.cda && line('After import · '+count(next.rows.length,'current result')+' and '+clinical(clinicalCount)+'. Check a familiar result, its unit and date against the original.'),
      s.older > 0 && line(count(s.older,'older or blocked version')+' kept out of current views.'),
      s.withdrawn > 0 && line(count(s.withdrawn,'withdrawal')+' from the source. '+(s.removed ? count(s.removed,'result')+' removed from current views. ' : '')+'Earlier versions stay in History.','notice'),
      heldResults > 0 && line('Conflicting values for '+count(heldResults,'result')+' will stay out of trends and summaries. Source versions go to History. Ask the source for clarification.','notice'),
      s.heldNotes > 0 && line(clinical(s.heldNotes,'changed ')+
        ' set aside. Conflicting medication versions go to History. Other saved entries may be outdated. See source notices.','notice'),
      warnings.length > 0 && el('details',{class:'intake-warnings',open:!!(x.guide||x.cda)},
        el('summary',{},'Source notices and possible omissions · '+warnings.length),
        el('ul',{},warnings.map(w=>el('li',{},w)))),
      clinicalReview && clinicalReview.inventory,
      x.cda && el('details',{},el('summary',{},'Source chart identifiers'),chartList),
      el('details',{},el('summary',{},'What is in these files?'),
        line(join([count(results.length,'result'),clinical(notes.length),
          count(visits,'visit')+' with details',count(links,'visit link'),episodes && 'Episodes of care · '+episodes])),
        period && line('Dated entries · '+period),
        s.labels > 0 && line('Agent labels · '+s.labels+' checked across the resulting record against the local catalog. These help you find tests. Source values stay unchanged.'),
        line(x.cda ? 'The document count excludes exact copies. These totals combine repeated entries with matching identifiers and content. See Review imported information for counts by category. Keep the original files.' :
          'Counts include repeats across exports. Earlier versions of updated results stay in History. Attachments and unsupported fields may be absent. Keep the original files.')),
      inspect(x,audit));
    const confirm = input('checkbox',{required:true});
    const firstSetup=!x.data.ledger && !x.data.patient && !x.data.rows.length && !x.data.notes.length;
    const fields = practice || (firstSetup && (x.cda || !x.guide?.portalOpened)) || typeof Onboarding==='undefined' || !Onboarding.exportFields ? []
      : [...fileMap.keys()].map(issuer=>Onboarding.exportFields(x,issuer));
    function withRanges(requireDate) {
      const ranges=fields.map(field=>field.read()).filter(Boolean);
      if (!ranges.length && requireDate) throw Error('Enter an export end date for at least one source.');
      if (!ranges.length) return next;
      const record=Vault.record({...next,exports:[...(x.data.exports||[]),...ranges]});
      x.validateSize({...record,...(report?.book?{enrichment:report.book}:{}),
        ...(x.profile?{profile:x.profile}:{})});
      return record;
    }
    const datesOnly = () => modal('Save export dates',form('Save export dates',()=>{
      if (!confirm.checked) throw Error('Confirm that these dates belong to this record.');
      const record=withRanges(true);
      return ()=>x.accept(record,s,report?.book);
    },line('The clinical record is unchanged. Save dates only for the exports you checked.'),
      fields.map(field=>field.view),check('I verified these exports belong to the person in this record.',confirm)),true);
    const action = next === x.data
      ? div('stack',summary,line('The current record is unchanged.'),div('actions',fields.length>0 && button('Save export dates',datesOnly,'small'),button('Done',dismiss,'primary')))
      : form(x.cda?'Yes, add these records':'Import records',()=>{
          if (!confirm.checked) throw Error('Confirm the original charts belong to the same person.');
          const record=withRanges(false);
          const identity=clinicalReview?.profile();
          if (identity) {
            Vault.record({...record,profile:identity});
            x.validateSize({...record,profile:identity,...(report?.book?{enrichment:report.book}:{})});
          }
          return ()=>x.accept(record,s,report?.book,identity);
        },summary,x.cda && fields.length ? el('details',{},el('summary',{},'Track requested dates (optional)'),
          fields.map(field=>field.view)) : fields.map(field=>field.view),
        check(x.cda ? 'I checked the person and hospital on the originals, including any unverified IDs. I reviewed the exclusions and these records belong together.'
          : practice ? 'I checked the fictional charts and will keep personal records separate.'
          : x.data.patient ? 'I checked the original charts. They all belong to the person in the open record.'
          : 'I checked the original charts. All these files belong to the same person.',confirm));
    modal(x.cda?'Are these the right records?':'Confirm source charts',action,true);
  }
  return Object.freeze({inputForm,stage,prepare,decode,resolves,expandFiles,inventory,documentItems,readJson,terminology});
})();
