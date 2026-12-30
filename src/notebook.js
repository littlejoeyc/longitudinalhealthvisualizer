// SPDX-License-Identifier: 0BSD
const Notebook = (() => {
  'use strict';

  const facets = [
    ['kind', 'Note type'], ['status', 'Status'], ['topic', 'Topic'],
    ['specialty', 'Specialty'], ['author', 'Provider or author'], ['source', 'Institution or source']
  ];
  const visit = n => n.kind === 'Visit' || n.kind === 'Episode';
  const investigation = n => ['Question', 'Evidence', 'Order', 'Missing report', 'Report', 'Treatment'].includes(n.kind);
  const modes = [
    ['all', 'All notes', () => true],
    ['visits', 'Visits & episodes', visit],
    ['questions', 'Investigation', investigation]
  ];
  const defaults = () => ({ mode: 'all', query: '', period: '', from: '', to: '', sort: 'new', page: 0, fields: {} });
  const exact = n => Intake.calendar(n.date);
  const byDate = (a, b) => Number(exact(b)) - Number(exact(a))
    || (exact(a) ? b.date.localeCompare(a.date) : 0);
  const label = n => n.date || 'Undated';
  // Empty selection means "all". A missing field and any literal user text stay distinct.
  const option = value => value ? '+' + value : '-';
  const shown = key => key === '-' ? 'Unspecified' : key.slice(1);
  function buckets(notes, field) {
    const map = new Map();
    for (const n of notes) {
      const key = option(n[field]);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(n);
    }
    return [...map].sort(([a], [b]) => shown(a).localeCompare(shown(b)));
  }

  function filtered(notes, state, windowRange) {
    const terms = state.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const range = state.period === 'window' ? windowRange :
      state.period === 'custom' ? [state.from, state.to] : null;
    const found = notes.filter(n => {
      if (range && (!exact(n) || (range[0] && n.date < range[0]) || (range[1] && n.date > range[1]))) return false;
      if (state.period === 'uncertain' && exact(n)) return false;
      if (facets.some(([k]) => state.fields[k] && option(n[k]) !== state.fields[k])) return false;
      if (!terms.length) return true;
      const text = [n.text, n._terms, n.date, ...facets.map(([k]) => n[k])].join(' ').toLowerCase();
      return terms.every(t => text.includes(t));
    });
    if (state.sort === 'added') return found;
    if (state.sort === 'old') return found.sort((a, b) => exact(a) && exact(b) ? byDate(b, a) : byDate(a, b));
    return found.sort(byDate);
  }

  // Group only by explicit links to an identifiable visit or episode. A label,
  // topic or shared day never creates a link. Old notes may have no id at all.
  function related(notes, n) {
    const parent = n.visitId && notes.find(p => p !== n && visit(p) && p.id === n.visitId);
    const children = [], peers = [], topic = [], day = [];
    for (const item of notes) {
      if (item === n || item === parent) continue;
      if (visit(n) && n.id && item.visitId === n.id) children.push(item);
      else if (parent && item.visitId === parent.id) peers.push(item);
      else if (n.topic && item.topic === n.topic) topic.push(item);
      else if (exact(n) && item.date === n.date) day.push(item);
    }
    return { parent, children, peers, topic, day };
  }

  // A literal label match is just a search shortcut. Avoid short or partial
  // words in narrative text. Do not merge different specimens, sources or units.
  const words = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
  function mentions(text, topic, test) {
    const key = words(test);
    if (!key) return false;
    if (key === topic) return true;
    if (key.length < 3) return false;
    const letter = /[\p{L}\p{N}]/u;
    for (let i = text.indexOf(key); i !== -1; i = text.indexOf(key, i + 1)) {
      if (!letter.test(text[i - 1] || '') && !letter.test(text[i + key.length] || '')) return true;
    }
    return false;
  }

  function view(x) {
    const { el, div, title, line, tag, count, join, button, field, select, input, check } = x;
    const notes = x.data.notes.filter(n => !n.review).reverse();
    const reviews = x.data.notes.length - notes.length;
    const care = reviews > 0 && button(count(reviews, 'medication review') + ' in Medications', () => x.go('meds'), 'small');
    if (!notes.length) return div('panel empty', title('Questions, visits and missing reports'),
      line('Add a note even if the date is uncertain. Choose what to bring to your next visit.'),
      !x.demo && button('Add note', () => x.addData('note'), 'primary'), care);
    const state = x.state.notebook ??= defaults();
    const range = x.dayRange;
    if (!range && state.period === 'window') state.period = '';
    const recent = [...notes].sort(byDate);
    let groups;

    // Limit rendering of long note and lab lists. Focus follows expansion.
    function chunk(items, renderItem) {
      const body = div('nb-list');
      let start = 0;
      function append() {
        const batch = items.slice(start, start + 8).map(renderItem);
        start += batch.length;
        const more = start < items.length && button('Show more (' + (items.length - start) + ' left)', event => {
          event.currentTarget.remove();
          append();
        }, 'quiet small');
        body.append(...batch);
        if (more) body.append(more);
        if (start > batch.length) batch[0].focus();
      }
      append();
      return body;
    }

    const meta = n => join([n.author, n.specialty, n.source]);
    function noteLink(n) {
      return el('button', { type: 'button', class: 'nb-link', onclick: () => x.noteDetail(n) },
        el('strong', {}, join([n.kind, label(n), n.status])),
        el('span', {}, n.text.length > 160 ? n.text.slice(0, 160) + '…' : n.text),
        meta(n) && el('small', { class: 'muted' }, meta(n)));
    }
    function labLink(r) {
      return el('button', { type: 'button', class: 'nb-link', onclick: () => x.detail(r) },
        el('strong', {}, join([r.test, x.valueOf(r), r.flag])),
        el('small', { class: 'muted' }, join([x.when(r), r.source, r.specimen, r._meta?.bodySite, r.panel, r.code, r.status])));
    }
    function seriesLink(s) {
      const r = s.rows[0];
      const info = join([r.unit, r.source, r.specimen, r._meta?.bodySite, r.code, count(s.rows.length, 'result')]);
      return el('button', { type: 'button', class: 'nb-link', onclick: () => x.modal(s.test,
        div('stack', line(info), x.chart(s.rows), x.resultsTable([...s.rows].reverse())), true) },
      el('strong', {}, s.test), el('small', { class: 'muted' }, info));
    }

    function context(n) {
      const { parent, children, peers, topic, day } = related(recent, n);
      const heading = (name, items, renderItem = noteLink) => items.length > 0 &&
        div('stack', el('strong', {}, name + ' (' + items.length + ')'), chunk(items, renderItem));
      const same = exact(n) ? x.data.rows.filter(r => r.date === n.date)
        .sort((a,b) => x.when(a).localeCompare(x.when(b))) : [];
      groups ??= x.groupRows();
      const text = words(n.text), subject = words(n.topic || '');
      const named = groups.filter(s => mentions(text, subject, s.test));
      return div('nb-context stack',
        line('Context uses the full record, including entries outside the filters.'),
        parent && heading('Linked visit or episode', [parent]),
        n.visitId && !parent && line('The linked visit or episode is unavailable.', 'notice'),
        heading('Notes linked to this ' + n.kind.toLowerCase(), children),
        visit(n) && !children.length && line('No notes link directly to this ' + n.kind.toLowerCase() + '.'),
        heading('Other notes linked to the same visit or episode', peers),
        heading('Other notes with the same topic', topic),
        !exact(n) && line('No exact date for this note. Same-day matches are off.'),
        (day.length > 0 || same.length > 0) && line('A shared date alone cannot confirm a connection.', 'notice'),
        heading('Other notes on this date', day),
        heading('Results on this date', same, labLink),
        heading('Test names in this note or topic · all dates', named, seriesLink),
        !named.length && !same.length && line('No tests matched by name or date.'),
        groups.length > 0 && div('row', button('Browse all tests', () => x.go('results'), 'small')));
    }

    function card(n, expand) {
      const body = div('');
      let loaded = false;
      function show() {
        if (!loaded && details.open) {
          body.replaceChildren(context(n));
          loaded = true;
        }
      }
      const caption = visit(n) ? 'Linked notes & results' :
        state.mode === 'questions' ? 'Evidence & related tests' : 'Related notes & results';
      const details = el('details', { open: expand, ontoggle: show },
        el('summary', {}, caption), body);
      if (expand) show();
      return el('article', { class: 'list-item stack nb-note' },
        div('row between', div('row', title(n.kind, 'h3'), n.status && tag(n.status), n.topic && tag(n.topic)),
          exact(n) ? el('time', { datetime: n.date }, n.date) :
            line(n.date ? n.date + ' · Exact date unknown' : 'Undated')),
        meta(n) && line(meta(n)),
        line(n.text, 'pre'),
        details,
        div('row between', check('Include in visit summary', x.include(n, join([n.kind, n.date, n.topic]))),
          div('actions', button('Details', () => x.noteDetail(n), 'small'),
            !x.demo && !x.sourced?.(n) && button('Edit', () => x.editNote(n), 'quiet small', 'edit'),
            !x.demo && !x.sourced?.(n) && button('Delete', () => x.removeNote(n), 'quiet small', 'trash'))));
    }

    // Keep the search and filter controls mounted while the results change.
    const controls = {};
    const change = key => event => { state[key] = event.target.value; refresh(); };
    const query = input('search', { value: state.query, maxlength: 160, placeholder: 'Find words or dates',
      'aria-label': 'Search notes', oninput: change('query') });
    const sort = select('Sort notes', [['new', 'Newest date first'], ['old', 'Oldest date first'],
      ['added', 'Last added first']], state.sort, change('sort'));
    const periods = [['', 'All dates'], ['custom', 'Choose dates'], ['uncertain', 'Uncertain or undated']];
    if (range) periods.push(['window', 'Use trend dates']);
    const period = select('Note dates', periods, state.period, change('period'));
    const date = key => input('date', { value: state[key], min: '0001-01-01', max: '9999-12-31', onchange: change(key) });
    const from = date('from'), to = date('to');
    const custom = div('nb-dates', field('From', from), field('Through', to));
    const filterLabel = el('summary');
    const filters = el('details', {}, filterLabel, div('nb-filters',
      facets.map(([key, name]) => {
        const opts = buckets(notes, key).map(([value, members]) => [value, shown(value) + ' (' + members.length + ')']);
        if (!opts.some(([v]) => v === state.fields[key])) state.fields[key] = '';
        controls[key] = select(name, [['', 'All'], ...opts], state.fields[key], event => {
          state.fields[key] = event.target.value;
          refresh();
        });
        return field(name, controls[key]);
      })));
    const status = el('p', { role: 'status', tabindex: '-1', class: 'nb-status' });
    const output = div('nb-output stack');
    const scopes = modes.map(([key, name, predicate]) => {
      const members = notes.filter(predicate);
      const tab = el('button', { type: 'button', onclick: () => { state.mode = key; refresh(); } },
        name, el('span', { class: 'total' }, String(members.length)));
      return { key, tab, members };
    });

    function reset(topic = '', kind = '') {
      Object.assign(state, defaults());
      query.value = period.value = from.value = to.value = '';
      sort.value = state.sort;
      state.fields.topic = topic;
      state.fields.kind = kind;
      for (const [key, control] of Object.entries(controls)) control.value = state.fields[key] || '';
      filters.open = !!topic;
      refresh();
      (topic ? status : query).focus();
    }

    const tree = el('details', {}, el('summary', {}, 'Browse topics & types'),
      line('Choose a group to replace the current filters.'),
      div('nb-tree', buckets(notes, 'topic').map(([topic, items]) =>
        el('details', {}, el('summary', {}, shown(topic) + ' (' + items.length + ')'),
          div('stack', button('All types', () => reset(topic), 'small quiet'),
            buckets(items, 'kind').map(([kind, entries]) =>
              button(shown(kind) + ' (' + entries.length + ')', () => reset(topic, kind), 'small quiet')))))));
    const sidebar = el('aside', { class: 'panel stack nb-sidebar', 'aria-label': 'Find notes' },
      div('row between', title('Find notes'), button('Reset', () => reset(), 'quiet small')),
      field('Search notes', query), field('Note dates', period), custom, filters, tree, care);

    function statusCounts(items) {
      const counts = buckets(items, 'status');
      if (!counts.length) return false;
      const badges = div('row', counts.map(([value, entries]) =>
        tag((value === '-' ? 'No status recorded' : shown(value)) + ' · ' + entries.length)));
      if (counts.length < 5) return badges;
      return el('details', {}, el('summary', {}, 'Status counts'), badges);
    }
    function refresh(page = 0) {
      for (const s of scopes) s.tab.setAttribute('aria-pressed', String(state.mode === s.key));
      const { members } = scopes.find(s => state.mode === s.key);
      const countFilters = Object.values(state.fields).filter(Boolean).length;
      filterLabel.textContent = countFilters ? 'Filters (' + countFilters + ')' : 'Filter by type, status or source';
      custom.hidden = state.period !== 'custom';
      const invalid = !custom.hidden && ((state.from && !Intake.calendar(state.from)) ||
        (state.to && !Intake.calendar(state.to)) || (state.from && state.to && state.from > state.to));
      const matches = invalid ? [] : filtered(members, state, range);
      const pageSize = 12, end = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
      state.page = Math.min(page, end);
      const offset = state.page * pageSize;
      status.textContent = matches.length + ' of ' + count(members.length, 'note');
      const batch = matches.slice(offset, offset + pageSize);
      const move = page => { refresh(page); status.focus(); };
      const description = state.mode === 'questions'
        ? 'Questions, evidence, orders, reports and treatments. Compare the sources before drawing conclusions.'
        : state.mode === 'visits' ? 'Choose a visit or episode to see the notes linked to it. Filters apply to the visit or episode itself.'
        : state.sort !== 'added' && matches.some(n => !exact(n)) ? 'Notes without exact dates appear last.' : '';
      const dateHint = state.period === 'window' ? 'Trend dates · ' + range.join(' – ') + ' · Exact dates only' :
        state.period === 'custom' ? 'Only notes with an exact date appear in this range.' : '';
      output.replaceChildren(...[
        description && line(description), dateHint && line(dateHint),
        invalid && line('Choose a valid date range. The end date must be on or after the start.', 'error'),
        statusCounts(matches),
        !invalid && !batch.length && div('empty', title(members.length ? 'No matches' : 'No entries in this view', 'h3'),
          button('Show all notes', () => reset(), 'small')),
        batch.length > 0 && div('compact-list', batch.map((n,i) => card(n, state.mode !== 'all' && i === 0))),
        end > 0 && div('row between', line('Page ' + (state.page + 1) + ' of ' + (end + 1)),
          div('actions', state.page > 0 && button('Previous', () => move(state.page - 1), 'small'),
            state.page < end && button('Next', () => move(state.page + 1), 'small')))
      ].filter(Boolean));
    }
    refresh(state.page);
    return div('nb-layout', sidebar, div('panel stack',
      el('div', { class: 'tabs', role: 'group', 'aria-label': 'Notes to show' }, scopes.map(s => s.tab)),
      div('row between', status, sort), output));
  }

  return Object.freeze({ view });
})();
