// SPDX-License-Identifier: 0BSD AND CC0-1.0
// 0BSD for software. CC0-1.0 for original fictional examples.
const Care = (() => {
  'use strict';
  const states = [
    ['active', 'Active'], ['unclear', 'Unclear'], ['inactive', 'Inactive'], ['historical', 'Historical']
  ];
  const priorities = [['first', 'First'], ['next', 'Next'], ['later', 'Later']];
  const topics = [['decision', 'Decision'], ['monitoring', 'Monitoring'], ['followUp', 'Follow-up']];
  const questions = [['question', 'Family'], ['teenQuestion', 'Teen']];
  const exact = Intake.calendar;
  const stamp = note => exact(note.date) ? note.date : '';
  const dateLabel = note => note.date || 'Date unknown';
  const label = (options, value) => options.find(([id]) => id === value)[1];

  // A link names one specific version of a note. A changed source, a changed
  // entry or a missing comparison cannot inherit an earlier review.
  function dateIssue(date, source) {
    if (!source) return 'Choose a source note to compare with this entry.';
    if (!source.revision) return 'Save the source in Clinical Notes before linking it.';
    if (!exact(source.date)) return 'The date of the source is uncertain.';
    if (!exact(date)) return 'The review date is uncertain.';
    if (date < source.date) return 'The source is dated after this review.';
    return '';
  }

  // Only the built-in examples supply original authored notes. A label on an imported
  // package, a matching ID or a saved copy must never count as a comparison.
  // The gallery keeps the authored comparison in memory, separate from the
  // ledger. The nested review object survives the viewer's shallow note copy.
  const examples = new WeakMap();
  function practice(record, authoredNotes) {
    if (typeof Practice === 'undefined' || !Practice.authored(authoredNotes)) return record;
    const originals = authoredNotes.map(Vault.note);
    const byId = new Map(originals.map(n => [n.id,n]));
    for (const note of record.notes) {
      if (!note.review) continue;
      const original = byId.get(note.id);
      if (!original?.review) continue;
      const {issue,source} = checkReview(original, originals);
      if (issue) continue;
      // Ledger.apply may clear the comparison stamp. Accept only that
      // difference and keep both the source and review otherwise exact.
      if (!note.review.reviewedRevision) original.review.reviewedRevision = '';
      examples.set(note.review, {entry:JSON.stringify(original), evidence:JSON.stringify(source)});
    }
    return record;
  }

  function checkReview(note, notes) {
    const r = note.review;
    const source = r.evidenceId && notes.find(n => n.id === r.evidenceId && !n.review) || null;
    let issue = '';
    if (r.evidenceId && !source) issue = 'The linked source is unavailable.';
    else if (source && r.evidenceRevision && r.evidenceRevision !== source.revision)
      issue = 'The source changed after this comparison.';
    else issue = dateIssue(note.date, source);
    const example = examples.get(r);
    if (!issue && (example
      ? example.entry !== JSON.stringify(note) || example.evidence !== JSON.stringify(source)
      : !r.reviewedRevision || r.reviewedRevision !== note.revision || !r.evidenceRevision))
      issue = 'This entry needs a new comparison with its source.';
    // A repeated name is a reason to compare entries, never to combine them,
    // infer a stop date or decide which of two instructions takes precedence.
    if (!issue && r.state !== 'historical' && notes.some(n => n.review && n.id !== note.id &&
      n.review.state !== 'historical' && n.review.name.trim().toLowerCase() === r.name.trim().toLowerCase()))
      issue = 'Another entry uses this name. Compare the dated records together.';
    const state = issue && r.state !== 'historical' ? 'unclear' : r.state;
    return {issue, source, state, example:!!example};
  }

  function entries(notes) {
    const records = notes.filter(n => n.review);
    const linked = new Set(records.map(n => n.review.evidenceId).filter(Boolean));
    const order = priorities.map(([key]) => key);
    const items = records.map(note => ({note, ...checkReview(note, notes)}));
    // Include legacy medication notes without trying to parse their contents.
    for (const note of notes) {
      if (!note.review && note.kind.trim().toLowerCase() === 'medication' && !linked.has(note.id))
        items.push({note, state: 'unclear', issue: 'No review linked yet.', source: null});
    }
    // Stable on equal dates and priorities. Undated items stay undated.
    return items.sort((a, b) => {
      const rank = item => item.note.review ? order.indexOf(item.note.review.priority) : order.length;
      return rank(a) - rank(b) || stamp(b.note).localeCompare(stamp(a.note));
    });
  }

  function sourceLabel(x, source) {
    return x.join([dateLabel(source), source.kind, source.source, source.author, source.specialty, source.status]);
  }

  function wording(x, note) {
    const {el, div, line, button} = x;
    const key = 'care:' + note.id;
    const options = questions.filter(([field], i) => note.review[field].trim() &&
      (!i || note.review[field] !== note.review.question));
    if (!options.length) return null;
    const buttons = [];
    const update = () => {
      for (const [control, text, caption] of buttons) {
        const chosen = x.drafts.get(key) === text;
        control.setAttribute('aria-pressed', String(chosen));
        control.textContent = chosen ? 'Remove from visit' : 'Use ' + caption.toLowerCase() + ' wording';
      }
    };
    const cards = options.map(([field, caption]) => {
      const text = note.review[field];
      const control = button('', () => {
        x.setDraft(key, x.drafts.get(key) === text ? '' : text);
        update();
      }, 'small');
      buttons.push([control, text, caption]);
      return div('stack care-question', el('strong', {}, caption), line(text, 'pre'), control);
    });
    update();
    return el('details', {open: x.drafts.has(key)}, el('summary', {}, 'Optional visit question'),
      div('stack', line('Choose one version for this visit. Only the question goes into the draft.'),
        div(options.length > 1 ? 'grid two' : 'stack', cards),
        div('row', button('Review visit draft', () => x.go('visit'), 'small quiet'))));
  }

  function card(x, item) {
    const {el, div, line, title, tag, button, join} = x;
    const {note, issue, source} = item;
    const r = note.review;
    if (!r) return el('article', {class: 'stack care-card'},
      div('row between', title('Medication note', 'h3'), tag('No review yet', true)),
      line(sourceLabel(x, note)), line(note.text, 'pre'),
      div('row', button('Open note', () => x.noteDetail(note), 'small'),
        !x.demo && note.id && note.revision && button('Start review', () => edit(x, null, note), 'small'),
        !x.demo && !note.revision && button('Edit source note', () => x.editNote(note), 'small')));
    const plan = div('stack care-plan',
      el('dl', {class: 'care-topics'}, topics.map(([field, caption]) =>
        div('', el('dt', {}, caption), el('dd', {class: r[field] ? 'pre' : 'muted'}, r[field] || 'Not recorded here')))),
      note.text !== r.name && div('', el('strong', {}, 'Context'), line(note.text, 'pre')));
    return el('article', {class: 'stack care-card', 'aria-label': join([r.name, dateLabel(note)])},
      div('row between', title(r.name, 'h3'),
        div('row', line('Discuss ' + label(priorities, r.priority).toLowerCase()),
          tag(issue ? 'Needs review' : label(states, r.state), !!issue || r.state === 'unclear'))),
      line(join([source && source.date !== note.date && 'Source date ' + dateLabel(source),
        'Review date ' + dateLabel(note)])),
      issue && line(issue + ' Check the earlier wording before using it for a visit.', 'notice'),
      issue ? el('details', {}, el('summary', {}, 'Earlier entry for comparison'),
        line(join(['Earlier label', label(states, r.state)])), plan) : plan,
      source && div('row between care-source', line(join(['Source', sourceLabel(x, source)])),
        button('Open source', () => x.noteDetail(source), 'small')),
      !issue && wording(x, note),
      !x.demo && x.sourced?.(note) && source && button('Add my review',()=>edit(x,null,source),'small'),
      !x.demo && !x.sourced?.(note) && div('actions',
        button('Edit review', () => edit(x, note), 'small'),
        button('Delete review', () => x.removeNote(note), 'small quiet')));
  }

  function history(x, items) {
    const groups = new Map();
    for (const item of items) {
      // No implicit merge. A blank label leaves that entry independent.
      const key = item.note.review.group.trim() || item;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return Array.from(groups, ([key, members]) => {
      if (typeof key !== 'string') return card(x, members[0]);
      const days = members.map(item => stamp(item.note)).filter(Boolean).sort();
      const range = days.length === members.length &&
        (days[0] === days[days.length - 1] ? days[0] : days[0] + ' – ' + days[days.length - 1]);
      return x.el('details', {class: 'care-group'},
        x.el('summary', {}, x.join([key, x.count(members.length, 'record'), range])),
        x.div('stack', members.map(item => card(x, item))));
    });
  }

  function view(x) {
    const {el, div, line, title, button, join} = x;
    const items = entries(x.data.notes);
    const reviewed = items.filter(item => !item.issue).length;
    const sourceTypes = new Map([['MedicationAdministration','Administration records'],['MedicationRequest','Orders and requests'],['MedicationStatement','Statements about use']]);
    const records = [...sourceTypes].map(([name,caption])=>[caption,x.data.notes.filter(n=>
      !n.review && x.sourced?.(n) && n.source?.startsWith(name+'/'))]).filter(([,group])=>group.length);
    const sources = !!records.length && div('stack',
      title('Medication records from the chart','h3'),
      line('Check the status on each source. Orders include cancelled requests. For completed administrations, open Compare treatment dates above.'),
      records.map(([caption,group]) => {
        const body=div('stack');
        const details=el('details',{},el('summary',{},caption+' ('+group.length+')'),body);
        details.addEventListener('toggle',()=>{
          if(!details.open || body.childElementCount) return;
          const sorted=[...group].sort((a,b)=>b.date.localeCompare(a.date));
          for (const n of sorted) body.append(button(join([n.date||'Date unclear',n.status||'Status unclear',
            n.topic || n.text.split('\n')[1] || n.source]),()=>x.noteDetail(n),'small'));
        });
        return details;
      }));
    const fictional = x.demo && items.some(item => item.example);
    const sections = states.map(([id, text]) => [id, text, items.filter(item => item.state === id)]);
    const body = div('stack');
    const controls = el('div', {class: 'row care-controls', role: 'group', 'aria-label': 'Filter by status'});
    const filters = [['', 'All', items], ...sections];
    const buttons = [];
    let selected = '';
    const search = x.input('search', {maxlength: 120, placeholder: 'Name, date or source',
      'aria-label': 'Search medications', oninput: () => show(selected)});
    const status = el('p', {class: 'muted', role: 'status'});
    function show(key) {
      selected = key;
      const term = search.value.trim().toLowerCase();
      const matches = ({note, source}) => !term || join([note.review?.name, note.review?.group, note.date,
        !note.review && note.text, sourceLabel(x, source || note)]).toLowerCase().includes(term);
      for (const [id, control] of buttons) control.setAttribute('aria-pressed', String(id === key));
      const filtered = sections.map(([id, name, group]) => [id, name, group.filter(matches)])
        .filter(([id, , group]) => group.length && (!key || key === id));
      const shown = filtered.reduce((sum, [, , group]) => sum + group.length, 0);
      status.textContent = 'Showing ' + shown + ' of ' + items.length;
      const lists = filtered
        .map(([id, name, group]) => el('section', {class: 'panel stack'},
          div('row', title(name), el('span', {class: 'total'}, group.length)),
          id === 'historical' ? history(x, group) : group.map(item => card(x, item))));
      if (!shown) lists.push(div('panel empty', title('No matching entries', 'h3'),
        button('Show all', () => { search.value = ''; show(''); search.focus(); }, 'small')));
      body.replaceChildren(...lists);
    }
    for (const [key, text, group] of filters) {
      const control = button(text + ' (' + group.length + ')', () => show(key), 'small');
      control.disabled = !group.length;
      buttons.push([key, control]);
      controls.append(control);
    }
    show('');
    return div('stack care-view',
      div('panel stack',
        div('panel-head', title('Medications'),
          !x.demo && div('actions',
            button('Add source note', () => x.addData('note'), 'small'),
            button('Add review', () => edit(x), 'primary small'))),
        line('These labels describe what was recorded on each date. An order alone cannot tell you what was taken. Confirm the latest plan with the care team.'),
        fictional && line('These fictional labels and questions come from the example. They do not record your approval. In the editable viewer, compare current entries with their sources before using the questions.'),
        sources,
        items.length > 0 && div('row between', controls, div('care-search', search, status)),
        items.length > 0 && line(fictional
          ? join([reviewed + ' fictional reviews with matching sources', (items.length - reviewed) + ' unmatched'])
          : join([reviewed + ' linked and compared', (items.length - reviewed) + ' to review', 'Discussion order is yours'])),
        el('details', {}, el('summary', {}, 'What this review covers'),
          div('stack',
            line('The review list includes saved reviews and notes labeled Medication. A note linked to a review appears as its source. Chart records and reviews can refer to the same event.'),
            line('Each comparison covers one version of a dated source. New information elsewhere may change the plan. This tool cannot check for interactions, confirm a dose or assess urgency.'),
            line('Entries are sorted by discussion priority, then by review date, newest first. A shared history label groups earlier records.')))),
      items.length ? body : div('panel empty', title('No saved reviews or medication notes yet', 'h3'),
        line(records.length ? 'Use the dated records above to check what was ordered, reported or given.' : 'Start with a dated note from a visit or a family observation. Link it to a review and leave uncertain details blank.'),
        button('Clinical Notes', () => x.go('notes'), 'small')));
  }

  function edit(x, previous = null, chosen = null) {
    if (x.demo) return;
    if (previous && !previous.review) return edit(x, null, previous);
    const {el, div, line, input, field, select, check} = x;
    const prior = previous?.review;
    const sources = x.data.notes.filter(n => n.id && !n.review)
      .sort((a, b) => stamp(b).localeCompare(stamp(a)));
    const snapshot = new Map(sources.map(n => [n.id, n.revision]));
    const options = sources.map((n, i) => [n.id, x.join([String(i + 1), sourceLabel(x, n), n.text.slice(0, 70)])]);
    const evidence = select('Source note', [['', 'No source selected'], ...options],
      chosen?.id || prior?.evidenceId || '');
    const source = () => sources.find(n => n.id === evidence.value);
    const preview = el('div', {class: 'care-preview', tabindex: '0', role: 'region', 'aria-label': 'Source note preview'});
    let displayed;
    const name = input('text', {maxlength: 120, required: true, value: prior?.name || ''});
    const date = input('text', {maxlength: 80, placeholder: 'YYYY-MM-DD or approximate',
      value: previous?.date || ''});
    const state = select('Status as recorded', states, prior?.state || 'unclear');
    const priority = select('Discuss', priorities, prior?.priority || 'next');
    const group = input('text', {maxlength: 120, value: prior?.group || ''});
    const groupField = field('History group (optional)', group);
    const context = el('textarea', {rows: 2, maxlength: 4000},
      previous && previous.text !== prior.name ? previous.text : '');
    const prose = {};
    for (const [key] of [...topics, ...questions])
      prose[key] = el('textarea', {rows: 2, maxlength: 600}, prior?.[key] || '');
    const compared = input('checkbox');
    const confirmation = check('I compared this entry and the wording above with the dated source shown here.', compared);
    const hint = line('', 'muted');
    function refresh() {
      const linked = source();
      const reason = dateIssue(date.value.trim(), linked);
      groupField.hidden = state.value !== 'historical';
      confirmation.hidden = !!reason;
      compared.checked = false;
      hint.textContent = reason || 'Compare again after any edit. Without a comparison, the review stays unverified.';
      preview.hidden = !linked;
      if (linked && displayed !== linked) {
        preview.replaceChildren(line(sourceLabel(x, linked)), line(linked.text, 'pre'));
        preview.scrollTop = 0;
      }
      displayed = linked;
    }
    for (const control of [date, name, state, priority, group, context, evidence, ...Object.values(prose)]) {
      control.addEventListener('input', refresh);
      control.addEventListener('change', refresh);
    }
    refresh();
    const body = x.form(previous ? 'Update review' : 'Save review', () => {
      const linked = source();
      const day = date.value.trim();
      if (!name.value.trim()) throw Error('Enter a medication or treatment name.');
      if (compared.checked) {
        const reason = dateIssue(day, linked);
        if (reason) throw Error(reason);
        if (snapshot.get(linked.id) !== linked.revision || !x.data.notes.includes(linked))
          throw Error('The source changed. Reopen this review to compare it again.');
      }
      const revision = Vault.newId();
      const review = {
        name: name.value.trim(), state: state.value, priority: priority.value, group: group.value.trim(),
        evidenceId: linked?.id || '', evidenceRevision: compared.checked ? linked.revision : '',
        reviewedRevision: compared.checked ? revision : ''
      };
      for (const [key, control] of Object.entries(prose)) review[key] = control.value.trim();
      const note = Vault.note({...previous, kind: 'Medication', date: day, text: context.value.trim() || review.name,
        id: previous?.id || Vault.newId(), revision, review});
      return () => x.saveNote(note, previous, 'meds');
    },
    line('Keep separate dates as separate entries. Use Unclear when timing or instructions differ. A prescription alone does not confirm use.'),
    previous && line('Editing replaces this review. Add a separate review to keep the earlier entry.', 'notice'),
    div('grid two', field('Medication or treatment *', name), field('Review date', date),
      field('Status as recorded', state), field('Discuss', priority)),
    groupField,
    field('Source note', evidence),
    sources.length < x.data.notes.filter(n => !n.review).length &&
      line('To link a note from an older file, edit and save it in Clinical Notes first.'),
    !sources.length && line('You can save an unverified entry now and link a dated source from Clinical Notes later.'),
    preview,
    line('Record what the care team decided, including what they already considered. Leave missing details blank.'),
    field('Decision', prose.decision),
    div('grid two', field('Monitoring', prose.monitoring), field('Follow-up', prose.followUp)),
    field('Context, uncertain timing or different instructions', context),
    el('details', {open: !!(prior?.question || prior?.teenQuestion)},
      el('summary', {}, 'Optional visit questions'),
      div('stack', line('Use your own words. You can choose a version for the visit later.'),
        div('grid two', field('Family wording', prose.question), field('Teen wording', prose.teenQuestion)))),
    hint, confirmation);
    x.modal(previous ? 'Edit medication review' : 'Add medication review', body, true);
  }

  // All labels, observations and dates below are invented. No template is
  // applied to a private record. Only the read-only example uses these notes.
  function demo() {
    const notes = [];
    function add(id, date, text, values) {
      const source = {id: 'example-source-' + id, revision: 'example-note-' + id, date, kind: 'Visit',
        source: 'Fictional Clinic', author: 'Example care team', status: 'Signed', text};
      const revision = 'example-review-' + id;
      const review = {priority: 'later', group: '', decision: '', monitoring: '', followUp: '',
        question: '', teenQuestion: '', ...values,
        evidenceId: source.id, evidenceRevision: source.revision, reviewedRevision: revision};
      notes.push(source, {id: 'example-care-' + id, revision, date, kind: 'Medication', text: review.name, review});
    }
    add('a', '2025-08-07',
      'The family reported using Example A. The team and family agreed to keep a shared list, record questions about the routine and compare the list at the next visit.',
      {name: 'Example A', state: 'active', priority: 'first',
        decision: 'The family and team agreed to keep one list for Example A.',
        monitoring: 'The family will note questions about the routine.',
        followUp: 'Compare the list at the next visit.',
        question: 'Could we go over our list for Example A together?',
        teenQuestion: 'Can we talk through how Example A fits into my day?'});
    add('b', '2025-08-07',
      'An earlier order lists Example B. The family brought a different list. The team noted the difference and will compare the two copies at the next visit. Use is unclear.',
      {name: 'Example B', state: 'unclear', priority: 'next',
        decision: 'The team noted that the order and family list differ.',
        followUp: 'The team plans to compare both copies at the next visit.',
        question: 'Can we confirm which list to use for Example B?',
        teenQuestion: 'Which list should I bring for Example B?'});
    add('c', '2025-04-19',
      'The family and clinic confirmed Example C was no longer in use. The team moved it to the inactive list.',
      {name: 'Example C', state: 'inactive', decision: 'The team moved Example C to the inactive list.'});
    add('d', '2024-10-18', 'The team filed the second Example D visit summary with the earlier records.',
      {name: 'Example D', state: 'historical', group: 'Earlier visits',
        decision: 'The team filed the second visit summary.'});
    add('e', '2024-08-02', 'The team recorded the first Example D visit. A second visit was planned.',
      {name: 'Example D', state: 'historical', group: 'Earlier visits',
        decision: 'The team recorded the first visit.', followUp: 'A second visit was planned.'});
    return notes;
  }

  return Object.freeze({view, edit, demo, checkReview, practice});
})();
