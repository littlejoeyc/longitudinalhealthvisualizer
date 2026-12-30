// SPDX-License-Identifier: 0BSD
// Derived measurements only. Call with the *current* reviewed rows, never history.
const Metrics = (() => {
  'use strict';
  const version = 'daily-2', spans = [30, 90, 180, 365];
  const dayMs = 86400000;
  const weekdays = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  function calendar(row) {
    const {date, time = ''} = row;
    const stamp = Date.parse(date + 'T00:00:00Z');
    if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0,10) !== date) return null;
    const [year, month, day] = date.split('-').map(Number);
    const weekday = new Date(stamp).getUTCDay();
    // ISO week-year is the year containing this week's Thursday.
    const thursday = stamp + (4 - (weekday || 7)) * dayMs;
    const weekYear = new Date(thursday).getUTCFullYear();
    const jan1 = Date.parse(String(weekYear).padStart(4, '0') + '-01-01T00:00:00Z');
    const week = Math.floor((thursday - jan1) / (7 * dayMs)) + 1;
    const zone = time.match(/(Z|[+-]\d\d:\d\d)$/);
    const fraction = time.match(/\.\d+/)?.[0] || '';
    const precision = !time ? 'date' : !zone ? 'minute' : fraction ? 'fraction' : 'second';
    // Keep reported dates for all day arithmetic. Only convert a known offset.
    const utc = zone ? new Date(date + 'T' + time.replace(fraction, '')).toISOString()
      .replace('.000Z', fraction + 'Z') : null;
    return {year, quarter:Math.ceil(month / 3), month, day, weekYear, week,
      weekday:weekdays[weekday], precision, utc, offset:zone?.[0] || null, ordinal:stamp / dayMs};
  }

  // Exact arithmetic in units of 1 / (4 * 10^12) retains two successive
  // even-count medians and the complete 12-place input decimal precision.
  const scale = 4e12;
  function fixed(s) {
    if (typeof s !== 'string' || !/^[+-]?(?:\d{1,32}(?:\.\d{1,12})?|\.\d{1,12})$/.test(s)) return null;
    const [whole, fraction = ''] = s.replace(/^[+-]/, '').split('.');
    return BigInt(whole + fraction.padEnd(12, '0')) * (s.startsWith('-') ? -4n : 4n);
  }
  const display = n => n == null ? null : Number(n) / scale;
  const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  const median = a => a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2n : null;

  function interval(row, x, lo = fixed(row.low), hi = fixed(row.high)) {
    const valid = lo !== null && hi !== null && hi >= lo;
    const width = valid ? hi - lo : null;
    const below = x !== null && lo !== null && x < lo;
    const above = x !== null && hi !== null && x > hi;
    const side = below ? 'below' : above ? 'above' : valid && x !== null ? 'within' : null;
    return {midpoint:valid ? display((hi + lo) / 2n) : null, width:display(width), side,
      position:width && x !== null ? Number(2n * x - lo - hi) / Number(width) : null,
      distance:below ? display(lo - x) : above ? display(x - hi) : side ? 0 : null};
  }

  function lower(a, x, upper = false) {
    let lo = 0, hi = a.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (a[mid] < x || (upper && a[mid] === x)) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  // Merge the two sorted halves by distance to the median. No input row copies.
  function deviation(a, m) {
    const n = a.length;
    let i = lower(a,m) - 1, j = i + 1, prev, next;
    for (let k = 0; k <= (n >> 1); ++k) {
      prev = next;
      if (i >= 0 && (j >= n || m - a[i] <= a[j] - m)) next = m - a[i--];
      else next = a[j++] - m;
    }
    return n % 2 ? next : (prev + next) / 2n;
  }

  function summary(a, sum, squares, excluded) {
    const n = a.length, count = BigInt(n);
    return {n, excluded, min:display(a[0]), max:display(a[n-1]), median:display(median(a)),
      mean:n ? display(sum) / n : null,
      sd:n >= 2 ? Math.sqrt(Number(count * squares - sum * sum) / (n * (n-1))) / scale : null};
  }
  function daySummary(day) {
    const values = day.exact.map(p => p.x).sort(compare);
    day.median = median(values);
    day.excluded = day.items.length - values.length;
    day.daily = summary(values, values.reduce((s,x)=>s+x, 0n),
      values.reduce((s,x)=>s+x*x, 0n), day.excluded);
    day.daily.rows = day.exact.map(p => p.row);
    day.daily.ids = day.exact.map(p => p.meta.id).filter(Boolean);
    day.latest = null;
    const clocks = new Set(day.exact.map(p => p.clock));
    if (day.exact.length === 1) day.latest = day.exact[0];
    if (clocks.size === 1 && !clocks.has('date')) {
      day.exact.sort((a,b)=>compare(a.time,b.time));
      if (day.exact.at(-1).time !== day.exact.at(-2)?.time) day.latest = day.exact.at(-1);
    }
    day.ordered = clocks.size === 1 && !clocks.has('date');
    day.maxTime = day.exact.filter(p => p.clock === 'utc').reduce(
      (max,p) => max === null || p.time > max ? p.time : max, null);
  }

  // Each window moves forward once per reported date. Include day D-N,
  // exclude D itself, and give every eligible earlier date one vote.
  function rolling(span) {
    const sorted = [], days = [];
    let sum = 0n, squares = 0n, time = 0n, timesq = 0n, product = 0n;
    let excluded = 0, start = 0;
    function adjust(day, sign) {
      excluded += Number(sign) * day.excluded;
      const y = day.median;
      if (y === null) return;
      const i = lower(sorted,y), t = BigInt(day.ordinal);
      if (sign > 0n) sorted.splice(i,0,y);
      else sorted.splice(i,1);
      sum += sign*y;
      squares += sign*y*y;
      time += sign*t;
      timesq += sign*t*t;
      product += sign*t*y;
    }
    return day => {
      while (start < days.length && days[start].ordinal < day.ordinal - span) adjust(days[start++], -1n);
      const count = BigInt(sorted.length), center = median(sorted);
      const mad = count ? deviation(sorted,center) : null;
      const stats = summary(sorted,sum,squares,excluded);
      const slope = count >= 2n ? display(count*product - time*sum) / Number(count*timesq - time*time) : null;
      let first = start, last = days.length - 1;
      while (first <= last && days[first].median === null) first++;
      while (last >= first && days[last].median === null) last--;
      for (const p of day.items) {
        const x = p.x, ok = x !== null && count > 0n;
        p.result.windows[span] = {...stats, slope, mad:display(mad),
          first:count ? days[first].date : null, last:count ? days[last].date : null,
          z:ok && stats.sd ? display(count*x - sum) / stats.n / stats.sd : null,
          robustZ:ok && mad ? 0.6744897501960817 * Number(x - center) / Number(mad) : null,
          percentile:ok ? 50 * (lower(sorted,x) + lower(sorted,x,true)) / stats.n : null};
      }
      days.push(day);
      adjust(day,1n);
    };
  }

  function change(x, before, days) {
    const delta = display(x - before);
    return {value:display(before), days, delta,
      percent:before ? 100 * Number(x - before) / Number(before) : null,
      velocity:days ? delta / days : null};
  }
  // Keep one index per series. Reuse the exact eligibility and gap decisions from compute.
  const cohorts = new WeakMap();
  function inputs(result, span) {
    if (!spans.includes(span) || !cohorts.has(result)) return [];
    const end=result.calendar.ordinal;
    return cohorts.get(result).filter(m=>m.calendar.ordinal >= end-span && m.calendar.ordinal < end)
      .sort((a,b)=>b.calendar.ordinal-a.calendar.ordinal || (a.row.time||'').localeCompare(b.row.time||''));
  }
  function compareDays(groups) {
    const members = [];
    const days = Array.from(groups.values()).sort((a,b)=>a.ordinal - b.ordinal);
    const windows = spans.map(rolling);
    // Keep the last recorded day separate from the latest observed instant.
    // Offsets can invert adjacent dates. A tie has no unique predecessor.
    let prior = null, latest = null, latestUTC = null;
    for (const [index,day] of days.entries()) {
      daySummary(day);
      for (const update of windows) update(day);
      for (const p of day.items) {
        p.result.daily = day.daily;
        members.push(p.result);
        cohorts.set(p.result, members);
      }
      for (const [i,p] of day.exact.entries()) {
        const out = p.result;
        // A large offset change can place yesterday's local reading in the future.
        // Be conservative if recorded dates conflict with the instant sequence.
        if (p.clock === 'utc' && days.slice(Math.max(0,index-2),index)
          .some(d=>d.maxTime !== null && d.maxTime >= p.time)) {
          cohorts.delete(out);
          out.reason = 'Reported dates and time offsets disagree. Earlier comparisons withheld.';
          for (const span of spans) out.windows[span] = emptyWindow();
          continue;
        }
        if (prior) {
          out.previous = {date:prior.date, rows:prior.daily.rows, ids:prior.daily.ids,
            ...change(p.x, prior.median, day.ordinal-prior.ordinal)};
        }
        if (day.exact.length > 1 && (!day.ordered || day.exact[i-1]?.time === p.time
          || day.exact[i+1]?.time === p.time)) continue;
        let last = i ? day.exact[i-1] : latest;
        // Even the previous row on this date may precede yesterday's final instant.
        if (i && p.clock === 'utc' && latestUTC !== null && latestUTC >= last.time) {
          if (latestUTC === last.time) continue;
          last = latest;
        } else if (i > 1 && day.exact[i-2].time === last.time) continue;
        if (!last) continue;
        const hours = last.clock === 'utc' && p.clock === 'utc' ? Number(p.time - last.time) / 3.6e12 : null;
        out.previousReading = {date:last.row.date, row:last.row, id:last.meta.id || null,
          elapsedHours:hours, ...change(p.x, last.x, day.ordinal-last.result.calendar.ordinal)};
      }
      if (day.median === null) continue;
      prior = day;
      if (!day.exact.every(p=>p.clock === 'utc')) {
        latest = day.latest;
        latestUTC = null;
      } else if (latestUTC === null || day.maxTime > latestUTC) {
        latest = day.latest;
        latestUTC = day.maxTime;
      } else if (day.maxTime === latestUTC) {
        latest = null;
      }
    }
  }
  function emptyWindow() {
    return {...summary([],0n,0n,0), slope:null, mad:null, first:null, last:null,
      z:null, robustZ:null, percentile:null};
  }
  function clockOf(row, date) {
    if (!row.time) return {clock:'date', time:null};
    if (!date.utc) return {clock:'local', time:row.time};
    const base = date.utc.slice(0, date.utc.indexOf('T') + 9);
    const fraction = date.utc.match(/\.(\d+)/)?.[1] || '';
    return {clock:'utc', time:BigInt(Date.parse(base+'Z')) * 1000000n + BigInt(fraction.padEnd(9,'0'))};
  }
  function eligibleValue(row,meta,date) {
    let x = fixed(row.value);
    const reason = meta.qualitative ? 'Qualitative result' : row.status === 'missing' ? 'Missing result'
      : !['final','corrected'].includes(row.status) ? 'Unverified result'
      : !date ? 'Missing recorded date' : !row.unit ? 'No unit'
      : x === null ? 'Qualified or nonnumeric result'
      : meta.unitCode && meta.unitCode !== row.unit ? 'Unit and unit code differ'
      : Dimensions.coding(row,meta).issue || (!row.source || /^FHIR import$/i.test(row.source) ? 'Unknown source' : '');
    if (reason) x = null;
    return {x,reason};
  }

  // A position chart only needs each visible reading's own reference.
  // Avoid building rolling windows for every other series in the record.
  const references = Object.freeze({
    get(row) {
      const {x} = eligibleValue(row,row._meta || {},calendar(row));
      return {reference:interval(row,x)};
    }
  });

  // Evaluate the limits carried by this very draw. A one-sided limit can
  // establish an exception, but cannot establish a two-sided in-range result.
  function rangeStatus(row) {
    const meta = row._meta || {};
    const {x,reason} = eligibleValue(row,meta,Intake.calendar(row.date));
    const skip = reason => ({side:null,reason});
    if (reason) return skip(reason);
    if (meta.representation === 'Integer') return skip('No reported unit');
    const lo = fixed(row.low), hi = fixed(row.high);
    if ((row.low && lo === null) || (row.high && hi === null) || (lo !== null && hi !== null && hi < lo))
      return skip('Check reported limits');
    if (lo === null && hi === null) return skip('No reported limits');
    const side = interval(row,x,lo,hi).side;
    return side ? {side,reason:''} : skip('Only one limit reported and no crossing shown');
  }

  // Call with one group from the current results, never ledger history,
  // withdrawals or unresolved versions. Keep every draw on tied dates.
  function rangeReview(group) {
    const rows = group.filter(r => ['final','corrected','missing'].includes(r.status) &&
      (!r._meta?.sourceStatus || ['final','corrected','amended'].includes(r._meta.sourceStatus)));
    if (!rows.length || !Dimensions.compatible(rows)) return null;
    const measured = new Set(), outside = new Set(), skipped = [];
    const latest = [];
    for (const row of rows) {
      if (latest.length && row.date > latest[0].date) latest.length = 0;
      if (!latest.length || row.date === latest[0].date) latest.push(row);
      const {side} = rangeStatus(row);
      if (!side) { skipped.push(row); continue; }
      measured.add(row.date);
      if (side !== 'within') outside.add(row.date);
    }
    const dates = [...outside].sort();
    return {rows, latest, skipped, dates, assessable:measured.size, qualifies:dates.length >= 2};
  }

  function compute(rows, metaFor = r => r._meta) {
    const series = new Map(), output = new Map();
    const metadata = new Map(rows.map(row => [row, metaFor(row) || {}]));
    const gaps = Dimensions.gaps(rows, r=>metadata.get(r));
    for (const row of rows) {
      const meta = metadata.get(row), date = calendar(row);
      const {x,reason} = eligibleValue(row,meta,date);
      const result = {version, row, eligible:x !== null, reason, calendar:date,
        reference:interval(row,x), windows:{}, previous:null, previousReading:null, daily:null};
      output.set(row,result);
      if (!date) {
        for (const span of spans) result.windows[span] = emptyWindow();
        continue;
      }
      const key = JSON.stringify([row.patient, gaps.links.get(row) || Dimensions.key(row,meta)]);
      if (!series.has(key)) series.set(key,new Map());
      const days = series.get(key);
      if (!days.has(row.date)) days.set(row.date,{date:row.date,ordinal:date.ordinal,items:[],exact:[]});
      const day = days.get(row.date), p = {row, x, result, meta, ...clockOf(row,date)};
      day.items.push(p);
      if (x !== null) day.exact.push(p);
    }
    for (const grouped of series.values()) compareDays(grouped);
    return output;
  }
  return Object.freeze({compute, references, inputs, calendar, rangeStatus, rangeReview, version, spans:Object.freeze(spans)});
})();
