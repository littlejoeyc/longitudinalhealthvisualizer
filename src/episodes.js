// SPDX-License-Identifier: 0BSD
const Episodes = (() => {
  'use strict';

  // Keep the recorded calendar even when offsets differ. Use UTC instants
  // only for comparisons between two clocks carrying explicit offsets.
  const day = d => Date.parse(d) / 86400000;
  const billion = 1000000000n;
  function clock(value) {
    const match = /^(.{10})T(\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d:\d\d)?$/.exec(value);
    if (!match) return null;
    const [,date,hh,mm,ss,part,zone] = match;
    if (zone === '-00:00' || (zone && zone !== 'Z' && zone.slice(1) > '14:00')) return null;
    const seconds = Date.parse(date + 'T' + hh + ':' + mm + ':' + (ss || '00') + (zone || 'Z')) / 1000;
    if (!Number.isInteger(seconds)) return null;
    return {zoned:!!zone, minute:!ss, ns:BigInt(seconds)*billion + BigInt((part || '').padEnd(9,'0'))};
  }
  const stamp = r => r.time ? clock(r.date + 'T' + r.time) : null;
  const consistent = (a,b) => a && b && !a.unknown && !b.unknown && a.zoned === b.zoned;
  function overlapsMinute(a,b) {
    if (a.minute === b.minute) return false;
    const gap = a.minute ? b.ns - a.ns : a.ns - b.ns;
    return gap >= 0n && gap < 60n*billion;
  }
  const boundary = value => clock(value) || (value.includes('T') ? {unknown:true} : null);
  function hours(row, anchor) {
    const a = stamp(row), b = clock(anchor);
    if (!consistent(a,b) || !a.zoned || overlapsMinute(a,b)) return null;
    return Number(a.ns-b.ns) / 3.6e12;
  }

  // Compute the exact signed difference of the viewer's decimal strings.
  function difference(first,last) {
    const units = value => {
      const [whole, fraction = ''] = value.split('.');
      return BigInt(whole + fraction.padEnd(12,'0'));
    };
    const d = units(last.value) - units(first.value);
    if (!d) return '0';
    const digits = (d < 0n ? -d : d).toString().padStart(13,'0');
    return (d > 0n ? '+' : '-') + digits.slice(0,-12) + ('.' + digits.slice(-12)).replace(/\.?0+$/,'');
  }
  function edge(entries, latest) {
    if (!entries.length) return null;
    // One untimed reading on another date must not erase the offset
    // evidence between two known clocks. Mixed comparisons can disagree,
    // so only report an endpoint that strictly precedes (or follows) all.
    function better(a,b) {
      if (consistent(a.time,b.time)) {
        if (overlapsMinute(a.time,b.time)) return false;
        return latest ? a.time.ns > b.time.ns : a.time.ns < b.time.ns;
      }
      return latest ? a.row.date > b.row.date : a.row.date < b.row.date;
    }
    const best = entries.reduce((a,b) => better(b,a) ? b : a);
    return entries.every(e => e === best || better(best,e)) ? best.row : null;
  }
  function summarize(entries) {
    const numeric = entries.filter(e => e.exact);
    const first = edge(numeric,false), last = edge(numeric,true);
    return {rows:entries.map(e => e.row), exact:numeric.length, first, last,
      delta:first && last && first !== last ? difference(first,last) : null};
  }

  // Day edges are inclusive. Unknown times on a timed boundary are kept in a
  // separate bucket. A documented link never overrides the chronology.
  function classify(e,v) {
    const relation = (date,at) => {
      if (at && consistent(e.time,at)) {
        const gap = e.time.ns - at.ns;
        if (overlapsMinute(e.time,at)) return null;
        return gap < 0n ? -1 : gap > 0n ? 1 : 0;
      }
      if (e.day === date && at) return null;
      return e.day - date;
    };
    const start = relation(v.a,v.start), end = relation(v.b,v.end);
    if (start < 0 && end > 0) return 'uncertain';
    if (start < 0) return 'before';
    if (end > 0) return 'after';
    return start == null || end == null ? 'uncertain' : 'during';
  }

  function eligible(row) {
    return ['final','corrected'].includes(row.status) && !!row.unit && !row._meta?.qualitative &&
      !!row.source && !/^FHIR import$/i.test(row.source) &&
      !Dimensions.coding(row).conflict && (!row._meta?.unitCode || row.unit === row._meta.unitCode) &&
      /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(row.value);
  }

  function compare(visits,rows,days = 30) {
    if (!Number.isInteger(days) || days < 1 || days > 730) throw Error('Choose 1 to 730 calendar days.');
    if (new Set(visits.map(v => v.id)).size !== visits.length) throw Error('Select each visit once.');
    const first = rows.find(r => r.unit) || rows[0];
    const key = first && Dimensions.key(first);
    const entries = rows.map(row => {
      const gap = row.status === 'missing' && !row.unit && !row._meta?.qualitative && row._gapKey === key;
      if (!Intake.calendar(row.date) || row.patient !== first.patient || (!gap && Dimensions.key(row) !== key))
        throw Error('Choose a single comparable test series.');
      const exact = eligible(row);
      return {row, exact, day:day(row.date), time:stamp(row), seen:0};
    }).sort((a,b) => a.day-b.day);
    // Keep visit links independent of collection dates, even for records
    // outside the requested range. Find each window in the sorted series.
    const linked = new Map();
    for (const e of entries) if (e.row._visit) {
      if (!linked.has(e.row._visit)) linked.set(e.row._visit, []);
      linked.get(e.row._visit).push(e);
    }
    function lowerBound(target) {
      let lo = 0, hi = entries.length;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (entries[mid].day < target) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }
    const events = visits.map(visit => {
      const from = visit.start || visit.date;
      const through = visit.end || visit.through || visit.date;
      const date = from.slice(0,10), last = through.slice(0,10);
      const v = {a:day(date), b:day(last), start:boundary(from), end:boundary(through)};
      if (!visit.id || !Intake.calendar(date) || !Intake.calendar(last) || last < date ||
        date !== visit.date || (visit.through && visit.through !== last) ||
        (consistent(v.start,v.end) && v.start.ns > v.end.ns)) throw Error('Check the visit dates and times.');
      const bins = {before:[], during:[], after:[], uncertain:[]};
      const outside = (linked.get(visit.id) || [])
        .filter(e => e.day < v.a-days || e.day > v.b+days).map(e => e.row);
      for (let i = lowerBound(v.a-days); i < entries.length && entries[i].day <= v.b+days; i++) {
        const e = entries[i];
        const phase = classify(e,v);
        bins[phase].push(e);
        ++e.seen;
      }
      return {visit, from, through, outside, before:summarize(bins.before), after:summarize(bins.after),
        during:summarize(bins.during), uncertain:bins.uncertain.map(e => e.row),
        linked:summarize(bins.during.filter(e => e.row._visit === visit.id))};
    });
    return {events, days, distinct:entries.filter(e => e.seen).length, shared:entries.filter(e => e.seen > 1).length};
  }

  // Only the structured type classifies a visit. Imported display labels,
  // reasons and note text are retained for review, never for matching.
  function visits(data) {
    return data.notes.filter(n => ['Visit','Episode'].includes(n.kind) && n.id && Intake.calendar(n.date)).map(note => {
      const info = Ledger.encounter(data,note);
      const kind = info.kind || note.encounterKind || note.kind;
      const category = note.encounterKind || 'Other';
      const urgent = ['Emergency','Urgent'].includes(category);
      const admission = ['Admission','Planned admission'].includes(category);
      const outpatient = ['Clinic','Telehealth','Follow-up'].includes(category);
      const dates = note.through && note.through !== note.date ? note.date + ' – ' + note.through : note.date;
      return {...info,note,id:note.id,kind,category,date:note.date,through:note.through,urgent,admission,outpatient,
        acute:urgent || category === 'Admission',
        label:[dates,info.start?.split('T')[1],kind,note.topic !== kind && note.topic,note.source].filter(Boolean).join(' · ')};
    }).sort((a,b) => b.date.localeCompare(a.date));
  }

  function connection(a,b,index) {
    if (a.id === b.id) return '';
    if (a.episodeId && a.episodeId === b.episodeId) return 'Same episode';
    if (a.note.visitId === b.id || b.note.visitId === a.id) return 'Direct visit link';
    if (a.note.visitId && a.note.visitId === b.note.visitId && index.get(a.note.visitId)?.note.kind === 'Episode')
      return 'Same episode note';
    return '';
  }

  // Require a later date, or comparable clocks placing a same-day visit
  // strictly past the recorded end. A date by itself cannot settle a tie.
  function follows(endDay,end,startDay,start) {
    if (startDay < endDay) return false;
    if (consistent(end,start)) return start.ns > end.ns && !overlapsMinute(start,end);
    return startDay > endDay;
  }
  const later = (a,b) => follows(a.through || a.date,clock(a.end),b.date,clock(b.start));
  const laterDraw = (a,b) => follows(a.date,stamp(a),b.date,stamp(b));
  const openVisit = v => !v.end && !v.through && /^(in[- ]?progress|on[- ]?leave)$/i.test((v.note.status || '').trim());
  const afterVisit = (v,r) => !openVisit(v) && follows(v.through || v.date,clock(v.end),r.date,stamp(r));
  const beforeVisit = (r,v) => follows(r.date,stamp(r),v.date,clock(v.start));

  function canPair(anchor,v) {
    const inactive = visit => /^(planned|cancelled|canceled|entered[- ]in[- ]error|not[- ]done|no[- ]show|unknown)\b/i.test((visit.note.status || '').trim());
    return !!(anchor?.acute && v && v.id !== anchor.id && !v.acute && !v.admission &&
      (v.note.kind === 'Visit' || v.outpatient) && later(anchor,v) && !inactive(anchor) && !inactive(v));
  }

  function pairs(items,rows,selected,confirmed = new Map()) {
    if (rows.length && !Dimensions.compatible(rows)) throw Error('Choose a single comparable test series.');
    const index = new Map(items.map(v => [v.id,v]));
    const byVisit = new Map();
    for (const row of rows) if (index.has(row._visit)) {
      if (!byVisit.has(row._visit)) byVisit.set(row._visit,[]);
      byVisit.get(row._visit).push(row);
    }
    const cache = new Map();
    function entry(v) {
      if (!cache.has(v)) {
        const direct = byVisit.get(v.id) || [];
        const event = compare([v],direct).events[0];
        // Find the first reported draw before filtering by visit boundaries.
        // An earlier bound, text finding or untimed draw must not disappear
        // just because a later exact measurement is easier to place.
        const inVisit = new Set(event.linked.rows);
        const reported = direct.filter(r => r.status !== 'missing' || r._meta?.qualitative)
          .map(row => ({row,time:stamp(row)}));
        const first = edge(reported,false);
        cache.set(v,{visit:v,direct,inVisit,reported,first:inVisit.has(first) ? first : null});
      }
      return cache.get(v);
    }
    const selectedAcute = items.filter(v => selected.has(v.id) && v.acute);
    // Include a stay as a separate row in its emergency episode, without
    // presenting the same follow-up again as a second suggested pairing.
    const anchors = selectedAcute.filter(v => v.urgent || confirmed.has(v.id) ||
      !selectedAcute.some(a => a.urgent && a.date <= v.date && connection(a,v,index)));
    return anchors.map(anchor => {
      const related = items.filter(v => connection(anchor,v,index));
      const canChoose = v => canPair(anchor,v);
      const stays = related.filter(v => v.category === 'Admission');
      const candidates = related.filter(v => v.outpatient && canChoose(v) &&
        !stays.some(stay => !later(stay,v) && !later(v,stay)));
      const earliest = edge(candidates.flatMap(v => entry(v).reported),false);
      const initial = entry(anchor), first = initial.first;
      // A dated encounter and a timed specimen can disagree across offsets.
      // Both must be on the same side of each relevant boundary, including
      // when the family has selected these two visits explicitly.
      function ordered(v) {
        const last = entry(v).first;
        if (!last || openVisit(v) || !afterVisit(anchor,last)) return false;
        if (initial.reported.length && (!first || !beforeVisit(first,v) || !laterDraw(first,last))) return false;
        return stays.every(stay => (later(stay,v) && afterVisit(stay,last)) ||
          (later(v,stay) && beforeVisit(last,stay)));
      }
      const next = earliest && index.get(earliest._visit);
      const suggested = next && entry(next).first === earliest && ordered(next) ? next : null;
      const choice = index.get(confirmed.get(anchor.id));
      const approved = choice && canChoose(choice) ? choice : null;
      const target = approved || suggested;
      const recorded = target && connection(anchor,target,index);
      if (target && !recorded) related.push(target);
      const tracks = [anchor,...related].sort((a,b) => (a.start || a.date).localeCompare(b.start || b.date))
        .map(v => ({...entry(v),link:connection(anchor,v,index)}));
      const last = target && entry(target).first;
      const delta = approved && first && last && ordered(approved) && eligible(first) && eligible(last)
        ? difference(first,last) : null;
      return {anchor,tracks,suggested,approved,target,recorded,canChoose,delta,
        gap:target ? day(target.date)-day(anchor.date) : null};
    });
  }

  // Evidence must be explicit. Medication reviews may cite a visit directly,
  // or a note that links to the visit. Carry stale-source warnings forward.
  function care(notes) {
    const groups = new Map();
    const add = (id,item) => {
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(item);
    };
    for (const note of notes) {
      if (note.review) {
        const review = Care.checkReview(note,notes);
        const source = review.source;
        // A changed note may have moved to a different visit. Keep unresolved
        // reviews in Medications without attributing them to the new visit.
        if (!source?.revision || note.review.evidenceRevision !== source.revision) continue;
        const id = source && (['Visit','Episode'].includes(source.kind) ? source.id : source.visitId);
        if (id) add(id,{note,...review});
      } else if (note.visitId && ['Medication','Treatment','Order','Procedure','Administration'].includes(note.kind)) {
        add(note.visitId,{note});
      }
    }
    return groups;
  }

  // Only rows in the selected windows are exported. Stable report identifiers,
  // alias, free text notes and treatment decisions stay out of this extract.
  function *scope(comparison,linked) {
    for (const e of comparison.events) {
      const middle = linked ? e.linked : e.during;
      for (const [name,phase] of [['before',e.before],['during',middle],['after',e.after]])
        for (const row of phase.rows) yield {e,name,phase,row};
      for (const row of e.uncertain)
        if (!linked || row._visit === e.visit.id) yield {e,name:'uncertain',row};
    }
  }
  function inventory(comparison,linked) {
    const occurrences = new Map(), visits = new Set();
    let n = 0;
    for (const {row,e} of scope(comparison,linked)) {
      if (++n > 25000) throw Error('Choose fewer visits or a shorter window to export up to 25,000 rows.');
      occurrences.set(row,(occurrences.get(row) || 0)+1);
      visits.add(e);
    }
    return {n,occurrences,visits};
  }
  function quote(value) {
    let s = String(value ?? '');
    if (/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(s) && !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g,'""') + '"';
  }
  function csv(comparison,linked = false,practice) {
    const {occurrences} = inventory(comparison,linked);
    const local = (prefix,keys = new Map()) => item => {
      if (!item) return '';
      if (!keys.has(item)) keys.set(item,prefix + (keys.size+1));
      return keys.get(item);
    };
    const result = local('R'), visit = local('V'), episode = local('E');
    const out = [];
    let size = 0;
    for (const {e,name,phase,row} of scope(comparison,linked)) {
      // The UI supplies the validated ledger designation. Direct comparisons
      // also retain the label when passed only their original rows.
      const fictional = Ledger.practiceAlias(row.patient);
      if (practice === undefined) practice = fictional;
      if (fictional !== practice) throw Error('Keep fictional practice and personal results separate.');
      const meta = row._meta || {};
      const data = {
        visit:visit(e),episode:episode(e.visit.episodeId),kind:e.visit.kind,
        start:e.from,end:e.visit.end || e.visit.through || '',last_date:e.through.slice(0,10),
        days_each_side:comparison.days,linked_inside_only:linked,phase:name,
        result:result(row),windows:occurrences.get(row),
        relationship:row._visit === e.visit.id ? 'here' : row._visit ? 'elsewhere' : 'unlinked',
        days_from_start:day(row.date)-day(e.visit.date),days_from_last_date:day(row.date)-day(e.through.slice(0,10)),
        hours_from_start:hours(row,e.from),hours_from_end:hours(row,e.through),
        date:row.date,time:row.time,test:row.test,unit:row.unit,source:row.source,specimen:row.specimen,
        method:meta.method,code:row.code,system:meta.system,panel:row.panel,
        status:meta.qualitative ? 'qualitative' : row.status,value:row.value,qualitative:meta.qualitative,
        low:row.low,high:row.high,flag:row.flag,eligible:!!phase && eligible(row),
        phase_first:result(phase?.first),phase_last:result(phase?.last),phase_change:phase?.delta
      };
      if (practice || Ledger.trial(row.patient,meta.issuer)) data.fictional_practice = 'Fictional practice';
      if (!out.length) out.push(Object.keys(data).map(quote).join(','));
      const line = Object.values(data).map(quote).join(',');
      size += line.length + 2;
      if (size > 12000000) throw Error('The comparison is too large. Choose fewer visits or a shorter window.');
      out.push(line);
    }
    if (!out.length) throw Error('No readings are included in these windows.');
    return out.join('\r\n')+'\r\n';
  }

  function confirm(x,comparison,linked,label) {
    let info;
    try { info = inventory(comparison,linked); }
    catch (error) { x.notify(error.message); return; }
    if (!info.n) return x.notify('No readings are included in these windows.');
    const box = x.input('checkbox',{required:true});
    x.modal('Export this comparison?',x.form('Download comparison CSV',() => {
      if (!box.checked) throw Error('Confirm that you want an unencrypted copy.');
      const practice = Ledger.practice(x.data);
      const text = csv(comparison,linked,practice);
      return () => {
        x.download((Ledger.labeled(x.data) ? 'fictional-practice-comparison-' : 'comparison-') + Vault.newId().slice(0,12) + '.csv',text,'text/csv;charset=utf-8');
        x.dismiss();
      };
    }, x.line(label),x.line(x.join([info.visits.size + ' of ' + comparison.events.length + ' selected visits with readings',
      x.count(comparison.days,'day') + ' on each side',x.count(info.occurrences.size,'distinct result'),x.count(info.n,'row')])),
    x.line('This unencrypted file contains visit dates and types, reported values, source details, timing and calculated changes. It can identify a person. Keep it in a private folder outside the project and import as text.','notice'),
    x.line('Includes all selected pages. The same result appears once per matching visit window. Before and after include nearby readings, even if linked elsewhere. ' +
      (linked ? 'Inside the visit and for uncertain times, only linked readings are included.' :
        'Includes unlinked readings and uncertain times.')),
    x.line('Leaves out family pair choices, notes, treatment entries, alias, original record IDs, older versions and readings outside the selected windows.'),
    x.destinationWarning(),
    x.check('I want an unencrypted copy of this comparison.',box)));
  }

  function view(x) {
    const {el, div, button, input, select, field, check, line, title, tag, join, count} = x;
    const small = text => el('small',{class:'muted'},text);
    const allVisits = x.data.notes.filter(n => ['Visit','Episode'].includes(n.kind));
    const items = visits(x.data);
    if (!items.length) return div('panel stack',title('Compare visits'),
      line('Choose Visit or Episode in Clinical Notes and save an exact date. Approximate dates stay in your notes.'),
      div('row',button('Open Clinical Notes',() => x.go('notes'))));
    const groups = x.groupRows().filter(g => g.rows.length);
    if (!groups.length) return div('panel stack',title('Compare visits'),
      line('Add results to see how one measurement changed around visits.'),
      div('row',button('Open Results',() => x.go('results'))));
    const byId = new Map(items.map(v => [v.id,v]));
    const treatment = care(x.data.notes);
    const acute = items.filter(v => v.acute);
    const urgent = acute.filter(v => v.urgent);
    const initial = urgent.length ? urgent : acute.length ? acute : items.slice(0,3);
    const example = x.data.ledger?.practice && Analysis.example(x.data,groups);
    const suggested = example?.measurement?.rows.some(r => r._visit === example.visit) && byId.has(example.visit);
    const s = x.state.episodes ||= {
      ids:new Set(suggested ? [example.visit] : initial.map(v => v.id)),
      test:suggested ? example.measurement.key : '', days:30,
      linked:!suggested && urgent.length > 0 && x.data.rows.some(r => r._visit)
    };
    s.pairs ||= new Map();
    for (const id of s.ids) if (!byId.has(id)) s.ids.delete(id);
    const options = groups.map(g => {
      const r = g.rows.find(t => t.unit) || g.rows[0], m = r._meta || {};
      const hits = new Set(g.rows.filter(t => s.ids.has(t._visit)).map(t => t._visit)).size;
      return {key:g.key, hits, label:join([r.test,r.unit,r.source,r.specimen,m.bodySite,r.code,m.method,m.issuer,
        m.system && !r.code.startsWith(m.system + '|') && m.system,m.unitCode && m.unitCode !== r.unit && 'Check unit ' + m.unitCode])};
    });
    if (!groups.some(g => g.key === s.test)) s.test = x.state.episodesStale ? '' :
      x.data.focus?.keys?.find(key => groups.some(g => g.key === key)) ||
      options.reduce((best,o) => best.hits >= o.hits ? best : o).key;
    const measurements = options.map(o => [o.key,o.label]);
    if (!s.test) measurements.unshift(['','Choose a replacement measurement']);
    const test = select('Measurement',measurements,s.test,
      e => { s.test = e.target.value; changed(); });
    const spans = [...Array.from({length:30},(_,i) => i+1),60,90,180,365,730];
    const span = select('Days on each side',spans.map(n => [String(n),count(n,'day')]),String(s.days),
      e => { s.days = +e.target.value; changed(); });
    const only = input('checkbox',{checked:s.linked,onchange:e => { s.linked = e.target.checked; changed(); }});
    const choose = el('summary'), choices = div('ep-list');
    const episodes = div('panel stack ep-episodes');
    const stale = line('Some saved choices changed or are unavailable. Check the visits and choose a replacement measurement if needed.','notice');
    const summary = el('div',{class:'ep-summary',role:'status','aria-atomic':'true'});
    const cards = div('stack ep-cards'), pages = div('row'), actions = div('row');
    let matches;
    const query = input('search', {maxlength:100,placeholder:'Year, topic or care team',
      'aria-label':'Find visits',oninput:filter});
    const types = select('Visit type',[['','All visits'],['acute','Acute visits'],['urgent','Emergency or urgent'],
      ['admission','Admissions'],['outpatient','Outpatient or follow-up'],
      ...[...new Set(items.map(v => v.kind))].sort().map(k => ['type-' + k,k])],'',filter);
    function filter() {
      const words = query.value.toLowerCase().trim().split(/\s+/);
      matches = items.filter(v => (!types.value || (types.value.startsWith('type-') ? types.value === 'type-'+v.kind : v[types.value])) &&
        words.every(w => v.label.toLowerCase().includes(w)));
      choices.replaceChildren(...matches.map(v => check(v.label,input('checkbox',{checked:s.ids.has(v.id),
        onchange:e => { if (e.target.checked) s.ids.add(v.id); else s.ids.delete(v.id); changed(); }}))));
      if (!matches.length) choices.append(line('No matching visits. Try another year or visit type.'));
    }
    function pick(add) {
      if (add) for (const v of matches) s.ids.add(v.id);
      else s.ids.clear();
      filter();
      changed();
    }
    function result(row,event,caption,after = false) {
      const anchor = after ? event.through : event.from;
      const h = hours(row,anchor);
      const offset = h == null ? '' : (h ? Math.abs(h) < .01 ? 'Under 0.01' : Number(Math.abs(h).toFixed(2)) : '0') +
        ' h ' + (h < 0 ? 'before ' : h > 0 ? 'after ' : 'from ') + (after ? 'end' : 'start');
      const link = row._visit === event.visit.id ? 'Linked here' :
        row._visit ? join(['Linked elsewhere',byId.get(row._visit)?.category]) : 'No link';
      return el('button',{class:'ep-result',type:'button',onclick:() => x.detail(row)},
        small(join([caption,row.status === 'corrected' && 'Corrected',link])),
        el('strong',{},row._meta?.qualitative || x.valueOf(row)),small(join([x.when(row),offset])));
    }
    function phase(label, data, event, edgeName) {
      const tied = data.exact && (!data.first || !data.last);
      const empty = () => small(data.rows.length ? 'No eligible readings' : 'No results');
      const entry = (r,name) => r ? result(r,event,name,edgeName === 'first') :
        small(name + ' reading unclear');
      return div('ep-cell',div('row between',el('strong',{},label),small(data.exact + ' of ' + data.rows.length + ' eligible')),
        !data.exact ? empty() : edgeName ? entry(data[edgeName],'Nearest') :
          data.exact === 1 ? entry(data.first,'Only eligible reading') :
          !tied && data.rows.length <= 8 ? div('ep-pair',data.rows.map(r =>
            result(r,event,r === data.first ? 'First' : r === data.last ? 'Last' : 'Reading'))) :
            div('ep-pair',entry(data.first,'First'),entry(data.last,'Last')),
        !!tied && small('Check tied or missing times.'),
        data.delta !== null && !edgeName && el('strong',{class:'ep-delta'},'Last minus first eligible reading within visit · ' + data.delta + ' ' + data.first.unit));
    }
    function details(e) {
      const sections = [['Before',e.before.rows],['Visit dates',e.during.rows],['After',e.after.rows],
        ['Timing unclear',e.uncertain],['Linked outside window',e.outside]];
      const total = sections.reduce((sum,[,rows]) => sum+rows.length,0);
      if (!total) return null;
      const box = div('ep-more');
      let start = 0;
      const more = button('Show more results',() => fill(true),'small');
      function fill(refocus) {
        const batch = sections.flatMap(([caption,rows]) => rows.map(row => [caption,row]))
          .slice(start,start+12).map(([caption,r]) => result(r,e,caption,caption === 'After'));
        start += batch.length;
        box.append(...batch);
        more.hidden = start >= total;
        if (refocus) batch[0]?.focus();
      }
      return el('details',{ontoggle:event => { if (event.target.open && !start) fill(false); }},
        el('summary',{},'Review all results (' + total + ')'),box,more);
    }
    function linkedNotes(v) {
      const notes = x.data.notes.filter(n => n.visitId === v.id && !n.review &&
        ['Report','Clinical note','Missing report'].includes(n.kind)).sort((a,b) => a.date.localeCompare(b.date));
      if (!notes.length) return null;
      return el('details',{},el('summary',{},'Linked reports and clinical notes (' + notes.length + ')'),
        div('stack',notes.map(n => div('ep-care',
          el('strong',{},join([n.date,n.kind,n.topic,n.status])),line(n.text,'pre'),
          button('Open note',() => x.noteDetail(n),'small')))));
    }
    function decisions(v) {
      const records = treatment.get(v.id) || [];
      if (!records.length) return null;
      return el('details',{},el('summary',{},'Linked treatment and order entries (' + records.length + ')'),
        div('stack',line('An order alone cannot confirm that treatment was given.'),
          records.map(({note,source,issue}) => div('ep-care',
            el('strong',{},join([note.date,note.review?.name || note.kind,note.status])),
            source && source.date !== note.date && small(join(['Review ' + note.date, 'Source ' + source.date])),
            issue ? line('Check source · ' + issue,'notice') : line(note.review?.decision || note.text,'pre'),
            !issue && note.review?.monitoring && line('Monitoring · ' + note.review.monitoring),
            div('row',button('Open source',() => x.noteDetail(source || note),'small'),
              note.review && button('Review medications',() => x.go('meds'),'small quiet'))))));
    }
    function card(e) {
      const v = e.visit;
      const other = items.filter(p => connection(v,p,byId));
      const when = !v.end && !v.through ? e.from : e.from === e.through ? e.from : e.from + ' – ' + e.through;
      const conflicts = [...e.before.rows,...e.after.rows,...e.uncertain,...e.outside].filter(r => r._visit === v.id).length;
      const same = e.during.rows.length;
      return el('article',{class:'panel stack ep-card'},
        div('row between',div('ep-heading',title(join([v.kind,v.note.topic !== v.kind && v.note.topic]),'h3'),
          small(join([when,v.note.source]))),button('Open visit note',() => x.noteDetail(v.note),'small')),
        other.length > 0 && div('row',small('Documented visit or episode links'),
          other.map(p => button(join([p.kind,p.date]),() => x.noteDetail(p.note),'small')),
          other.some(p => !s.ids.has(p.id)) && button('Add linked visits',() => {
            for (const p of other) s.ids.add(p.id);
            filter();
            changed();
            choose.focus();
          },'small quiet')),
        div('ep-phases',phase('Before',e.before,e,'last'),
          phase(s.linked ? 'Linked in visit' : 'Visit window',s.linked ? e.linked : e.during,e),
          phase('After',e.after,e,'first')),
        div('row',tag(e.linked.rows.length + ' of ' + same + ' linked in window'),
          !!e.uncertain.length && tag(e.uncertain.length + ' with unclear timing',true),
          !!conflicts && tag(count(conflicts,'link') + ' to check against dates',true),
          !v.end && !v.through && small('No separate end recorded. After uses the visit date.')),
        div('ep-folds',details(e),decisions(v),linkedNotes(v)));
    }
    function track(item,pair,choosePair) {
      const {visit:v,direct,inVisit,first,link} = item;
      const category = v.category === 'Admission' ? 'Inpatient' : v.category === 'Clinic' ? 'Outpatient' :
        v.urgent || v.admission || v.outpatient ? v.category : v.note.kind === 'Episode' ? 'Episode' : 'Other visit';
      const highlight = v === pair.target;
      const reason = v === pair.anchor ? 'Selected visit' : link || 'Family choice only';
      const checkType = !highlight && v.category === 'Other' && link && pair.canChoose(v);
      function draw(row) {
        const warning = !inVisit.has(row) ? 'Check timing' : row === first ? 'First' : '';
        const status = ['final','missing'].includes(row.status) ? '' : row.status;
        return el('button',{type:'button',class:'ep-draw',onclick:() => x.detail(row)},
          el('strong',{},x.valueOf(row)),small(x.when(row)),
          (status || warning) && small(join([warning,status])));
      }
      const more = div('ep-draws');
      return div('ep-track' + (highlight ? ' ep-target' : ''),
        div('ep-heading',el('strong',{},join([category,v.date])),small(join([reason,v.note.status])),
          el('button',{type:'button',class:'ep-source',onclick:() => x.noteDetail(v.note)},
            join([v.kind,v.note.topic !== v.kind && v.note.topic])),
          checkType && small('Check the visit type first.'),
          checkType && button('Confirm as follow-up',() => choosePair(v),'small')),
        direct.length ? div('ep-heading',div('ep-draws',direct.slice(0,6).map(draw)),
          direct.length > 6 && el('details',{ontoggle:e => {
            if (e.target.open && !more.childElementCount) more.replaceChildren(...direct.slice(6).map(draw));
          }},el('summary',{},'Show ' + (direct.length-6) + ' more results'),more),
          !first && item.reported.length > 1 && small('First draw unclear. Check the times.')) :
          small('No directly linked result in this series.'));
    }
    function episodeCard(pair,event,refresh) {
      const {anchor,target,approved,gap,delta,tracks} = pair;
      const episode = anchor.episodeId && Ledger.episodeNote(x.data,anchor.episodeId);
      const ids = new Set(tracks.map(t => t.visit.id));
      const nearby = [event.before.rows,event.during.rows,event.after.rows,event.uncertain]
        .reduce((n,rows) => n + rows.filter(r => !ids.has(r._visit)).length,0);
      function choosePair(visit) {
        if (visit) s.pairs.set(anchor.id,visit.id);
        else s.pairs.delete(anchor.id);
        x.rememberVisits?.();
        stale.hidden = !x.state.episodesStale;
        refresh();
      }
      const alternate = items.filter(v => pair.canChoose(v) && v !== target).reverse();
      const preview = div('stack');
      const picker = select('Later visit for ' + anchor.date,[['','Choose a visit'],
        ...alternate.map(v => [v.id,join([connection(anchor,v,byId) || 'No record link',v.label])])],'',e => {
        const v = byId.get(e.target.value);
        preview.replaceChildren();
        if (!v) return;
        const link = connection(anchor,v,byId);
        preview.append(line(v.label),
          line(link || 'No record link. Only your family’s choice will connect these visits.',link ? 'muted' : 'notice'),
          div('row',button('Check visit note',() => x.noteDetail(v.note),'small'),
            button('Confirm selected pair',() => choosePair(v),'small primary')));
      });
      return el('article',{class:'ep-episode',tabindex:'-1'},
        div('row between',title(join([anchor.date,anchor.kind]),'h3'),
          episode && button('Open episode note',() => x.noteDetail(episode),'small')),
        div('ep-tracks',tracks.map(t => track(t,pair,choosePair))),
        div('row between',
          div('ep-heading',target ?
            el('strong',{class:'ep-gap'},join([approved ? 'Family confirmed' : 'Suggested follow-up',
              target.date,count(gap,'calendar day') + ' from start'])) :
            small('No clear later outpatient result linked to this visit. Check visit types, collection times and stay dates.'),
            approved && !pair.recorded && small('Family choice only. The record has no link between these visits.'),
            approved && (delta === null ? small('No change calculated. Check the first results, collection times and hospital stay dates.') :
              small('First eligible follow-up result minus first eligible acute result · ' + delta + ' ' + tracks.find(t => t.visit === anchor).first.unit))),
          target && button(approved ? 'Undo confirmation' : 'Confirm pair',
            () => choosePair(approved ? null : target),'small ep-confirm')),
        nearby > 0 && small(count(nearby,'nearby result') + ' outside these encounters. See Date windows.'),
        alternate.length > 0 && el('details',{},el('summary',{},target ? 'Choose another visit' : 'Choose a later visit'),
          div('stack',small('Check the original before confirming. The list includes visits with no recorded connection.'),
            field('Later visit',picker),preview)));
    }
    function followUps(group,windows,startAt = 0) {
      const review = pairs(items,group.rows,s.ids,s.pairs);
      const missing = [...s.pairs.keys()].filter(id => !s.ids.has(id));
      episodes.replaceChildren();
      episodes.hidden = !review.length && !missing.length;
      if (episodes.hidden) return;
      const controls = div('row'), list = div('stack');
      const confirmed = review.filter(p => p.approved).length;
      episodes.append(div('row between',title('Acute visits and follow-up','h3'),
        tag(confirmed + ' of ' + review.length + ' pairs confirmed')));
      if (missing.length) episodes.append(div('row',button('Show confirmed pairs (' + missing.length + ' hidden)',() => {
        for (const id of missing) s.ids.add(id);
        filter();
        changed();
      },'small')));
      if (!review.length) return;
      episodes.append(line('Each row shows results linked to that encounter. Suggestions use the first later outpatient or follow-up result with a visit or episode link, across all dates. Check the source before confirming.'),
        small('A confirmation applies to these visits across all measurements. It leaves the source unchanged.' +
          (x.demo ? '' : ' Use Save to keep your choices.')),
        controls,list);
      function draw(start,focus) {
        const batch = review.slice(start,start+4);
        list.replaceChildren(...batch.map((p,i) => episodeCard(p,windows.get(p.anchor.id),() => {
          followUps(group,windows,start);
          episodes.querySelectorAll?.('.ep-episode')[i]?.focus();
        })));
        controls.replaceChildren();
        if (review.length > 4) {
          const prev = button('Newer comparisons',() => draw(start-4,true),'small');
          const next = button('Older comparisons',() => draw(start+4,true),'small ep-next');
          prev.disabled = start < 4;
          next.disabled = start+4 >= review.length;
          controls.append(prev,small((start+1) + '–' + (start+batch.length) + ' of ' + review.length),next);
          if (focus) controls.querySelector('button:enabled')?.focus();
        }
      }
      draw(Math.min(startAt,Math.floor((review.length-1)/4)*4),false);
    }

    function changed() {
      x.rememberVisits?.();
      update();
    }
    function update() {
      choose.textContent = 'Choose visits · ' + s.ids.size + ' of ' + items.length + ' selected';
      const selected = items.filter(v => s.ids.has(v.id));
      const group = groups.find(g => g.key === s.test);
      stale.hidden = !x.state.episodesStale;
      if (!group || !Dimensions.compatible(group.rows)) {
        episodes.hidden = true;
        episodes.replaceChildren();
        summary.replaceChildren(line(group ? 'Choose one comparable series with the same unit and source.' :
          'Choose a measurement to compare visits.'));
        for (const box of [cards,pages,actions]) box.replaceChildren();
        return;
      }
      const comparison = compare(selected,group.rows,s.days);
      const {events,shared,distinct} = comparison;
      followUps(group,new Map(events.map(e => [e.visit.id,e])));
      const covered = events.filter(e => (s.linked ? e.linked : e.during).delta !== null).length;
      const label = options.find(o => o.key === s.test).label;
      summary.replaceChildren(el('strong',{},label),small(join([
        covered + ' of ' + events.length + ' visits with a calculable change',
        'All window results before link filtering · '+count(distinct,'distinct result'),shared && count(shared,'result') + ' in multiple windows'
      ])));
      actions.replaceChildren();
      if (!x.demo && distinct) actions.append(button('Export comparison',
        () => confirm(x,comparison,s.linked,label),'small','download'));
      const size = 4;
      function draw(start,refocus) {
        const batch = events.slice(start,start + size).map(card);
        cards.replaceChildren(...batch);
        if (!batch.length) cards.append(line('Open Choose visits and select one or more visits.'));
        pages.replaceChildren();
        if (events.length > size) {
          const control = (caption,i) => {
            const b = button(caption,() => draw(i,true),'small');
            b.disabled = i < 0 || i >= events.length;
            return b;
          };
          pages.append(control('Newer visits',start-size),small((start+1) + '–' + (start+batch.length) +
            ' of ' + events.length),control('Older visits',start+size));
          if (refocus) pages.querySelector('button:enabled')?.focus();
        }
      }
      draw(0,false);
    }
    filter();
    update();
    return div('stack ep-root',div('panel stack',
      title('Compare visits'),
      line('Review linked results first, then check nearby dates. A shared date cannot establish a link or a cause.'),
      stale,
      div('ep-controls',field('Measurement',test),field('Days on each side',span)),
      check('Use only linked results inside each visit',only),
      el('details',{},choose,
        div('stack',div('ep-controls',field('Find visits',query),field('Visit type',types)),
          div('row',button('Add all matches',() => pick(true),'small'),button('Clear selection',() => pick(false),'small quiet')),
          choices)),
      el('details',{},el('summary',{},'How comparisons work'),
        div('stack',line('Each visit has its own window across the full record. One result may appear in several windows. Only documented links count as linked. The checkbox leaves nearby context on either side visible.'),
          line('Within a visit, change is the last eligible reading minus the first. Review all results includes missing results, text, limits, unknown sources and conflicting unit or coding details. An unclear first or last reading leaves the change blank. Check the original methods and units.'),
          line('Dates follow the source calendar. Comparable clocks refine visit boundaries. Hour differences require both offsets. Without a time, a date cannot tell us exactly when someone arrived or left.'),
          line('A changed or missing medication source needs review in Medications before a decision can be assigned to a visit.'),
          allVisits.length > items.length && line(count(allVisits.length-items.length,'visit') + ' left out because dates or identifiers are incomplete. Check Clinical Notes.')))),
      episodes,
      div('stack ep-windows',title('Date windows'),
        line('Before and after show nearby readings. They can belong to a different visit.' +
          (x.demo ? '' : ' The CSV includes these windows only.')),
        div('row between',summary,actions,pages),cards));
  }

  return Object.freeze({compare, eligible, visits, canPair, pairs, care, hours, csv, view});
})();
