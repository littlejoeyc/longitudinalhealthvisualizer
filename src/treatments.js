// SPDX-License-Identifier: 0BSD
// Compare dated evidence. Never infer a medication event from prose or
// create exposure intervals, visit links or new medication entries.
const Treatments = (() => {
  'use strict';
  const labels = {
    order:'Order', request:'Request or plan', administration:'Documented administration',
    statement:'Statement about use', change:'Documented change', follow:'Follow-up',
    review:'Linked review date', uncertain:'Uncertain · use record date only'
  };
  const dateOnly = 'uncertain';
  const candidates = new Set(['Medication','Treatment','Order','Administration','Medication statement']);
  const resource = n => /^(MedicationRequest|MedicationStatement|MedicationAdministration)\//.exec(n.source || '')?.[1];
  function roles(n) {
    if (n.review) return ['review'];
    const status = (n.status || '').trim().toLowerCase();
    if (['entered-in-error','wrong patient'].includes(status)) return [];
    if (n.kind === 'Order' && resource(n) && resource(n) !== 'MedicationRequest') return [dateOnly];
    if (resource(n) === 'MedicationRequest')
      return n.kind === 'Order' ? ['order',dateOnly] : ['request',dateOnly];
    if (resource(n) === 'MedicationStatement' || n.kind === 'Medication statement') {
      if (!['active','completed'].includes(status)) return [dateOnly];
      return ['statement',dateOnly];
    }
    if (resource(n) === 'MedicationAdministration' || n.kind === 'Administration')
      return status === 'completed' ? ['administration',dateOnly] : [dateOnly];
    if (n.kind === 'Order') return ['order',dateOnly];
    if (['cancelled','canceled','not-done','not-taken','stopped','unknown','intended','on-hold'].includes(status)) return [dateOnly];
    return ['order','administration','statement','change','follow',dateOnly];
  }
  function records(notes) {
    const referenced = new Set(notes.filter(n => n.review).map(n => n.review.evidenceId).filter(Boolean));
    return notes.filter(n => !n.review && (candidates.has(n.kind) || referenced.has(n.id) || resource(n)));
  }

  // Only explicit, dated administrations qualify for the repeated comparison.
  // An order can be marked completed too. Never infer an event from its text.
  function completed(n) {
    return !n.review && Intake.calendar(n.date) &&
      (n.kind === 'Administration' || resource(n) === 'MedicationAdministration') &&
      (n.status || '').trim().toLowerCase() === 'completed' && roles(n).includes('administration');
  }

  // Older converter summaries had no separate topic. Read their fixed label
  // line only when the header matches both structured fields exactly. This
  // is a filter for inspection, never evidence that two medicines are alike.
  function medicationLabel(n) {
    const [header,label] = n.text.split(/\r?\n/,2);
    if (resource(n) && header === resource(n) + ' · ' + (n.status || 'status unavailable') && label?.trim())
      return label.trim();
    return n.topic?.trim() || '';
  }
  const chronological = (a,b) => a.date.localeCompare(b.date);
  const interval = (from,to) => (Date.parse(to)-Date.parse(from))/86400000;
  function timeline(notes) {
    return notes.filter(n => Intake.calendar(n.date) &&
      (candidates.has(n.kind) || resource(n) || ['Visit','Episode','Procedure'].includes(n.kind) ||
        /^EpisodeOfCare\//.test(n.source || '')))
      .sort(chronological);
  }

  // Look through the entire validated series. A missing or bounded report on
  // the next day must stay visible even if an exact result arrives much later.
  function subsequent(events,rows,anchor) {
    const later = rows.filter(r => r.date > anchor.date).sort(chronological);
    const on = date => ({date,days:interval(anchor.date,date),rows:later.filter(r => r.date === date)});
    const first = later.length ? on(later[0].date) : null;
    const exact = later.find(Episodes.eligible)?.date;
    const numeric = exact && first.date !== exact ? on(exact) : null;
    const others = later.filter(r => r.date !== first.date && (!exact || r.date < exact));
    const until = exact || later.at(-1)?.date;
    const between = until ? events.filter(n => n.date > anchor.date && n.date < until &&
      !(completed(n) && n.date === first.date)) : [];
    const sameDay = events.filter(n => n !== anchor && completed(n) &&
      (n.date === anchor.date || n.date === first?.date || n.date === until));
    return {first,numeric,others,until,between,sameDay};
  }

  function administrations(notes,series,{admins,confirmed}) {
    if (confirmed !== true) throw Error('Check the selected administration sources and measurements first.');
    if (!admins.length || admins.length > 40 || new Set(admins).size !== admins.length ||
        admins.some(n => !notes.includes(n) || !completed(n)) || new Set(admins.map(medicationLabel)).size !== 1)
      throw Error('Choose 1 to 40 distinct, dated completed administrations under one label.');
    if (!series.length || series.length > 2 || series.some(rows => !rows.length) ||
        series.some(rows => rows[0].patient !== series[0][0].patient) ||
        new Set(series.map(rows => Dimensions.key(rows.find(r => r.unit) || rows[0]))).size !== series.length)
      throw Error('Choose one or two distinct measurements for the same person.');
    const events = timeline(notes), matches = [...admins].sort(chronological).map(source => ({source,tests:[]}));
    const dates = matches.map(({source},i) => ({id:'@admin'+i,date:source.date}));
    const readings = new Set();
    let shared = false;
    for (const rows of series) {
      // Reuse all of the visit comparator's series and unit checks. The
      // one-day side bins are unused. Later entries have no window limit.
      const days = Episodes.compare(dates,rows,1).events;
      matches.forEach((match,i) => {
        const same = days[i].during.rows, next = subsequent(events,rows,match.source);
        for (const r of [...same,...(next.first?.rows || []),...next.others,...(next.numeric?.rows || [])]) {
          if (readings.has(r)) shared = true;
          readings.add(r);
        }
        match.tests.push({same,next});
      });
    }
    return {matches,shared};
  }

  function checkSources(notes,{start,role,end,endRole}) {
    const sources = records(notes);
    if (!sources.includes(start) || !Intake.calendar(start.date) || !roles(start).includes(role))
      throw Error('Choose a current source with an exact date and a supported description.');
    if (end) {
      if (!notes.includes(end) || end === start || !Intake.calendar(end.date) || end.date < start.date ||
          !roles(end).includes(endRole)) throw Error('Check the second source, its description and the order of the dates.');
      if (end.review) {
        const checked = Care.checkReview(end,notes);
        if (checked.issue || checked.source !== start) throw Error('Recheck the review against the selected source.');
      } else if (!sources.includes(end)) throw Error('Choose a dated treatment source.');
    } else if (endRole !== '' && endRole !== undefined) throw Error('Choose a second source before describing it.');
  }

  function compare(notes,rows,{start,role,end,endRole,days,confirmed}) {
    if (confirmed !== true) throw Error('Check the source dates and selected descriptions first.');
    checkSources(notes,{start,role,end,endRole});
    // This ID cannot be a stored note identifier. No temporal result is
    // interpreted as a link to treatment, even on a shared encounter date.
    const e = Episodes.compare([{id:'@dates',date:start.date,through:end?.date}],rows,days).events[0];
    e.next = subsequent(timeline(notes),rows,end || start);
    return e;
  }

  function view(x) {
    const {el,div,line,title,field,select,button,join,count} = x;
    const notes = x.data.notes, sources = records(notes), groups = x.groupRows();
    const body = div('stack');
    const stale = x.state.administrationsStale || x.state.treatmentStale;
    const root = el('details',{open:!!(stale || x.state.treatment || x.state.administrations)},
      el('summary',{},'Compare treatment dates'),body);
    if (stale) body.append(line('Treatment sources or results changed. Recheck the affected selections before comparing.','notice'));
    if (!sources.length || !groups.length) {
      body.append(line('Choose a dated Medication, Treatment or Order entry and a measurement to compare. A linked source note also works.'),
        div('row',button('Open Clinical Notes',() => x.go('notes'),'small'),
          button('Open Results',() => x.go('results'),'small')));
      return root;
    }
    const status = el('p',{class:'muted',role:'status','aria-atomic':'true'});
    const results = div('stack');
    let restoring=true;
    const consent = x.input('checkbox',{'aria-label':'Confirm individual sources',onchange:clearResults});
    function clearResults() {
      results.replaceChildren();
      status.textContent = '';
    }
    function reset() {
      consent.checked = false;
      clearResults();
      if (!restoring && x.state.treatment) x.rememberTreatment?.(null);
    }
    const caption = n => join([n.date || 'Date unclear', n.review ? 'Review' : n.kind, n.status, n.source,
      n.review?.name || n.text.slice(0,75)]);
    const options = arr => arr.map(n => [String(notes.indexOf(n)),caption(n)]);
    const byIndex = key => key === '' ? null : notes[Number(key)];
    const choose = (name,n) => select(name,[['','Choose what the source documents'],
      ...roles(n).map(k => [k,labels[k]])],'',reset);
    const startSelect = select('First source',[['','Choose one source'],...options(sources)],'',pickSource);
    const firstBox = div('stack'), lastBox = div('stack'), second = div('stack');
    let role, endRole, endSelect;
    function evidence(n) {
      const valid = Intake.calendar(n.date) && roles(n).length;
      return div('stack',line(join([n.date || 'Date unclear',n.kind,n.source,n.status])),
        !valid && line('Check the date or status before using this source. An approximate date cannot anchor the comparison.','notice'),
        n.review ? line('A review date records the comparison. It cannot confirm that planned follow-up occurred.') :
          div('row',button('Read source',() => x.noteDetail(n),'small')),
        !n.review && n.text && line(n.text,'pre'));
    }
    function pickEnd() {
      reset();
      const n = byIndex(endSelect.value);
      endRole = n ? choose('Second record describes',n) : null;
      lastBox.replaceChildren();
      if (n) lastBox.append(evidence(n),field('Second record describes',endRole));
    }
    function pickSource() {
      reset();
      role = endSelect = endRole = null;
      firstBox.replaceChildren();
      second.replaceChildren();
      lastBox.replaceChildren();
      const n = byIndex(startSelect.value);
      if (!n) return;
      role = choose('First record describes',n);
      firstBox.append(evidence(n),field('First record describes',role));
      const reviews = notes.filter(r => r.review && n.id && r.review.evidenceId === n.id);
      const ends = sources.filter(other => other !== n && Intake.calendar(other.date) && other.date >= n.date);
      for (const r of reviews) {
        const checked = Care.checkReview(r,notes);
        if (checked.issue || checked.source !== n) {
          firstBox.append(line(checked.issue || 'Review source unavailable.','notice'));
          continue;
        }
        ends.push(r);
        firstBox.append(div('ep-care',el('strong',{},join(['Linked review',r.date,r.review.name])),
          line(r.review.decision || 'Decision not recorded.','pre'),
          r.review.monitoring && line('Monitoring · '+r.review.monitoring,'pre'),
          r.review.followUp && line('Follow-up plan · '+r.review.followUp,'pre')));
      }
      endSelect = select('Second source',[['','First date only · end unknown'],...options(ends)],'',pickEnd);
      second.append(field('Second source (optional)',endSelect));
    }
    const measurements = groups.map((g,i) => {
      const r = g.rows.find(row => row.unit) || g.rows[0];
      return [String(i),join([r.test,r.unit,r.source,r.specimen,r._meta?.bodySite,r.code,r._meta?.method,r._meta?.issuer,
        r._meta?.system,r._meta?.unitCode && r._meta.unitCode !== r.unit && 'Unit code '+r._meta.unitCode])];
    });
    const measurement = select('Measurement',[['','Choose one measurement'],...measurements],'',reset);
    const span = select('Days on each side',[1,3,7,14,30,60,90,180,365].map(n=>[String(n),count(n,'day')]),'30',reset);
    function reading(row,label,anchor) {
      const visit = row._visit || row._meta?.visitId;
      const nonnumeric = row._meta?.qualitative || (row.status === 'missing' ? 'Missing' : '');
      const link = anchor?.visitId && visit ? (anchor.visitId === visit ? 'Same visit link' : 'Different visit link') : '';
      return el('button',{class:'ep-result',type:'button',onclick:()=>x.detail(row)},
        el('small',{class:'muted'},join([label,x.when(row),row.status === 'corrected' ? 'Corrected' : row.status,link])),
        el('strong',{},nonnumeric ? join([nonnumeric,row.unit]) : x.valueOf(row)),
        !Episodes.eligible(row) && el('small',{},'Outside numeric comparison'));
    }
    function disclosure(label,items,render) {
      const list = div('ep-more');
      const more = button('Show more',()=>fill(true),'small');
      let i = 0;
      function fill(focus) {
        const batch = items.slice(i,i+8).map(render);
        list.append(...batch);
        i+=batch.length;
        more.hidden=i>=items.length;
        if (focus) batch[0]?.focus();
      }
      return el('details',{ontoggle:e=>{if (e.target.open && !i) fill(false);}},
        el('summary',{},label+' ('+items.length+')'),list,more);
    }
    function sourceButton(n) {
      return button(join([n.date || 'Date unclear',n.review ? 'Review' : n.kind,n.status,
        medicationLabel(n) || n.text.slice(0,80),n.source]),()=>x.noteDetail(n),'small');
    }
    function onDate(rows,anchor) {
      const render = row => reading(row,'',anchor);
      return div('stack',
        rows.length > 1 && line(rows.length+' entries on this date. Check each time and visit.'),
        rows.slice(0,2).map(render),
        rows.length > 2 && disclosure('More on this date',rows.slice(2),render));
    }
    function later(next,anchor,days) {
      const {first,numeric,others,between,sameDay,until} = next;
      const additional = between.filter(completed).length;
      const day = (result,label) => div('stack',
        el('strong',{},join([label,count(result.days,'day')+' later',
          days && result.days>days && 'Outside the '+days+'-day window'])),
        onDate(result.rows,anchor));
      return div('stack',
        first ? day(first,'Next recorded date') : line('No later entry for this measurement in the record.'),
        others.length > 0 && disclosure('Other entries without an eligible number',others,r=>reading(r,'',anchor)),
        numeric && day(numeric,'First date with an eligible number'),
        first && !numeric && !first.rows.some(Episodes.eligible) && line('No eligible numeric result on any later date.'),
        additional > 0 && line(count(additional,'other completed administration')+' recorded between these dates.','notice'),
        between.length > 0 && disclosure('Visits and treatment records between '+anchor.date+' and '+until,between,sourceButton),
        sameDay.length > 0 && disclosure('Other completed administrations on a comparison date',sameDay,sourceButton));
    }
    function phase(name,p,edge) {
      const box = div('ep-cell',title(name,'h3'),line(p.exact + ' of ' + p.rows.length + ' eligible'));
      if (!p.exact) box.append(line(p.rows.length ? 'No eligible readings' : 'No entries in this window'));
      else if (edge) box.append(p[edge] ? reading(p[edge],'Nearest') : line('Nearest time unclear'));
      else if (p.exact === 1) box.append(reading(p.first,'Only eligible reading'));
      else box.append(div('ep-pair',p.first ? reading(p.first,'First') : line('First time unclear'),
        p.last ? reading(p.last,'Last') : line('Last time unclear')));
      if (p.rows.length) box.append(disclosure('All readings',p.rows,r=>reading(r,'')));
      return box;
    }
    function draw() {
      clearResults();
      try {
        const start = byIndex(startSelect.value), end = endSelect && byIndex(endSelect.value);
        const group = groups[measurement.value];
        if (!group) throw Error('Choose a measurement.');
        const selected = {start,end,role:role?.value,endRole:endRole?.value,days:Number(span.value),confirmed:consent.checked};
        const e = compare(notes,group.rows,selected);
        status.textContent = join([group.test,start.date,labels[selected.role],end?.date,end && labels[selected.endRole]]);
        x.rememberTreatment?.({start,role:selected.role,end:end || null,endRole:selected.endRole || '',
          days:selected.days,test:group.key});
        results.append(line('These dates describe records. Same-day readings may precede or follow the event. No measurement is assigned to a treatment.'),
          div('ep-phases',phase('Before',e.before,'last'),phase(end ? 'Selected dates' : 'Record date',e.during),
            phase(end ? 'After the selected dates' : 'After the selected date',e.after,'first')),
          div('ep-care',title('Next entry across all dates','h3'),later(e.next,end || start,selected.days)),
          line('Gaps use calendar days. Later entries cannot confirm a planned follow-up or show that treatment caused a change.'));
      } catch (error) {
        status.textContent = error.message;
      }
    }
    function batch() {
      const available = sources.filter(completed).sort(chronological);
      if (!available.length) return line('No dated, completed administrations found. Orders and reported use can be inspected separately below.');
      const grouped = new Map();
      for (const n of available) {
        const label = medicationLabel(n);
        if (!grouped.has(label)) grouped.set(label,[]);
        grouped.get(label).push(n);
      }
      const names = [...grouped.keys()].sort();
      const saved = x.state.administrations;
      const log = el('p',{class:'muted',role:'status','aria-atomic':'true'});
      const panel = div('stack treatment-results'), choices = div('stack');
      const confirm = x.input('checkbox',{'aria-label':'Confirm administration sources',onchange:clearPanel});
      const label = select('Medication label',[['','Choose a label'],...names.map((name,i) =>
        [String(i),join([name || 'Check individually · label unavailable',count(grouped.get(name).length,'completed administration')])])],
        '',()=>{change(); pick();});
      const one = select('First measurement',[['','Choose a measurement'],...measurements],'',change);
      const two = select('Second measurement',[['','Optional'],...measurements],'',change);
      let checked = [];
      function clearPanel() {
        log.textContent = '';
        panel.replaceChildren();
      }
      function change() {
        confirm.checked=false;
        clearPanel();
        if (x.state.administrations) x.rememberAdministrations?.(null);
      }
      function pick(restored) {
        confirm.checked=false;
        choices.replaceChildren();
        checked=[];
        if (label.value === '') return;
        const name = names[label.value], admins = grouped.get(name);
        const other = sources.filter(n => !completed(n) && medicationLabel(n) === name).sort(chronological);
        const cancelled = other.filter(n => ['cancelled','canceled','not-done'].includes((n.status || '').trim().toLowerCase()));
        const rest = other.filter(n => !cancelled.includes(n));
        const auto = !!name && admins.length <= 40;
        const cards = admins.map(n => {
          const box = x.input('checkbox',{checked:restored ? restored.includes(n.id) : auto,onchange:change});
          checked.push([n,box]);
          return div('stack',x.check(join([n.date,'Completed administration',n.source]),box),
            el('details',{},el('summary',{},'Check source'),evidence(n)));
        });
        choices.append(line(join([count(admins.length,'completed administration'),cancelled.length+' cancelled or not done',
          count(rest.length,'other record')+' excluded'])),
          line('Review each source. A shared label can cover different preparations, doses or routes. Select up to 40 records.'),
          div('ep-list',cards));
        if (cancelled.length) choices.append(div('ep-care',el('strong',{},'Excluded · cancelled or not done'),cancelled.map(sourceButton)));
        if (rest.length) choices.append(disclosure('Excluded · orders, reported use or other records',rest,sourceButton));
      }
      function clear() {
        change();
        label.value=one.value=two.value='';
        pick();
      }
      function drawBatch() {
        panel.replaceChildren();
        try {
          const admins = checked.filter(([,box])=>box.checked).map(([n])=>n);
          if (one.value === '') throw Error('Choose a first measurement.');
          const tests = [one,two].filter(s=>s.value!=='').map(s=>groups[s.value]);
          const {matches,shared} = administrations(notes,tests.map(g=>g.rows),{admins,confirmed:confirm.checked});
          log.textContent = join([names[label.value],count(matches.length,'completed administration'),
            ...tests.map(g=>g.test),'All dates']);
          const distinguish = tests.length===2 && tests[0].test===tests[1].test;
          panel.append(line('Each test uses its own next recorded date. The search continues to the end of the record. Gaps are calendar days. Check the source times and time zones for same-day order. These dates cannot show whether treatment caused a change.'));
          if (shared) panel.append(line('Some readings appear beside multiple administrations. Count each reading only once.','notice'));
          for (const {source,tests:found} of matches) {
            panel.append(el('article',{class:'stack panel treatment-event'},
              div('row between',title(join([source.date,medicationLabel(source) || 'Completed administration']),'h3'),
                button('Open administration',()=>x.noteDetail(source),'small')),
              div('ep-care',el('strong',{},'Administration source'),line(source.text,'pre')),
              found.map(({same,next},i)=>el('section',{class:'stack treatment-test'},
                el('strong',{},distinguish ? measurements[groups.indexOf(tests[i])][1] : tests[i].test),
                div('grid two',div('ep-cell',el('strong',{},'Administration date'),
                  same.length ? onDate(same,source) : line('No entry for this measurement on this date.')),
                div('ep-cell',later(next,source)))))));
          }
          if (admins.every(n=>n.id)) x.rememberAdministrations?.({ids:admins.map(n=>n.id),keys:tests.map(g=>g.key)});
          else panel.append(line('A source has no identifier. These selections cannot be saved.','notice'));
        } catch (error) {
          log.textContent = error.message;
        }
      }
      if (saved) {
        const admins = available.filter(n=>saved.ids.includes(n.id));
        const indexes = saved.keys.map(k=>groups.findIndex(g=>g.key===k));
        if (admins.length && admins.length === saved.ids.length && new Set(admins.map(medicationLabel)).size === 1 &&
            indexes.length && indexes.every(i=>i>=0)) {
          label.value=String(names.indexOf(medicationLabel(admins[0])));
          one.value=String(indexes[0]);
          two.value=indexes.length>1 ? String(indexes[1]) : '';
          pick(saved.ids);
          log.textContent='Selections restored. Check the sources again before comparing.';
        } else log.textContent='Saved sources or measurements changed. Choose them again.';
      }
      return div('stack treatment-batch',title('Completed administrations','h3'),
        line('Compare one or two measurements on each administration date and on the next recorded dates across the full file. For a period, the date shown is the start. A completed administration may have no recorded amount. An order alone cannot confirm administration.'),
        field('Medication label',label),choices,
        div('grid two',field('First measurement',one),field('Second measurement (optional)',two)),
        x.check('I checked these sources for the same medication, completion status, dates and measurements.',confirm),
        div('row',button('Compare administrations',drawBatch,'small primary'),button('Clear administrations',clear,'small')),
        log,panel);
    }
    function clearDates() {
      startSelect.value=measurement.value='';
      span.value='30';
      pickSource();
    }
    const previous = x.state.treatment;
    if (previous) {
      const key = groups.findIndex(g=>g.key===previous.test);
      if (key>=0 && sources.includes(previous.start) && (!previous.end || notes.includes(previous.end))) {
        startSelect.value=String(notes.indexOf(previous.start));
        pickSource();
        role.value=previous.role;
        if (previous.end) {
          endSelect.value=String(notes.indexOf(previous.end));
          pickEnd();
          if (endRole) endRole.value=previous.endRole;
        }
        measurement.value=String(key);
        span.value=String(previous.days);
        status.textContent='Selections restored. Check the sources again before comparing.';
      } else status.textContent='Saved sources or measurements changed. Choose them again.';
    }
    restoring=false;
    body.append(line(!x.demo && x.rememberTreatment
      ? 'Save an encrypted file after comparing to keep your choices. Changing the fields clears that comparison. Check the sources again when you reopen.'
      : 'Comparisons are temporary here.'),
      line('Only exact record dates can place visits and treatments between readings. Check uncertain dates in Clinical Notes.'),
      batch(),
      title('Compare individual records','h3'),
      line('Pick the record dates you want to compare. Orders, reported use and documented administration are different kinds of evidence. Leave an uncertain end blank.'),
      field('First source',startSelect),firstBox,second,lastBox,
      div('ep-controls',field('Measurement',measurement),field('Days on each side',span)),
      x.check('I checked these dates and descriptions against the sources for the same treatment question.',consent),
      div('row',button('Compare dates',draw,'small primary'),button('Clear dates',clearDates,'small')),status,results);
    return root;
  }
  return Object.freeze({view,roles,compare,checkSources,records,completed,medicationLabel,administrations});
})();
