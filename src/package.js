// SPDX-License-Identifier: 0BSD
// Prepare a complete candidate in memory. Only the chart confirmation commits it.
const PackageReview = (() => {
  'use strict';
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

  // Compare only timestamps from the same source field. Whole dates can
  // establish distinct publication days. Times need a known offset. Preserve
  // sub-millisecond precision and never order version tokens or filenames.
  function order(a,b) {
    if (!a || !b) return 0;
    if (a.length === 10 && b.length === 10 && Intake.calendar(a) && Intake.calendar(b))
      return a === b ? 0 : a > b ? 1 : -1;
    const instant = value => {
      const parts = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?(Z|[+-]\d\d:\d\d)$/.exec(value);
      if (!parts || parts[3] === '-00:00' || !Intake.calendar(value.slice(0,10))) return;
      const time = Date.parse(parts[1]+parts[3]);
      if (Number.isFinite(time)) return [time,(parts[2] || '').padEnd(9,'0')];
    };
    const left = instant(a), right = instant(b);
    if (!left || !right) return 0;
    for (const i of [0,1]) if (left[i] !== right[i]) return left[i] > right[i] ? 1 : -1;
    return 0;
  }

  const correction = (row,meta)=>row.status==='corrected' || ['amended','corrected'].includes(meta.sourceStatus);
  function resolves(row,meta,versions) {
    if (!correction(row,meta) || !versions?.length || row.panel) return false;
    return versions.every(({row:old,meta:prior})=>{
      const revised=order(meta.updated,prior.updated), published=order(meta.issued,prior.issued);
      return (meta.updated && prior.updated ? revised : published)>0 && published>=0 &&
        (!meta.revision || meta.revision!==prior.revision) && prior.visitId===meta.visitId &&
        prior.lab===meta.lab && !old.panel && old.test===row.test && old.specimen===row.specimen &&
        old.code===row.code && old.source===row.source;
    });
  }
  const medication = n=>/^Medication(Request|Statement|Administration)\//.test(n?.source||'');
  function classify(e) {
    const {kind,type,row,prior,meta,priorMeta} = e;
    if (e.panelHold) return 'held';
    if (e.disputed && !e.panelBlocked && !e.blockedBy && resolves(row,meta,e.disputed)) return 'updated';
    if (e.disputed && kind === 'conflict') return 'held';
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
      if (prior.status==='unresolved' || (prior.sourceVersion && prior.sourceVersion===row.sourceVersion &&
          prior.revision!==row.revision)) return 'held';
      if (changed < 0) return 'older';
      const content=({updated,sourceVersion,...fields})=>fields;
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
    // A second export may relabel the file or add version metadata without
    // changing the observation. Do not remove an identical reading.
    const evidence = ({document,locator,revision,updated,issued,sourceStatus,...fields}) => fields;
    if (same(row,prior) && same(evidence(meta),evidence(priorMeta)) &&
        (!meta.sourceStatus || !priorMeta.sourceStatus || meta.sourceStatus===priorMeta.sourceStatus)) {
      // A newer identical reading is still a new ordering boundary. Losing
      // that evidence could let an intervening value displace it on replay.
      if (revised && published && revised !== published) return 'held';
      if (direction < 0) return 'older';
      if (direction > 0 || (!direction && ((meta.updated && !priorMeta.updated) || (meta.sourceStatus && !priorMeta.sourceStatus)))) return 'updated';
      return 'unchanged';
    }
    if ((revised && published && revised !== published) ||
        (meta.revision && meta.revision === priorMeta.revision) ||
        e.localLink || e.changedLink || meta.visitId !== priorMeta.visitId || meta.lab !== priorMeta.lab)
      return 'held';
    if (direction < 0 && correction(prior,priorMeta)) return 'older';
    if (direction > 0 && correction(row,meta)) return 'updated';
    return 'held';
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
    const audit = [], warnings = new Set();
    for (const round of batches(packages)) {
      const item = round[0];
      const direct = round.length === 1 && (item.origins || item.practice || Ledger.practiceAlias(item.patient) ||
        (!next.ledger && !next.patient) || (next.ledger?.issuer === item.issuer && !next.ledger.origins));
      const {data,pkg} = direct ? {data:next,pkg:item} : await Combine.prepare(next,round);
      const plan = Ledger.preview(data,pkg);
      const choices = [], notices = new Set(pkg.warnings);
      for (const e of plan.entries) {
        const outcome = classify(e);
        stats[outcome]++;
        audit.push({entry:e,outcome});
        if (outcome === 'withdrawn') stats.removed += e.withdrawn?.length || 0;
        if (outcome === 'held') {
          if (e.type === 'result') {
            stats.heldIds.push(e.meta.id);
            if (e.extraHeld?.length) {
              stats.held += e.extraHeld.length;
              stats.heldIds.push(...e.extraHeld.map(item=>item.meta.id));
              notices.add('A panel changed which tests it contains. Its results were set aside together.');
            }
            notices.add('Conflicting results were set aside. Check the original reports before using those measurements.');
          } else {
            stats.heldNotes++;
            if (medication(e.prior)) notices.add('Conflicting medication evidence was set aside. Open History to see the original versions.');
            else notices.add('A conflicting clinical entry was skipped. The earlier entry remains visible and may be out of date. Check the original records.');
          }
        }
        choices.push(outcome === 'held' && e.type === 'result' ? 'hold'
          : outcome === 'older' && e.kind === 'conflict' && e.type === 'result' ? 'archive'
          : outcome === 'held' && medication(e.prior) ? 'hold-medication'
          : outcome === 'updated' && e.disputed ? 'resolve'
          : outcome === 'updated' && e.localLink ? 'replace-linked'
          : outcome === 'updated' || outcome === 'withdrawn' ? 'replace' : 'keep');
      }
      for (const warning of notices) warnings.add(warning);
      next = Ledger.apply(data,pkg,choices);
      // A warning can be the only change in an otherwise repeated export.
      if ([...notices].some(w => !next.ledger.warnings.includes(w))) {
        const all = [...new Set([...next.ledger.warnings,...notices])];
        next = Vault.record({...next,ledger:{...next.ledger,warnings:all}});
      }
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

  function inputForm(x) {
    const {el,div,title,line,input,form,field,readFile} = x;
    const file = input('file',{multiple:true,required:true,accept:'.json,application/json'});
    const system = input('text',{maxlength:256,autocapitalize:'off',placeholder:'Detected from the export when available'});
    const options = el('details',{},el('summary',{},'File types and source details'),
      div('stack',line('Use FHIR R4 JSON exports up to 16 MiB each or prepared JSON packages. Select up to 48 MiB together. For XML, XDM or ORU, prepare a package with the offline converter first.'),
        line('If one FHIR file lacks an issuing system, select it alone and enter the verified system below. Use the same label each time.'),
        field('Issuing system for a single file',system)));
    const status = el('p',{class:'muted',role:'status',hidden:true});
    return form('Check files', async current => {
      const selected = Array.from(file.files);
      if (selected.reduce((n,f)=>n+f.size,0) > 48*1024*1024)
        throw Error('Choose up to 48 MiB at a time. Add the remaining files in another batch.');
      const issuer = system.value.trim();
      if (issuer && (selected.length > 1 || /[?#@]/.test(issuer) || /^(?!https:)[a-z][a-z0-9.+-]*:\/\//i.test(issuer))) {
        options.open = true;
        throw Error('Use a verified system label or HTTPS service base for one file only. Leave out sign-in details, parameters and fragments.');
      }
      const docs = [];
      try {
        status.hidden = false;
        for (const f of selected) {
          status.textContent = 'Reading file '+(docs.length+1)+' of '+selected.length+'…';
          const raw = await readFile({files:[f]},48);
          if (!current()) return;
          docs.push(await decode(raw,{issuer}));
          if (!current()) return;
        }
        status.textContent = 'Checking sources and changes…';
        return await stage(x,docs);
      } catch (err) {
        if (/issuer|system label|server base|namespace/i.test(err.message)) options.open = true;
        const which = docs.length < selected.length ? 'File '+(docs.length+1)+' of '+selected.length+' · ' : '';
        throw Error(which+err.message+' No changes were made. Your local agent can check the export. Keep the original file intact.');
      } finally { status.hidden = true; }
    }, title(x.data.patient ? 'Update this record' : 'Bring records together','h3'),
    line('Choose one or more JSON files for the same person. The viewer checks for repeats and corrections on this device.'),
    div('intake-picker',field('EHR exports or prepared packages (.json)',file)),
    options,status);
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
    const results = audit.filter(a=>a.entry.type==='result');
    const notes = audit.filter(a=>a.entry.type==='note');
    const episodes = notes.filter(a=>a.entry.row.source?.startsWith('EpisodeOfCare/')).length;
    const visits = notes.filter(a=>a.entry.meta.id).length;
    const links = results.filter(a=>a.entry.meta.visitId).length;
    const totals = (n,label) => div('intake-total',el('strong',{},String(n)),' '+label);
    const summary = div('stack intake-summary',
      practice && line('Fictional practice · Keep personal information out of this record.','notice'),
      div('intake-charts',line(join([count(s.files,'file'),count(charts.length,'source chart')]),'eyebrow'),
        charts.map((chart,i)=>div('intake-chart',el('strong',{},(charts.length>1?'Chart '+(i+1)+' · ':'')+chart.patient),el('span',{},chart.issuer),
          charts.length>1 && line(fileMap.has(chart.issuer) ? 'File '+fileMap.get(chart.issuer).join(', ') : 'Saved chart','muted')))),
      migration && line('The open record '+migration+' will use the alias '+patient+'. Original source references stay separate.','notice'),
      div('intake-totals',totals(s.added,'new'),totals(s.updated,'updated'),totals(s.unchanged,'unchanged'),totals(s.held,'held')),
      s.older > 0 && line(count(s.older,'older or blocked version')+' kept out of current views.'),
      s.withdrawn > 0 && line(count(s.withdrawn,'withdrawal')+' from the source. '+(s.removed ? count(s.removed,'result')+' removed from current views. ' : '')+'Earlier versions stay in History.','notice'),
      heldResults > 0 && line('Conflicting values for '+count(heldResults,'result')+' will stay out of trends and summaries. Source versions go to History. Ask the source for clarification.','notice'),
      s.heldNotes > 0 && line(clinical(s.heldNotes,'changed ')+
        ' set aside. Conflicting medication versions go to History. Other saved entries may be outdated. See source notices.','notice'),
      s.labels > 0 && line('Agent labels · '+s.labels+' checked against the local catalog. These help you find tests. Source values stay unchanged.'),
      warnings.length > 0 && el('details',{class:'intake-warnings'},
        el('summary',{},'Source notices and possible omissions · '+warnings.length),
        el('ul',{},warnings.map(w=>el('li',{},w)))),
      el('details',{},el('summary',{},'What is in these files?'),
        line(join([count(results.length,'result'),clinical(notes.length),
          count(visits,'visit')+' with details',count(links,'visit link'),episodes && 'Episodes of care · '+episodes])),
        line('Counts include repeats across exports. Earlier versions of updated results stay in History. Attachments and unsupported fields may be absent. Keep the original files.')),
      inspect(x,audit));
    const confirm = input('checkbox',{required:true});
    const action = next === x.data
      ? div('stack',summary,line('The current record is unchanged.'),div('actions',button('Done',dismiss,'primary')))
      : form('Import records',()=>()=>x.accept(next,s),summary,
        check(practice ? 'I checked this fictional chart and will keep personal records separate.'
          : 'I checked the original charts. All listed sources and the open record, if any, belong to the same person.',confirm));
    modal('Confirm source charts',action,true);
  }
  return Object.freeze({inputForm,stage,prepare,decode,resolves});
})();
