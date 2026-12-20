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
  const medication = n=>/^Medication(Request|Statement|Administration)\//.test(n?.source||'');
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

  async function prepare(original, packages) {
    if (!packages.length) throw Error('Choose one or more record files.');
    let next = original;
    const stats = {files:packages.length,added:0,updated:0,unchanged:0,older:0,held:0,withdrawn:0,
      removed:0,heldNotes:0,warnings:0,heldIds:[],labels:0};
    const audit = [], warnings = new Set(), panels = new Set(), heldMedications = new Set();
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
        const outcome = classify(e,plan.history(e));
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
    return doc?.resourceType ? Fhir.parse(raw,options) : doc;
  }

  async function stage(x, files) {
    const wrappers = [], packages = [];
    for (const doc of Array.isArray(files) ? files : [files]) {
      if (doc?.format === 'lhv-agent-1') {
        await Agent.verify(doc);
        wrappers.push(doc);
        packages.push(doc.package);
      } else packages.push(doc);
    }
    const plan = await prepare(x.data,packages);
    if (x.enrich) plan.next = await x.enrich(plan.next,wrappers);
    plan.stats.labels = plan.next.agentLabels?.length || 0;
    plan.fileMap = new Map();
    packages.forEach((pkg,i)=>{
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

  // Read only local JSON members. Never extract paths, open nested archives,
  // trust MIME types or skip unsupported members. All lengths are bounded
  // before expansion, then rechecked while reading the actual output.
  const MiB = 1024*1024, maxFiles = 5000, maxBatch = 2048*MiB, maxJson = 512*MiB;
  const crcTable = Uint32Array.from({length:256},(_,n)=>{
    for (let i=0;i<8;i++) n = (n>>>1) ^ ((n&1) ? 0xedb88320 : 0);
    return n;
  });
  const checkZip = (ok,message) => {
    if (!ok) throw Error(message || 'Incomplete or unsupported ZIP. Choose original JSON files from a trusted export instead.');
  };
  async function zipEntries(file,current,remaining) {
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
        'Use an unencrypted ZIP containing stored or deflated JSON files, or choose the original JSON files individually.');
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
        checkZip(path.endsWith('.json') && size>0,
          'This ZIP includes an empty or non-JSON file. Use only JSON exports here. For XDM ZIP, use the trusted offline preparation kit. No files were imported.');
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
      if (!folder) files.push({name:(file.name || 'Archive')+' → '+name,size,crc,method,
        member:file.slice(begin,begin+compressed)});
    }
    checkZip(expected===offset);
    return files;
  }

  async function expandFiles(files,current) {
    if (files.length>maxFiles) throw Error('Choose up to 5,000 files per selection.');
    if (files.reduce((n,f)=>n+f.size,0)>maxBatch) throw Error('Choose up to 2 GiB per selection.');
    const output=[];
    let total=0;
    for (const f of files) {
      if (!current()) return [];
      const zip=/\.zip$/i.test(f.name||'') || (await f.slice(0,4).text()).startsWith('PK\x03\x04');
      let expanded;
      try { expanded=zip ? await zipEntries(f,current,maxBatch-total) : [f]; }
      catch (err) { throw Error('File '+(files.indexOf(f)+1)+' · '+err.message); }
      for (const item of expanded) {
        total+=item.size;
        if (output.length>=maxFiles || total>maxBatch || item.size>maxJson)
          throw Error('Choose up to 5,000 files, 512 MiB per JSON and 2 GiB together after expansion.');
        output.push(item);
      }
    }
    return output;
  }

  async function readJson(f,current) {
    const blob=f.member || f;
    const decoder=new TextDecoder('utf-8',{fatal:true});
    const parts=[];
    let bytes=0, crc=0xffffffff, lastYield=Date.now();
    const append=chunk=>{
      bytes+=chunk.length;
      checkZip(bytes<=f.size,'More bytes than expected. Request a fresh export.');
      if (f.member) for (let i=0;i<chunk.length;i++) crc=(crc>>>8)^crcTable[(crc^chunk[i])&255];
      parts.push(decoder.decode(chunk,{stream:true}));
    };
    if (f.method===8 && (typeof DecompressionStream==='undefined' || !blob.stream))
      throw Error('This browser cannot open deflated ZIP files. Choose original JSON files.');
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
      parts.push(decoder.decode());
    } catch {
      throw Error('Unable to read complete UTF-8 JSON. Check for a damaged archive or file, or choose the original JSON separately.');
    }
    if (!current()) return '';
    checkZip(bytes===f.size && (!f.member || ((crc^0xffffffff)>>>0)===f.crc),
      'File length or ZIP checksum failed. Request a fresh export.');
    return parts.join('');
  }

  function inputForm(x) {
    const {el,div,line,input,form,field} = x;
    const decodeFile = (raw,options)=>{
      if (x.profile) options={...options,profile:x.profile};
      return raw.length>MiB && x.backgroundDecode ? x.backgroundDecode(raw,options) : decode(raw,options);
    };
    const practice = Ledger.labeled(x.data);
    const file = input('file',{multiple:true,required:true,'aria-describedby':'intake-help'});
    const system = input('text',{maxlength:256,autocapitalize:'off',list:'known-systems'});
    const known = x.data.ledger?.origins?.sources || (x.data.ledger ? [x.data.ledger] : []);
    const systemField = field('Issuing system for a single file',system);
    const sourceFile = el('strong',{class:'intake-source-file',hidden:true});
    const source = div('stack intake-source',
      sourceFile,
      line('Verify this file’s issuing system with the provider. The label applies only to this file. Reuse the exact label for updates. Leave out names, passwords and sign-in links. If unsure, stop here.'),
      systemField,
      el('datalist',{id:'known-systems'},known.map(s=>el('option',{value:s.issuer}))));
    source.hidden = true;
    const guidance = div('stack',
        line('Choose FHIR R4 JSON exports or prepared JSON packages, loose or in a ZIP containing only JSON files. Use up to 5,000 files, 512 MiB each and 2 GiB together before and after expansion. Large histories can exceed available memory or saved-record limits. Start with smaller batches when needed.'),
        line('A single results CSV from Export for re-import or the CSV template can be up to 256 MiB. Import it separately.'),
        line('For CDA XML, XDM ZIP or ORU files, a trusted AI assistant running entirely on this device can prepare a JSON package with the offline kit. Keep private files out of hosted chats and online converters.'),
        line('For PDFs, images or spreadsheets, ask the provider for a FHIR R4 JSON export. To copy one result from a report, open Advanced options and choose Manual.'));
    const options = el('details',{},el('summary',{},'File types and source details'),source,guidance);
    const status = el('p',{class:'muted',role:'status',hidden:true});
    const selectionInfo = el('p',{class:'muted',hidden:true});
    const picker = div('intake-picker stack',
      field(x.guide ? 'Choose your files' : practice ? 'Matching fictional package (.json)' : 'EHR files',file),selectionInfo,
      el('p',{id:'intake-help',class:'muted'},x.guide ? 'Drop your files here or use the button above. You can replace your selection before import.' : practice ? 'Choose a package for this practice case only.'
        : 'Choose or drop FHIR JSON files, prepared packages or a JSON-only ZIP here. You can also choose one results CSV.'));
    let dropped = null;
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
        throw Error('To reopen a saved dashboard or .lhv, choose Open encrypted file. Other HTML files cannot be imported.');
      if (!prefix || prefix.startsWith('{') || prefix.startsWith('[')) return 'json';
      if (/^%PDF-/.test(prefix) || /\.(?:pdf|png|jpe?g|gif|tiff?|heic|webp|xlsx?|ods)$/i.test(name))
        throw Error('PDFs, images and spreadsheets need a structured export. Ask for FHIR R4 JSON, or use Advanced options → Manual for one result.');
      if (/^PK[\x03\x05\x07]/.test(prefix) || /\.zip$/i.test(name))
        return 'zip';
      if (/^(?:<|MSH\|)/.test(prefix) || /\.(?:xml|hl7|oru)$/i.test(name))
        throw Error('For supported CDA XML or ORU records, have a trusted assistant on this device prepare a JSON package with the offline kit.');
      if (prefix.split(/[\r\n]/,1)[0].includes(',') || /\.csv$/i.test(name)) {
        Insights.checkCsvHeader(prefix);
        return 'csv';
      }
      if (/\.lhv$/i.test(name)) throw Error('Choose Open encrypted file to reopen a saved .lhv.');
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
      let blocked = false;
      for (const [i,f] of selected.entries()) {
        if (!current()) return;
        let advice;
        try {
          const type = await fileType(f);
          if (type === 'csv' && (selected.length !== 1 || f.size > 256*MiB)) {
            blocked = true;
            advice = 'Choose this results table separately, up to 256 MiB.';
          } else advice = type === 'zip' ? 'ZIP · all members must be supported JSON files.' : type === 'csv' ? 'Results table · needs a full check.' : 'Possible record file · needs a full check.';
        } catch (err) {
          blocked = true;
          advice = err.message || 'Cannot read this file. Try a fresh local download.';
        }
        rows.push(el('li',{},el('bdi',{},fileName(f)||'File '+(i+1)),line(advice)));
      }
      if (!current()) return;
      findings.replaceChildren(el('strong',{},blocked ? 'Choose a new selection' : 'File check'),
        el('ol',{},rows),line('Use the picker again to replace the entire selection. Nothing has been imported.'));
      findings.hidden = false;
      if (blocked) throw Error('Some files need a different step. See the list above. No files were imported.');
    }
    const automatic = typeof HTMLFormElement.prototype.requestSubmit === 'function';
    // Pause only for an issuer-less FHIR export. Hold the checked prefix
    // and this exact input in this form, never in the saved chart.
    let pending = null;
    function clearSource() {
      pending = null;
      source.hidden = sourceFile.hidden = true;
      sourceFile.replaceChildren();
      options.open = guidance.hidden = false;
      system.value = '';
      systemField.firstElementChild.textContent = 'Issuing system for a single file';
      submit.hidden = automatic;
      selectionInfo.hidden = !dropped;
      if (dropped) {
        const label = dropped.length === 1 && fileName(dropped[0]) || x.count(dropped.length,'file');
        selectionInfo.replaceChildren('Dropped · ',el('bdi',{},label));
      } else selectionInfo.replaceChildren();
    }
    const review = form('Check files', async current => {
      const original = dropped || Array.from(file.files);
      const resume = pending;
      const issuer = resume ? system.value.trim() : '';
      clearSource();
      if (!original.length || original.some(f=>!f.size)) throw Error('Choose nonempty local files.');
      if (resume && (resume.original.length !== original.length || original.some((f,i)=>resume.original[i] !== f)))
        throw Error('The selection changed. Choose the files again to check their sources.');
      let selected;
      try {
        status.hidden = false;
        status.textContent = 'Checking file types on this device…';
        if (guide && !resume) await checkSelection(original,current);
        if (!current()) return;
        status.textContent = 'Checking downloads and ZIP contents…';
        selected = resume?.selected || await expandFiles(original,current);
        findings.hidden = true;
        if (!current()) return;
      } finally {status.hidden = true;}
      const docs = resume?.docs || [];
      const verified = resume?.verified || new Map();
      try {
        status.hidden = false;
        if (resume) {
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
              pending = {original,selected,docs,verified,raw};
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
            if (selected.length === 1 && f.size <= 4*1024*1024 &&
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
        return await stage({...x,fileNames},docs);
      } catch (err) {
        if (!current()) return;
        let message = err.message;
        if (guide && !pending && findings.childElementCount) findings.hidden = false;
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
    },line(guide ? 'Choose or drop the downloads for one person. I’ll check what can be read and show you the results before anything is added.' : practice ? 'Keep personal records separate.' : automatic
      ? 'Choose records for one person. The viewer checks for repeats and corrections on this device, then asks you to confirm the person.'
      : 'Select records for one person and choose Check files. You’ll confirm the person before importing.'),
    picker,status,guide && findings,
    guide && div('stack',
      line('No automatic uploads. Keep your originals. Unsaved changes are lost when the viewer closes. Never paste portal passwords or sign-in links here.'),
      el('details',{},el('summary',{},'My file won’t open'),
        line('For a saved dashboard, open the latest verified file separately instead of importing it. For a report you can read, enter a result by hand only if the date, value and units are clear.'),
        div('row', !guide.updating && x.button('Open encrypted file',guide.reopen,'small'),
          x.button('Enter a result by hand',()=>x.addData('manual'),'small'),
          x.button('Add a note instead',()=>x.addData('note'),'small'))),
      guide.request(),
      line('Going back clears this file selection. Your original files stay on your device.'),
      x.button('Back to portal instructions',guide.portal,'quiet small')),
    !practice && options,
    line('After import, save an encrypted dashboard to keep your changes. Check the AutoSave status before closing.'));
    const submit = review.querySelector('button[type=submit]');
    submit.hidden = automatic;
    function chosen() {
      findings.hidden = true;
      findings.replaceChildren();
      clearSource();
      if (automatic && (dropped || file.files.length)) review.requestSubmit();
    }
    file.addEventListener('change',()=>{
      if (dropped) file.required = true;
      dropped = null;
      chosen();
    });
    picker.addEventListener('dragover',event=>event.preventDefault());
    picker.addEventListener('drop',event=>{
      event.preventDefault();
      if (file.disabled) return;
      const items = event.dataTransfer?.files;
      if (!items?.length) return;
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

  function confirm(x,{next,stats:s,audit,warnings,migration,fileMap}) {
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
      const label = files ? 'File '+files.join(', ') : 'Saved chart';
      return div('intake-chart',
        el('strong',{},charts.length > 1 && 'Chart '+(i+1)+' · ',el('bdi',{},chart.patient)),
        el('span',{},el('bdi',{},chart.issuer)),
        (charts.length > 1 || s.files > 1) && line(label));
    }
    const summary = div('stack intake-summary',
      x.profile && line('Dashboard · '+join([x.profile.name,x.profile.birthDate])+' — Check the person on each original. Files may omit names or birth dates.','notice'),
      x.guide && x.guide.header(4),
      x.guide && div('guide-directions stack',
        el('h3',{},'What I found'),
        line(join([count(results.length,'result'),clinical(notes.length),s.withdrawn && count(s.withdrawn,'withdrawal'),period && 'Dated entries · '+period])),
        line('After import · '+count(next.rows.length,'current result')+' and '+clinical(clinicalCount)+'.'),
        line(s.withdrawn ? 'Check which results are being withdrawn. Verify the updated record against the source before relying on it.' : !results.length ? 'No measurements found in this selection. Check whether you need a separate test results download.'
          : !notes.length ? 'No clinical entries found in this selection. Visits and notes may need another download.'
          : 'Check dates and a familiar result against the original. Counts alone cannot establish that your record is complete.'),
        line(next===x.data ? 'No clinical changes. Choose Save export dates to record a new request window, or Done to leave the saved record unchanged.' : 'After importing, check the save status. If AutoSave is off, save and verify a new copy.')),
      practice && line('Fictional practice · Keep personal information out of this record.','notice'),
      !practice && next !== x.data && line('Check each chart against its original. If you’re unsure who it belongs to, cancel and keep the records separate.'),
      div('intake-charts',line(join([count(s.files,'file'),count(charts.length,'source chart')]),'eyebrow'),
        charts.map(chartSource),
        x.fileNames?.some(Boolean) && el('details',{class:'intake-files'},el('summary',{},'Selected file names'),
          el('ol',{},x.fileNames.map(name=>el('li',{},el('bdi',{},name || 'Unnamed file')))))),
      x.data.patient && !migration && line('Open record · '+x.data.patient),
      migration && line('The open record '+migration+' will use the alias '+patient+'. Original source references stay separate.','notice'),
      div('intake-totals',totals(s.added,'new'),totals(s.updated,'updated'),totals(s.unchanged,'unchanged'),totals(s.held,'held')),
      s.older > 0 && line(count(s.older,'older or blocked version')+' kept out of current views.'),
      s.withdrawn > 0 && line(count(s.withdrawn,'withdrawal')+' from the source. '+(s.removed ? count(s.removed,'result')+' removed from current views. ' : '')+'Earlier versions stay in History.','notice'),
      heldResults > 0 && line('Conflicting values for '+count(heldResults,'result')+' will stay out of trends and summaries. Source versions go to History. Ask the source for clarification.','notice'),
      s.heldNotes > 0 && line(clinical(s.heldNotes,'changed ')+
        ' set aside. Conflicting medication versions go to History. Other saved entries may be outdated. See source notices.','notice'),
      warnings.length > 0 && el('details',{class:'intake-warnings',open:!!x.guide},
        el('summary',{},'Source notices and possible omissions · '+warnings.length),
        el('ul',{},warnings.map(w=>el('li',{},w)))),
      el('details',{},el('summary',{},'What is in these files?'),
        line(join([count(results.length,'result'),clinical(notes.length),
          count(visits,'visit')+' with details',count(links,'visit link'),episodes && 'Episodes of care · '+episodes])),
        period && line('Dated entries · '+period),
        s.labels > 0 && line('Agent labels · '+s.labels+' checked across the resulting record against the local catalog. These help you find tests. Source values stay unchanged.'),
        line('Counts include repeats across exports. Earlier versions of updated results stay in History. Attachments and unsupported fields may be absent. Keep the original files.')),
      inspect(x,audit));
    const confirm = input('checkbox',{required:true});
    const fields = practice || typeof Onboarding==='undefined' || !Onboarding.exportFields ? []
      : [...fileMap.keys()].map(issuer=>Onboarding.exportFields(x,issuer));
    function withRanges(requireDate) {
      const ranges=fields.map(field=>field.read()).filter(Boolean);
      if (!ranges.length && requireDate) throw Error('Enter an export end date for at least one source.');
      if (!ranges.length) return next;
      const record=Vault.record({...next,exports:[...(x.data.exports||[]),...ranges]});
      x.validateSize(record);
      return record;
    }
    const datesOnly = () => modal('Save export dates',form('Save export dates',()=>{
      if (!confirm.checked) throw Error('Confirm that these dates belong to this record.');
      const record=withRanges(true);
      return ()=>x.accept(record,s);
    },line('The clinical record is unchanged. Save dates only for the exports you checked.'),
      fields.map(field=>field.view),check('I verified these exports belong to the person in this record.',confirm)),true);
    const action = next === x.data
      ? div('stack',summary,line('The current record is unchanged.'),div('actions',fields.length>0 && button('Save export dates',datesOnly,'small'),button('Done',dismiss,'primary')))
      : form('Import records',()=>{
          if (!confirm.checked) throw Error('Confirm the original charts belong to the same person.');
          const record=withRanges(false);
          return ()=>x.accept(record,s);
        },summary,fields.map(field=>field.view),
        check(practice ? 'I checked the fictional charts and will keep personal records separate.'
          : x.data.patient ? 'I checked the original charts. They all belong to the person in the open record.'
          : 'I checked the original charts. All these files belong to the same person.',confirm));
    modal('Confirm source charts',action,true);
  }
  return Object.freeze({inputForm,stage,prepare,decode,resolves,expandFiles,readJson});
})();
