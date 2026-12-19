// SPDX-License-Identifier: 0BSD
// Prepare a private, temporary review. The UI must show every source and
// get explicit confirmation of the person before applying any part of it.
const Combine = (() => {
  'use strict';
  const empty = () => ({rows:[], notes:[], history:[]});
  const repeated = 'Two selected files disagree about a source entry. Import the older file first, then add the newer file as an update.';
  function check(ok, message = 'Check the original charts and their source identifiers separately.') {
    if (!ok) throw Error(message);
  }

  // Match scripts/combine.py: JSON with ASCII escaping and Unicode code
  // point order. IDs depend on the chart roster and never on file order.
  async function token(...parts) {
    const json = JSON.stringify(parts).replace(/[^\x00-\x7e]/g,
      c => '\\u' + c.charCodeAt(0).toString(16).padStart(4,'0'));
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
  }
  function order(a,b) {
    const left = Array.from(a.issuer), right = Array.from(b.issuer);
    for (let i=0; i<Math.min(left.length,right.length); i++)
      if (left[i] !== right[i]) return left[i].codePointAt(0) - right[i].codePointAt(0);
    return left.length - right.length;
  }
  function reserved(patient) {
    return /^(?:local\/|patient\/(?:demo|fiction-))/i.test(patient.normalize('NFKC'));
  }

  // Validate ordinary packages independently before rewriting any IDs.
  // A visit or evidence ID belonging only to another file cannot resolve
  // an otherwise dangling reference. Replays within a batch count once.
  function collect(data, packages) {
    const charts = new Map(), incoming = new Map();
    const old = data.ledger;
    let synthetic = !old && (data.patient || data.rows.length || data.notes.length) ? false : undefined;
    function source({issuer,patient}) {
      const practice = Ledger.trial(patient,issuer);
      if (synthetic === undefined) synthetic = practice;
      check(synthetic===practice,'Keep fictional practice separate from ordinary source charts.');
      const key = issuer.normalize('NFKC').toUpperCase().toLowerCase().replace(/\/+$/, '');
      check(key && !/^combined:|^fiction-(?:gut|move|heart)$/.test(key) && (!reserved(patient) || practice),
        'Use ordinary source files only. Keep practice charts and prepared combinations separate.');
      const prior = charts.get(key);
      check(!prior || (prior.issuer === issuer && prior.patient === patient),
        'An issuing system has a different spelling or patient reference. Check the original charts separately.');
      charts.set(key,{issuer,patient});
      check(charts.size <= 20, 'Use at most 20 issuing systems in one record.');
    }
    if (old?.origins) old.origins.sources.forEach(source);
    else if (old) source({issuer:old.issuer,patient:data.patient});

    const warnings = new Set();
    let repeats = 0, notes = 0, results = 0;
    for (const pkg of packages) {
      check(pkg && !pkg.practice && !pkg.origins && typeof pkg.issuer === 'string' && typeof pkg.patient === 'string',
        'Select ordinary source packages or full FHIR files. Review practice and combined files separately.');
      source(pkg);
      const {entries} = Ledger.preview(empty(),pkg);
      check(pkg.results.every(item => item.row.patient === pkg.patient),
        'A result does not have the exact source patient reference. Verify each chart separately.');
      if (!incoming.has(pkg.issuer)) incoming.set(pkg.issuer, new Map());
      const items = incoming.get(pkg.issuer);
      for (const entry of entries) {
        const id = entry.type === 'note' ? 'n'+entry.row.id : 'r'+entry.meta.id;
        if (items.has(id)) {
          const prior = items.get(id);
          check(JSON.stringify([prior.row,prior.meta]) === JSON.stringify([entry.row,entry.meta]), repeated);
          repeats++;
        } else {
          if (entry.type === 'note') notes++;
          else results++;
          check(notes <= 3000 && results <= 15000, 'Use at most 15,000 results and 3,000 clinical entries in a batch.');
          items.set(id,entry);
        }
      }
      for (const warning of pkg.warnings) warnings.add(warning);
    }
    if (charts.size > 1) warnings.add('Multiple issuing systems. Check every original chart and any repeated reports.');
    if (repeats) warnings.add(repeats + (repeats === 1 ? ' repeated source entry was' : ' repeated source entries were') +
      ' included once across these files.');
    const sources = [...charts.values()];
    if (old?.origins?.sources.length !== sources.length) sources.sort(order);
    return {incoming,sources,warnings:[...warnings]};
  }

  // Index notes, results and episodes separately, scoped to the original
  // issuer and subject. Reuse existing IDs verbatim for an unchanged roster.
  async function namespace(ledger, sources, incoming, issuer) {
    const saved = new Map(), added = new Set(), refs = new Map();
    const positions = new Map(sources.map((s,i) => [s.issuer,i]));
    function ref(system, kind, originalId) {
      const index = positions.get(system);
      const prefix = String(index).padStart(2,'0') + kind + '-';
      const key = prefix + originalId;
      if (!refs.has(key)) refs.set(key, {index,kind,prefix,entry:{id:'',originalId}});
      return refs.get(key).entry;
    }
    if (ledger?.origins) {
      for (const {id,originalId} of ledger.origins.entries) {
        const system = ledger.origins.sources[+id.slice(0,2)].issuer;
        const entry = ref(system,id[2],originalId);
        if (sources.length === ledger.origins.sources.length) entry.id = id;
        saved.set(id[2]+id,entry);
      }
    } else if (ledger) {
      const remember = (kind,id) => {
        if (id) saved.set(kind+id,ref(ledger.issuer,kind,id));
      };
      for (const id of ledger.notes) remember('n',id);
      for (const item of ledger.results) remember('r',item.meta.id);
      for (const item of ledger.archives) remember('r',item.meta.id);
      for (const event of ledger.encounters) remember('e',event.episodeId);
      for (const item of ledger.priorNotes) remember('e',item.encounter?.episodeId);
    }
    for (const [system,items] of incoming) {
      for (const item of items.values()) {
        if (item.type === 'result') added.add(ref(system,'r',item.meta.id));
        else {
          added.add(ref(system,'n',item.row.id));
          if (item.meta.episodeId) added.add(ref(system,'e',item.meta.episodeId));
        }
      }
    }
    const pending = [...refs.values()].filter(r => !r.entry.id);
    // Limit the number of concurrent Web Crypto jobs on a large export.
    for (let i=0; i<pending.length; i+=128)
      await Promise.all(pending.slice(i,i+128).map(async ({index,kind,prefix,entry}) => {
        entry.id = prefix + await token(issuer,index,kind,entry.originalId);
      }));
    const local = (system,kind,id) => {
      const result = system ? ref(system,kind,id) : saved.get(kind+id);
      check(result?.id);
      return result.id;
    };
    return {saved,local,added};
  }

  function rewrite(local) {
    const visit = item => item.visitId ? {visitId:local('n',item.visitId)} : {};
    const meta = item => ({...item,id:local('r',item.id),...visit(item)});
    function note(item) {
      const out = {...item,...visit(item)};
      if (item.id) out.id = local('n',item.id);
      if (item.review?.evidenceId)
        out.review = {...item.review,evidenceId:local('n',item.review.evidenceId)};
      return out;
    }
    function encounter(item) {
      const out = {...item,id:local('n',item.id)};
      if (item.episodeId) out.episodeId = local('e',item.episodeId);
      return out;
    }
    return {meta,note,encounter};
  }

  // Move a copy of the open record into the new namespace for preview.
  // Source notes and family notes may refer to each other. Family-assigned
  // IDs stay local. A distinct simultaneous draw keeps its distinct key.
  // Only Ledger.apply's fully validated result can replace the live record.
  function migrate(data, pkg, ids) {
    const {patient,issuer,origins} = pkg;
    const old = data.ledger;
    if ((!data.patient && !data.rows.length && !data.notes.length) ||
        (data.patient === patient && (!origins || old?.origins?.sources.length === origins.sources.length))) return data;
    const mapId = (kind,id) => ids?.saved.get(kind+id)?.id || id;
    const {meta,note,encounter} = rewrite(mapId);
    const row = r => ({...r,patient});
    const next = {...data,patient,rows:data.rows.map(row),history:data.history.map(row),notes:data.notes.map(note)};
    const noteIds = next.notes.map(n => n.id).filter(Boolean);
    check(new Set(noteIds).size === noteIds.length, 'A clinical entry would displace a local note. Keep these files separate.');
    const keys = new Map();
    data.rows.forEach((r,i) => {
      const before = Ledger.key(data,r);
      const after = Ledger.key({},next.rows[i]);
      if (before === Ledger.key({},r)) keys.set(before,after);
      else {
        const id = mapId('r',Ledger.meta(data,r).id);
        keys.set(before,JSON.stringify([...JSON.parse(after),id]));
      }
    });
    if (data.repairs) next.repairs = data.repairs.map(r => ({...r,key:keys.get(r.key)}));
    if (data.links) next.links = data.links.map(l => ({...l,key:keys.get(l.key),visitId:mapId('n',l.visitId)}));
    if (!origins) return next;
    const roster = {sources:origins.sources,entries:[...ids.saved.values()]};
    next.ledger = {version:1,issuer,origins:roster,warnings:old?.warnings || [],
      results:(old?.results || []).map(r => ({index:r.index,key:keys.get(r.key),meta:meta(r.meta)})),
      archives:(old?.archives || []).map(a => ({index:a.index,meta:meta(a.meta)})),
      notes:(old?.notes || []).map(id => mapId('n',id)),
      encounters:(old?.encounters || []).map(encounter),
      priorNotes:(old?.priorNotes || []).map(n => n.encounter
        ? {note:note(n.note),encounter:encounter(n.encounter)} : {note:note(n.note)})};
    if (old?.held) next.ledger.held = old.held.map(id => mapId('r',id));
    return next;
  }

  async function prepare(data,packages) {
    check(Array.isArray(packages) && packages.length, 'Choose at least one source file.');
    check(!Ledger.practice(data) && (data.ledger?.origins || Ledger.labeled(data) || !reserved(data.patient || data.rows[0]?.patient || '')),
      'Keep practice and combined aliases separate from ordinary source files.');
    const old = data.ledger;
    if (old && !old.origins && packages.length === 1 && packages[0]?.issuer === old.issuer) {
      Ledger.preview(data,packages[0]);
      return {data,pkg:packages[0]};
    }
    const {incoming,sources,warnings} = collect(data,packages);
    const pkg = {format:'lhv-intake-1',...sources[0],results:[],notes:[],encounters:[],warnings};
    let ids;
    if (sources.length > 1) {
      check(globalThis.crypto?.subtle, 'Use a full browser with Web Crypto to combine source files.');
      pkg.patient = old?.origins ? data.patient : 'Local/'+Vault.newId();
      pkg.issuer = old?.origins?.sources.length === sources.length ? old.issuer
        : 'combined:' + await token(pkg.patient,sources);
      ids = await namespace(old,sources,incoming,pkg.issuer);
      pkg.origins = {sources,entries:[...ids.added]};
    }
    for (const {issuer} of sources) {
      const items = incoming.get(issuer);
      if (!items) continue;
      const {note,encounter,meta} = rewrite((kind,id) => ids ? ids.local(issuer,kind,id) : id);
      for (const entry of items.values()) {
        if (entry.type === 'result')
          pkg.results.push({row:{...entry.row,patient:pkg.patient},meta:meta(entry.meta)});
        else {
          pkg.notes.push(note(entry.row));
          if (entry.meta.id) pkg.encounters.push(encounter(entry.meta));
        }
      }
    }
    return {data:migrate(data,pkg,ids),pkg};
  }
  return Object.freeze({prepare});
})();
