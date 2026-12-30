// SPDX-License-Identifier: 0BSD
const Analysis = (() => {
  'use strict';

  // Only current Intake rows enter this module. A bound on a value is never
  // used as a measured number. Preserve the original rows for source links.
  function exact(row) {
    return (row.status === 'final' || row.status === 'corrected') && !!row.unit
      && !!row.source && !/^FHIR import$/i.test(row.source)
      && !row._meta?.qualitative && !Dimensions.conflict(row) && typeof row.value === 'string' && /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(row.value)
      && Number.isFinite(+row.value);
  }
  // These are navigation shortcuts for the three labelled fictional packages.
  // Match one complete series or abstain. Never pool readings across sources,
  // methods or specimens to populate a shortcut.
  const assisted = 'Walking speed with hands-on help';
  const focusLabels = (key, labels) => key === 'move' && !labels.includes(assisted)
    ? labels.flatMap(t => t === 'Walking speed' ? [t, assisted] : [t]) : labels;
  function example(data, groups) {
    if (!data.ledger?.practice || !Ledger.practice(data)) return null;
    const issuer = data.ledger.issuer;
    const match = /^fiction-(gut|move|heart)-v2$/.exec(issuer);
    if (!match || data.patient !== 'Patient/Fiction-' + issuer.slice(8)) return null;
    const key = match[1];
    function find(test, source, specimen, unit) {
      const hits = groups.filter(g => g.test === test && g.rows.some(r => r.source === source &&
        (r.specimen || '') === specimen && r.unit === unit && r._meta?.issuer === issuer && exact(r)));
      return hits.length === 1 && Dimensions.compatible(hits[0].rows) ? hits[0] : null;
    }
    function defaults(labels, changes, visit, measurement, pair, stories, context = {}) {
      const focus = focusLabels(key, labels).flatMap(label => groups.filter(g =>
        g.test === label && g.rows.some(r => r._meta?.issuer === issuer && exact(r))));
      return {focus, changes, visit, measurement, pair:pair.every(Boolean) ? pair : [],
        stories:{[visit]:measurement, ...stories}, ...context};
    }
    if (key === 'gut') {
      const stool = find('Stool calprotectin','Clinic lab','Stool','µg/g');
      const hgb = find('Hemoglobin','Clinic lab','Blood','g/dL');
      // The story specifically describes potassium. The linked admission also
      // shows five sodium measurements for the comparison across visits.
      return defaults(['Pain days','Stool calprotectin','C-reactive protein'], stool,
        'gut-179', find('Sodium','Hospital lab','Serum','mmol/L'),
        [hgb, find('C-reactive protein','Clinic lab','Serum','mg/L')],
        {'gut-67':stool, 'gut-130':hgb, 'gut-159':find('Pain days','Family log','','days / 7'),
          'gut-179':find('Potassium','Hospital lab','Serum','mmol/L')});
    }
    if (key === 'move') {
      const route = find('School route breaks','School team','','breaks');
      const speed = find('Walking speed','Therapy team','','cm/s');
      const hgb = find('Hemoglobin','Hospital lab','Blood','g/dL');
      return defaults(['School route breaks','Walking speed','Leg pain days'], route,
        'move-65', find('C-reactive protein','Hospital lab','Serum','mg/L'),
        [hgb, find('Platelets','Hospital lab','Blood','10³/µL')],
        {'move-107':route, 'move-79':hgb, 'move-126':speed},
        {speed, assisted:find(assisted,'Therapy team','','cm/s')});
    }
    if (key === 'heart') {
      const uptake = find('Peak oxygen uptake','Center B','','% predicted');
      const volume = find('Right ventricle size','Center B','','mL/m²');
      return defaults(['Right ventricle size','Valve leakage','Peak oxygen uptake'], uptake,
        'heart-166', find('C-reactive protein','Center B laboratory','Serum','mg/L'),
        [volume, find('Valve leakage','Center B','','%')],
        {'heart-131':volume, 'heart-107':find('QRS duration','Center B','','ms'), 'heart-140':uptake});
    }
    return null;
  }

  function series(group, [from, to]) {
    const first = group.rows.find(r=>r.unit) || group.rows[0];
    const mixed = !Dimensions.compatible(group.rows);
    const rows = group.rows.filter(row => row.date >= from && row.date <= to);
    const days = new Map();
    for (const row of rows) {
      if (!days.has(row.date)) days.set(row.date, []);
      days.get(row.date).push(row);
    }
    const numbers = mixed ? [] : rows.filter(exact);
    return {key:group.key, first, mixed, rows, days, numbers, skipped:rows.length - numbers.length};
  }

  // Intake permits up to twelve decimal places. Integer arithmetic keeps
  // decimal bin boundaries exact and retains small differences on a large baseline.
  function scaled(row) {
    const [whole, fraction = ''] = row.value.split('.');
    return BigInt(whole + fraction.padEnd(12, '0'));
  }
  function pearson(pairs) {
    if (pairs.length < 3) return null;
    const n = BigInt(pairs.length);
    let sx = 0n, sy = 0n, xx = 0n, yy = 0n, xy = 0n;
    for (const [a, b] of pairs) {
      const ax = scaled(a), by = scaled(b);
      sx += ax;
      sy += by;
      xx += ax * ax;
      yy += by * by;
      xy += ax * by;
    }
    const covariance = n * xy - sx * sy;
    const product = (n * xx - sx * sx) * (n * yy - sy * sy);
    if (!product) return null;
    if (covariance * covariance === product) return covariance < 0n ? -1 : 1;
    return Math.max(-1, Math.min(1, Number(covariance) / Math.sqrt(Number(product))));
  }

  function compare(a, b) {
    const days = new Set([...a.days.keys(), ...b.days.keys()]);
    const pairs = [], reasons = {};
    function skip(reason) { reasons[reason] = (reasons[reason] || 0) + 1; }
    for (const date of [...days].sort().reverse()) {
      const left = a.days.get(date), right = b.days.get(date);
      if (!left || !right) { skip('One test absent'); continue; }
      // Count every entry before excluding missing or qualified results. A
      // second entry makes the date ambiguous even if only one is numeric.
      if (left.length !== 1 || right.length !== 1) { skip('Repeated tests'); continue; }
      const x = left[0], y = right[0];
      if (a.mixed || b.mixed || a.key === b.key || x.patient !== y.patient) {
        skip('Incompatible series'); continue;
      }
      if (!x.source || x.source !== y.source || (x._meta?.issuer || '') !== (y._meta?.issuer || '') || /^FHIR import$/i.test(x.source)) {
        skip('Different or unknown sources'); continue;
      }
      if (!x.time || x.time !== y.time) { skip('Different or unknown times'); continue; }
      if ([x,y].some(r => r._meta?.collected && r._meta.collected !== (r._meta.effective || r.date + 'T' + r.time)) ||
          ['collected','effective','bodySite'].some(k => (x._meta?.[k] || '') !== (y._meta?.[k] || ''))) {
        skip('Different timing details or body sites'); continue;
      }
      if (x.test === y.test && (x._meta?.method || '') !== (y._meta?.method || '')) {
        skip('Different methods for one test'); continue;
      }
      if (Dimensions.conflict(x) || Dimensions.conflict(y)) { skip('Check unit or code'); continue; }
      if (x._meta?.qualitative || y._meta?.qualitative) { skip('Text results'); continue; }
      if (!exact(x) || !exact(y)) { skip('Missing or qualified results'); continue; }
      pairs.push([x, y]);
    }
    return {pairs, reasons, skipped:days.size - pairs.length, r:pearson(pairs)};
  }

  function distribution(s) {
    const rows = [...s.numbers].sort((a, b) => +a.value - +b.value);
    const n = rows.length;
    if (!n) return null;
    const low = +rows[0].value, high = +rows.at(-1).value;
    const values = rows.map(scaled);
    const median = Number(values[Math.floor(n / 2)] + values[Math.floor((n - 1) / 2)]) / 2e12;
    const mean = Number(values.reduce((sum, value) => sum + value, 0n)) / (n * 1e12);
    const distinct = [...new Set(rows.map(r => +r.value))];
    const few = distinct.length <= 6;
    const bins = Array.from({length:few ? distinct.length : 6}, () => []);
    for (const [index, row] of rows.entries()) {
      const i = few ? distinct.indexOf(+row.value)
        : Math.min(5, Number(6n * (values[index] - values[0]) / (values.at(-1) - values[0])));
      bins[i].push(row);
    }
    return {bins, median, mean, low, high, few};
  }

  const concise = value => String(+value.toPrecision(6));
  const rLabel = r => r === null ? '—' : '≈ ' + r.toFixed(3);
  const name = (x, s) => x.join([s.first.test, s.first.unit || 'No unit']);
  const source = (x, s) => x.join([...Dimensions.sourceContext(s.first,x.sourceLabel), Dimensions.specimenLabel(s.first.specimen), s.first.code, s.first._meta?.method, s.first._meta?.bodySite,
    s.first._meta?.unitCode && s.first._meta.unitCode !== s.first.unit && 'Check unit code ' + s.first._meta.unitCode]);
  function svg(tag, attrs, ...children) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, value);
    n.append(...children);
    return n;
  }
  function table(x, label, columns, body) {
    const {el} = x;
    const region = el('div', {class:'table-wrap an-scroll', role:'region', tabindex:0, 'aria-label':label},
      el('table', {'aria-label':label},
        el('thead', {}, el('tr', {}, columns.map(c => el('th', {scope:'col'}, c)))),
        el('tbody', {}, body)));
    return x.scrollTable ? x.scrollTable(region) : region;
  }
  function paged(x, items, makeTable) {
    const root = x.div('stack an-pages');
    const size = 20;
    function draw(start, restore) {
      const end = Math.min(start + size, items.length);
      root.replaceChildren(makeTable(items.slice(start, end)));
      if (items.length <= size) return;
      function step(text, next, disabled) {
        return x.el('button', {class:'btn small', type:'button', disabled,
          onclick:() => draw(next, text)}, text);
      }
      const prev = step('Newer', start - size, start === 0);
      const next = step('Older', start + size, end === items.length);
      root.append(x.div('row between',
        x.el('small', {role:'status'}, (start + 1) + '–' + end + ' of ' + items.length),
        x.div('row', prev, next)));
      if (restore) {
        const current = restore === 'Newer' ? prev : next;
        (current.disabled ? (current === prev ? next : prev) : current).focus({preventScroll:true});
        root.scrollIntoView({block:'nearest'});
      }
    }
    draw(0);
    return root;
  }
  function heading(x, s) {
    return [x.el('strong', {}, name(x, s)), x.el('small', {}, source(x, s))];
  }
  function reading(x, row, cls = '', repeat = false) {
    const qualitative = row._meta?.qualitative;
    const value = qualitative || x.valueOf(row);
    const text = x.join([row.test, value, x.when(row), ...Dimensions.sourceContext(row,x.sourceLabel), Dimensions.specimenLabel(row.specimen), row._meta?.bodySite, row.panel, row.code, row._meta?.method,
      qualitative ? 'Text result' : row.status]);
    return x.el('button', {class:'an-cell ' + cls, type:'button', title:text,
      'aria-label':text + ' · Open result', onclick:() => x.detail(row)},
      x.el('strong', {}, value),
      qualitative && x.el('small', {}, 'Text result'),
      repeat && x.el('small', {}, x.join([row.time || 'No time', row.panel])),
      row.status === 'corrected' && x.el('small', {}, 'Corrected'));
  }

  function pairsTable(x, a, b, pairs) {
    const {el} = x;
    return paged(x, pairs, batch => table(x, 'Paired readings', ['Observed / collected', heading(x, a), heading(x, b)],
      batch.map(([left, right]) => el('tr', {},
        el('th', {scope:'row'}, left.date, el('small', {}, left.time)),
        el('td', {}, reading(x, left)), el('td', {}, reading(x, right))))));
  }

  function axis(values) {
    let lo = Infinity, hi = -Infinity;
    for (const value of values) { lo = Math.min(lo,value); hi = Math.max(hi,value); }
    if (lo === hi) return {ticks:[[50, String(lo)]], position:() => 50};
    const middle = (lo + hi) / 2;
    const roomy = concise(lo) !== concise(middle) && concise(hi) !== concise(middle);
    const ticks = [[0, String(lo)], [100, String(hi)]];
    if (roomy) ticks.push([50, concise(middle)]);
    return {ticks, position:v => 100 * ((v - lo) / (hi - lo))};
  }

  function scatterPlot(x, a, b, pairs) {
    const horizontal = axis(pairs.map(p => +p[0].value));
    const vertical = axis(pairs.map(p => +p[1].value));
    const long = [...horizontal.ticks, ...vertical.ticks].some(([, label]) => label.length > 10);
    const plot = svg('svg', {class:'an-svg', role:'group', width:'100%', height:245,
      'aria-label':'Paired readings. Use arrow keys to move between points. Press Enter to inspect.'});
    for (const [pos, value] of horizontal.ticks) {
      const at = pos + '%';
      const anchor = pos === 0 ? 'start' : pos === 100 ? 'end' : 'middle';
      plot.append(svg('line', {x1:at, x2:at, y1:0, y2:'100%'}),
        svg('text', {x:at, y:'100%', dy:26, 'text-anchor':anchor,
          class:pos === 50 && horizontal.ticks.length > 1 ? 'an-center' : ''}, value));
    }
    for (const [pos, value] of vertical.ticks) {
      const at = (100 - pos) + '%';
      plot.append(svg('line', {x1:0, x2:'100%', y1:at, y2:at}),
        svg('text', {x:-16, y:at, dy:4, 'text-anchor':'end'}, value));
    }
    const stacks = new Map();
    for (const pair of pairs) {
      const key = +pair[0].value + ',' + +pair[1].value;
      if (!stacks.has(key)) stacks.set(key, []);
      stacks.get(key).push(pair);
    }
    const points = [];
    for (const stack of stacks.values()) {
      const [left, right] = stack[0];
      const cx = horizontal.position(+left.value) + '%', cy = 100 - vertical.position(+right.value) + '%';
      const caption = x.join([stack.length > 1 ? x.count(stack.length, 'date') : x.when(left),
        left.test + ' ' + x.valueOf(left), source(x, a), right.test + ' ' + x.valueOf(right), source(x, b)]);
      const marker = svg('g', {class:'an-point', role:'button', tabindex:points.length ? -1 : 0,
        'aria-label':caption + ' · Open paired readings'},
        svg('title', {}, caption), svg('circle', {cx, cy, r:15, class:'an-hit'}),
        svg('circle', {cx, cy, r:stack.length > 1 ? 13 : 6, class:'an-center-dot'}));
      if (stack.length > 1) marker.append(svg('text',
        {x:cx, y:cy, dy:4, 'text-anchor':'middle', class:stack.length > 99 ? 'an-many' : ''}, String(stack.length)));
      const open = () => x.modal('Paired readings', pairsTable(x, a, b, stack), true);
      marker.addEventListener('click', open);
      const index = points.length;
      marker.addEventListener('keydown', e => {
        const change = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-1, ArrowDown:1, Home:-Infinity, End:Infinity}[e.key];
        if (['Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
        else if (typeof change === 'number') {
          e.preventDefault();
          marker.setAttribute('tabindex', -1);
          const next = points[Math.max(0, Math.min(points.length - 1, index + change))];
          next.setAttribute('tabindex', 0);
          next.focus();
        }
      });
      points.push(marker);
      plot.append(marker);
    }
    return x.div('an-figure', x.line('Y · ' + x.join([name(x, b), source(x, b)])),
      x.div('an-plot' + (long ? ' an-wide' : ''), plot),
      x.line('X · ' + x.join([name(x, a), source(x, a)]), 'muted an-horizontal'));
  }

  function paired(x, a, b) {
    const {div, el, line, title, count, button} = x;
    const {pairs, skipped, reasons, r} = compare(a, b);
    const label = pairs.length ? 'Pearson r ' + rLabel(r) : 'No paired readings';
    return div('stack an-panel',
      div('row between', title(label, 'h3'), x.tag('n = ' + count(pairs.length, 'pair')),
        pairs.length > 0 && button('View all pairs', () =>
          x.modal('Paired readings', pairsTable(x, a, b, pairs), true), 'small')),
      pairs.length>0 && pairs.length<10 && line('Only '+count(pairs.length,'pair')+
        '. One pair can change the pattern.','notice'),
      pairs.length > 0 && r===null && line(pairs.length<3 ? 'Pearson r needs at least three pairs.' : 'Pearson r is unavailable because at least one test has no variation.'),
      pairs.length > 0 && line('Both tests can change over time. A correlation cannot establish cause. A rounded value of 1.000 or −1.000 can hide small differences.'),
      skipped > 0 && el('details', {}, el('summary', {}, count(skipped, 'date') + ' skipped'),
        el('ul', {}, Object.entries(reasons).map(([reason, n]) =>
          el('li', {}, reason + ' · ' + count(n, 'date'))))),
      pairs.length > 1500 && line('The calculation uses every eligible pair. Choose View all pairs for exact values or narrow the dates to 1,500 pairs or fewer to see the scatter plot.', 'notice'),
      pairs.length > 0 && pairs.length <= 1500 && scatterPlot(x, a, b, pairs),
      pairs.length > 0 && pairs.length <= 1500 && line('Each pair comes from a matched date. Choose a dot for both results. A number on a dot counts dates with the same values. Use arrow keys to move between dots.'),
      !pairs.length && line('Try another pair or a wider date range.'),
      x.state.trends?.advanced && pairs.length > 0 && pairsTable(x, a, b, pairs));
  }

  function scatter(x, items) {
    const {div, field, select} = x;
    const state = x.state.analysis ||= {};
    const root = div('stack');
    const options = items.map((s, i) => [String(i), x.join([name(x, s), source(x, s)])]);
    let a = items.find(s => s.key === state.horizontal) || items[0];
    let b = items.find(s => s.key === state.vertical && s !== a) || items.find(s => s !== a);
    function draw(restore) {
      function picker(axis, selected) {
        return select(axis, options, String(items.indexOf(selected)), e => {
          const next = items[Number(e.target.value)];
          if (axis === 'Horizontal test') {
            if (next === b) b = a;
            a = next;
          } else {
            if (next === a) a = b;
            b = next;
          }
          draw(axis);
        });
      }
      state.horizontal = a.key;
      state.vertical = b.key;
      const left = picker('Horizontal test', a), right = picker('Vertical test', b);
      root.replaceChildren(div('grid two', field('X · Horizontal test', left), field('Y · Vertical test', right)),
        paired(x, a, b));
      if (restore) (restore === 'Horizontal test' ? left : right).focus({preventScroll:true});
    }
    draw();
    return root;
  }

  function correlation(x, items) {
    const {div, line, el, title} = x;
    const body = items.map(b => el('tr', {}, el('th', {scope:'row'}, heading(x, b)), items.map(a => {
      if (a === b) return el('td', {'aria-label':'Same test'}, '—');
      const {pairs, skipped, r} = compare(a, b);
      const text = x.join([name(x, a), source(x, a), name(x, b), source(x, b), 'Pearson r ' + rLabel(r),
        x.count(pairs.length, 'pair'), x.count(skipped, 'date') + ' skipped']);
      const color = !r ? '' : r < 0 ? 'an-negative' : 'an-positive';
      const strength = r !== null && Math.abs(r) >= 0.5 ? ' an-strong' : '';
      return el('td', {}, el('button', {type:'button', class:'an-cell ' + color + strength,
        title:text, 'aria-label':text + ' · Inspect pair',
        onclick:() => x.modal('Scatter plot', div('stack',
          line('X · ' + x.join([name(x, a), source(x, a)])),
          line('Y · ' + x.join([name(x, b), source(x, b)])), paired(x, a, b)), true)},
        el('strong', {}, rLabel(r)), el('small', {}, 'n = ' + pairs.length),
        el('small', {}, skipped + ' skipped')));
    })));
    return div('stack an-panel', title('Pearson correlation', 'h3'),
      line('Choose a cell to inspect its scatter plot. Each cell counts matched pairs (n) and dates skipped.'),
      table(x, 'Pearson correlation matrix', ['Test', ...items.map(s => heading(x, s))], body),
      line('A dash marks the same test or an unavailable correlation. At +1 all pairs lie on a rising straight line. At −1 they lie on a falling straight line.'));
  }

  function heatmap(x, items) {
    const {div, el, line, title} = x;
    const dates = [...new Set(items.flatMap(s => [...s.days.keys()]))].sort().reverse();
    const scales = items.map(s => s.numbers.length ? axis(s.numbers.map(r => +r.value)) : null);
    const n = items.reduce((total, s) => total + s.numbers.length, 0);
    const skipped = items.reduce((total, s) => total + s.skipped, 0);
    function cell(s, i, date) {
      const rows = s.days.get(date);
      if (!rows) return el('td', {'aria-label':'No entry'}, '—');
      if (rows.length > 20) return el('td', {}, x.button('View all ' + rows.length + ' readings',
        () => x.modal(s.first.test + ' · ' + date, x.resultsTable([...rows]), true), 'small'));
      return el('td', {}, rows.map(row => {
        const cls = exact(row) ? 'an-shade-' + Math.round(scales[i].position(+row.value) / 25) : '';
        return reading(x, row, cls, rows.length > 1);
      }));
    }
    return div('stack an-panel', div('row between', title('Readings by date', 'h3'),
      line(n + ' eligible for shading · ' + skipped + ' excluded')),
      line('Compare color within one column. Darker means a higher reading in this date range. Color carries no clinical judgment.'),
      line('A dash means no entry. Text, missing values, bounds, unknown sources and code conflicts stay unshaded. Choose a reading to see the report details.'),
      paged(x, dates, batch => table(x, 'Readings by date', ['Date', ...items.map(s => heading(x, s))],
        batch.map(date => el('tr', {}, el('th', {scope:'row'}, date), items.map((s, i) => cell(s, i, date)))))));
  }

  function histogram(x, s, i) {
    const {div, el, line, title, join, count} = x;
    const data = distribution(s);
    const header = div('stack an-caption', title(name(x, s), 'h3'), line(source(x, s)),
      line('n = ' + s.numbers.length + ' · ' + s.skipped + ' skipped'));
    if (!data) return div('stack an-dist', header, line('No exact readings in view.'));
    const {bins, median, mean, low, high, few} = data;
    const largest = Math.max(...bins.map(bin => bin.length));
    const bars = bins.map(bin => {
      const lo = bin[0], hi = bin.at(-1);
      const label = !lo ? 'Empty' : +lo.value === +hi.value ? String(+lo.value)
        : String(+lo.value) + ' – ' + String(+hi.value);
      const text = join([s.first.test, label + ' ' + s.first.unit, count(bin.length, 'reading')]);
      const open = () => x.modal(s.first.test, div('stack', line(text), line(source(x, s)),
        x.resultsTable([...bin].sort((a, b) => x.when(b).localeCompare(x.when(a))))), true);
      return el('button', {type:'button', class:'an-bar', 'aria-label':join([text, source(x, s)]), title:join([text, source(x, s)]),
        disabled:!bin.length, onclick:open},
        el('span', {}, label), svg('svg', {width:'100%', height:14, 'aria-hidden':'true'},
          svg('rect', {width:(100 * bin.length / largest) + '%', height:14, rx:4})),
        el('strong', {}, String(bin.length)));
    });
    return div('stack an-dist plot-color-' + i, header, div('an-bars', bars),
      !few && line('Six equal-width ranges. Labels show the observed values in each range.'),
      div('row between', el('strong', {}, 'Median ≈ ' + concise(median)),
        x.state.trends?.advanced && el('strong', {}, 'Mean ≈ ' + concise(mean))),
      x.state.trends?.advanced && line('Observed ' + low + ' to ' + high + ' ' + s.first.unit));
  }

  function view(x, groups, range, mode) {
    const {div, title, line} = x;
    const items = groups.map(g => series(g, range));
    if (items.some(s => s.mixed)) return line('Separate tests, methods, units, sources, codes and specimens before comparing.', 'notice');
    if (!items.some(s => s.rows.length)) return line('No results for these tests in this window. Try All or change the dates.');
    if (mode === 'heatmap') return heatmap(x, items);
    if (mode === 'distribution') return div('stack an-panel', title('Frequency of readings', 'h3'),
      line('Each eligible reading counts. Five readings on one date count five times here. Changes uses one median per date for baselines. Text, missing results, bounds, unknown sources and code conflicts are skipped. Bar lengths compare counts within a test. Choose a bar to see dates and values.'),
      div('an-dists', items.map((s, i) => histogram(x, s, i))));
    if (items.length < 2) return line('Choose Compare and select at least two tests for paired readings.');
    return div('stack an-panel', mode === 'correlation' ? correlation(x, items) : scatter(x, items),
      x.el('details',{},x.el('summary',{},'How dates are matched'),line('Dates with repeated entries are skipped. A pair requires one entry per test on the same date, two exact readings, identical recorded times and matching sources and issuers. Timing details and body sites must agree, as must methods for the same test. Matching timestamps alone cannot prove a shared draw. Unknown times and the generic “FHIR import” source are excluded.')),
      line('Pearson r describes a straight-line relationship. This viewer shows r only for at least three pairs with variation in both tests. Two varying pairs always give +1 or −1. Few pairs or shared time trends can be misleading. A correlation cannot establish cause.'));
  }
  return Object.freeze({view, series, compare, distribution, example, focusLabels});
})();
