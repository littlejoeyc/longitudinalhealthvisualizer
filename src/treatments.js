// SPDX-License-Identifier: 0BSD
// A temporary comparison of dated evidence. Never parse clinical prose or
// create exposure intervals, visit links or new medication entries.
const Treatments = (() => {
  'use strict';
  const labels = {
    order:'Order', request:'Request or plan', administration:'Documented administration',
    statement:'Reported use', change:'Documented change', follow:'Follow-up',
    review:'Linked review date', uncertain:'Uncertain · use record date only'
  };
  const dateOnly = 'uncertain';
  const candidates = new Set(['Medication','Treatment','Order','Administration','Medication statement']);
  const resource = n => /^(MedicationRequest|MedicationStatement|MedicationAdministration)\//.exec(n.source || '')?.[1];
  function roles(n) {
    if (n.review) return ['review'];
    const status = (n.status || '').trim().toLowerCase();
    if (['entered-in-error','wrong patient'].includes(status)) return [];
    if (resource(n) === 'MedicationRequest')
      return n.kind === 'Order' ? ['order',dateOnly] : ['request',dateOnly];
    if (resource(n) === 'MedicationStatement' || n.kind === 'Medication statement') {
      if (['not-taken','unknown','intended'].includes(status)) return [dateOnly];
      return ['statement',dateOnly];
    }
    if (resource(n) === 'MedicationAdministration' || n.kind === 'Administration')
      return status === 'completed' ? ['administration',dateOnly] : [dateOnly];
    if (n.kind === 'Order') return ['order',dateOnly];
    if (['cancelled','not-done','not-taken','stopped','unknown','intended','on-hold'].includes(status)) return [dateOnly];
    return ['order','administration','statement','change','follow',dateOnly];
  }
  function records(notes) {
    const referenced = new Set(notes.filter(n => n.review).map(n => n.review.evidenceId).filter(Boolean));
    return notes.filter(n => !n.review && (candidates.has(n.kind) || referenced.has(n.id) || resource(n)));
  }
  function compare(notes,rows,{start,role,end,endRole,days,confirmed}) {
    const sources = records(notes);
    if (confirmed !== true) throw Error('Check the source dates and selected descriptions first.');
    if (!sources.includes(start) || !Intake.calendar(start.date) || !roles(start).includes(role))
      throw Error('Choose a current source with an exact date and a supported description.');
    if (end) {
      if (!notes.includes(end) || end === start || !Intake.calendar(end.date) || end.date < start.date ||
          !roles(end).includes(endRole)) throw Error('Check the second source, its description and the order of the dates.');
      if (end.review) {
        const checked = Care.checkReview(end,notes);
        if (checked.issue || checked.source !== start) throw Error('Recheck the review against the selected source.');
      } else if (!sources.includes(end)) throw Error('Choose a dated treatment source.');
    }
    // This ID cannot be a stored note identifier. No temporal result is
    // interpreted as a link to treatment, even on a shared encounter date.
    return Episodes.compare([{id:'@dates',date:start.date,through:end?.date}],rows,days).events[0];
  }

  function view(x) {
    const {el,div,line,title,field,select,button,join,count} = x;
    const notes = x.data.notes, sources = records(notes), groups = x.groupRows();
    const body = div('stack');
    const root = el('details',{},el('summary',{},'Compare treatment dates'),body);
    if (!sources.length || !groups.length) {
      body.append(line('Choose a dated Medication, Treatment or Order entry and a measurement to compare. A linked source note also works.'),
        div('row',button('Open Clinical Notes',() => x.go('notes'),'small'),
          button('Open Results',() => x.go('results'),'small')));
      return root;
    }
    const status = el('p',{class:'muted',role:'status','aria-atomic':'true'});
    const results = div('stack');
    const consent = x.input('checkbox',{onchange:clearResults});
    function clearResults() {
      results.replaceChildren();
      status.textContent = '';
    }
    function reset() {
      consent.checked = false;
      clearResults();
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
    const measurement = select('Measurement',[['','Choose one measurement'],...groups.map((g,i) => {
      const r = g.rows.find(row => row.unit) || g.rows[0];
      return [String(i),join([r.test,r.unit,r.source,r.specimen,r.code,r._meta?.method,r._meta?.issuer,r._meta?.system])];
    })],'',reset);
    const span = select('Days on each side',[1,3,7,14,30,60,90,180,365].map(n=>[String(n),count(n,'day')]),'30',reset);
    function reading(row,label) {
      return el('button',{class:'ep-result',type:'button',onclick:()=>x.detail(row)},
        el('small',{class:'muted'},join([label,x.when(row),row.status === 'corrected' && 'Corrected'])),
        el('strong',{},row._meta?.qualitative || x.valueOf(row)));
    }
    function phase(name,p,edge) {
      const box = div('ep-cell',title(name,'h3'),line(p.exact + ' of ' + p.rows.length + ' eligible'));
      if (!p.exact) box.append(line(p.rows.length ? 'No eligible readings' : 'No results'));
      else if (edge) box.append(p[edge] ? reading(p[edge],'Nearest') : line('Nearest time unclear'));
      else if (p.exact === 1) box.append(reading(p.first,'Only reading'));
      else box.append(div('ep-pair',p.first ? reading(p.first,'First') : line('First time unclear'),
        p.last ? reading(p.last,'Last') : line('Last time unclear')));
      if (p.rows.length) {
        const list = div('ep-more');
        const more = button('Show more',()=>fill(true),'small');
        let i = 0;
        function fill(focus) {
          const batch = p.rows.slice(i,i+8).map(r=>reading(r,''));
          list.append(...batch);
          i+=batch.length;
          more.hidden=i>=p.rows.length;
          if (focus) batch[0]?.focus();
        }
        box.append(el('details',{ontoggle:e=>{if (e.target.open && !i) fill(false);}},
          el('summary',{},'All readings ('+p.rows.length+')'),list,more));
      }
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
        results.append(line('These dates describe records. Same-day readings may precede or follow the event. No measurement is assigned to a treatment.'),
          div('ep-phases',phase('Before',e.before,'last'),phase(end ? 'Selected dates' : 'Record date',e.during),
            phase('Follow-up window',e.after,'first')),
          line('The follow-up window shows nearby later results. It cannot confirm a planned follow-up or show that treatment caused a change.'));
      } catch (error) {
        status.textContent = error.message;
      }
    }
    body.append(line('Pick the record dates you want to compare. Orders, reported use and documented administration are different kinds of evidence. Leave an uncertain end blank.'),
      field('First source',startSelect),firstBox,second,lastBox,
      div('ep-controls',field('Measurement',measurement),field('Days on each side',span)),
      x.check('I checked these dates and descriptions against the sources for the same treatment question.',consent),
      div('row',button('Compare dates',draw,'small primary')),status,results,
      line('Temporary comparison only. This does not change the record, establish treatment duration or save your choices.'));
    return root;
  }
  return Object.freeze({view,roles,compare});
})();
