// SPDX-License-Identifier: 0BSD
const Trends = (() => {
  'use strict';

  // Calendar arithmetic stays in UTC. A local time zone must never move a draw.
  const dayNumber = value => Date.parse(value + 'T00:00:00Z') / 86400000;
  const stamp = n => new Date(n * 86400000).toISOString().slice(0, 10);
  function day(value) {
    return typeof value === 'string' && Intake.calendar(value);
  }
  const valid = r => Array.isArray(r) && r.length === 2 && r.every(day) && r[0] <= r[1];
  const within = (row, [from, to]) => from <= row.date && row.date <= to;
  const same = (a, b) => a?.[0] === b?.[0] && a?.[1] === b?.[1];
  const label = ([from, to]) => from === to ? from : from + ' – ' + to;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const periods = ['7D', '30D', '90D', '6M', '1Y', '3Y'];
  function preset(domain, id) {
    const [first, last] = domain.map(dayNumber);
    if (id.endsWith('D')) return [stamp(Math.max(first, last - parseInt(id, 10) + 1)), domain[1]];
    // Exclude the prior anniversary. Clamp e.g. Feb 29 to Feb 28 in a shorter year.
    const date = new Date(last * 86400000);
    const d = date.getUTCDate(), months = { '6M': 6, '1Y': 12, '3Y': 36 }[id];
    date.setUTCMonth(date.getUTCMonth() - months + 1, 0);
    date.setUTCDate(Math.min(d, date.getUTCDate()));
    return [stamp(Math.max(first, date.getTime() / 86400000 + 1)), domain[1]];
  }

  function move(domain, range, action) {
    const [min, max] = domain.map(dayNumber), [start, end] = range.map(dayNumber);
    const span = end - start + 1;
    const width = action === 'in' ? Math.ceil(span / 2)
      : action === 'out' ? Math.min(max - min + 1, span * 2) : span;
    const next = action === 'earlier' ? start - span : action === 'later' ? start + span
      : start + Math.floor((span - width) / 2);
    const left = clamp(next, min, max - width + 1);
    return [stamp(left), stamp(left + width - 1)];
  }

  // Count only explicit source labels. Preserve every other label verbatim in details.
  function flag(row) {
    if (row.status === 'missing' && !row._meta?.qualitative) return 'missing';
    if (Dimensions.coding(row).conflict) return 'unclassified';
    const {meaning} = Dimensions.interpretation(row);
    return !meaning ? 'unclassified' : meaning === 'normal' ? 'normal' : 'flagged';
  }
  function flags(rows) {
    const counts = { flagged: 0, normal: 0, unclassified: 0, missing: 0 };
    for (const row of rows) counts[flag(row)]++;
    return counts;
  }

  // A date match cannot establish a link. Keep explicit visit context even
  // outside the chart dates, but limit the nearby list to dated entries in view.
  function reviewEvents(row, notes, range) {
    const visit = row._visit ? notes.find(n => !n.review && n.id === row._visit &&
      ['Visit','Episode'].includes(n.kind) && day(n.date)) : undefined;
    const linked = [], nearby = [], draw = dayNumber(row.date);
    for (const n of notes) {
      if (n.review || n === visit) continue;
      if (visit && n.visitId === visit.id) linked.push(n);
      else if (day(n.date) && within(n,range) && Math.abs(dayNumber(n.date)-draw) <= 7) nearby.push(n);
    }
    const byDate = (a,b) => (a.date || '').localeCompare(b.date || '');
    return {visit,linked:linked.sort(byDate),nearby:nearby.sort(byDate)};
  }

  function observed(rows) {
    // The rows are validated by Intake. Keep the source precision on the labels.
    const exact = rows.filter(r => r.status !== 'missing' && !r._meta?.qualitative && !Dimensions.conflict(r) && r.value && !/^[<>]/.test(r.value));
    if (!exact.length) return null;
    let lo = exact[0], hi = lo;
    for (const r of exact) {
      if (+r.value < +lo.value) lo = r;
      if (+r.value > +hi.value) hi = r;
    }
    const latest = rows.at(-1), span = hi.value - lo.value;
    const unique = rows.at(-2)?.date !== latest.date;
    const position = span && unique && latest === exact.at(-1)
      ? 100 * (latest.value - lo.value) / span : null;
    return { text: lo.value + (span ? ' to ' + hi.value : ''), position, dates:[exact[0].date,exact.at(-1).date] };
  }
  function rail(position) {
    const node = (name, attributes) => {
      const item = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
      return item;
    };
    const svg = node('svg', { class: 'tr-span', 'aria-hidden': 'true', width: '100%', height: 14 });
    svg.append(node('line', { x1: '0%', x2: '100%', y1: 7, y2: 7 }),
      node('circle', { cx: position + '%', cy: 7, r: 5 }));
    return svg;
  }

  const maxTests = 8;
  function view(x) {
    const { el, div, line, title, button, input, field, select, join, count, tag } = x;
    const all = x.groupRows();
    const sourceLabel = Dimensions.sourceLabels(x.data.rows);
    const unitlessCount=x.data.rows.filter(r=>Dimensions.unitlessQuantity(r)).length;
    if (!all.length) return div('panel empty', title('No results yet'),
      line('Add a reported result to start a trend. Notes and orders stay separate.'),
      !x.demo && button('Add result', () => x.addData('manual'), 'primary'));
    const s = x.state.trends ||= { advanced: false, chart: 'timeline', layout: 'individual',
      history: [], query: '', group: '', filter: '' };
    const known = new Map(all.map(g => [g.key, g]));
    const categories = new Map(), panels = new Map(), facets = new Map();
    function include(label,g) {
      if (!facets.has(label)) facets.set(label,[]);
      facets.get(label).push(g);
    }
    for (const g of all) {
      if (!categories.has(g.group)) categories.set(g.group, []);
      categories.get(g.group).push(g);
      if(g.referenceLab){
        include('LOINC class · '+g.referenceLab.category,g);
        include('LOINC system · '+g.referenceLab.system,g);
        if(g.referenceLab.method)include('LOINC method · '+g.referenceLab.method,g);
      }
      for (const name of new Set(g.specialties || [])) include('Specialty · '+name,g);
      for (const source of new Set(g.rows.map(r=>r.source).filter(Boolean))) include('Source · '+sourceLabel(source),g);
      for (const issuer of new Set(g.rows.map(r=>r._meta?.issuer).filter(Boolean)))
        if(!g.rows.every(r=>r.source===issuer)) include('Issuer · '+sourceLabel(issuer),g);
      for (const panel of new Set(g.rows.map(r => r.panel).filter(Boolean))) {
        if (!panels.has(panel)) panels.set(panel, []);
        panels.get(panel).push(g);
      }
    }
    const groups = Catalog.groups.filter(name => categories.has(name));
    // Use one window across groups, independent of the selected chart and notes.
    const latestResult = x.data.rows.reduce((latest, r) => r.date > latest ? r.date : latest, '0001-01-01');
    const recent = preset(['0001-01-01', latestResult], '90D');
    const recentFlags = new Map();
    const identifiesLabs = x.data.rows.some(r => r._lab);
    let labCount = 0;
    for (const [name, members] of categories) {
      let total = 0, reported = 0, labs = 0, missing = 0;
      for (const g of members) {
        for (const row of g.rows) {
          if (!within(row, recent)) continue;
          if (flag(row) === 'missing') { missing++; continue; }
          reported++;
          if (row._lab) labs++;
          if (flag(row) === 'flagged') total++;
        }
      }
      labCount += labs;
      recentFlags.set(name, {total, reported, labs, missing});
    }
    const example = x.data.ledger?.practice && Analysis.example(x.data, all);
    const chosen = [...new Set(x.state.trendKeys || [])].filter(key => known.has(key));
    // Default to a small comparison from one group, without assigning clinical priority.
    const firstGroup = categories.get(groups[0]) || all;
    x.state.trendKeys = chosen.length ? chosen.slice(0, maxTests)
      : example?.focus?.length ? example.focus.slice(0, maxTests).map(g => g.key) : firstGroup.slice(0, 3).map(g => g.key);
    if (s.chart !== 'scatter') s.beforeScatter = null;
    const selected = () => x.state.trendKeys.map(key => known.get(key));
    const exactNotes = x.data.notes.filter(n => !n.review && day(n.date)).sort((a, b) => a.date.localeCompare(b.date));
    const calendar = new Set();
    for (const row of x.data.rows) calendar.add(row.date);
    for (const note of exactNotes) calendar.add(note.date);
    const dates = [...calendar].sort();
    // Groups from groupRows and the notes above are ordered by local date.
    // Include every draw at both boundaries. Never infer an intraday order.
    function visible(rows, [start,end]) {
      function bound(date, after) {
        let lo = 0, hi = rows.length;
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2), d = rows[mid].date;
          if (d < date || (after && d === date)) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      }
      const a = bound(start,false), b = bound(end,true);
      return a === 0 && b === rows.length ? rows : rows.slice(a,b);
    }
    const domain = [dates[0], dates.at(-1)];
    const years = [...new Set(dates.map(d => d.slice(0, 4)))].reverse();
    const selectedDates = items => {
      const dates=items.flatMap(g=>[g.rows[0].date,g.rows.at(-1).date]).sort();
      return dates.length?[dates[0],dates.at(-1)]:domain;
    };
    // A private record can contain birth/history notes many years before the
    // selected assay. Fit the initial trend to actual series dates; All still
    // explicitly means every dated entry, and a chosen date range wins.
    const windowDates = () => valid(x.dayRange) ? x.dayRange :
      x.demo||s.period==='all' ? domain : selectedDates(selected());
    // A link from another view can contain a wider window than the record.
    const bounds = range => [range[0] < domain[0] ? range[0] : domain[0],
      range[1] > domain[1] ? range[1] : domain[1]];
    if (!same(s.last, x.dayRange)) { s.history = []; s.period = ''; }
    let expanded = false, browsing = false, limit = 50;
    const root = div('results-layout tr-root');
    const main = div('stack tr-main');
    const tests = div('tr-choices');
    const sidebar = el('aside', { class: 'panel stack tr-side', 'aria-label': 'Choose tests' });
    const search = input('search', { 'aria-label': 'Find a test', placeholder: 'Find a test or source',
      maxlength: 160, value: s.query, oninput: e => { s.query = e.target.value; limit = 50; list(); } });
    const choices = [['', 'All groups'], ...groups.map(g => ['group:' + g, g]),
      ...[...facets.keys()].sort().map(label=>['facet:'+label,label]),
      ...[...panels.keys()].sort().map(p => ['panel:' + p, 'Panel · ' + p])];
    if (!choices.some(([id]) => id === s.group)) s.group = '';
    const groupPick = select('Group or report panel', choices, s.group, e => {
      s.group = e.target.value; limit = 50; list();
    });
    const filter = select('Test filter across all dates', [['', 'All tests'], ['flagged', 'Has flagged results'],
      ['missing', 'Has missing results'], ['text', 'Has text results'], ['unitless', 'Numeric result without unit'], ['corrected', 'Has corrections'], ['selected', 'Selected tests']],
    s.filter, e => { s.filter = e.target.value; limit = 50; list(); });
    const choicesStatus = el('small', { class: 'muted', role: 'status' });
    const quick = div('tr-groups');
    const action = (id, text, onclick, cls = 'small', attrs = {}) =>
      el('button', { type: 'button', class: 'btn ' + cls, 'data-tr': id, onclick, ...attrs }, text);
    const control = (id, label, options, value, change) => {
      const item = select(label, options, value, e => { change(e.target.value); draw(id); });
      item.setAttribute('data-tr', id);
      return item;
    };
    const findControl = id => root.querySelector('[data-tr="' + id + '"]');
    function focus(id, before) {
      const target = findControl(id);
      // At a date boundary the pressed control can become disabled. Stay in
      // its control group so keyboard users can immediately reverse course.
      const opposite = { earlier: 'later', later: 'earlier', in: 'out', out: 'in' }[id];
      const fallback = opposite && findControl(opposite);
      const item = target && !target.disabled ? target
        : fallback && !fallback.disabled ? fallback : findControl('dates');
      if (!item) return;
      item.focus({ preventScroll: true });
      // Mobile WebKit can reset the page scroll while the old charts are
      // removed. Restore the screen position, even when card heights changed.
      if (Number.isFinite(before)) {
        const delta = (target || item).getBoundingClientRect().top - before;
        if (Math.abs(delta) > 1) window.scrollBy(0, delta);
      }
      item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function showTests(show) {
      browsing = show;
      expanded = false;
      draw(show ? '' : 'compare');
      if (show) {
        search.focus({ preventScroll: true });
        sidebar.scrollIntoView({ block: 'start', inline: 'nearest' });
      } else main.scrollIntoView({ block: 'nearest' });
    }
    function choose(items, refocus, solo = false) {
      if (!items.length || items.length > maxTests) {
        x.notify('Keep between 1 and ' + maxTests + ' tests selected.');
        return false;
      }
      s.beforeScatter = null;
      s.manual = true;
      x.state.trendKeys = items.map(g => g.key);
      if (items.length === 1 || solo) s.layout = 'individual';
      if (solo) s.chart = 'timeline';
      if (solo && browsing) {
        browsing = false;
        draw('compare');
        main.scrollIntoView({ block: 'start' });
      } else draw(refocus);
      return true;
    }
    const description = g => {
      const r = g.rows.find(row=>row.unit) || g.rows[0];
      return join([r.unit || (Dimensions.unitlessQuantity(r)?'Unit not reported':r._meta?.qualitative?'Text result':'No unit reported'), ...Dimensions.sourceContext(r,sourceLabel), Dimensions.specimenLabel(r.specimen), r._meta?.bodySite, r.code, r._meta?.method,
        r._meta?.unitCode && r._meta.unitCode !== r.unit && 'Check unit code ' + r._meta.unitCode]);
    };
    function clear() {
      s.query = s.group = s.filter = '';
      search.value = groupPick.value = filter.value = '';
      limit = 50;
      list();
      search.focus();
    }
    function list() {
      const chosen = new Set(x.state.trendKeys);
      const terms = s.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const base = s.group.startsWith('group:') ? categories.get(s.group.slice(6))
        : s.group.startsWith('facet:') ? facets.get(s.group.slice(6))
        : s.group.startsWith('panel:') ? panels.get(s.group.slice(6)) : all;
      const matches = base.filter(g => (!s.filter || (s.filter === 'selected' ? chosen.has(g.key)
        : g.rows.some(r => s.filter === 'text' ? !!r._meta?.qualitative : s.filter === 'unitless' ? Dimensions.unitlessQuantity(r) : s.filter === 'corrected' ? r.status === 'corrected' : flag(r) === s.filter)))
        && (!terms.length || g.keywords.some(text => terms.every(t => text.includes(t)||g.labTerms?.includes(t)||description(g).toLowerCase().includes(t)))));
      const before = tests.scrollTop;
      choicesStatus.textContent = matches.length + ' of ' + all.length + ' series · ' + chosen.size + ' selected';
      const items = matches.slice(0, limit).map((g, i) => {
        const on = chosen.has(g.key), id = 'check-' + i;
        const desc = description(g), n = flags(g.rows).flagged;
        const unitless=g.rows.filter(r=>Dimensions.unitlessQuantity(r)).length;
        const box = input('checkbox', { 'aria-label': 'Compare ' + join([g.test, desc]), checked: on,
          'data-tr': id, onchange: e => {
            const next = on ? selected().filter(item => item !== g) : [...selected(), g];
            if (!choose(next, id)) e.target.checked = on;
          } });
        const name = el('button', { type: 'button', 'data-tr': 'only-' + i,
          'aria-label': 'View alone · ' + join([g.test, desc]), onclick: () => choose([g], 'only-' + i, true) },
          el('strong', {}, g.test), el('small', { class: 'muted' }, desc),
          el('small', { class: 'muted' }, 'All dates · ', count(g.rows.length, 'result'), n ? ' · ' + n + ' flagged' : '', unitless ? ' · '+unitless+' without units' : ''));
        return div('tr-choice' + (on ? ' tr-on' : ''), box, name);
      });
      if (!items.length) items.push(line('No matching tests.'), button('Clear filters', clear, 'small'));
      if (matches.length > limit) items.push(action('more', 'Show more', () => {
        const start = limit; limit += 50; list(); focus('check-' + start);
      }));
      tests.replaceChildren(...items);
      tests.scrollTop = before;
      quick.replaceChildren(...groups.map((group, i) => {
        const members = categories.get(group);
        const active = members.length === chosen.size && members.every(g => chosen.has(g.key));
        const large = members.length > maxTests;
        const {total:n, reported, labs, missing} = recentFlags.get(group);
        const status = !reported ? (missing ? 'Missing results only' : 'No entries') : n + ' flagged' + (identifiesLabs && !labs ? ' · No labs marked' : '');
        const summary = el('span', {}, group,
          el('small', { class: n ? 'tr-recent tr-highlight' : 'tr-recent' }, status));
        const series = members.length + ' series';
        return action('group-' + i, [summary, el('span', { class: 'total' }, series)], () => {
          if (large) {
            clear(); groupPick.value = s.group = 'group:' + group; list();
            x.notify('Choose up to ' + maxTests + ' tests from this group.');
          } else choose(members, 'group-' + i, true);
        }, 'small quiet', { 'aria-pressed': String(active), title: large ? 'Browse group' : 'Show group',
          'aria-label': group + ', ' + (reported ? n + ' flagged by the source' + (identifiesLabs && !labs ? ', no labs marked' : '') : missing ? 'missing results only' : 'no entries') + ', ' + label(recent) + ', ' + series + ' across all dates' });
      }));
    }
    sidebar.append(div('row between', title('Tests'),
      action('done', 'Done', () => showTests(false), 'small tr-phone')),
      search, groupPick, line('Find tests by specialty, source or issuing system. These filters change the test list. Selected charts stay visible.','muted'), filter, div('row between', choicesStatus, button('Clear filters', clear, 'small quiet')),
      tests, el('small', { class: 'muted' },
        'Check up to 8 series to compare. Select a name to view it alone. A test can have multiple series when report context differs.'),
      title('Clinical groups', 'h3'),
      line('90 days ending '+latestResult,'eyebrow'),
      el('small', { class: 'muted' }, 'Series cover all dates. Flags count recognized source flags in the 90 days ending on the latest result across all groups (',
        label(recent), '). Chart filters do not change these counts. Zero flags do not mean every result was normal.'));
    if (identifiesLabs) sidebar.append(el('strong', {}, labCount ? count(labCount, 'reported lab result') + ' in this window' :
      'No results marked as labs in this window'));
    sidebar.append(quick);
    root.append(sidebar, main);

    function setRange(next, focusId = '', period = '', remember = true) {
      if (next && !valid(next)) return;
      const prior = x.dayRange;
      if (remember && !same(prior, next)) {
        s.history.push({ range: prior, period: s.period });
        if (s.history.length > 40) s.history.shift();
      }
      s.period = period;
      x.setDayRange(next);
      s.last = x.dayRange;
      draw(focusId);
    }
    function dateDialog() {
      const current = windowDates();
      function customDates() {
        year.value = quarter.value = '';
        error.hidden = true;
      }
      const from = input('date', { value: current[0], min: '0001-01-01', max: '9999-12-31', oninput: customDates });
      const to = input('date', { value: current[1], min: '0001-01-01', max: '9999-12-31', oninput: customDates });
      const error = el('p', { role: 'alert', class: 'error', hidden: true });
      const apply = range => {
        if (!valid(range)) {
          error.hidden = false;
          error.textContent = 'Enter both dates. The end must be on or after the start.';
          return;
        }
        x.dismiss();
        setRange(range, 'dates');
      };
      const year = select('Calendar year', [['', 'Choose a year'], ...years], '', e => {
        const y = e.target.value;
        if (!y) return;
        quarter.value = '';
        from.value = y + '-01-01';
        to.value = y + '-12-31';
        error.hidden = true;
      });
      const quarters = [...new Set(dates.map(d => d.slice(0, 4) + ' Q' + Math.ceil(Number(d.slice(5, 7)) / 3)))].reverse();
      const quarter = select('Calendar quarter', [['', 'Choose a quarter'], ...quarters], '', e => {
        if (!e.target.value) return;
        const [y, q] = e.target.value.split(' Q');
        year.value = '';
        from.value = y + ['-01-01', '-04-01', '-07-01', '-10-01'][q - 1];
        to.value = y + ['-03-31', '-06-30', '-09-30', '-12-31'][q - 1];
        error.hidden = true;
      });
      x.modal('Choose dates', div('stack', line('Record · ' + label(domain)),
        line('Choose a year or quarter to fill both dates. You can edit them before applying.'),
        div('grid two', field('Calendar year with entries', year), field('Calendar quarter', quarter)), title('Custom range', 'h3'),
        div('grid two', field('From', from), field('Through', to)), error,
        line('Both dates are included. Presets end on the last dated entry in the record.'),
        div('actions', button('Cancel', x.dismiss, 'quiet'),
          button('Apply dates', () => apply([from.value, to.value]), 'primary'))));
    }
    function datesBar(range, items) {
      const fit = selectedDates(items);
      const actions = periods.map(p => action(p, p, () => setRange(preset(domain, p), p, p),
        'small quiet', { 'aria-pressed': String(s.period === p && same(range, preset(domain, p))),
          title: label(preset(domain, p)) }));
      actions.push(action('all', 'All', () => setRange(null, 'all','all'), 'small quiet',
        { 'aria-pressed': String(!x.dayRange&&(x.demo||s.period==='all')), title: 'All recorded dates including clinical notes · '+label(domain) }));
      return div('tr-dates row between',
        el('div', { class: 'tr-seg', role: 'group', 'aria-label': 'Time window' }, actions),
        div('row tr-date-actions', action('dates', 'Year / custom', dateDialog, 'small'),
          action('fit', 'Fit selected tests', () => setRange(fit, 'fit','fit'), 'small quiet',
            { title: 'All dates for the selected series · ' + label(fit), 'aria-pressed':String(same(range,fit)) }),
          !!s.history.length && action('back', 'Back', () => {
            const prev = s.history.pop();
            setRange(prev.range, 'back', prev.period, false);
          }, 'small quiet', { 'aria-label': 'Back to previous dates' })));
    }
    function navigation(range) {
      const keys = [['earlier', '← Earlier'], ['in', 'Zoom in'], ['out', 'Zoom out'], ['later', 'Later →']];
      return el('div', { role: 'group', 'aria-label': 'Pan and zoom all charts', class: 'row tr-nav' },
        keys.map(([id, text]) => {
          const next = move(bounds(range), range, id);
          return action(id, text, () => setRange(next, id), 'small', { disabled: same(next, range) });
        }), action('reset', 'Reset dates', () => setRange(null, 'reset'), 'small quiet'));
    }

    function details(g, rows) {
      x.modal(g.test, div('stack', line(description(g)), x.resultsTable([...rows].reverse())), true);
    }

    // Build this review on demand. A chart selection or sidebar search never
    // narrows the set of current series in the chosen calendar window.
    let discussing = false, reviewCache;
    function rangeResults(range) {
      if (same(reviewCache?.range,range)) return reviewCache;
      const matches = [], skipped = [];
      for (const group of all) {
        const result = Metrics.rangeReview(visible(group.rows,range));
        if (!result) continue;
        if (result.qualifies) matches.push({group,result});
        for (const row of result.skipped) skipped.push(row);
      }
      return reviewCache = {range:[...range],matches,skipped};
    }
    function pages(items, render, size = 6) {
      const box = el('div', {class:'stack tr-pages', tabindex:'-1'});
      function show(page) {
        const start = page * size;
        box.replaceChildren(...items.slice(start,start+size).map(render));
        const nav = x.pager(page,items.length,size,next => { show(next); box.focus(); });
        if (nav) box.append(nav);
      }
      show(0);
      return box;
    }
    function drawEvents(row) {
      const {visit,linked,nearby} = reviewEvents(row,x.data.notes,windowDates());
      function event(n) {
        const kind = n.kind === 'Order' ? 'Order' : n.source?.startsWith('MedicationRequest/') ? 'Medication request' : n.kind;
        const heading = join([n.date || 'Date unclear',n.through && 'through ' + n.through,
          kind,n.topic,n.specialty,n.author,n.status,n.source]);
        return div('tr-record', button(heading, () => x.noteDetail(n), 'small tr-pick'),
          line(n.text.slice(0,150)+(n.text.length>150?'…':'')),
          x.check('Include note in visit summary',x.include(n,heading)));
      }
      x.modal('Visits and events',div('stack',
        line(join([row.test,x.when(row),x.valueOf(row),...Dimensions.sourceContext(row,sourceLabel)])),
        line('An order or request alone cannot show that care was given. Timing cannot show cause or establish whether follow-up happened.'),
        title('Linked visit or episode','h3'), visit ? event(visit) : line('No confirmed link shown for this draw.'),
        !!linked.length && div('stack',line('Other records linked to that visit or episode, across all dates.'),pages(linked,event)),
        title('Nearby by date only','h3'),
        line('Other entries dated within 7 days before or after this draw, including the same day, in the selected period.'),
        nearby.length ? pages(nearby,event) : line('No other dated entries in this window.')),true);
    }
    function rangeReading(row) {
      const {side,reason} = Metrics.rangeStatus(row);
      const limits = row.low || row.high ? 'Reported limits · ' + x.interval(row) + ' ' + row.unit : '';
      const status = side === 'above' ? 'Above upper limit' : side === 'below' ? 'Below lower limit'
        : side === 'within' ? 'In reported range' : 'Not assessed · ' + reason;
      return div('tr-reading',
        el('strong',{},join([x.when(row),x.valueOf(row),status])),
        line(join([limits,row.status === 'corrected' && 'Corrected', 'Source flag · ' + (row.flag || 'None shown'),
          row._meta?.interpretation && 'Source interpretation · ' + row._meta.interpretation])));
    }
    function drawEntry(row) {
      const context = join([row.test,...Dimensions.sourceContext(row,sourceLabel),Dimensions.specimenLabel(row.specimen),row.panel,row._meta?.bodySite,row._meta?.method]);
      return div('tr-record',line(context),rangeReading(row),
        div('row',button('Test details',() => x.detail(row),'small'),
          button('Visits and events',() => drawEvents(row),'small'),
          x.check('Include in visit summary',x.include(row,join([context,x.when(row),x.valueOf(row)])))));
    }
    function disclosure(caption, content) {
      const body = div('stack');
      let built = false;
      return el('details',{ontoggle:e => {
        if (e.target.open && !built) { body.append(content()); built = true; }
      }},el('summary',{},caption),body);
    }
    function discussionCard({group,result}) {
      const {dates,latest,rows,assessable} = result;
      const trend = () => { discussing = false; choose([group],'discuss',true); };
      return el('section',{class:'stack tr-discussion-card'},
        div('row between',title(group.test,'h3'),button('See trend',trend,'small')),
        line(description(group)),
        el('strong',{},'Outside on ' + dates.length + ' of ' + assessable + ' assessable dates'),
        line('First outside · ' + dates[0] + ' · Last outside · ' + dates.at(-1)),
        dates.length > 2 && disclosure('All dates outside the range',() =>
          pages(dates,d => el('span',{},d),12)),
        line('Latest date in this period' + (latest.length > 1 ? ' · ' + count(latest.length,'result') : ''),'eyebrow'),
        latest.length === 1 ? rangeReading(latest[0]) : pages(latest,rangeReading),
        disclosure('Inspect all draws, events and visit selections (' + rows.length + ')',() =>
          pages([...rows].reverse(),drawEntry)));
    }
    function discussion(range) {
      function toggle() {
        discussing = !discussing;
        draw('discuss');
      }
      const bar = div('tr-discussion-bar row',
        action('discuss','Results worth discussing',toggle,'small primary',{'aria-expanded':String(discussing)}),
        el('strong',{},'Outside the reported range on two or more dates'),
        discussing && button('Back to charts',toggle,'small'));
      if (!discussing) return bar;
      const {matches,skipped} = rangeResults(range);
      const question = 'What follow-up has been done, and what should we check next?';
      const key = 'discussion:follow-up';
      return div('stack tr-discussion',bar,
        el('strong',{role:'status'},join([matches.length + ' matching series',label(range),'All tests'])),
        line('We check each draw against its own reported limits. An outside date counts once, even if a later result is in range. Two dates is a display filter and has no clinical meaning on its own.'),
        el('details',{},el('summary',{},'How dates are counted'),
          line('We keep different sources, tests, units, samples and methods separate. A date is assessable if at least one exact result can be classified. A single limit can show a crossing only. Source flags are separate.')),
        matches.length ? pages(matches,discussionCard,4) : line('No series meets this filter. Check the dates and the available limits.'),
        !!skipped.length && disclosure('Results not assessed (' + skipped.length + ')',() => pages(skipped,drawEntry)),
        div('tr-record',x.check('Include this temporary visit question · ' + question,
          input('checkbox',{checked:x.drafts.has(key),onchange:e => x.setDraft(key,e.target.checked ? question : '')})),
          line('Temporary questions clear when you lock or close this page.'),
          button('Prepare visit',() => x.go('visit'),'small')));
    }
    function card(g, i, rows, items) {
      const latest = rows.at(-1), matches = latest ? rows.filter(r => r.date === latest.date) : [];
      const span = observed(rows);
      const source = matches.length > 1 ? () => details(g, matches) : () => x.detail(latest);
      const reading = latest && el('button', { type: 'button', class: 'tr-read', onclick: source,
        'aria-label': join([g.test, latest.date, matches.length > 1 ? count(matches.length, 'result')
          : latest._meta?.qualitative || x.valueOf(latest),
          matches.length === 1 && latest.flag,
          matches.length === 1 && latest.status === 'corrected' && 'Corrected',
          matches.length === 1 && latest._meta?.qualitative && (Dimensions.unitlessQuantity(latest)?'Numeric source result · unit not reported':'Text result'), description(g), 'Open source']) },
        matches.length > 1 ? el('strong', {}, count(matches.length, 'result') + ' on this date')
          : el('span', { class: 'value' },
            el('strong', {}, latest._meta?.qualitative || (latest.status === 'missing' ? 'Missing' : latest.value)),
            latest.status !== 'missing' && el('small', {}, latest.unit),
            latest.flag && tag(latest.flag, flag(latest) === 'flagged')),
        el('small', { class: 'muted' }, join(['Latest', latest.date,
          matches.length === 1 && latest.status === 'corrected' && 'Corrected',
          matches.length === 1 && latest._meta?.qualitative && (Dimensions.unitlessQuantity(latest)?'Numeric source result · unit not reported':'Text result'),
          latest._meta?.bodySite, latest._meta?.method])));
      return el('section', { class: 'panel tr-card plot-color-' + i },
        div('row between tr-card-head', title([el('span', { class: 'tr-dot', 'aria-hidden': 'true' },
          ['●', '◆', '■', '▲'][i % 4]), g.test], 'h3'),
          items.length > 1 && action('remove-' + i, '×', () =>
            choose(items.filter(a => a !== g), 'compare'), 'small quiet tr-remove',
          { 'aria-label': 'Remove ' + join([g.test, description(g)]) })),
        reading || line('No results in view.'),
        span?.position != null && rail(span.position),
        div('row between tr-caption', el('small', { class: 'muted' }, span ? 'Observed min–max · ' + span.text + ' · ' + label(span.dates) : ''),
          rows.length > 0 && action('results-' + i, count(rows.length, 'result'), () => details(g, rows), 'small quiet',
            {'aria-label':join([count(rows.length, 'result'), g.test, description(g)])})),
        el('details', {}, el('summary', {}, description(g)),
          el('small', { class: 'muted' }, g.group),
          line('Reported specimen labels · '+[...new Set(g.rows.map(r=>r.specimen||'Not reported'))].join(' · ')),
          line('Original source identifiers · '+[...new Set(g.rows.flatMap(r=>[r.source,r._meta?.issuer]).filter(Boolean))].join(' · ')),
          rows.some(r=>Dimensions.unitlessQuantity(r)) && line('The original numeric value is retained. An unreported unit is never inferred; these results are not plotted or calculated.','notice'),
          latest && matches.length === 1 && (latest.low || latest.high) &&
            line('Reported limits · ' + x.interval(latest) + ' ' + latest.unit),
          items.length > 1 && action('solo-' + i, 'View alone', () => choose([g], 'compare', true), 'small quiet',
            {'aria-label':join(['View alone', g.test, description(g)])})));
    }
    function review(rows) {
      const c = flags(rows);
      const text = join(['Selected tests', label(windowDates()), c.flagged + ' flagged', c.normal + ' marked normal',
        c.unclassified + ' unclassified', c.missing + ' missing']);
      return el('details', { class: 'tr-flags' }, el('summary', {}, text),
        line('We count recognized high, low, abnormal and critical flags. Conflicting labels or unsupported interpretation codes can leave a result unclassified.'),
        line('Open a result to check the original wording. Counts do not rank clinical urgency.'),
        button('Review results', () => {
          x.state.results = { query: '', filter: '', order: 'desc', limit: true };
          x.go('results');
        }, 'small'));
    }
    function eventsRail(notes) {
      const days = new Map();
      for (const n of notes) {
        if (!days.has(n.date)) days.set(n.date, []);
        days.get(n.date).push(n);
      }
      const dates = [...days];
      const entry = ([date, list]) => {
        const open = () => list.length === 1 ? x.noteDetail(list[0]) :
          x.modal('Notes · ' + date, div('stack', list.map(n => button(
            [el('strong', {}, join([n.kind, n.source])), el('small', {}, n.text.slice(0, 120))],
            () => x.noteDetail(n), 'tr-pick'))));
        return el('button', { type: 'button', onclick: open, class: 'tr-event' },
          el('small', {}, date), el('strong', {}, list.length === 1 ? list[0].kind : count(list.length, 'note')));
      };
      const entries = div('tr-strip'), nav = div('row');
      function page(start,focus) {
        const end = Math.min(start+100, dates.length);
        entries.replaceChildren(...dates.slice(start,end).map(entry));
        entries.scrollLeft = 0;
        nav.replaceChildren(...[
          start && button('Earlier dates', () => page(start-100,true), 'small'),
          el('small', {role:'status'}, (start+1)+'–'+end+' of '+dates.length+' dates'),
          end < dates.length && button('Later dates', () => page(end,true), 'small')
        ].filter(Boolean));
        if (focus) entries.querySelector('button')?.focus();
      }
      if (dates.length) page(0,false);
      return el('section', { class: 'tr-events', 'aria-label': 'Dated events' },
        div('row between', title('Events', 'h3'), button('All notes', () => x.go('notes'), 'small quiet')),
        dates.length > 100 && nav, dates.length ? entries : line('No notes with exact dates in this window.'),
        el('small', { class: 'muted' }, 'Only exact note dates appear here. Timing alone cannot establish cause.'));
    }
    function expand() {
      expanded = !expanded;
      browsing = false;
      draw('expand');
    }
    root.addEventListener('keydown', e => {
      if (expanded && e.key === 'Escape') { e.preventDefault(); expand(); }
    });
    // Show a pair collected together without changing the question-led
    // timeline or widening a date range. A manual selection always wins.
    function chartType(value) {
      if (value === 'scatter' && s.chart !== value && example?.pair?.length && !s.manual &&
        example.focus.length === x.state.trendKeys.length && example.focus.every(g => x.state.trendKeys.includes(g.key))) {
        const keys = [...new Set([...example.pair.map(g => g.key), ...x.state.trendKeys])];
        if (keys.length <= maxTests) {
          s.beforeScatter = x.state.trendKeys;
          x.state.trendKeys = keys;
        }
      } else if (value !== 'scatter' && s.beforeScatter) {
        x.state.trendKeys = s.beforeScatter;
        s.beforeScatter = null;
      }
      s.chart = value;
    }
    function walkingContext(items, range) {
      if (!example?.speed || !items.includes(example.speed)) return null;
      const assisted = example.assisted?.rows.find(r => within(r, range) && r.status !== 'missing');
      if (!assisted) return null;
      const missing = x.data.rows.filter(r => r.test === 'School route breaks' && r.status === 'missing' &&
        within(r, range) && r._meta?.issuer === assisted._meta?.issuer);
      return div('stack notice', el('strong', {}, 'Walking with a walker'),
        line('The test on ' + assisted.date + ' included hands-on help. The other walking tests do not specify how much help was given, so this reading has its own series.'),
        div('row', button(join([assisted.test, x.valueOf(assisted), assisted.date]), () => x.detail(assisted), 'small'),
          missing.map(r => button(join([r.date, 'No walker count', r.source]), () => x.detail(r), 'small'))),
        x.demo && line('The student still uses a walker and chooses a wheelchair for longer trips. A wheelchair trip has no walker count. These measurements cannot show how much surgery contributed to later changes.'));
    }
    function toolbar(items) {
      const timeline = s.chart === 'timeline';
      if (items.length === 1) s.layout = 'individual';
      const layout = [['individual', 'Individual charts'], ['combined', 'Combined chart']];
      if (Dimensions.overlay(items)) layout.push(['overlay', 'Overlay · same unit']);
      else if (s.layout === 'overlay') s.layout = 'combined';
      const chart = control('chart', 'Chart type', [['timeline', 'Timeline'], ['position','One chart · range position'], ['scatter', 'Scatter plot'],
        ['correlation', 'Correlation'], ['heatmap', 'Heatmap'], ['distribution', 'Distribution']],
      s.chart, chartType);
      const display = control('layout', 'Chart layout', layout, s.layout, value => { s.layout = value; });
      return div('row tr-toolbar',
        el('div', { role: 'group', 'aria-label': 'Analysis mode', class: 'tr-seg' },
          ['Standard', 'Advanced'].map((text, i) => action(text, text, () => {
            s.advanced = !!i; draw(text);
          }, 'small quiet', { 'aria-pressed': String(s.advanced === !!i) }))),
        chart, timeline && items.length > 1 && display,
        action('compare', 'Compare', () => showTests(true), 'small'),
        action('expand', expanded ? 'Exit expanded view' : 'Expand', expand, 'small quiet',
          { 'aria-pressed': String(expanded) }));
    }

    function draw(refocus = '') {
      const before = refocus && findControl(refocus)?.getBoundingClientRect?.().top;
      const items = selected(), range = windowDates();
      const rows = items.map(g => visible(g.rows,range));
      const notes = visible(exactNotes,range);
      const timeline = s.chart === 'timeline';
      const tools = toolbar(items);
      if (items.some(g => !Dimensions.compatible(g.rows))) {
        main.replaceChildren(line('Separate methods, tests and units before comparing results.', 'notice'));
        return;
      }
      const options = {
        advanced: s.advanced, expanded, events: s.advanced ? notes : [],
        visible: new Map(items.map((g,i) => [g,rows[i]])),
        domain: bounds(range), onRange: next => setRange(next), overlay: s.layout === 'overlay'
      };
      const charts = s.chart==='position' ?
        [Plot.view({...x,sourceLabel},items,range,{...options,positions:Metrics.references})] : !timeline ? [Analysis.view({...x,sourceLabel}, items, range, s.chart)]
        : s.layout === 'individual' ? items.map((g, i) => Plot.view({...x,sourceLabel}, [g], range, { ...options, colors: [i] }))
          : [Plot.view({...x,sourceLabel}, items, range, { ...options, colors: items.map((_, i) => i) })];
      const total = rows.flat(), group = new Set(items.map(g => g.group));
      const heading = group.size === 1 ? items[0].group : 'Selected tests';
      root.className = 'results-layout tr-root' + (expanded ? ' tr-expanded' : '') + (browsing ? ' tr-browse' : '');
      main.replaceChildren(
        div('row between', title(heading),
          action('browse', 'Groups', () => showTests(true), 'small tr-phone'),
          el('small', { class: 'muted tr-count', role: 'status' },
            el('span', {}, join([items.length + ' selected', count(total.length, 'result'),
              count(notes.length, 'dated note')])), el('span', {}, label(range)))),
        datesBar(range, items),
        unitlessCount>0 && div('notice stack',line(count(unitlessCount,'numeric result')+' in this record lack a reported unit. The values are retained but excluded from plots and calculations.'),button('Find results without units',()=>{clear();s.filter=filter.value='unitless';list();},'small quiet')),
        discussion(range),
        div('tr-cards', items.map((g, i) => card(g, i, rows[i], items))),
        div('panel stack tr-stage', tools,
          s.beforeScatter && line('This example starts with two tests collected together. Switch charts to return to the original tests, or use Compare to change the selection.'),
          timeline && walkingContext(items, range),
          s.chart==='position' && line('Each reading uses its own reported limits. −1 is the lower limit, 0 the midpoint and +1 the upper limit. The scale compares positions, not severity. Choose a point for its original value.'),
          timeline && s.layout === 'overlay' && line('The units match. Tests, specimens and methods may still differ.', 'notice'),
          timeline && s.layout === 'combined' && line('Each test has its own scale. All share the same dates.'),
          s.advanced && navigation(range),
          total.some(r => r._uncertainGap) &&
            line('A missing result has no unique matching series. Check the report before interpreting the gap.', 'notice'),
          total.some(r => Dimensions.conflict(r)) &&
            line('Check the test label, code, unit or conflicting flag against the report. Affected readings are excluded from calculations. Open a reading for details.', 'notice'),
          ...charts,
          s.advanced && eventsRail(notes),
          line('Cards show the latest date in view. A dot on the observed min–max scale marks the single latest result among exact readings in this window. Reported limits are separate.'),
          review(total)),
        div('row', button('View results', () => x.go('results'), 'small'),
          button('Prepare visit', () => x.go('visit'), 'small quiet')));
      list();
      if (refocus) focus(refocus, before);
    }
    draw();
    return root;
  }

  return Object.freeze({ view, flag, flags, day, reviewEvents });
})();
