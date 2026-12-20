// One validated series. Its original array indices link each button to the table.
const Chart = (() => {
  const top = 17, bottom = 191;
  const glyphs = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  const escape = text => String(text)
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '�')
    .replace(/[&<>"']/g, c => glyphs[c]);
  const number = s => /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s) && Number.isFinite(+s) ? +s : null;
  const round = n => +n.toFixed(6);

  // A display rule for all series, independent of test name or diagnosis.
  // An episode must have an explicit link to its opening-day treatment.
  // Never infer a procedure from free text, a prescription or a shared date.
  const maxLineDays = 730;
  function boundaries(notes) {
    const dated = notes.filter(n => !n.review && Intake.calendar(n.date));
    const treatments = new Set(dated.filter(n => n.kind === 'Treatment' && n.visitId)
      .map(n => JSON.stringify([n.visitId, n.date])));
    return dated.filter(n => n.kind === 'Procedure' || n.kind === 'Surgery' || n.encounterKind === 'Surgery' ||
      (n.kind === 'Episode' && n.id && treatments.has(JSON.stringify([n.id, n.date]))))
      .sort((a,b) => a.date.localeCompare(b.date));
  }

  // Points are already sorted by the local date printed on the report.
  // Use raw results even in the range-position view. Absent limits do not
  // erase a measurement. A note on a draw date has no intraday ordering.
  function breaks(points, notes = []) {
    const events = boundaries(notes);
    const gaps = new Map();
    let previous, skipped = false, next = 0;
    for (const p of points) {
      if (p.row.status === 'missing' || p.row._meta?.qualitative || number(p.row.value) === null) {
        skipped = true;
        continue;
      }
      if (previous && p.day > previous.day) {
        const from = previous.row.date, to = p.row.date, days = p.day - previous.day;
        while (next < events.length && events[next].date <= from) next++;
        const start = next;
        while (next < events.length && events[next].date < to) next++;
        if (days > maxLineDays || skipped || start < next) {
          const during = events.slice(start, next);
          const elapsed = days + (days === 1 ? ' day' : ' days') + ' between exact readings';
          const dates = from + ' – ' + to;
          const description = [elapsed, dates, ...during.map(n => (n.topic || n.kind) + ' · ' + n.date)].join(' · ');
          gaps.set(p, {days, dates, elapsed, during, description});
        }
      }
      previous = p;
      skipped = false;
    }
    return gaps;
  }

  // A display plan shared by both charts. Never copy limits onto another row.
  // Recheck breaks between the actual reference draws: a series of shorter
  // measurement gaps can span a long break or conceal a procedure on a draw day.
  function references(points, gaps, notes, individual = false) {
    const caps = new Set(points.filter(p => p.value !== null && (p.low !== null || p.high !== null)));
    const runs = [], guides = [], plan = {runs, guides, caps};
    if (individual || caps.size < 2 || !Dimensions.compatible(points.map(p => p.row))) return plan;
    const stops = caps.size === points.length ? gaps : breaks([...caps], notes);
    let previous;
    for (const [i, p] of points.entries()) {
      const r = p.row;
      // The importers accept only plain decimals for limits. Never treat
      // a qualified measurement, invalid bound or ambiguous draw as a blank.
      if (p.value === null || p.sign || r._meta?.qualitative || r._uncertainGap || Dimensions.conflict(r) ||
          (r.low && !Number.isFinite(p.low)) || (r.high && !Number.isFinite(p.high)) ||
          (p.low !== null && p.high !== null && p.low >= p.high) ||
          points[i-1]?.x === p.x || points[i+1]?.x === p.x) {
        previous = null;
        continue;
      }
      if (!caps.has(p)) continue;
      // A one-sided report is a distinct shape. It cannot complete a
      // two-sided interval or bridge a change to the opposite limit.
      if (previous && !stops.has(p) && previous.low === p.low && previous.high === p.high) {
        if (points[i-1] !== previous) {
          guides.push({first:previous, last:p});
        } else {
          const run = runs.at(-1);
          if (run?.last === previous) run.last = p;
          else runs.push({first:previous, last:p});
          // One-sided caps retain the direction of the reported limit.
          if (p.low !== null && p.high !== null) {
            caps.delete(previous);
            caps.delete(p);
          }
        }
      }
      previous = p;
    }
    return plan;
  }

  function scale(points) {
    let min = Infinity, max = -Infinity;
    for (const p of points) {
      min = Math.min(min, p.value, p.low ?? p.value, p.high ?? p.value);
      max = Math.max(max, p.value, p.low ?? p.value, p.high ?? p.value);
    }
    // Keep the tick labels distinct and compact even for nearly equal values.
    const span = Math.max(max - min || Math.abs(max) * 0.2 || 2,
      Math.max(Math.abs(min), Math.abs(max)) * 0.001);
    const center = (max + min) / 2;
    const base = 10 ** Math.floor(Math.log10(span / 5));
    const step = [1, 2, 2.5, 5, 10].find(n => n * base >= span / 5) * base;
    const start = Math.floor((center - span / 2) / step + 1e-8);
    const end = Math.ceil((center + span / 2) / step - 1e-8);
    const y = n => round(top + (end - n / step) * (bottom - top) / (end - start));
    const ticks = [];
    for (let i = start; i <= end; i++) {
      const value = +(i * step).toPrecision(9);
      const label = String(value).length > 8 ? value.toExponential().replace('e+', 'e') : String(value);
      ticks.push({ y: y(i * step), label });
    }
    return { y, ticks };
  }

  function frame(label, desc, height, left, body) {
    // Outer SVG uses CSS pixels for labels and tap targets, percentages for dates.
    return `<svg xmlns="http://www.w3.org/2000/svg" class="series-plot" role="group"
      aria-label="${escape(label)}" width="100%" height="${height}" fill="var(--muted)"
      style="display:block;overflow:visible;width:calc(100% - ${left + 18}px);margin-left:${left}px;margin-right:18px;font:12px system-ui,sans-serif;font-variant-numeric:tabular-nums">
      <title>${escape(label)}</title><desc>${escape(desc)}</desc>${body}</svg>`;
  }

  function dates(first, last) {
    const day = d => new Date(d * 86400000).toISOString().slice(0, 10);
    const label = (d, x, anchor, cls) =>
      `<text class="${cls}" x="${x}%" y="${bottom + 24}" text-anchor="${anchor}">${day(d)}</text>`;
    if (first === last) return label(first, 50, 'middle', 'date');
    let out = label(first, 0, 'start', 'date') + label(last, 100, 'end', 'date');
    const span = last - first;
    for (const fraction of (span >= 5 ? [1/3, 2/3] : span >= 2 ? [1/2] : [])) {
      const offset = Math.round(span * fraction);
      out += label(first + offset, round(100 * offset / span), 'middle', 'mid-date');
    }
    return out;
  }

  function limits(p, y) {
    // A single reported limit has just one cap, with a short stem facing inward.
    const a = p.high === null ? y(p.low) - 7 : y(p.high);
    const b = p.low === null ? y(p.high) + 7 : y(p.low);
    const cap = h => `<rect x="${p.x}%" y="${h}" width="14" height="2" transform="translate(-7 -1)"/>`;
    return `<line x1="${p.x}%" x2="${p.x}%" y1="${a}" y2="${b}" stroke="var(--muted)" stroke-width="2"/>
      ${p.high === null ? '' : cap(a)}${p.low === null ? '' : cap(b)}`;
  }

  const complete = ({first}) => first.low !== null && first.high !== null;
  function segment(pair, y, guide = false) {
    const {first, last} = pair;
    const heights = [first.high, first.low].filter(v => v !== null).map(y);
    const fill = !guide && complete(pair) ?
      `<rect class="chart-band" x="${first.x}%" width="${round(last.x - first.x)}%" y="${heights[0]}"
        height="${round(heights[1] - heights[0])}" fill="var(--teal)" opacity=".09"/>` : '';
    const stroke = guide ? 'class="chart-guide" stroke-width=".85" opacity=".65"' : 'stroke-dasharray="4 4"';
    return fill + heights.map(h =>
      `<line ${stroke} x1="${first.x}%" x2="${last.x}%" y1="${h}" y2="${h}" stroke="var(--muted)"/>`).join('');
  }

  function marker(p, y, gap) {
    const r = p.row;
    const label = escape([r.test, r.date, r.time, r.value + ' ' + r.unit,
      p.low === null ? '' : 'Lower limit ' + r.low,
      p.high === null ? '' : 'Upper limit ' + r.high,
      r.status, r.flag ? 'Reported flag ' + r.flag : '', gap?.description, 'View result'
    ].filter(Boolean).join(', '));
    return `<g data-point="${p.index}" tabindex="0" role="button" aria-label="${label}" transform="translate(0 ${y(p.value)})">
      <title>${label}</title>
      <circle cx="${p.x}%" r="12" class="point-halo" fill="transparent"/>
      <circle cx="${p.x}%" r="5" fill="var(--teal)" stroke="var(--surface)" stroke-width="2"/>
    </g>`;
  }

  function key(left, refs, omitted) {
    const items = [];
    if (refs.runs.some(complete)) items.push(['Reported range',
      '<rect x="-8" y="-6" width="16" height="12" fill="var(--teal)" opacity=".09"/><path d="M-8 -6H8M-8 6H8" stroke="var(--muted)" stroke-dasharray="3 2"/>']);
    if (refs.caps.size) items.push(['Reported limits',
      '<path d="M-6 -6H6M0 -6V6M-6 6H6" stroke="var(--muted)" stroke-width="2"/>']);
    if (refs.guides.length) items.push(['Guide across missing limits',
      '<path d="M-9 0H9" stroke="var(--muted)" stroke-width=".85" opacity=".65"/>']);
    // Stack extra entries so the key fits even on narrow screens.
    const extra = Math.max(0, items.length - 1) * 20;
    const text = `<g transform="translate(${10 - left} ${bottom + 54})" fill="var(--ink)">
      <path d="M-9 0H9" stroke="var(--teal)" stroke-width="2"/><circle r="4" fill="var(--teal)"/>
      <text x="16" y="4">Result</text>
      ${items.map(([name, icon], i) =>
        `<g transform="translate(${i ? 0 : 88} ${20*i})">${icon}<text x="16" y="4">${name}</text></g>`).join('')}
      ${omitted ? `<text x="-9" y="${29+extra}" fill="var(--muted)">${escape(omitted)}</text>` : ''}
    </g>`;
    return {text, height: extra + (omitted ? 96 : 71)};
  }

  // Keep the fixed-size SVG manageable on long records. Each break also
  // appears in the destination marker's accessible label and native tooltip.
  function gapKey(gaps, left, y) {
    if (!gaps.size) return {text:'', height:0};
    const entries = [...gaps.values()].sort((a,b) => b.days - a.days);
    const lines = [];
    for (const gap of entries.slice(0,3)) {
      lines.push(gap.elapsed, gap.dates);
      for (const note of gap.during.slice(0, 2)) {
        const label = note.topic && note.topic.length <= 18 ? note.topic : note.kind;
        lines.push((label.length <= 18 ? label : 'Event') + ' · ' + note.date);
      }
      if (gap.during.length > 2) lines.push((gap.during.length - 2) + ' more dated events');
    }
    if (entries.length > 3) lines.push((entries.length-3) + ' more breaks on points');
    return {text:lines.map((text,i) =>
      '<text class="chart-gap" x="' + (1-left) + '" y="' + (y + i*17) + '">' + escape(text) + '</text>').join(''),
      height:lines.length*17 + 6};
  }

  function plot(rows, notes = []) {
    if (rows.length > 1500) {
      const title = 'Open Trends to explore the full series';
      return frame(title, 'All results remain in the table.', 96, 4,
        '<g text-anchor="middle"><text x="50%" y="36">Large series · ' + rows.length +
        ' results</text><text x="50%" y="62">See Trends or the table below</text></g>');
    }
    const all = rows.map((row, index) => ({
      row, index, day: Date.parse(row.date + 'T00:00:00Z') / 86400000,
      value: row.status === 'missing' ? null : number(row.value),
      low: number(row.low), high: number(row.high)
    })).sort((a, b) => a.day - b.day);
    const exact = all.filter(p => p.value !== null);
    const missing = all.filter(p => p.row.status === 'missing').length;
    const qualified = all.length - exact.length - missing;
    const omitted = exact.length === all.length ? '' : 'Skipped ' + [
      missing && missing + ' missing', qualified && qualified + ' with < or >'
    ].filter(Boolean).join(' · ');
    if (!exact.length) {
      const title = rows.length ? 'No exact numeric results' : 'No results in this period';
      return frame(title, omitted, 102, 18, `<g text-anchor="middle">
        <text x="50%" y="41" fill="var(--ink)">${title}</text>
        <text x="50%" y="65">${escape(omitted)}</text></g>`);
    }

    const { y, ticks } = scale(exact);
    const left = Math.max(56, ...ticks.map(t => 12 + 8 * t.label.length));
    const first = all[0].day, last = all[all.length - 1].day;
    const p0 = exact[0];
    const gaps = breaks(all, notes);
    let path = '', previous = null;
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      p.x = first === last ? 50 : round(100 * (p.day - first) / (last - first));
      // Same-day draws share horizontal position. Avoid suggesting a sequence
      // when more than one draw is recorded or a result cannot be plotted.
      if (p.value === null || Dimensions.conflict(p.row) || p.day === all[i-1]?.day || p.day === all[i+1]?.day) {
        previous = null;
        continue;
      }
      if (previous && !gaps.has(p)) path += `M${previous.x} ${y(previous.value)}L${p.x} ${y(p.value)}`;
      previous = p;
    }
    const refs = references(all, gaps, notes);
    const title = p0.row.test + ' (' + p0.row.unit + ') by date';
    const desc = 'Select a point to view the result. Lines stop at missing, qualified and multiple results on one day. ' +
      'Lines also stop for gaps over ' + maxLineDays + ' days or a procedure, surgery or episode start strictly between reading dates. An episode must have linked treatment on its first day. ' +
      (refs.guides.length ? 'Thin guides join matching limits across readings without numeric limits. No limits are inferred. ' : '') + omitted;
    const grid = ticks.map(t => `<line x2="100%" y1="${t.y}" y2="${t.y}" stroke="var(--line)"/>
      <text x="-14" y="${t.y + 4}" text-anchor="end">${t.label}</text>`).join('');
    // Only the line geometry stretches. The stroke keeps its original width.
    const line = path ? `<svg width="100%" height="${bottom}" overflow="visible"
      viewBox="0 0 100 ${bottom}" preserveAspectRatio="none">
      <path d="${path}" fill="none" stroke="var(--teal)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>` : '';
    const legend = key(left, refs, omitted);
    const height = bottom + legend.height;
    const disclosure = gapKey(gaps, left, height + 6);
    return frame(title, desc, height + disclosure.height, left,
      grid + dates(first, last) +
      refs.runs.map(pair => segment(pair, y)).join('') +
      refs.guides.map(pair => segment(pair, y, true)).join('') +
      Array.from(refs.caps, p => limits(p, y)).join('') +
      line + exact.map(p => marker(p, y, gaps.get(p))).join('') +
      legend.text + disclosure.text);
  }

  return { plot, breaks, maxLineDays, references };
})();
