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
    if (row.status === 'missing') return 'missing';
    const f = (row.flag || '').trim();
    if (/^(?:N|normal)$/i.test(f)) return 'normal';
    return /^(?:H|L|A|HH|LL|AA|high|low|abnormal|critical(?: high| low)?)$/i.test(f)
      ? 'flagged' : 'unclassified';
  }
  function flags(rows) {
    const counts = { flagged: 0, normal: 0, unclassified: 0, missing: 0 };
    for (const row of rows) counts[flag(row)]++;
    return counts;
  }

  function observed(rows) {
    // The rows are validated by Intake. Keep the source precision on the labels.
    const exact = rows.filter(r => r.status !== 'missing' && r.value && !/^[<>]/.test(r.value));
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
    return { text: lo.value + (span ? ' to ' + hi.value : ''), position };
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
    if (!all.length) return div('panel empty', title('No results yet'),
      line('Add a reported result to start a trend. Notes and orders stay separate.'),
      !x.demo && button('Add result', () => x.addData('manual'), 'primary'));
    const s = x.state.trends ||= { advanced: false, chart: 'timeline', layout: 'individual',
      history: [], query: '', group: '', filter: '' };
    const known = new Map(all.map(g => [g.key, g]));
    const categories = new Map(), panels = new Map();
    for (const g of all) {
      if (!categories.has(g.group)) categories.set(g.group, []);
      categories.get(g.group).push(g);
      for (const panel of new Set(g.rows.map(r => r.panel).filter(Boolean))) {
        if (!panels.has(panel)) panels.set(panel, []);
        panels.get(panel).push(g);
      }
    }
    const groups = Catalog.groups.filter(name => categories.has(name));
    const chosen = [...new Set(x.state.trendKeys || [])].filter(key => known.has(key));
    // Default to a small comparison from one group, without assigning clinical priority.
    const firstGroup = categories.get(groups[0]) || all;
    x.state.trendKeys = chosen.length ? chosen.slice(0, maxTests)
      : firstGroup.slice(0, 3).map(g => g.key);
    const selected = () => x.state.trendKeys.map(key => known.get(key));
    const exactNotes = x.data.notes.filter(n => !n.review && day(n.date)).sort((a, b) => a.date.localeCompare(b.date));
    const dates = [...x.data.rows, ...exactNotes].map(r => r.date).sort();
    const domain = [dates[0], dates.at(-1)];
    const years = [...new Set(dates.map(d => d.slice(0, 4)))].reverse();
    const windowDates = () => valid(x.dayRange) ? x.dayRange : domain;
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
      ...[...panels.keys()].sort().map(p => ['panel:' + p, 'Panel · ' + p])];
    if (!choices.some(([id]) => id === s.group)) s.group = '';
    const groupPick = select('Group or report panel', choices, s.group, e => {
      s.group = e.target.value; limit = 50; list();
    });
    const filter = select('Test filter across all dates', [['', 'All tests'], ['flagged', 'Has flagged results'],
      ['missing', 'Has missing results'], ['corrected', 'Has corrections'], ['selected', 'Selected tests']],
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
      const r = g.rows[0];
      return join([r.unit || 'No unit', r.source, r.specimen, r.code]);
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
        : s.group.startsWith('panel:') ? panels.get(s.group.slice(6)) : all;
      const matches = base.filter(g => (!s.filter || (s.filter === 'selected' ? chosen.has(g.key)
        : g.rows.some(r => s.filter === 'corrected' ? r.status === 'corrected' : flag(r) === s.filter)))
        && (!terms.length || g.keywords.some(text => terms.every(t => text.includes(t)))));
      const before = tests.scrollTop;
      choicesStatus.textContent = matches.length + ' of ' + all.length + ' · ' + chosen.size + ' selected';
      const items = matches.slice(0, limit).map((g, i) => {
        const on = chosen.has(g.key), id = 'check-' + i;
        const desc = description(g), n = flags(g.rows).flagged;
        const box = input('checkbox', { 'aria-label': 'Compare ' + join([g.test, desc]), checked: on,
          'data-tr': id, onchange: e => {
            const next = on ? selected().filter(item => item !== g) : [...selected(), g];
            if (!choose(next, id)) e.target.checked = on;
          } });
        const name = el('button', { type: 'button', 'data-tr': 'only-' + i,
          'aria-label': 'View alone · ' + join([g.test, desc]), onclick: () => choose([g], 'only-' + i, true) },
          el('strong', {}, g.test), el('small', { class: 'muted' }, desc),
          el('small', { class: 'muted' }, count(g.rows.length, 'result'), n ? ' · ' + n + ' flagged' : ''));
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
        return action('group-' + i, [el('span', {}, group), el('span', { class: 'total' }, members.length)], () => {
          if (large) {
            clear(); groupPick.value = s.group = 'group:' + group; list();
            x.notify('Choose up to ' + maxTests + ' tests from this group.');
          } else choose(members, 'group-' + i, true);
        }, 'small quiet', { 'aria-pressed': String(active), title: large ? 'Browse group' : 'Show group' });
      }));
    }
    sidebar.append(div('row between', title('Tests'),
      action('done', 'Done', () => showTests(false), 'small tr-phone')),
      search, groupPick, filter, div('row between', choicesStatus, button('Clear filters', clear, 'small quiet')),
      tests, el('small', { class: 'muted' },
        'Check up to 8 tests to compare. Select a name to view it alone. Counts cover all dates.'),
      title('Clinical groups', 'h3'), quick);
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
      const from = input('date', { value: current[0], min: '0001-01-01', max: '9999-12-31' });
      const to = input('date', { value: current[1], min: '0001-01-01', max: '9999-12-31' });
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
        if (y) apply([y + '-01-01', y + '-12-31']);
      });
      x.modal('Choose dates', div('stack', line('Record · ' + label(domain)),
        field('Calendar year with entries', year), title('Custom range', 'h3'),
        div('grid two', field('From', from), field('Through', to)), error,
        line('Both dates are included. Presets end on the last dated entry in the record.'),
        div('actions', button('Cancel', x.dismiss, 'quiet'),
          button('Apply dates', () => apply([from.value, to.value]), 'primary'))));
    }
    function datesBar(range, items) {
      const dates = items.flatMap(g => g.rows.map(r => r.date)).sort();
      const fit = [dates[0], dates.at(-1)];
      const actions = periods.map(p => action(p, p, () => setRange(preset(domain, p), p, p),
        'small quiet', { 'aria-pressed': String(s.period === p && same(range, preset(domain, p))),
          title: label(preset(domain, p)) }));
      actions.push(action('all', 'All', () => setRange(null, 'all'), 'small quiet',
        { 'aria-pressed': String(!x.dayRange), title: label(domain) }));
      return div('tr-dates row between',
        el('div', { class: 'tr-seg', role: 'group', 'aria-label': 'Time window' }, actions),
        div('row tr-date-actions', action('dates', 'Year / custom', dateDialog, 'small'),
          action('fit', 'Fit to data', () => setRange(fit, 'fit'), 'small quiet',
            { title: 'All dates for the selected tests · ' + label(fit) }),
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
    function card(g, i, rows, items) {
      const latest = rows.at(-1), matches = latest ? rows.filter(r => r.date === latest.date) : [];
      const span = observed(rows);
      const source = matches.length > 1 ? () => details(g, matches) : () => x.detail(latest);
      const reading = latest && el('button', { type: 'button', class: 'tr-read', onclick: source,
        'aria-label': join([g.test, latest.date, matches.length > 1 ? count(matches.length, 'result')
          : x.valueOf(latest), 'Open source']) },
        matches.length > 1 ? el('strong', {}, count(matches.length, 'result') + ' on this date')
          : el('span', { class: 'value' },
            el('strong', {}, latest.status === 'missing' ? 'Missing' : latest.value),
            latest.status !== 'missing' && el('small', {}, latest.unit),
            latest.flag && tag(latest.flag, flag(latest) === 'flagged')),
        el('small', { class: 'muted' }, join(['Latest', latest.date,
          matches.length === 1 && latest.status === 'corrected' && 'Corrected'])));
      return el('section', { class: 'panel tr-card plot-color-' + i },
        div('row between tr-card-head', title([el('span', { class: 'tr-dot', 'aria-hidden': 'true' },
          ['●', '◆', '■', '▲'][i % 4]), g.test], 'h3'),
          items.length > 1 && action('remove-' + i, '×', () =>
            choose(items.filter(a => a !== g), 'compare'), 'small quiet tr-remove',
          { 'aria-label': 'Remove ' + join([g.test, description(g)]) })),
        reading || line('No results in view.'),
        span?.position != null && rail(span.position),
        div('row between tr-caption', el('small', { class: 'muted' }, span ? 'Observed ' + span.text : ''),
          rows.length > 0 && button(count(rows.length, 'result'), () => details(g, rows), 'small quiet')),
        el('details', {}, el('summary', {}, g.rows[0].source),
          el('small', { class: 'muted' }, join([g.group, description(g)])),
          latest && matches.length === 1 && (latest.low || latest.high) &&
            line('Reported limits · ' + x.interval(latest) + ' ' + latest.unit),
          items.length > 1 && button('View alone', () => choose([g], 'compare', true), 'small quiet')));
    }
    function review(rows) {
      const c = flags(rows);
      const text = join([c.flagged + ' flagged', c.normal + ' marked normal',
        c.unclassified + ' unclassified', c.missing + ' missing']);
      return el('details', { class: 'tr-flags' }, el('summary', {}, text),
        line('These counts cover the selected tests and dates. Only explicit high, low, abnormal or critical labels count as flagged.'),
        line('Normal requires a normal label. Blank and unfamiliar flags stay unclassified. Counts do not rank clinical urgency.'),
        button('Review results', () => x.go('results'), 'small'));
    }
    function eventsRail(notes) {
      const days = new Map();
      for (const n of notes) {
        if (!days.has(n.date)) days.set(n.date, []);
        days.get(n.date).push(n);
      }
      const entries = [...days].map(([date, list]) => {
        const open = () => list.length === 1 ? x.noteDetail(list[0]) :
          x.modal('Notes · ' + date, div('stack', list.map(n => button(
            [el('strong', {}, join([n.kind, n.source])), el('small', {}, n.text.slice(0, 120))],
            () => x.noteDetail(n), 'tr-pick'))));
        return el('button', { type: 'button', onclick: open, class: 'tr-event' },
          el('small', {}, date), el('strong', {}, list.length === 1 ? list[0].kind : count(list.length, 'note')));
      });
      return el('section', { class: 'tr-events', 'aria-label': 'Dated events' },
        div('row between', title('Events', 'h3'), button('All notes', () => x.go('notes'), 'small quiet')),
        entries.length ? div('tr-strip', entries) : line('No notes with exact dates in this window.'),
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
    function toolbar(items) {
      const timeline = s.chart === 'timeline';
      if (items.length === 1) s.layout = 'individual';
      const layout = [['individual', 'Individual charts'], ['combined', 'Combined chart']];
      const unit = items[0].rows[0].unit;
      if (unit && items.every(g => g.rows[0].unit === unit)) layout.push(['overlay', 'Overlay · same unit']);
      else if (s.layout === 'overlay') s.layout = 'combined';
      const chart = control('chart', 'Chart type', [['timeline', 'Timeline'], ['scatter', 'Scatter plot'],
        ['correlation', 'Correlation'], ['heatmap', 'Heatmap'], ['distribution', 'Distribution']],
      s.chart, value => { s.chart = value; });
      const display = control('layout', 'Chart layout', layout, s.layout, value => { s.layout = value; });
      return div('row tr-toolbar',
        el('div', { role: 'group', 'aria-label': 'Analysis mode', class: 'tr-seg' },
          ['Normal', 'Advanced'].map((text, i) => action(text, text, () => {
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
      const rows = items.map(g => g.rows.filter(r => within(r, range)));
      const notes = exactNotes.filter(n => within(n, range));
      const timeline = s.chart === 'timeline';
      const tools = toolbar(items);
      const options = {
        advanced: s.advanced, expanded, events: s.advanced ? notes : [],
        domain: bounds(range), onRange: next => setRange(next), overlay: s.layout === 'overlay'
      };
      const charts = !timeline ? [Analysis.view(x, items, range, s.chart)]
        : s.layout === 'individual' ? items.map((g, i) => Plot.view(x, [g], range, { ...options, colors: [i] }))
          : [Plot.view(x, items, range, { ...options, colors: items.map((_, i) => i) })];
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
        div('tr-cards', items.map((g, i) => card(g, i, rows[i], items))),
        div('panel stack tr-stage', tools,
          timeline && s.layout === 'overlay' && line('The units match. Tests, specimens and methods may still differ.', 'notice'),
          timeline && s.layout === 'combined' && line('Each test has its own scale. All share the same dates.'),
          s.advanced && navigation(range),
          ...charts,
          s.advanced && eventsRail(notes),
          line('Cards show the latest date in view. Observed spans use exact readings in this window. Reported limits are separate.'),
          review(total)),
        div('row', button('View results', () => x.go('results'), 'small'),
          button('Prepare visit', () => x.go('visit'), 'small quiet')));
      list();
      if (refocus) focus(refocus, before);
    }
    draw();
    return root;
  }

  return Object.freeze({ view, flag, flags, day });
})();
