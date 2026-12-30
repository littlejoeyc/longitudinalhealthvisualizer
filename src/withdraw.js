// SPDX-License-Identifier: 0BSD
// An explicit FHIR Observation withdrawal covers the resource and its own
// components. Separate hasMember references remain independent observations.
const Withdraw = (() => {
  'use strict';

  const oruId = /^[a-f0-9]{64}$/;
  const oruLocator = /^[a-f0-9]{64}\/OBX\/[1-9]\d*$/;
  const fhirId = /^fhir-[0-9a-f]{40}$/;
  const locator = /^(Observation\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9.-]{1,64})(?:\/component\/(?:0|[1-9]\d{0,3}))?$/;
  const priorRows = new WeakSet();
  function check(condition, message = 'Check the source identity and status of a withdrawn observation.') {
    if (!condition) throw Error(message);
  }

  // The source instant can establish revision order. A collection date,
  // missing offset or opaque version identifier cannot stand in for it.
  function updated(value) {
    check(typeof value === 'string' && Intake.calendar(value.slice(0,10)) &&
      /^T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(value.slice(10)) &&
      !value.endsWith('-00:00'), 'Check the source update date, time and offset.');
  }

  // The earlier viewer omitted the update instant. Do not manufacture a
  // discrepancy when reprocessing an otherwise identical legacy snapshot.
  function equal(a,b) {
    if (a && b && !!a.updated !== !!b.updated) {
      const {updated:one, ...left} = a, {updated:two, ...right} = b;
      return JSON.stringify(left) === JSON.stringify(right);
    }
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function namespace(roster) {
    // Ledger validates the roster before this call. In a combined record
    // identical resource paths in two different source charts never match.
    const ids = roster && new Map(roster.entries.map(ref => [ref.id,ref.originalId]));
    const original = id => ids ? ids.get(id) : id;
    const key = (id,path) => (ids ? id.slice(0,2) : '') + path;
    function resource(meta) {
      // Earlier prepared ORU packages carry a stable result ID and a
      // message-local locator. Only the former survives message reordering.
      const id = original(meta.id);
      if (oruId.test(id) && oruLocator.test(meta.locator)) return key(meta.id,'ORU/'+id);
      if (!fhirId.test(id)) return;
      const path = locator.exec(meta.locator);
      if (path) return key(meta.id,path[1]);
    }
    function notice(note) {
      const disposition = ['cancelled','entered-in-error'].includes(note.status);
      if (note.kind !== 'Withdrawal') {
        check(!disposition || !fhirId.test(original(note.id)) || !locator.test(note.source));
        return;
      }
      const id = original(note.id);
      if (/^oru-[a-f0-9]{64}$/.test(id)) {
        const code = note.status === 'cancelled' ? 'D' : 'W';
        check(note.source === 'ORU/' + id.slice(4) && oruId.test(note.revision) &&
          disposition && note.date === '' &&
          note.text === 'ORU · OBX-11 ' + code + '. Do not use this result.' &&
          Object.keys(note).every(field =>
            ['kind','date','text','id','revision','source','status'].includes(field)));
        return key(note.id,note.source);
      }
      check(fhirId.test(original(note.id)) && fhirId.test(note.revision) &&
        note.source && locator.exec(note.source)?.[1] === note.source &&
        disposition && note.date === '' &&
        note.text === 'Observation · ' + note.status + '. Do not use this result or its components.' &&
        Object.keys(note).every(field =>
          ['kind','date','text','id','revision','source','status','updated'].includes(field)));
      return key(note.id,note.source);
    }
    // Only an imported grouping-only panel can share its source with a
    // later withdrawal. Its separately issued members remain independent.
    function panel(note) {
      if (note?.kind==='Clinical note' && note.topic==='Observation panel' &&
          ['final','amended','corrected'].includes(note.status) &&
          fhirId.test(original(note.id)) && note.source && locator.exec(note.source)?.[1]===note.source)
        return key(note.id,note.source);
    }
    return {notice,resource,panel,position:meta=>key(meta.id,meta.locator)};
  }

  function notices(ledger,notes,notice) {
    const result = new Map();
    const imported = new Set(ledger?.notes);
    for (const note of notes) {
      if (!imported.has(note.id)) continue;
      const path = notice(note);
      if (!path) continue;
      check(!result.has(path));
      result.set(path,note);
    }
    return result;
  }

  // Group held identities by the parent Observation, never by the display
  // name, code, component position or a matching collection date.
  function heldResources(ledger,resource) {
    const held = new Set(ledger?.held), groups = new Map(), versions = new Map();
    for (const {meta} of ledger?.archives || []) {
      if (!held.has(meta.id)) continue;
      const path = resource(meta);
      if (path) {
        if (!groups.has(path)) groups.set(path,new Set());
        groups.get(path).add(meta.id);
      }
      const item = versions.get(meta.id);
      if (item) {
        check(item.path === path, 'A result cannot change its source observation.');
        item.count++;
      } else versions.set(meta.id,{path,count:1});
    }
    // An identifier that only appears in one version of a revised panel
    // cannot have a pair of archived rows of its own. Require a second
    // distinct held source identity under this exact parent instead.
    for (const id of held) {
      const item = versions.get(id);
      check(item && (item.count >= 2 || groups.get(item.path)?.size >= 2),
        'A result set aside for review needs both versions or related panel evidence.');
    }
    return groups;
  }

  function validate(ledger,data) {
    const {notice,resource,panel} = namespace(ledger.origins);
    const saved = notices(ledger,data.notes,notice);
    const byId = new Map(data.notes.map(n => [n.id,n]));
    for (const {note} of ledger.priorNotes) {
      const current = byId.get(note.id);
      if (note.kind === 'Withdrawal' || current?.kind === 'Withdrawal')
        check((notice(note) || panel(note)) === notice(current));
    }
    heldResources(ledger,resource);
    const current = new Set(ledger.held);
    for (const {meta} of ledger.results) {
      check(!saved.has(resource(meta)), 'A withdrawn observation cannot remain in current results.');
      current.add(meta.id);
    }
    for (const {meta} of ledger.archives) {
      // An orphaned historical source needs affirmative evidence of its
      // disposition. The presence of an unrelated warning is insufficient.
      const withdrawn = saved.has(resource(meta));
      check(!withdrawn || !current.has(meta.id), 'A withdrawn result cannot have an active source ID.');
      check(current.has(meta.id) || withdrawn,
        'A prior result has no current result, unresolved versions or matching withdrawal.');
    }
    for (const row of data.history) priorRows.add(row);
  }

  function preview(data,entries,roster) {
    const {notice,resource,panel,position} = namespace(roster);
    const saved = notices(data.ledger,data.notes,notice);
    const incoming = new Map(), positions = new Set();
    const panels = new Set(data.notes.map(panel).filter(Boolean));
    const changedForm = 'A grouping panel and a measured result share a source identifier. Check their revisions before importing.';
    for (const entry of entries) {
      if (entry.type === 'result') {
        // Distinct components may reorder between revisions. Within one
        // export a given source slot can supply at most one reading.
        const path = resource(entry.meta);
        check(!entry.priorMeta || resource(entry.priorMeta) === path,
          'A result cannot change its source observation.');
        if (path) {
          const slot = position(entry.meta);
          check(!positions.has(slot), 'Repeated FHIR reading. Check the source observation and component positions.');
          positions.add(slot);
        }
        continue;
      }
      const path = notice(entry.row);
      const grouping=panel(entry.row);
      if (grouping && entry.prior?.kind==='Withdrawal') {
        check(grouping===notice(entry.prior));
        entry.kind='stale';
        continue;
      }
      if (grouping) panels.add(grouping);
      if (entry.prior && (path || entry.prior.kind === 'Withdrawal'))
        check(path === (notice(entry.prior) || panel(entry.prior)));
      if (!path) continue;
      check(!incoming.has(path) && (!saved.has(path) || saved.get(path).id === entry.row.id));
      entry.withdrawn = [];
      incoming.set(path,entry);
    }
    if (panels.size) {
      for (const {meta} of data.ledger?.results || []) check(!panels.has(resource(meta)),changedForm);
      for (const entry of entries) if (entry.type==='result') check(!panels.has(resource(entry.meta)),changedForm);
    }
    if (!incoming.size && !data.ledger) return;
    const pending = heldResources(data.ledger,resource);
    const active = new Map(), readings = new Map(), panelPaths = new Set();
    const retired = new Map(), held = new Set(data.ledger?.held), heldPaths = new Map();
    for (const {meta} of data.ledger?.archives || []) {
      const path = resource(meta), marker = saved.get(path);
      if (path && held.has(meta.id)) {
        heldPaths.set(meta.id,path);
        if (meta.locator.includes('/component/')) panelPaths.add(path);
      }
      if (incoming.has(path) && held.delete(meta.id)) {
        // All versions are already in History. An accepted withdrawal now
        // supplies their disposition without reactivating any of them.
        const entry = incoming.get(path);
        (entry.retireIds ||= []).push(meta.id);
      }
      if (marker) retired.set(meta.id,marker);
    }
    for (const {index,meta,key} of data.ledger?.results || []) {
      const path = resource(meta);
      if (!path) continue;
      const item = {row:data.rows[index],meta,key}, entry = incoming.get(path);
      if (entry) {
        entry.kind = 'conflict';
        entry.withdrawn.push(item);
      } else {
        if (!active.has(path)) active.set(path,[]);
        active.get(path).push(item);
      }
    }
    // Only a single main reading with the same identity can be considered
    // for a later, unambiguous correction. A new panel cannot resolve it.
    const standalone = new Set([...pending].filter(([path,ids]) =>
      ids.size===1 && !panelPaths.has(path) && !active.has(path)).map(([path])=>path));
    if (pending.size) for (const entry of entries) {
      if (entry.type !== 'result') continue;
      const path = resource(entry.meta), ids = pending.get(path);
      check(!heldPaths.has(entry.meta.id) || heldPaths.get(entry.meta.id) === path,
        'A result cannot change its source observation.');
      if (ids && (ids.size > 1 || active.has(path) || !ids.has(entry.meta.id) ||
          entry.meta.locator.includes('/component/'))) panelPaths.add(path);
    }
    // A later correction can resolve a disputed component only when the
    // complete Observation membership is proven unchanged in every version.
    // Group by source resource, never by the panel's display name. Missing
    // or reused version evidence leaves the original panel block in place.
    if (panelPaths.size && typeof PackageReview!=='undefined') {
      const groups=new Map();
      for (const entry of entries) {
        if (entry.type!=='result') continue;
        const path=resource(entry.meta);
        if (!panelPaths.has(path)) continue;
        if (!groups.has(path)) groups.set(path,{items:new Map(),versions:new Map(),valid:true});
        const group=groups.get(path);
        group.items.set(entry.meta.id,entry);
      }
      const collect=(meta,row)=>{
        const group=groups.get(resource(meta));
        if (!group) return;
        const {items,versions}=group, entry=items.get(meta.id);
        if (!entry || !meta.revision || !entry.meta.revision || entry.meta.revision===meta.revision ||
            entry.localLink || entry.changedLink ||
            !PackageReview.resolves(entry.row,entry.meta,[{meta,row}])) {
          group.valid=false;
          return;
        }
        if (!versions.has(meta.revision)) versions.set(meta.revision,new Map());
        const version=versions.get(meta.revision);
        if (version.has(meta.id)) group.valid=false;
        version.set(meta.id,meta);
      };
      for (const {meta,index} of data.ledger.archives) collect(meta,data.history[index]);
      for (const {meta,index} of data.ledger.results) collect(meta,data.rows[index]);
      const coherent=metadata=>new Set(metadata.map(m=>JSON.stringify([m.revision,m.updated,m.issued]))).size===1;
      for (const [path,{items,versions,valid}] of groups) {
        if (valid && versions.size>=2 && coherent([...items.values()].map(e=>e.meta)) &&
            [...versions.values()].every(v=>v.size===items.size && coherent([...v.values()])))
          panelPaths.delete(path);
      }
    }
    for (const entry of entries) {
      if (entry.type !== 'result') continue;
      const path = resource(entry.meta);
      if (panelPaths.has(path)) entry.panelBlocked = true;
      check(!incoming.has(path),
        'A result and its withdrawal appear together. Review these source files in separate batches.');
      // A replay must not recreate a result even if the document label,
      // component order, source version or value changed in the export.
      const blocked = saved.get(path) || retired.get(entry.meta.id);
      if (blocked) {
        entry.kind = 'stale';
        entry.blockedBy = blocked;
      } else if (path && pending.has(path) && !active.has(path)) {
        // Keep new components of a formerly standalone dispute. Their
        // archived identities preserve the panel hold after reopening.
        if (panelPaths.has(path) && standalone.has(path)) entry.extendsHold = true;
        entry.kind = 'stale';
      } else if (active.has(path)) {
        if (!readings.has(path)) readings.set(path,[]);
        readings.get(path).push(entry);
      }
    }
    for (const [path,items] of readings) {
      const prior = active.get(path);
      const previous = new Set(prior.map(item => item.meta.id));
      for (const id of pending.get(path) || []) previous.add(id);
      if (items.length === previous.size && items.every(e => previous.has(e.meta.id))) continue;

      // Renaming an uncoded component or removing a value can change the
      // membership of an Observation. Preserve both complete versions as
      // evidence without guessing which old component maps to which new one.
      const ids = new Set(items.map(e => e.meta.id));
      const omitted = prior.filter(item => !ids.has(item.meta.id));
      if (omitted.length) items[0].extraHeld = omitted;
      for (const entry of items) {
        entry.panelHold = true;
        entry.kind = 'conflict';
      }
    }
  }

  function archive(withdrawn, {rows,links,archives,history,sources}) {
    for (const {row,meta,key} of withdrawn) {
      check(rows.get(key) === row && sources.get(meta.id)?.key === key);
      rows.delete(key);
      links.delete(key);
      sources.delete(meta.id);
      archives.push({index:history.length,meta});
      history.push(row);
    }
  }

  function checkSelection(rows) {
    check(rows.every(row => !priorRows.has(row)), 'Use current results only in a visit summary.');
  }
  return Object.freeze({preview,archive,validate,checkSelection,updated,equal});
})();
