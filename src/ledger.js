// SPDX-License-Identifier: 0BSD
// Source evidence belongs to the encrypted record, never to the application.
const Ledger = (() => {
  'use strict';
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function check(ok, message = 'Incomplete or unsupported record package.') {
    if (!ok) throw Error(message);
  }
  function fields(item, required, allowed = required) {
    check(item && typeof item === 'object' && !Array.isArray(item)
      && required.every(k => own(item, k))
      && Object.keys(item).every(k => allowed.includes(k)));
  }
  function string(value, limit) {
    check(typeof value === 'string' && value.length <= limit
      && !/[\x00-\x1f\x7f-\x9f\ud800-\udfff\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value));
    return value;
  }

  // JSON.parse alone silently keeps the last occurrence of a repeated key.
  // Check all keys, including escaped spellings, without reflecting private
  // data in syntax errors. Reject extreme nesting before materializing values.
  function parse(text) {
    check(typeof text === 'string' && text.length <= 512 * 1024 * 1024);
    text = text.replace(/^\uFEFF/, '');
    const stack = [], tokens = /"(?:\\.|[^"\\])*"|[{}[\]:]/g;
    let previous = '', nodes = 0, token;
    try {
      while ((token = tokens.exec(text))) {
        const t = token[0];
        if (t === '[' || t === '{') {
          check(stack.length < 12);
          stack.push(t === '[' ? null : new Set());
        } else if (t === ']' || t === '}') stack.pop();
        else if (t === ':') {
          const set = stack[stack.length - 1];
          const key = JSON.parse(previous);
          check(set && !set.has(key) && key.length <= 64 && set.size < 64);
          set.add(key);
        }
        check(++nodes <= 80000000);
        previous = t;
      }
      return JSON.parse(text);
    } catch {
      throw Error('Check the package for invalid JSON, repeated keys or excessive nesting.');
    }
  }

  const identity = r => [
    r.patient, r.date, r.time, r.source, r.test, r.code, r.specimen, r.panel
  ];
  const key = r => JSON.stringify(identity(r));
  // Keep legacy link keys for unambiguous observations. Two verified source
  // IDs can describe separate draws even when every collection field agrees.
  const distinctKey = (row,id) => JSON.stringify([...identity(row),id]);
  const bound = new WeakMap();
  const linkKey = (data,row) => data.ledger && index(data).keys.get(row) || key(row);

  // Print selections supply already validated row objects. Do not rely on a
  // caller-supplied property for the identity of an otherwise identical draw.
  function printSelection(rows) {
    if (typeof Withdraw !== 'undefined') Withdraw.checkSelection(rows);
    const legacyKeys = new Set(rows.filter(r => !bound.has(r)).map(key));
    const sourceIds = new Set(), issuers = new Set();
    for (const row of rows) {
      check(row.patient === rows[0].patient);
      const source = bound.get(row);
      if (!source) continue;
      check(!legacyKeys.has(key(row)));
      issuers.add(source.issuer);
      sourceIds.add(source.id);
    }
    check(issuers.size <= 1 && sourceIds.size + legacyKeys.size === rows.length);
  }

  // Return only the displayed qualitative value of a checked observation.
  // A free-text comment or a forged display property cannot supply it.
  function displaySource(row) {
    const ref = bound.get(row);
    return ref?.issuer?.startsWith('combined:') ? row.source + ' · Chart ' + (1+Number(ref.id.slice(0,2))) : row.source;
  }
  const qualitative = row => bound.get(row)?.qualitative || '';

  // Keep legacy imports strict. Deduplicate only the lookup table given to
  // Intake.stage, preserving the original row indices for the review dialog.
  function stage(data, incoming) {
    const seen = new Set(), ambiguous = new Set(), positions = [], lookup = [];
    data.rows.forEach((row,i) => {
      const k = key(row);
      if (seen.has(k)) ambiguous.add(k);
      else {
        seen.add(k);
        positions.push(i);
        lookup.push(row);
      }
    });
    const entries = Intake.stage(lookup, incoming);
    for (const e of entries) {
      check(!ambiguous.has(key(e.row)), 'Several draws share these collection details. Use their source identifiers in a package.');
      if (e.index >= 0) e.index = positions[e.index];
    }
    check(data.rows.length + entries.filter(e => e.kind === 'new').length <= 1000000,
      'The record would exceed the result limit.');
    return entries;
  }

  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const isVisit = n => n && ['Visit','Episode'].includes(n.kind) && Intake.calendar(n.date);
  const metaLimits = {
    id:256, document:512, issued:48, updated:48, sourceStatus:32, revision:512, accession:512, method:512,
    answerCode:512, answerVersion:160, translations:8192, codeVersion:160, representation:48, absent:512, categoryCode:512, qualitative:512, system:512, unitCode:512, locator:512, visitId:80,
    bodySite:512, effective:48, collected:48, interpretation:512, fillerOrder:512
  };
  const visitLimits = {id:80, kind:160, start:48, end:48, episodeId:256};

  function timestamp(value) {
    if (!value) return;
    check(!value.endsWith('-00:00') && Intake.calendar(value.slice(0,10)) && (value.length === 10 ||
      /^T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/.test(value.slice(10))),
    'Check the calendar date, time and offset.');
  }
  function textFields(input, limits, extra = []) {
    fields(input, ['id',...extra], [...Object.keys(limits), ...extra]);
    const out = {};
    for (const [k, max] of Object.entries(limits)) {
      if (own(input,k) && string(input[k], max)) out[k] = input[k];
    }
    check(out.id && out.id === out.id.trim(), 'Supply a nonempty source identifier.');
    return out;
  }
  function metadata(input, row) {
    const out = textFields(input, metaLimits, ['lab']);
    timestamp(out.issued);
    timestamp(out.effective);
    timestamp(out.collected);
    if (out.sourceStatus) check(['final','corrected','amended'].includes(out.sourceStatus) &&
      (row.status==='missing' || row.status === (out.sourceStatus==='final' ? 'final' : 'corrected')));
    if (out.updated) Withdraw.updated(out.updated);
    check(typeof input.lab === 'boolean');
    check(!out.answerCode||out.representation==='CodeableConcept'&&out.qualitative?.endsWith(' ['+out.answerCode+']'));
    check(!out.absent||(!out.qualitative&&row.status==='missing'&&!row.value&&row.note.trim()));
    check(!out.representation||['Integer','CodeableConcept','Boolean','String'].includes(out.representation));
    check(!out.categoryCode||out.categoryCode==='social-history');
    if(out.representation==='Integer')check(row.unit==='1'&&/^-?\d+$/.test(row.value));
    check(!out.qualitative || (out.qualitative.trim() && row.status === 'missing' && !row.value && row.note.trim()),
      'Keep a qualitative result in its note without assigning a numeric value.');
    out.lab = input.lab;
    return out;
  }
  function encounterDetails(input, note) {
    const out = textFields(input, visitLimits);
    check(isVisit(note) && note.id === out.id, 'Check the visit referenced by this encounter.');
    timestamp(out.start);
    timestamp(out.end);
    check((!out.start || out.start.slice(0,10) === note.date) &&
      (!out.end || out.end.slice(0,10) === (note.through || note.date)),
    'Check the encounter dates against the visit.');
    if (out.start && out.end && out.start.includes('T') && out.end.includes('T')) {
      const zoned = value => /(?:Z|[+-]\d\d:\d\d)$/.test(value);
      if (zoned(out.start) === zoned(out.end)) {
        const instant = value => Date.parse(zoned(value) ? value : value + 'Z');
        check(instant(out.end) >= instant(out.start), 'An encounter ends before it starts.');
      }
    }
    return out;
  }
  function list(values, max) {
    check(Array.isArray(values) && values.length <= max && Object.keys(values).length === values.length,
      'Check record package lists and size limits.');
    return values;
  }
  function warnings(items) {
    return list(items, 1000).map(w => string(w,1000));
  }
  function issuer(value) {
    check(string(value,256) && value.trim() === value, 'Check the source namespace.');
    return value;
  }
  // Previous previews used these exact, paired identifiers before the
  // practice marker existed. Never infer provenance from free text.
  const practiceAlias = patient => /^Patient\/Fiction-(gut|move|heart)(?:-v2)?$/i.test(patient);
  const practiceIssuer = source => /^fiction-(gut|move|heart)(?:-v2)?$/i.test(source);
  const practice = data => data.ledger?.practice === true;
  function practiceSource(source, patient) {
    const reserved = practiceAlias(patient) || practiceIssuer(source.issuer);
    check(!own(source,'practice') || (source.practice === true && reserved),
      'Invalid fictional practice designation.');
    if (!reserved) return false;
    check(/^fiction-(gut|move|heart)(?:-v2)?$/.test(source.issuer) &&
      patient === 'Patient/Fiction-' + source.issuer.slice(8),
      'A fictional example must use its own practice alias and source.');
    return true;
  }
  function unique(entries, toKey, message) {
    const map = new Map();
    for (const item of entries) {
      const k = toKey(item);
      check(!map.has(k), message);
      map.set(k, item);
    }
    return map;
  }

  // A combined package keeps a fixed, explicitly approved chart roster.
  // Qualify all source references, including note-only packages. The source
  // alias is retained as private evidence, never a criterion for matching.
  function origins(input, results, notes, visits, previous, saved = false) {
    const combined = issuer(input.issuer).startsWith('combined:');
    check(own(input,'origins') === combined, 'Check the approved source roster.');
    if (!combined) return;
    check(/^combined:[a-f0-9]{64}$/.test(input.issuer)
      && /^Local\/[A-Za-z0-9_-]{8,40}$/.test(input.patient));
    fields(input.origins,['sources','entries']);
    const sources = list(input.origins.sources,20).map(s => {
      fields(s,['issuer','patient']);
      check(!/^combined:/i.test(issuer(s.issuer)) && !practiceIssuer(s.issuer) && Intake.patient(s.patient) === s.patient
        && (!/^(?:local\/|patient\/(?:demo|fiction-))/i.test(s.patient) || trial(s.patient,s.issuer)));
      return {issuer:s.issuer,patient:s.patient};
    });
    check(sources.length >= 2);
    check(sources.every(s=>trial(s.patient,s.issuer)===trial(sources[0].patient,sources[0].issuer)),
      'Keep fictional practice separate from ordinary source charts.');
    unique(sources,s=>s.issuer.normalize('NFKC').toLowerCase().replace(/\/+$/, ''),'A source appears more than once.');
    if (previous) check(equal(sources,previous.sources),'The approved source roster changed. Verify each chart separately.');
    const entries = new Map(), originals = new Set(), used = new Set(), providers = new Set();
    for (const ref of list(input.origins.entries,2200000)) {
      fields(ref,['id','originalId']);
      const {id,originalId} = ref;
      check(/^\d{2}[nre]-[a-f0-9]{64}$/.test(string(id,68)) && +id.slice(0,2) < sources.length);
      check(string(originalId,256) && originalId.trim() === originalId);
      if (id[2] === 'n') check(/^[A-Za-z0-9._:-]{1,80}$/.test(originalId));
      const local = id.slice(0,3) + originalId;
      check(!entries.has(id) && !originals.has(local));
      originals.add(local);
      entries.set(id,{id,originalId});
    }
    const use = (id,kind,owner = id) => {
      check(entries.has(id) && id[2] === kind && id.slice(0,2) === owner.slice(0,2),
        'Check a missing or cross-source reference.');
      used.add(id);
      providers.add(id.slice(0,2));
    };
    const noteIds = new Set(notes.map(n => n.id));
    for (const m of results) {
      use(m.id,'r');
      if (m.visitId) use(m.visitId,'n',m.id);
    }
    for (const n of notes) {
      use(n.id,'n');
      if (n.visitId) use(n.visitId,'n',n.id);
      if (n.review?.evidenceId) use(n.review.evidenceId,'n',n.id);
    }
    for (const v of visits) {
      use(v.id,'n');
      if (v.episodeId) use(v.episodeId,'e',v.id);
    }
    // Retain previous episode identifiers when visits are corrected.
    if (previous && !saved) for (const ref of previous.entries) providers.add(ref.id.slice(0,2));
    check(providers.size === sources.length);
    for (const id of entries.keys()) {
      if (id[2] === 'n') check(noteIds.has(id));
      check(used.has(id) || (saved && id[2] === 'e'));
    }
    if (previous) for (const old of previous.entries) {
      if (entries.has(old.id)) check(old.originalId === entries.get(old.id).originalId);
      else {
        check(!originals.has(old.id.slice(0,3) + old.originalId), 'A qualified source ID changed.');
        entries.set(old.id,old);
      }
    }
    return {sources,entries:[...entries.values()]};
  }

  // The optional, versioned ledger is encrypted with the original payload.
  // Keep the old immutable row fields and support old files without a ledger.
  // Entries are keyed by the current result identity. Revisions reference a
  // history position so even a corrected collection time remains traceable.
  function validate(input, data) {
    const required = ['version','issuer','results','archives','notes','encounters','priorNotes','warnings'];
    fields(input,required,[...required,'origins','practice','held']);
    check(input.version === 1, 'Unsupported ledger version.');
    check(data.rows.every(r => r.patient === data.patient));
    const rows = new Set(data.rows.map(key));
    const notes = new Map(data.notes.map(n => [n.id,n]));
    const results = list(input.results, data.rows.length).map(item => {
      fields(item, ['key','index','meta']);
      check(Number.isInteger(item.index) && item.index >= 0 && item.index < data.rows.length);
      const row = data.rows[item.index], meta = metadata(item.meta,row);
      check(item.key === key(row) || item.key === distinctKey(row,meta.id));
      return {key:item.key, index:item.index, meta};
    });
    const positions = unique(results, x => x.index, 'A result has two source identities.');
    const keys = new Set(), manual = new Set();
    data.rows.forEach((row,i) => {
      const source = positions.get(i);
      if (!source) manual.add(key(row));
      keys.add(source?.key || key(row));
    });
    check(keys.size === data.rows.length);
    for (const item of results) {
      const row = data.rows[item.index];
      check(!manual.has(key(row)));
      bound.set(row,{id:item.meta.id,issuer:input.issuer,qualitative:item.meta.qualitative});
    }
    const resultIds = unique(results, x => x.meta.id, 'A source result is repeated.');
    const archives = list(input.archives, data.history.length).map(item => {
      fields(item, ['index','meta']);
      const {index} = item;
      check(Number.isInteger(index) && index >= 0 && index < data.history.length);
      const meta = metadata(item.meta, data.history[index]);
      return {index,meta};
    });
    const prior = unique(archives, a => a.index, 'A prior result has two source identities.');
    const repaired = new Set();
    for (const item of data.repairs || []) {
      check(manual.has(item.key) && !prior.has(item.index) && !repaired.has(item.index));
      repaired.add(item.index);
    }
    check(data.history.every((row,i) => row.patient === data.patient &&
      (rows.has(key(row)) || prior.has(i) || repaired.has(i))));
    const importedIds = list(input.notes, data.notes.length).map(id => {
      check(id && notes.has(id) && notes.get(id).revision);
      return id;
    });
    const imported = new Set(importedIds);
    check(imported.size === importedIds.length);
    // A source-linked result cannot silently move to a different encounter.
    const links = new Map(list(data.links || [], data.rows.length).map(link => [link.key,link]));
    for (const item of results) {
      const source = item.meta;
      if (!source.visitId) continue;
      const link = links.get(item.key);
      check(imported.has(source.visitId) && isVisit(notes.get(source.visitId))
        && link?.visitId === source.visitId && link.lab === source.lab,
      'A source visit link changed. Verify the source and reimport the corrected package.');
    }
    for (const id of imported) {
      const n = notes.get(id);
      if (n.visitId) check(imported.has(n.visitId) && isVisit(notes.get(n.visitId)));
    }
    const encounters = list(input.encounters, imported.size).map(e => {
      check(imported.has(e.id));
      return encounterDetails(e,notes.get(e.id));
    });
    unique(encounters, e => e.id, 'A visit has two sets of encounter details.');
    const priorNotes = list(input.priorNotes, 500000).map(item => {
      fields(item, ['note'], ['note','encounter']);
      const note = Vault.note(item.note);
      check(imported.has(note.id) && note.revision);
      const result = {note};
      if (own(item,'encounter')) result.encounter = encounterDetails(item.encounter,note);
      return result;
    });
    const result = {version:1, issuer:issuer(input.issuer), results, archives, notes:importedIds,
      encounters, priorNotes, warnings:warnings(input.warnings)};
    if (practiceSource(input,data.patient)) result.practice = true;
    const roster = origins({...input,patient:data.patient},
      [...results,...archives].map(item => item.meta),
      importedIds.map(id => notes.get(id)).concat(priorNotes.map(item => item.note)),
      encounters.concat(priorNotes.map(item => item.encounter).filter(Boolean)), null, true);
    if (roster) {
      result.origins = roster;
      for (const item of results) {
        const link = links.get(item.key);
        if (link && imported.has(link.visitId)) check(link.visitId.slice(0,2) === item.meta.id.slice(0,2),
          'A linked visit belongs to a different source.');
      }
    }
    if (own(input,'held')) {
      const counts = new Map();
      for (const {meta} of archives) counts.set(meta.id,(counts.get(meta.id)||0)+1);
      const held = list(input.held,500000).map(id => {
        check(!resultIds.has(id) && counts.get(id) >= (typeof Withdraw === 'undefined' ? 2 : 1));
        return string(id,256);
      });
      check(held.length && new Set(held).size === held.length);
      result.held = held;
    }
    if (typeof Withdraw !== 'undefined') Withdraw.validate(result,data);
    else for (const a of archives) check(resultIds.has(a.meta.id));
    return result;
  }

  // A record snapshot is immutable. No persistent storage, no global references
  // keeping the file alive after lock. Resolve scans in linear time.
  const indexes = new WeakMap();
  function index(data) {
    if (!indexes.has(data)) {
      const ledger = data.ledger;
      const sources = new Map(), keys = new Map(), references = new Map();
      if (ledger.origins) for (const ref of ledger.origins.entries) {
        const s = ledger.origins.sources[+ref.id.slice(0,2)];
        references.set(ref.id,Object.freeze({issuer:s.issuer, subject:s.patient, originalId:ref.originalId}));
      }
      const descriptor = item => Object.freeze({...item.meta,issuer:ledger.issuer,...references.get(item.meta.id),
        originalVisit:references.get(item.meta.visitId)?.originalId || item.meta.visitId});
      for (const item of ledger.results) {
        const row = data.rows[item.index];
        sources.set(row,descriptor(item));
        keys.set(row,item.key);
      }
      for (const a of ledger.archives)
        sources.set(data.history[a.index], descriptor(a));
      indexes.set(data, {
        sources, keys, references, imported:new Set(ledger.notes),
        visits:new Map(ledger.encounters.map(e => [e.id,e]))
      });
    }
    return indexes.get(data);
  }
  // A FHIR episode spans encounters. Its source note is not a visit.
  // In a combined record, compare the original ID inside the verified
  // source namespace. An identical ID at another provider must not match.
  function episodeNote(data,episodeId) {
    if (!data.ledger || !episodeId) return;
    const map=index(data);
    const ref=map.references.get(episodeId);
    if (data.ledger.origins && !ref) return;
    return data.notes.find(n=>{
      if (n.kind!=='Clinical note' || !map.imported.has(n.id) || !/^EpisodeOfCare\/[A-Za-z0-9.-]{1,64}$/.test(n.source)) return false;
      if (!ref) return n.id === episodeId;
      const other=map.references.get(n.id);
      return other && ref.issuer===other.issuer && ref.subject===other.subject && ref.originalId===other.originalId;
    });
  }
  const origin = (data,id) => data.ledger && index(data).references.get(id) || {};
  const meta = (data,row) => data.ledger && index(data).sources.get(row) || {};
  const encounter = (data,note) => data.ledger && index(data).visits.get(note.id) || {};
  const imported = (data,note) => !!(data.ledger && index(data).imported.has(note.id));
  const series = (data,row) => typeof Dimensions === 'undefined'
    ? JSON.stringify([row.test,row.unit,row.source,row.specimen,row.code])
    : Dimensions.key(row,meta(data,row));

  function currentNote(n) {
    if (!n?.review) return n;
    // The family may revoke approval locally. Replaying a source must never
    // restore that decision.
    return {...n, review:{...n.review, reviewedRevision:''}};
  }
  function checkRecord(data, pkg) {
    const required = ['format','patient','issuer','results','notes','encounters','warnings'];
    fields(pkg,required,[...required,'origins','practice']);
    check(pkg.format === 'lhv-intake-1', 'Choose a supported local record package.');
    check(Intake.patient(pkg.patient) === pkg.patient && (!data.patient || pkg.patient === data.patient)
      && data.rows.every(r => r.patient === pkg.patient), 'The record alias does not match. Check the original chart.');
    const source = issuer(pkg.issuer);
    const fictional = practiceSource(pkg,pkg.patient);
    check(fictional === practice(data) || (fictional && !data.ledger && !data.patient &&
      !data.rows.length && !data.notes.length && !data.history.length),
      'Keep fictional practice separate. Lock this record and start a new one.');
    if (source.startsWith('combined:')) {
      check(data.ledger?.origins || (!data.patient && !data.rows.length && !data.notes.length),
        'Start a separate combined record. Existing unverified aliases cannot establish ownership.');
    }
    check(!data.ledger || data.ledger.issuer === source,
      'This package uses a different source namespace. Verify identity and reconcile separately.');
    warnings(pkg.warnings);
    return fictional;
  }

  function fhirId(data,id) {
    return /^fhir-[a-f0-9]{40}$/.test(origin(data,id).originalId || id);
  }
  function fhirResult(saved,data) {
    return fhirId(data,saved.id) &&
      /^Observation\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9.-]{1,64}(?:\/component\/\d+)?$/.test(saved.locator);
  }
  // A direct FHIR import may call a prepared document "FHIR export".
  // Keep the original evidence and review incoming custom labels.
  function defaultFhirMeta(saved,data) {
    if (saved.document && saved.document !== 'FHIR export' && fhirResult(saved,data))
      return {...saved,document:'FHIR export'};
  }

  // Use the source namespace, even when a combined chart remaps note IDs.
  // An ordinary manual note or a medication review cannot enter this path.
  const sourceMedication = n=>!!n && !n.review && (
    /^Medication(Request|Statement|Administration)\//.test(n.source||'') ||
    n.kind==='Order' && /^CDA\/MedicationIntent\/[A-Za-z0-9_.-]+$/.test(n.source||'') ||
    n.kind==='Medication statement' && /^CDA\/Medication\/[A-Za-z0-9_.-]+$/.test(n.source||''));

  // Index by scoped source identity. A legacy FHIR copy can lack optional
  // fields that newer converters include. Only forgive omitted metadata
  // for an identified revision, never a changed reading or new timestamp.
  function archived(data) {
    const rows = new Map(), notes = new Map();
    function add(index,id,item) {
      if (!index.has(id)) index.set(id,[]);
      index.get(id).push(item);
    }
    for (const a of data.ledger?.archives || [])
      add(rows,a.meta.id,{row:data.history[a.index],meta:a.meta});
    for (const a of data.ledger?.priorNotes || []) add(notes,a.note.id,a);
    function seenRow(row,meta) {
      return rows.get(meta.id)?.some(saved=>{
        if (!equal(row,saved.row)) return false;
        if (equal(meta,saved.meta)) return true;
        if (!fhirResult(saved.meta,data)) return false;
        const {document,...incoming} = meta, prior = {...saved.meta};
        delete prior.document;
        if (meta.revision) {
          if (!meta.updated && !meta.sourceStatus) delete prior.updated;
          if (!meta.sourceStatus) delete prior.sourceStatus;
        }
        return equal(incoming,prior);
      });
    }
    function seenNote(note,details) {
      return notes.get(note.id)?.some(saved=>{
        if (!equal(details,saved.encounter || {})) return false;
        const prior = {...currentNote(saved.note)};
        if (fhirId(data,note.id) && /^fhir-[a-f0-9]{40}$/.test(note.revision)) {
          if (!note.updated) delete prior.updated;
          if (!note.sourceVersion) delete prior.sourceVersion;
        }
        return equal(currentNote(note),prior);
      });
    }
    return {rows,notes,seenRow,seenNote};
  }

  // Do not sort opaque revision IDs. Recognize actual previous snapshots
  // without assuming that larger identifiers correspond to later releases.
  function preview(data, pkg) {
    const fictional = checkRecord(data, pkg);
    const equivalent = typeof Withdraw === 'undefined' ? equal : Withdraw.equal;
    const ledger = data.ledger;
    const manual = new Set(data.rows.filter(r => !meta(data,r).id).map(key));
    const neighbors = new Map();
    const include = (k,id) => {
      if (!neighbors.has(k)) neighbors.set(k,new Set());
      neighbors.get(k).add(id);
    };
    for (const item of ledger?.results || []) include(key(data.rows[item.index]),item.meta.id);
    const noteById = new Map(data.notes.map(n => [n.id,n]));
    const incomingNotes = list(pkg.notes, 100000).map(n => {
      const note = Vault.note(n);
      check(note.id && note.revision, 'Supply a stable identifier and revision for each clinical entry.');
      check(!noteById.has(note.id) || imported(data,note),
        'A clinical entry conflicts with a local note identifier. Keep the two sources separate.');
      return note;
    });
    const incoming = unique(incomingNotes, n => n.id, 'Review repeated clinical entries separately.');
    const visits = unique(list(pkg.encounters,100000).map(e => encounterDetails(e,incoming.get(e?.id))),
      e => e.id, 'Remove repeated visit details.');
    const visit = id => isVisit(incoming.get(id) || (imported(data,{id}) && noteById.get(id)));
    for (const n of incomingNotes) {
      if (n.visitId) check(visit(n.visitId), 'A clinical entry references an unavailable visit.');
      if (n.review?.evidenceId) {
        const evidence = incoming.get(n.review.evidenceId) || noteById.get(n.review.evidenceId);
        check(evidence && !evidence.review && (incoming.has(evidence.id) || imported(data,evidence)), 'A medication review references an unavailable entry.');
      }
    }
    const byOrigin = new Map((ledger?.results || []).map(item => [item.meta.id,item]));
    const savedLinks = new Map((data.links || []).map(link=>[link.key,link]));
    const {rows:versions,notes:priorNotes,seenRow,seenNote} = archived(data);
    const used = new Set();
    const entries = list(pkg.results, 1000000).map(item => {
      fields(item, ['row','meta']);
      const row = Intake.row(item.row);
      // Intake.row trims display fields. Never let that normalize a source
      // patient reference into a match, even on a single-file update.
      check(item.row.patient === pkg.patient,
        'A result does not have the exact source patient reference. Verify each chart separately.');
      const origin = metadata(item.meta,row), k = key(row);
      if (origin.visitId) check(visit(origin.visitId), 'A result references an unavailable visit.');
      check(!used.has(origin.id), 'Review repeated source identifiers in separate packages.');
      used.add(origin.id);
      const original = byOrigin.get(origin.id), prior = original && data.rows[original.index];
      check(!manual.has(k),
        'A local result shares these details. Reconcile it with the original before combining records.');
      include(k,origin.id);
      // In this authored exercise the first file is an explicitly withdrawn
      // field even if someone opens the amended file first. Never apply this
      // ordering to service-supplied IDs or infer it from a smaller version.
      const withdrawn = fictional && pkg.issuer==='fiction-gut-v2' &&
        origin.id==='gut-e0ece8e23ee79f260b6ecadf' && origin.revision==='1' &&
        original?.meta.revision==='2' && row.status==='missing' && !row.value &&
        prior?.status==='corrected' && prior.value==='11.7' && prior.date==='2022-09-21' &&
        row.test==='Hemoglobin' && prior.test===row.test && key(prior)===k;
      const kind = !prior ? 'new'
        : withdrawn ? 'stale'
        : equal(row,prior) && (origin.updated===original.meta.updated ||
          (!origin.updated && seenRow(row,origin))) && (equivalent(origin,original.meta) ||
          (origin.document === 'FHIR export' && equivalent(origin,defaultFhirMeta(original.meta,data)))) ? 'duplicate'
        : seenRow(row,origin) ? 'stale' : 'conflict';
      const entry = {type:'result', kind, row, prior, meta:origin, priorMeta:original?.meta};
      if (kind === 'conflict') {
        const link = savedLinks.get(original.key);
        if (link && !original.meta.visitId && !origin.visitId) entry.localLink = link;
        else if (link && (link.visitId !== origin.visitId || link.lab !== origin.lab))
          entry.changedLink = link;
      }
      return entry;
    });
    for (const entry of entries) {
      entry.simultaneous = neighbors.get(key(entry.row)).size > 1;
    }
    for (const note of incomingNotes) {
      const prior = noteById.get(note.id);
      const details = visits.get(note.id) || {};
      const previous = prior && encounter(data,prior);
      const kind = !prior ? 'new'
        : !(note.updated && !prior.updated) && equivalent(currentNote(note),currentNote(prior)) && equal(details,previous) ? 'duplicate'
        : seenNote(note,details) ? 'stale' : 'conflict';
      entries.push({type:'note', kind, row:note, prior, meta:details, priorMeta:previous});
    }
    check(entries.length, 'No results or notes to import. Check unavailable reports separately.');
    const roster = origins(pkg, entries.filter(e => e.type === 'result').map(e => e.meta),
      incomingNotes, [...visits.values()], ledger?.origins);
    const held = new Set(ledger?.held);
    if (held.size) for (const e of entries) if (e.type === 'result' && held.has(e.meta.id)) {
      e.kind = 'stale';
      e.disputed = versions.get(e.meta.id);
    }
    if (typeof Withdraw !== 'undefined') Withdraw.preview(data,entries,roster);
    // A matching cancellation can arrive before the reading. Automatically
    // archive late ORU evidence as before. The package reviewer also retains
    // unseen FHIR readings that match an explicit withdrawal.
    for (const e of entries) if (e.type === 'result' && e.kind === 'stale' &&
        e.blockedBy && !seenRow(e.row,e.meta)) {
      if (e.blockedBy.source?.startsWith('ORU/')) e.archiveRetired = true;
      else if (e.blockedBy.source?.startsWith('Observation/')) e.lateReading = true;
    }
    // A hold is not a withdrawal. Keep later evidence, including versions
    // delivered out of order, until a correction supersedes every dispute.
    if (held.size) for (const e of entries) {
      if (e.blockedBy || e.panelHold || !(e.disputed || e.extendsHold)) continue;
      if (!seenRow(e.row,e.meta)) {
        e.kind = 'conflict';
        if (e.panelBlocked) e.panelHold = true;
      }
    }
    // Share the scoped indexes only for this review, never across records.
    const history = e => e.type === 'note' ? priorNotes.get(e.row.id) : versions.get(e.meta.id);
    return {entries,roster,practice:fictional,history};
  }

  function apply(data, pkg, choices = []) {
    const {entries,roster,practice:fictional} = preview(data,pkg);
    const old = data.ledger;
    const notes = new Map(data.notes.map((n,i) => [n.id || i,n]));
    const rows = new Map(data.rows.map(row => [linkKey(data,row),row]));
    const history = data.history.slice(), archives = (old?.archives || []).slice();
    const held = new Set(old?.held);
    const priorNotes = (old?.priorNotes || []).slice();
    const links = new Map((data.links || []).map(l => [l.key,l]));
    const sources = new Map((old?.results || []).map(item => [item.meta.id,item]));
    const encounters = new Map((old?.encounters || []).map(e => [e.id,e]));
    const importedIds = new Set(old?.notes), changedSources = new Set();
    let changed = false;
    entries.forEach(({kind,type,row,prior,meta:origin,priorMeta,localLink,withdrawn,retireIds,panelHold,extraHeld,disputed,panelBlocked,blockedBy}, i) => {
      if (entries[i].archiveRetired || (entries[i].lateReading && choices[i]==='archive-withdrawn')) {
        archives.push({index:history.length,meta:origin});
        history.push(row);
        changed = true;
        return;
      }
      if (disputed && choices[i] === 'resolve') {
        check(!panelHold && !panelBlocked && !blockedBy && PackageReview.resolves(row,origin,disputed));
        held.delete(origin.id);
        kind = 'new';
      }
      if (kind === 'conflict') {
        if (disputed) check(choices[i] === 'hold', 'Keep all disputed versions until a newer correction resolves them.');
        if (panelHold) check(choices[i] === 'hold', 'A changed panel must be set aside as a whole.');
        if (type === 'result' && ['hold','archive'].includes(choices[i])) {
          // Both source versions survive, but an indeterminate version
          // order cannot supply a current point to charts or calculations.
          if (choices[i] === 'hold') {
            if (prior) {
              const k = linkKey(data,prior);
              rows.delete(k);
              links.delete(k);
              sources.delete(origin.id);
              archives.push({index:history.length,meta:priorMeta});
              history.push(prior);
            }
            held.add(origin.id);
            if (extraHeld?.length) {
              Withdraw.archive(extraHeld,{rows,links,archives,history,sources});
              for (const item of extraHeld) held.add(item.meta.id);
            }
          }
          archives.push({index:history.length,meta:origin});
          history.push(row);
          changed = true;
          return;
        }
        if (type==='note' && choices[i]==='archive-earlier') {
          // The source, kind and stable identity must agree. This branch can
          // only add history and cannot change active notes, links or status.
          check(prior && row.source===prior.source && row.kind===prior.kind && !row.review && !prior.review);
          priorNotes.push(origin.id ? {note:row,encounter:origin} : {note:row});
          changed = true;
          return;
        }
        if (type==='note' && ['hold-medication','archive-medication'].includes(choices[i])) {
          check(sourceMedication(prior));
          if (prior.source.startsWith('CDA/')) check(sourceMedication(row) && prior.source===row.source);
          if (choices[i] === 'archive-medication') {
            check(row.source === prior.source && !row.review && !origin.id && prior.status !== 'entered-in-error');
            priorNotes.push({note:row});
            changed = true;
            return;
          }
          if (prior.status !== 'unresolved') priorNotes.push({note:prior});
          priorNotes.push({note:row});
          // Preserve both documents in History. No administration can be
          // counted from competing statuses or incompatible encounter links.
          notes.set(row.id,{kind:prior.kind,date:'',id:prior.id,source:prior.source,status:'unresolved',
            revision:'unresolved',text:'The source supplied conflicting medication records. See the versions in History.'});
          changedSources.add(row.id);
          changed = true;
          return;
        }
        if (localLink) check(['replace-linked','replace-unlinked','keep'].includes(choices[i]),
          'Confirm whether the corrected result still belongs to the linked visit.');
        else check(['replace','keep'].includes(choices[i]), 'Choose a decision for each conflict.');
        if (choices[i] === 'keep') return;
      } else if (kind !== 'new') return;
      changed = true;
      if (type === 'note') {
        if (withdrawn) Withdraw.archive(withdrawn,{rows,links,archives,history,sources});
        for (const id of retireIds || []) held.delete(id);
        if (prior) {
          changedSources.add(row.id);
          priorNotes.push(priorMeta.id ? {note:prior,encounter:priorMeta} : {note:prior});
        }
        notes.set(row.id,row);
        importedIds.add(row.id);
        encounters.delete(row.id);
        if (origin.id) encounters.set(row.id,origin);
        return;
      }
      if (prior) {
        const oldKey = linkKey(data,prior);
        rows.delete(oldKey);
        links.delete(oldKey);
        archives.push({index:history.length, meta:priorMeta});
        history.push(prior);
      }
      const k = rows.has(key(row)) ? distinctKey(row,origin.id) : key(row);
      sources.set(origin.id,{key:k,meta:origin});
      rows.set(k,row);
      if (origin.visitId) links.set(k,{key:k,visitId:origin.visitId,lab:origin.lab});
      else if (localLink && choices[i] === 'replace-linked')
        links.set(k,{key:k,visitId:localLink.visitId,lab:localLink.lab});
    });

    if (!changed) return data;
    // Prevent mixed decisions from producing dangling links when a visit is
    // reclassified. Prior, confirmed links remain separate from nearby dates.
    for (const note of notes.values()) {
      if (note.visitId && importedIds.has(note.id))
        check(isVisit(notes.get(note.visitId)), 'Recheck selected visits and linked entries together.');
    }
    const positions = new Map([...rows.keys()].map((k,i) => [k,i]));
    const results = [...sources.values()].map(item => ({...item,index:positions.get(item.key)}));
    const next = {
      patient:pkg.patient, rows:[...rows.values()], history, links:[...links.values()],
      notes:[...notes.values()].map(n => n.review &&
        (n.review.state !== 'historical' || changedSources.has(n.review.evidenceId)) ? currentNote(n) : n),
      ledger:{
        version:1, issuer:pkg.issuer, results, archives,
        notes:[...importedIds], encounters:[...encounters.values()], priorNotes,
        warnings:[...new Set([...(old?.warnings || []), ...pkg.warnings])]
      }
    };
    if (held.size) next.ledger.held = [...held];
    if (fictional) next.ledger.practice = true;
    if (data.exports) next.exports = data.exports;
    if (data.repairs) next.repairs = data.repairs;
    if (roster) {
      const used = new Set([...results,...archives].map(item => item.meta.id));
      for (const id of importedIds) used.add(id);
      next.ledger.origins = {...roster,entries:roster.entries.filter(ref => ref.id[2]==='e' || used.has(ref.id))};
    }
    if (data.focus) {
      const current = new Set(next.rows.map(r => series(next,r)));
      next.focus = {...data.focus, keys:data.focus.keys.filter(k => current.has(k))};
    }
    if (data.agentLabels) {
      const labels = Agent.prune(next,data.agentLabels);
      if (labels.length) next.agentLabels = labels;
    }
    return Vault.record(next);
  }

  // The reserved synthetic FHIR namespace uses both
  // a fictional subject and its matching non-routable test issuer. This
  // allows fictional charts together only within an all-fiction roster.
  function trial(patient,issuer) {
    const pair=/^Patient\/Fiction-([A-Za-z0-9-]{1,55})$/.exec(patient);
    return !!pair && issuer==='https://'+pair[1].toLowerCase()+'.example.invalid/fhir/R4';
  }
  const labeled = data => practice(data) || trial(data.patient,data.ledger?.issuer) ||
    !!data.ledger?.origins?.sources.some(s=>trial(s.patient,s.issuer));
  return Object.freeze({parse, preview, apply, validate, meta, encounter, imported, series, trial, labeled, sourceMedication,
    key:linkKey, episodeNote, stage, printSelection, qualitative, displaySource, origin, practice, practiceAlias});
})();
