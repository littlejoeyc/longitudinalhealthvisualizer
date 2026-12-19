// One validated series. Its original array indices link each button to the table.
const Chart = (() => {
  const top = 17, bottom = 191;
  const glyphs = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  const escape = text => String(text)
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '�')
    .replace(/[&<>"']/g, c => glyphs[c]);
  const number = s => /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s) && Number.isFinite(+s) ? +s : null;
  const round = n => +n.toFixed(6);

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

  function band(p, y) {
    const a = y(p.high), b = y(p.low);
    return `<rect y="${a}" width="100%" height="${round(b - a)}" fill="var(--teal)" opacity=".09"/>
      <g stroke="var(--muted)" stroke-dasharray="4 4">
        <line x2="100%" y1="${a}" y2="${a}"/><line x2="100%" y1="${b}" y2="${b}"/>
      </g>`;
  }

  function marker(p, y) {
    const r = p.row;
    const label = escape([r.test, r.date, r.time, r.value + ' ' + r.unit,
      p.low === null ? '' : 'Lower limit ' + r.low,
      p.high === null ? '' : 'Upper limit ' + r.high,
      r.status, r.flag ? 'Reported flag ' + r.flag : '', 'View result'
    ].filter(Boolean).join(', '));
    return `<g data-point="${p.index}" tabindex="0" role="button" aria-label="${label}" transform="translate(0 ${y(p.value)})">
      <title>${label}</title>
      <circle cx="${p.x}%" r="12" class="point-halo" fill="transparent"/>
      <circle cx="${p.x}%" r="5" fill="var(--teal)" stroke="var(--surface)" stroke-width="2"/>
    </g>`;
  }

  function key(left, hasLimits, shared, omitted) {
    return `<g transform="translate(${10 - left} ${bottom + 54})" fill="var(--ink)">
      <path d="M-9 0H9" stroke="var(--teal)" stroke-width="2"/><circle r="4" fill="var(--teal)"/>
      <text x="16" y="4">Result</text>
      ${!hasLimits ? '' : `<g transform="translate(88 0)">
        ${shared ? '<rect x="-8" y="-6" width="16" height="12" fill="var(--teal)" opacity=".09"/><path d="M-8 -6H8M-8 6H8" stroke="var(--muted)" stroke-dasharray="3 2"/>'
          : '<path d="M-6 -6H6M0 -6V6M-6 6H6" stroke="var(--muted)" stroke-width="2"/>'}
        <text x="16" y="4">Reported ${shared ? 'range' : 'limits'}</text></g>`}
      ${omitted ? `<text x="-9" y="29" fill="var(--muted)">${escape(omitted)}</text>` : ''}
    </g>`;
  }

  function plot(rows) {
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
    const bounded = exact.filter(p => p.low !== null || p.high !== null);
    const shared = first !== last && !omitted && p0.low !== null && p0.high !== null &&
      p0.low < p0.high && exact.every(p => p.low === p0.low && p.high === p0.high);
    let path = '', previous = null;
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      p.x = first === last ? 50 : round(100 * (p.day - first) / (last - first));
      // Same-day draws share horizontal position. Avoid suggesting a sequence
      // when more than one draw is recorded or a result cannot be plotted.
      if (p.value === null || p.day === all[i-1]?.day || p.day === all[i+1]?.day) {
        previous = null;
        continue;
      }
      if (previous) path += `M${previous.x} ${y(previous.value)}L${p.x} ${y(p.value)}`;
      previous = p;
    }
    const title = p0.row.test + ' (' + p0.row.unit + ') by date';
    const desc = 'Select a point to view the result. Lines stop at missing, qualified and multiple results on one day. ' + omitted;
    const grid = ticks.map(t => `<line x2="100%" y1="${t.y}" y2="${t.y}" stroke="var(--line)"/>
      <text x="-14" y="${t.y + 4}" text-anchor="end">${t.label}</text>`).join('');
    // Only the line geometry stretches. The stroke keeps its original width.
    const line = path ? `<svg width="100%" height="${bottom}" overflow="visible"
      viewBox="0 0 100 ${bottom}" preserveAspectRatio="none">
      <path d="${path}" fill="none" stroke="var(--teal)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>` : '';
    return frame(title, desc, bottom + (omitted ? 96 : 71), left,
      grid + dates(first, last) +
      (shared ? band(p0, y) : bounded.map(p => limits(p, y)).join('')) +
      line + exact.map(p => marker(p, y)).join('') + key(left, bounded.length, shared, omitted));
  }

  return { plot };
})();
