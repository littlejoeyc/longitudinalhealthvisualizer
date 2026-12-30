// SPDX-License-Identifier: 0BSD
// Plot current, validated rows only. No dates, intervals or flags are imputed.
const Plot = (() => {
  const day = date => Date.parse(date + 'T00:00:00Z') / 86400000;
  const iso = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
  const pct = n => +n.toFixed(8) + '%';
  const position = (a, b) => v => a === b ? 50 : 100 * (v - a) / (b - a);
  const color = n => 'plot-color-' + n;
  const shapes = [
    'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0',
    'M0 -7L7 0 0 7 -7 0Z', 'M-5 -5H5V5H-5Z', 'M0 -7L6 5H-6Z'
  ];
  function attrs(el, attributes) {
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
  }
  function svg(tag, attributes, ...children) {
    const node = attrs(document.createElementNS('http://www.w3.org/2000/svg', tag), attributes);
    node.append(...children);
    return node;
  }
  const line = (cls, x1, x2, y1, y2) => svg('line', { class: cls, x1, x2, y1, y2 });
  const label = (text, x, y, anchor, cls = '') =>
    svg('text', { x, y, class: cls, 'text-anchor': anchor }, text);

  // Day spacing always follows the date on the report, even across UTC offsets.
  // A single-day close-up can use the clock if all readings use the same zone.
  function clock(text) {
    const match = /^(\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d))?$/.exec(text);
    if (!match) return null;
    const [, h, m, s = '0', f = '', zone = ''] = match;
    const nanos = (3600 * +h + 60 * +m + +s) * 1e9 + Number(f.padEnd(9, '0'));
    return { nanos, zone: zone === '+00:00' ? 'Z' : zone, text: text.slice(0, text.length - zone.length) };
  }
  function sample(row) {
    const text = !!row._meta?.qualitative;
    const missing = row.status === 'missing' && !text;
    const blank = text || missing;
    const sign = /^[<>]=?/.exec(row.value)?.[0] || '';
    return {
      row, missing, text, blank, sign, flagged: Trends.flag(row) === 'flagged', day: day(row.date), time: clock(row.time),
      value: blank ? null : +row.value.slice(sign.length),
      low: row.low ? +row.low : null, high: row.high ? +row.high : null
    };
  }
  function timeline(points, [a, b]) {
    const times = a === b ? points.map(p => p.time) : [];
    if (a === b && times.length > 1 && times.every(t => t && t.zone === times[0].zone)) {
      times.sort((p, q) => p.nanos - q.nanos);
      const first = times[0], last = times[times.length - 1];
      if (first.nanos !== last.nanos) {
        const percent = position(first.nanos, last.nanos);
        return {
          x: p => percent(p.time.nanos), ticks: [[0, first.text], [100, last.text]],
          clock: iso(a) + ' · ' + (first.zone ? 'Clock time ' + first.zone : 'Clock time as recorded')
        };
      }
    }
    const percent = position(a, b);
    const ticks = a === b ? [[50, iso(a)]] : [[0, iso(a)], [100, iso(b)]];
    const steps = b - a >= 8 ? 4 : b - a >= 2 ? 2 : 1;
    for (let k = 1; k < steps; k++) {
      const d = a + Math.round((b - a) * k / steps);
      ticks.push([percent(d), iso(d), 2 * k === steps ? 'plot-mid' : 'plot-quarter']);
    }
    return { x: p => percent(p.day), ticks };
  }

  function scale(points, bottom) {
    const top = 22;
    let lo = Infinity, hi = -Infinity;
    for (const p of points) {
      if (p.blank) continue;
      lo = Math.min(lo, p.value, p.low ?? p.value, p.high ?? p.value);
      hi = Math.max(hi, p.value, p.low ?? p.value, p.high ?? p.value);
    }
    if (lo === Infinity) return { ticks: [] };
    const span = Math.max(hi - lo || Math.abs(hi) / 5 || 2, Math.max(Math.abs(lo), Math.abs(hi)) / 1000);
    const goal = span / (bottom < 170 ? 3 : 5);
    const base = 10 ** Math.floor(Math.log10(goal));
    const step = [1, 2, 2.5, 5, 10].find(n => n * base >= goal) * base;
    const mid = (lo + hi) / 2;
    const start = Math.floor((mid - span / 2) / step + 1e-9);
    const end = Math.ceil((mid + span / 2) / step - 1e-9);
    const y = v => +(top + (bottom - top) * (end - v / step) / (end - start)).toFixed(4);
    const ticks = [];
    for (let k = start; k <= end; k++) {
      const n = +(k * step).toPrecision(9);
      const short = n.toExponential().replace('e+', 'e');
      ticks.push([y(n), String(n).length > 7 && short.length < String(n).length ? short : String(n)]);
    }
    return { ticks, y };
  }

  function references(layer, {runs, guides, caps}, y, keys) {
    for (const {first, last} of runs) {
      const heights = [first.high, first.low].filter(v => v !== null).map(y);
      if (heights.length === 2) {
        keys.add('band');
        layer.append(svg('rect', { class: 'plot-band', x: pct(first.x), y: heights[0],
          width: pct(last.x - first.x), height: heights[1] - heights[0] }));
      }
      for (const h of heights) layer.append(line('plot-edge', pct(first.x), pct(last.x), h, h));
    }
    if (guides.length) keys.add('guide');
    for (const {first, last} of guides) {
      for (const v of [first.high, first.low]) {
        if (v !== null) layer.append(line('plot-guide', pct(first.x), pct(last.x), y(v), y(v)));
      }
    }
    if (caps.size) keys.add('caps');
    for (const p of caps) {
      const x = pct(p.x);
      const a = p.high === null ? y(p.low) - 7 : y(p.high);
      const b = p.low === null ? y(p.high) + 7 : y(p.low);
      layer.append(line('plot-stem', x, x, a, b));
      for (const v of [p.low, p.high]) {
        if (v !== null) layer.append(svg('rect', { class: 'plot-cap', x, y: y(v),
          width: 14, height: 2, transform: 'translate(-7 -1)' }));
      }
    }
  }

  function mark(p, n, text, tab) {
    const marker = svg('svg', { x: pct(p.x), y: p.y, width: 1, height: 1, overflow: 'visible' },
      svg('circle', { class: 'plot-hit', r: 12 }));
    if (p.flagged) marker.append(svg('circle', { class: 'plot-flag', r: 9 }));
    if (p.missing) {
      marker.append(svg('path', { class: 'plot-bound', d: 'M-4 -4L4 4M-4 4L4 -4' }));
    } else if (p.text) {
      marker.append(svg('path', { class: 'plot-bound plot-text-point', d: 'M-5 -5H5M0 -5V5' }));
    } else if (p.sign) {
      const direction = p.sign[0] === '>' ? -1 : 1;
      marker.append(svg('path', { class: 'plot-bound', d: 'M-5 0H5M0 0V10M-4 6L0 10 4 6',
        transform: 'scale(1 ' + direction + ')' }));
    } else {
      marker.append(svg('path', { class: 'plot-glyph', d: shapes[n % 4] }));
    }
    if (p.row.status === 'corrected')
      marker.append(svg('circle', { class: 'plot-corrected', cx: 8, cy: -8, r: 3.5 }));
    return svg('g', { role: 'button', tabindex: tab ? 0 : -1, class: 'plot-point',
      'aria-label': text + '. Open result.' }, marker);
  }

  function description(x, r) {
    return x.join([x.when(r), r.test, r._meta?.qualitative || x.valueOf(r), r._meta?.qualitative && 'Text result', r.status !== 'missing' && r.status,
      r.flag && 'Report flag ' + r.flag, (r.low || r.high) && 'Reference ' + x.interval(r),
      ...Dimensions.sourceContext(r,x.sourceLabel), Dimensions.specimenLabel(r.specimen), r._meta?.bodySite, r.code, r.panel, r._meta?.method]);
  }
  function openNearby(x, p, points, width) {
    const nearby = points.filter(q => Math.abs(q.y - p.y) < 12 && Math.abs(q.x - p.x) * width < 1200);
    if (nearby.length <= 1) return x.detail(p.row);
    const list = x.div('stack');
    function draw(offset) {
      const page = nearby.slice(offset, offset + 20);
      const controls = x.div('row between',
        offset > 0 && x.button('Previous', () => draw(offset - 20), 'small'),
        x.line((offset + 1) + '–' + (offset + page.length) + ' of ' + nearby.length),
        offset + 20 < nearby.length && x.button('Next', () => draw(offset + 20), 'small'));
      list.replaceChildren(...page.map(q => x.button(description(x, q.row), () => x.detail(q.row),
        'small plot-choice')), controls);
      list.querySelector('button')?.focus();
    }
    draw(0);
    x.modal('Overlapping results', list);
  }

  function bindPoints(x, graph, points, all, n, tooltip, cursors, gaps) {
    let current = 0;
    const nodes = points.map((p, i) => {
      const text = x.join([description(x, p.row), p.position && (p.blank ? 'Position unavailable' :
        'Position ' + Number(p.value.toPrecision(5))), gaps.get(p)?.description]);
      const node = mark(p, n, text, i === 0);
      const show = () => {
        tooltip.textContent = text;
        tooltip.className = 'plot-tip ' + (p.y < +graph.getAttribute('height') / 2 ? 'plot-tip-bottom' : 'plot-tip-top');
        tooltip.hidden = false;
        for (const cursor of cursors) attrs(cursor, { visibility: 'visible', x1: pct(p.x), x2: pct(p.x) });
      };
      const hide = () => {
        tooltip.hidden = true;
        for (const cursor of cursors) cursor.setAttribute('visibility', 'hidden');
      };
      node.addEventListener('pointerenter', show);
      node.addEventListener('pointerleave', hide);
      node.addEventListener('focus', () => {
        nodes[current].setAttribute('tabindex', '-1');
        current = i;
        node.setAttribute('tabindex', '0');
        show();
      });
      node.addEventListener('blur', hide);
      node.addEventListener('click', () => {
        hide();
        openNearby(x, p, all, graph.getBoundingClientRect().width);
      });
      node.addEventListener('keydown', event => {
        const key = event.key;
        if (key === 'Enter' || key === ' ') {
          event.preventDefault();
          hide();
          x.detail(p.row);
          return;
        }
        if (key === 'Escape') return hide();
        const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: points.length - 1 }[key];
        if (!Number.isInteger(index)) return;
        event.preventDefault();
        nodes[clamp(index, 0, points.length - 1)].focus();
      });
      return node;
    });
    return nodes;
  }

  // Keep the active control in place when the selected dates redraw the view.
  // During replacement a mobile browser can briefly clamp the scroll to zero.
  function setWindow(anchor, onRange, next, focusKey) {
    const before = anchor.getBoundingClientRect().top;
    const name = anchor.getAttribute('data-plot-anchor');
    onRange(next.map(iso));
    if (focusKey)
      document.querySelector('[data-plot-control="' + focusKey + '"]')?.focus({ preventScroll: true });
    const replacement = document.querySelector('[data-plot-anchor="' + name + '"]');
    if (!replacement) return;
    const offset = replacement.getBoundingClientRect().top - before;
    if (Math.abs(offset) > 1) window.scrollBy(0, offset);
  }

  // The overview is a rug of recorded dates. Its vertical rows are series,
  // never a conversion of different units onto a shared measurement scale.
  function navigator(x, series, range, options) {
    const [a, b] = options.domain.map(day), [lo, hi] = range, span = hi - lo;
    const percent = position(a, b);
    const track = svg('svg', { class: 'plot-track', width: '100%', height: 40,
      'data-plot-anchor': 'track-' + series[0].n,
      role: 'group', 'aria-label': 'Dates with records. Drag an edge or the selection, or use arrow keys.' });
    const strip = x.div('plot-strip', track);
    const feedback = x.el('strong');
    const length = 32 / series.length;
    series.forEach(({ group, n }, i) => {
      const row = svg('g', { class: 'plot-rug ' + color(n), 'aria-hidden': 'true' });
      const occupied = new Set();
      for (const record of group.rows) {
        const d = day(record.date);
        if (a <= d && d <= b) {
          // Coalesce only adjacent subpixel ticks on the overview strip.
          const key = group.rows.length > 1500 ? Math.round(percent(d)*12) : d;
          if (occupied.has(key)) continue;
          occupied.add(key);
          const pos = pct(percent(d));
          row.append(line('', pos, pos, 4 + i * length, 3 + (i + 1) * length));
        }
      }
      track.append(row);
    });
    const prefix = series[0].n + '-';
    const names = ['Start date', 'End date', 'Move date window'];
    const sliders = names.map((name, part) => {
      const props = { role: 'slider', tabindex: 0, 'aria-label': name + ' · ' + series.map(s => s.name).join(', '),
        'data-plot-control': prefix + part };
      if (part === 2) return svg('rect', { ...props, class: 'plot-window', height: 40 });
      return svg('g', { ...props, class: 'plot-handle', transform: 'translate(' + (part ? 0 : -24) + ' 0)' },
        svg('rect', { width: 24, height: 40, rx: 6 }),
        ...[10, 14].map(dx => svg('line', { y1: 13, y2: 27, transform: 'translate(' + dx + ' 0)' })));
    });
    track.append(sliders[2], sliders[0], sliders[1]);
    function preview([start, end]) {
      const left = pct(percent(start)), right = pct(percent(end));
      [left, right].forEach((x, part) => {
        const [rect, ...grips] = sliders[part].children;
        attrs(rect, { x });
        for (const grip of grips) attrs(grip, { x1: x, x2: x });
      });
      attrs(sliders[2], { x: left, width: pct(percent(end) - percent(start)) });
      feedback.textContent = start === end ? iso(start) : iso(start) + ' – ' + iso(end);
      sliders.forEach((slider, part) => attrs(slider, {
        'aria-valuemin': part === 1 ? start - a : 0,
        'aria-valuemax': (part === 0 ? end : part === 1 ? b : b - (end - start)) - a,
        'aria-valuenow': (part === 1 ? end : start) - a,
        'aria-valuetext': part === 2 ? feedback.textContent : iso(part ? end : start)
      }));
    }
    function changed(part, shift) {
      if (part === 0) return [clamp(lo + shift, a, hi), hi];
      if (part === 1) return [lo, clamp(hi + shift, lo, b)];
      const start = clamp(lo + shift, a, b - span);
      return [start, start + span];
    }
    function commit(next, part) {
      if (next[0] === lo && next[1] === hi) return;
      setWindow(track, options.onRange, next, part === undefined ? '' : prefix + part);
    }
    sliders.forEach((node, part) => {
      node.addEventListener('keydown', event => {
        const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1,
          PageUp: 7, PageDown: -7, Home: a - b, End: b - a }[event.key];
        if (!Number.isInteger(shift)) return;
        event.preventDefault();
        commit(changed(part, shift), part);
      });
    });
    let drag;
    // Some engines paint an SVG grip beyond the viewport but direct its
    // pointer events to the surrounding strip. Accept both hit-test results.
    strip.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      const { left, width } = track.getBoundingClientRect();
      if (!width) return;
      const part = sliders.findIndex((node, i) => {
        if (node.contains(event.target)) return true;
        if (i === 2) return false;
        const box = node.getBoundingClientRect();
        return box.left <= event.clientX && event.clientX <= box.right;
      });
      const jump = part < 0 ? Math.round((event.clientX - left) * (b - a) / width + a - (lo + hi) / 2) : 0;
      drag = { id: event.pointerId, part, x: event.clientX, width, jump, next: changed(part, jump) };
      strip.setPointerCapture(event.pointerId);
      preview(drag.next);
    });
    strip.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const shift = Math.round((event.clientX - drag.x) * (b - a) / drag.width);
      drag.next = changed(drag.part, drag.jump + shift);
      preview(drag.next);
    });
    function end(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const next = drag.next;
      drag = null;
      if (event.type === 'pointerup') commit(next);
      else preview(range);
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) strip.addEventListener(type, end);
    preview(range);
    return x.div('plot-navigator', strip,
      x.div('plot-ends', x.el('span', {}, iso(a)), feedback, x.el('span', {}, iso(b))));
  }

  // Day-only notes have no defensible position on an intraday clock.
  // Place the lines above the grid and reference marks but below result hits.
  function eventLines(x, graph, events, range, axis, base, tooltip) {
    const byDate = new Map();
    for (const note of events) {
      if (note.review || !Trends.day(note.date)) continue;
      const d = day(note.date);
      if (d < range[0] || d > range[1]) continue;
      if (!byDate.has(note.date)) byDate.set(note.date, []);
      byDate.get(note.date).push(note);
    }
    let active = 0;
    const dates = [...byDate.keys()].sort();
    const positions = dates.map(date => axis.x({ day: day(date) }));
    const choices = date => byDate.get(date).map(note =>
      x.button([x.el('strong', {}, x.join([note.kind, note.source])),
        x.el('small', {}, note.text.slice(0, 120))], () => x.noteDetail(note), 'tr-pick'));
    const nodes = dates.map((date, i) => {
      const notes = byDate.get(date), first = notes[0];
      const text = x.join([date, notes.length > 1 ? notes.length + ' notes' : first.kind,
        notes.length === 1 && first.source]);
      const at = pct(positions[i]);
      const marker = svg('g', { class: 'plot-event', role: 'button', tabindex: i ? -1 : 0,
        'aria-label': text + '. Open notes.' },
        svg('title', {}, text),
        line('plot-event-hit', at, at, 6, base + 3),
        line('plot-event-line', at, at, 6, base + 3));
      const hide = () => { tooltip.hidden = true; };
      const open = () => {
        hide();
        if (notes.length === 1) return x.noteDetail(first);
        x.modal('Notes · ' + date, x.div('stack', choices(date)));
      };
      marker.addEventListener('click', () => {
        // Neighboring days can occupy the same tap target. Keep both dates
        // selectable without assigning either note to a different day.
        const width = graph.getBoundingClientRect().width;
        const near = dates.filter((d, j) => Math.abs(positions[i] - positions[j]) * width < 1400);
        if (near.length === 1) return open();
        hide();
        x.modal('Nearby note dates', x.div('stack', near.map(d =>
          x.div('stack', x.el('strong', {}, d), choices(d)))));
      });
      marker.addEventListener('focus', () => {
        nodes[active].setAttribute('tabindex', '-1');
        active = i;
        marker.setAttribute('tabindex', '0');
        tooltip.textContent = text;
        tooltip.className = 'plot-tip plot-tip-top';
        tooltip.hidden = false;
      });
      marker.addEventListener('blur', hide);
      marker.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          return open();
        }
        const k = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: nodes.length - 1 }[event.key];
        if (!Number.isInteger(k)) return;
        event.preventDefault();
        nodes[clamp(k, 0, nodes.length - 1)].focus();
      });
      return marker;
    });
    graph.append(...nodes);
    return nodes.length;
  }

  // A horizontal swipe in the plotting area selects whole calendar days.
  function brush(graph, [a, b], onRange) {
    const shade = svg('rect', { class: 'plot-shade', y: 6, height: +graph.getAttribute('height') - 22,
      visibility: 'hidden' });
    graph.append(shade);
    let drag;
    graph.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag || event.target.closest('.plot-point')) return;
      const { left, width } = graph.getBoundingClientRect();
      if (!width) return;
      const asDay = px => a + Math.round((b - a) * clamp((px - left) / width, 0, 1));
      drag = { id: event.pointerId, x: event.clientX, asDay, start: asDay(event.clientX) };
      // Preserve taps on note lines. A drag still bubbles to the graph and
      // replaces this chart before the browser can click the old marker.
      const capture = event.target.closest('.plot-event') || graph;
      capture.setPointerCapture(event.pointerId);
    });
    graph.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const end = drag.asDay(event.clientX), percent = position(a, b);
      attrs(shade, { x: pct(percent(Math.min(end, drag.start))),
        width: pct(percent(Math.max(end, drag.start)) - percent(Math.min(end, drag.start))), visibility: 'visible' });
    });
    function end(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const { start, asDay, x } = drag;
      drag = null;
      shade.setAttribute('visibility', 'hidden');
      if (event.type !== 'pointerup' || Math.abs(event.clientX - x) < 6) return;
      const stop = asDay(event.clientX);
      setWindow(graph, onRange, [Math.min(start, stop), Math.max(start, stop)]);
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) graph.addEventListener(type, end);
  }

  // Keep explanations outside the numeric scale. A note marks a date only.
  // In an overlay, identify which independent series has the gap.
  function gapList(x, series) {
    // Coalesce identical disclosures only after each series has been
    // evaluated independently. One intervention can span several tests.
    const spans = new Map();
    for (const item of series) {
      for (const gap of item.gaps.values()) {
        if (!spans.has(gap.dates)) spans.set(gap.dates, {gap, items:[]});
        spans.get(gap.dates).items.push(item);
      }
    }
    const lines = [...spans.values()].map(({gap, items}) => {
      const name = items.length < series.length && items.map(({group}) => {
        const r = group.rows.find(row => row.unit) || group.rows[0];
        return x.join([group.test, ...Dimensions.sourceContext(r,x.sourceLabel), Dimensions.specimenLabel(r.specimen), r._meta?.bodySite, r.unit, r.code, r._meta?.method]);
      }).join(' / ');
      return x.div('plot-gap' + (items.length === 1 ? ' ' + color(items[0].n) : ''),
        name && x.el('span', {}, name),
        x.el('strong', {}, gap.elapsed), x.el('span', {}, gap.dates),
        gap.during.map(note => x.button(x.join([note.topic || note.kind, note.date]),
          () => x.noteDetail(note), 'small quiet')));
    });
    if (lines.length <= 2) return lines;
    return [lines[0], x.el('details', {class:'plot-gaps'},
      x.el('summary', {}, (lines.length - 1) + ' more breaks · View dates and elapsed time'), lines.slice(1))];
  }

  function chart(x, series, range, axis, options, cursors, keys, compact) {
    const points = series.flatMap(s => s.points);
    const missing = points.some(p => p.missing);
    const text = points.some(p => p.text);
    const numeric = points.some(p => !p.blank);
    const bottom = !numeric ? 50 : options.expanded ? (compact ? 206 : 309) : (compact ? 140 : 209);
    const textLine = bottom + (text ? 33 : 0);
    const base = textLine + (missing ? 33 : 0);
    const extent=options.positions && numeric ? points.reduce((a,p)=>p.blank?a:Math.max(a,Math.abs(p.value)),1) : 0;
    const { ticks, y } = extent ? scale([{value:0,low:-extent,high:extent}],bottom) : scale(points,bottom);
    const names = series.map(s => s.name).join(', ');
    const canZoom = options.advanced && options.onRange && range[0] < range[1];
    const graph = svg('svg', { class: 'plot-graph' + (canZoom ? ' plot-zoom' : ''),
      width: '100%', height: base + 39, role: 'group', 'data-plot-anchor': 'graph-' + series[0].n,
      'aria-label': names + '. Use left and right arrows to move through results. Press Enter for details.' });
    const tooltip = x.div('plot-tip');
    tooltip.hidden = true;
    for (const [height, text] of ticks) {
      graph.append(line('plot-rule', 0, '100%', height, height), label(text, -14, height + 4, 'end'));
    }
    if (extent) {
      for (const v of [-1,0,1]) graph.append(line(v?'plot-limit':'plot-midpoint',0,'100%',y(v),y(v)));
    }
    if (!numeric) {
      graph.append(label(options.positions && points.length?'No usable intervals':text ? (missing ? 'No numeric results' : 'Text results') :
        missing ? 'Missing results only' : 'No results in these dates', '50%', 37, 'middle'));
    }
    for (const [pos, date, cls = ''] of axis.ticks) {
      const at = pct(pos);
      const end = pos === 100;
      graph.append(line('plot-date-rule ' + cls, at, at, 17, base),
        label(date, at, base + 25, !pos ? 'start' : end ? 'end' : 'middle', end ? 'plot-date-end' : cls));
    }
    if (text) {
      graph.append(line('plot-missing-line plot-text-line', '0%', '100%', textLine, textLine),
        label('Text', -14, textLine + 4, 'end'));
      keys.add('text');
    }
    if (missing) {
      graph.append(line('plot-missing-line', '0%', '100%', base, base), label(options.positions?'N/A':'Missing', -14, base + 4, 'end'));
      keys.add('missing');
    }
    for (const { points: rows, n, gaps, dense } of series) {
      const refs = svg('g', { class: color(n), 'aria-hidden': 'true' });
      if (gaps.size) keys.add('gaps');
      if (!options.positions && !dense) {
        const plan = Chart.references(rows, gaps, x.data?.notes ?? options.events, series.length > 1);
        references(refs, plan, y, keys);
        if (refs.firstChild) graph.append(refs);
      }
      for (const p of rows) p.y = p.text ? textLine : p.missing ? base : y(p.value);
    }
    for (const { points: rows, n, gaps, dense } of series) {
      let previous;
      const layer = svg('g', { class: color(n), 'aria-hidden': 'true' });
      rows.forEach((p, i) => {
        const repeated = rows[i-1]?.x === p.x || rows[i+1]?.x === p.x;
        if (p.sign) keys.add('bound');
        if (p.flagged) keys.add('flag');
        if (p.row.status === 'corrected') keys.add('corrected');
        if (repeated) keys.add('repeated');
        if (dense || repeated || p.blank || p.sign || Dimensions.conflict(p.row)) { previous = null; return; }
        if (previous && !gaps.has(p)) layer.append(line('plot-link', pct(previous.x), pct(p.x), previous.y, p.y));
        previous = p;
      });
      graph.append(layer);
    }
    if (options.advanced && !axis.clock && (options.events?.length || 0) <= 500 && eventLines(x, graph, options.events || [], range, axis, base, tooltip))
      keys.add('event');
    const cursor = line('plot-cursor', 0, 0, 6, base + 3);
    cursor.setAttribute('visibility', 'hidden');
    graph.append(cursor);
    cursors.push(cursor);
    const legend = x.div('plot-series');
    for (const { group, name, points: rows, n, gaps } of series) {
      const first = group.rows.find(r => r.unit) || group.rows[0];
      const symbol = svg('svg', { width: 16, height: 16, viewBox: '-8 -8 16 16', 'aria-hidden': 'true' },
        svg('path', { class: 'plot-glyph', d: shapes[n % 4] }));
      legend.append(x.div('plot-name ' + color(n), symbol, x.el('strong', {}, name),
        x.el('small', { class: 'muted' }, x.join([options.positions?'Original unit '+(first?.unit||'unavailable'):first?.unit, ...Dimensions.sourceContext(first,x.sourceLabel), Dimensions.specimenLabel(first?.specimen), first?.code,
          first?._meta?.method, first?._meta?.unitCode && first._meta.unitCode !== first.unit &&
          'Check unit code ' + first._meta.unitCode,
          !rows.length && 'No results in these dates']))));
      graph.append(svg('g', { class: color(n), role: 'group', 'aria-label': name },
        ...bindPoints(x, graph, rows, points, n, tooltip, cursors, gaps)));
    }
    if (canZoom) brush(graph, range, options.onRange);
    return x.div(axis.clock ? 'plot-lane plot-clock' : 'plot-lane', legend, x.div('plot-frame', graph, tooltip), gapList(x, series));
  }

  // Select real observations, never a synthetic average. Preserve endpoints
  // and eligible extrema, plus examples of exceptional states per block.
  // Each retained observation still links to its exact original record.
  function overview(rows, [a,b], reading) {
    const blocks = new Map();
    for (const row of rows) {
      const p = reading(row);
      const key = Math.floor((p.day-a)*96/(b-a+1));
      if (!blocks.has(key)) blocks.set(key, {first:p});
      const block = blocks.get(key);
      block.last = p;
      if (p.flagged) block.flag ??= p;
      if (row.status === 'corrected') block.correction ??= p;
      if (p.missing) block.missing ??= p;
      else if (p.text) block.text ??= p;
      else if (p.sign) block[p.sign[0]] ??= p;
      else if (Dimensions.conflict(row)) block.review ??= p;
      else {
        if (!block.low || p.value < block.low.value) block.low = p;
        if (!block.high || p.value > block.high.value) block.high = p;
      }
    }
    return [...blocks.values()].flatMap(block => [...new Set(Object.values(block))]);
  }

  function view(x, groups, dates, options = {}) {
    if(!x.sourceLabel)x=Object.assign(Object.create(x),{sourceLabel:Dimensions.sourceLabels(x.data?.rows||groups.flatMap(g=>g.rows))});
    if (!groups.length) return x.line('Choose a test to plot its results.');
    if (groups.some(g => !Dimensions.compatible(g.rows)))
      return x.line('Separate tests, methods, units and sources before plotting.', 'notice');
    const range = dates.map(day);
    const series = groups.map((group, i) => {
      const rows = options.visible?.get(group) ?? group.rows.filter(r => r.date >= dates[0] && r.date <= dates[1]);
      const dense = rows.length > 1500;
      function reading(r) {
        const p = sample(r);
        if (!options.positions) return p;
        const value = options.positions.get(r)?.reference.position;
        const absent = !Number.isFinite(value);
        return {...p,position:true,blank:absent,missing:absent&&!p.text,sign:'',
          value:absent?null:value,low:null,high:null};
      }
      const points = dense ? overview(rows, range, reading) : rows.map(reading);
      return {group, name:x.join([group.test, group.rows[0]._meta?.bodySite]),
        n:(options.colors?.[i] ?? i) % 8, dense, rows, points};
    });
    const all = series.flatMap(s => s.points);
    // Never infer a shared clock from a subset of a day's draws.
    const axis = timeline(series.some(s => s.dense) ? [] : all, range);
    for (const s of series) {
      for (const p of s.points) p.x = axis.x(p);
      s.points.sort((p, q) => p.x - q.x);
      // Turning off the event overlay must never reconnect a line.
      s.gaps = s.dense ? new Map() : Chart.breaks(s.points, x.data?.notes ?? options.events);
    }
    const overlay = groups.length > 1 && (options.positions || options.overlay && Dimensions.overlay(groups));
    const root = x.div('plot-view');
    if (series.some(s => s.dense)) {
      root.append(x.div('notice stack',
        x.line('Overview only. For dense tests, each time block shows selected original readings, including the lowest and highest available ' + (options.positions ? 'positions' : 'exact values') + '. Some flags, corrections and other results may be hidden. Lines and reference bands are off for those tests. Narrow the dates to 1,500 results per test for full detail.', 'plot-help'),
        ...series.filter(s => s.dense).map(s => x.button(
          x.join([s.name, ...Dimensions.sourceContext(s.group.rows[0],x.sourceLabel), s.group.rows[0].unit, s.points.length + ' shown', 'View all ' + s.rows.length + ' results']),
          () => x.modal(s.name, x.resultsTable([...s.rows].reverse()), true), 'small'))));
    }
    if (options.advanced && options.events?.length > 500)
      root.append(x.line('Note lines are hidden above 500 notes. Browse Events below or narrow the dates.', 'notice'));
    if (axis.clock) root.append(x.line(axis.clock, 'plot-help'));
    const cursors = [], keys = new Set();
    const lanes = overlay ? [series] : series.map(s => [s]);
    for (const lane of lanes)
      root.append(chart(x, lane, range, axis, options, cursors, keys, lanes.length > 1));
    const text = {
      band: 'Reported interval', caps: 'Reported limits', guide: 'Guide across missing limits', bound: 'Bound only',
      flag: 'Report flag', corrected: 'Corrected', missing: options.positions?'No usable position':'Missing', text: 'T · Text result', event: 'Dated note'
    };
    const legend = x.div('plot-key');
    for (const [key, name] of Object.entries(text)) {
      if (keys.has(key)) legend.append(x.el('span', { class: 'plot-key-' + key }, name));
    }
    if (legend.firstChild) root.append(legend);
    const canNavigate = options.advanced && options.navigator !== false && options.onRange &&
      options.domain?.[0] < options.domain?.[1] && series.length;
    if (canNavigate) root.append(navigator(x, series, range, options));
    const help = [
      all.length && 'Select a point for details. Use ← and → to move between results.',
      keys.has('guide') && 'Thin guides join matching limits across readings without numeric limits. No limits are inferred.',
      keys.has('gaps') && 'No intermediate value is assumed. Lines stop at missing or qualified results and for gaps over ' + Chart.maxLineDays + ' days. A procedure, surgery or episode start strictly between reading dates also breaks the line. An episode must have linked treatment on its first day. Timing alone cannot show cause.',
      keys.has('event') && 'Select a dashed note line or use Events below.',
      keys.has('text') && 'Choose a T to read the text result. These entries have no numeric value.',
      keys.has('bound') && 'Arrows show reported bounds. Lines stop at these results.',
      keys.has('repeated') && (axis.clock || range[0] === range[1]
        ? 'Draws without a distinct comparable time stay separate.'
        : 'Select a single date to compare recorded times.'),
      canNavigate && 'Marks below the chart show dates with records. Drag an edge to zoom or the middle to move.'
    ].filter(Boolean).join(' ');
    if (help) root.append(x.line(help, 'plot-help'));
    return root;
  }
  return { view };
})();
