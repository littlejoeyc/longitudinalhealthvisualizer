// SPDX-License-Identifier: 0BSD
// Local, data-only intake. All returned strings remain untrusted display text.
const Intake = (() => {
  'use strict';

  const limits = {
    patient: 80, date: 10, time: 24, test: 160, value: 32, unit: 48,
    low: 32, high: 32, source: 160, flag: 80, status: 9, note: 2000,
    code: 160, specimen: 160, panel: 160
  };
  const names = Object.keys(limits);
  const template = names.join(',') + '\r\n';
  const identity = ['patient', 'date', 'time', 'source', 'test', 'code', 'specimen', 'panel'];
  const maxRows = 1000000;
  const maxBytes = 256 * 1024 * 1024;
  const own = (obj, name) => Object.prototype.hasOwnProperty.call(obj, name);

  function check(ok, message) {
    if (!ok) throw new Error(message);
  }

  // The caller decodes bytes with a fatal UTF-8 decoder. Check the string limit
  // too, so pasted text and direct calls have the same maximum size.
  function input(text) {
    check(typeof text === 'string' && text.length, 'Choose a non-empty UTF-8 file.');
    let bytes = 0;
    for (const char of text) {
      const n = char.codePointAt(0);
      bytes += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4;
      check(bytes <= maxBytes, 'Imports are limited to 256 MiB.');
    }
    return text.replace(/^\uFEFF/, '');
  }

  function stringField(name, value) {
    check(typeof value === 'string' && value.length <= limits[name],
      'Use text up to ' + limits[name] + ' characters for ' + name + '.');
    const invalid = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ud800-\udfff\ufeff]/u;
    check(!invalid.test(value) && (name === 'note' || !/[\t\r\n\u2028\u2029]/.test(value)),
      'Remove control characters from ' + name + '.');
    return name === 'note' ? value : value.trim();
  }

  function calendar(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const [year, month, date] = day.split('-').map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const last = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return year > 0 && date >= 1 && date <= last[month];
  }

  function clock(time, zonedOnly) {
    if (!zonedOnly && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return true;
    return /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(time)
      && !time.endsWith('-00:00');
  }

  function decimal(name, text) {
    const number = name === 'value' ? text.replace(/^[<>]=?/, '') : text;
    const significant = number.replace(/^[+-]/, '').replace('.', '').replace(/^0+/, '');
    check(/^[+-]?(?:\d+(?:\.\d{1,12})?|\.\d{1,12})$/.test(number)
      && significant.length <= 15 && Math.abs(Number(number)) <= 1e12,
      'Use a plain decimal for ' + name + ' with up to 15 significant digits, 12 decimal places and magnitude at most 10¹².');
  }

  function row(obj) {
    check(obj && typeof obj === 'object' && !Array.isArray(obj)
      && Object.keys(obj).every(name => own(limits, name)), 'Unexpected result field.');
    const out = {};
    for (const name of names) out[name] = stringField(name, own(obj, name) ? obj[name] : '');
    check(out.patient && out.test && out.source, 'Supply one patient alias, test and source per result.');
    check(calendar(out.date), 'Use an actual calendar date in YYYY-MM-DD format.');
    check(!out.time || clock(out.time, false), 'Use HH:MM or a full time with seconds and a time zone.');
    if (!out.status) out.status = 'final';
    check(['final', 'corrected', 'missing'].includes(out.status), 'Status must be final, corrected or missing.');
    if (out.status === 'missing') {
      check(!out.value, 'Leave the value empty for a missing result.');
    } else {
      check(out.value && out.unit, 'Supply a value and unit or mark the result missing.');
      decimal('value', out.value);
    }
    for (const name of ['low', 'high']) {
      if (out[name]) {
        check(out.unit, 'A reference limit requires a unit.');
        decimal(name, out[name]);
      }
    }
    check(!out.low || !out.high || Number(out.low) <= Number(out.high),
      'The lower reference limit exceeds the upper limit.');
    return out;
  }

  // This is a preview, never a mutation. A conflicting batch has no implicit
  // winner, even if one version matches a result already in the current set.
  function stage(previous, rows, ledger = false) {
    const cap = maxRows;
    check(Array.isArray(previous) && Array.isArray(rows), 'Expected lists of results.');
    check(previous.length <= cap && rows.length <= maxRows, 'Use at most 1,000,000 results per set.');
    let patient = '', count = previous.length;
    const current = new Map(), incoming = new Map(), preview = [];
    function read(raw) {
      const result = row(raw);
      if (!patient) patient = result.patient;
      check(result.patient === patient, 'Use exactly one patient alias across all current and imported results.');
      const key = JSON.stringify(identity.map(name => result[name]));
      return { key, result };
    }
    for (const raw of previous) {
      const { key, result } = read(raw);
      check(!current.has(key), 'The current set contains repeated result identities.');
      current.set(key, { result, index: current.size });
    }
    const same = (a, b) => names.every(name => a[name] === b[name]);
    for (const raw of rows) {
      const { key, result } = read(raw);
      const found = current.get(key);
      let kind;
      if (incoming.has(key)) {
        check(same(result, incoming.get(key)),
          'Conflicting results in this file. Verify collection times or specimen labels for separate draws, or import just the intended version.');
        kind = 'duplicate';
      } else if (found) {
        kind = same(found.result, result) ? 'duplicate' : 'conflict';
      } else {
        check(++count <= cap, 'The current set would exceed 1,000,000 results.');
        kind = 'new';
      }
      incoming.set(key, result);
      preview.push({ row: result, kind, index: found ? found.index : -1 });
    }
    return preview;
  }

  // A hint can only request review. It cannot change identity, replace a
  // result or decide which version is newer. Use the checked rows supplied
  // to stage (including source-backed rows) and the original staged objects.
  function analyze(data, entries) {
    const alerts = new Map(), snapshots = new Map(), prior = new Map(), measurements = new Map();
    // Ignore decimal spelling only for a hint. Preserve comparator and
    // unit case. Missing measurements are never zero.
    function reading(r) {
      if (!r.value) return null;
      const number = r.value.replace(/^[<>]=?/, '');
      return [r.unit, r.value.slice(0, r.value.length - number.length), Number(number)];
    }
    const key = (r, fields) => JSON.stringify(fields.map(name => r[name]));
    const measured = r => JSON.stringify([...identity.map(name => r[name]), reading(r)]);
    if (entries.every(e => e.kind === 'duplicate')) return alerts;
    data.history.forEach((original, index) => {
      const r = row(original), ref = { from:'history', index, row:original };
      snapshots.set(key(r, names), ref);
      prior.set(key(r, identity), ref);
      measurements.set(measured(r), ref);
    });
    entries.forEach(e => {
      if (e.kind === 'duplicate') return;
      const replay = snapshots.get(key(e.row, names));
      if (replay) {
        alerts.set(e, { ...replay, kind:'replay', reason:'All result fields match a previously replaced version.' });
      } else if (e.kind === 'conflict') {
        const current = data.rows[e.index], old = measurements.get(measured(e.row));
        if (current.status === 'corrected' && e.row.status !== 'corrected') {
          alerts.set(e, { from:'current', index:e.index, row:current, kind:'reverse',
            reason:'The saved result is marked corrected. This entry could undo the correction.' });
        } else if (old && measured(e.row) !== measured(row(current))) {
          alerts.set(e, { ...old, kind:'reverse',
            reason:'The value or missing status matches an earlier version in History. Check the latest report.' });
        }
      } else {
        const old = prior.get(key(e.row, identity));
        if (old) alerts.set(e, { ...old, kind:'possible', reason:'These collection details match a replaced result.' });
      }
    });
    if (!entries.some(e => e.kind === 'new')) return alerts;

    // Index one example per clue, in order of preference. A busy day with
    // thousands of similar entries must not materialize all matching pairs.
    const clues = new Map(), daily = [];
    const incoming = ref => ref?.from === 'batch' && entries[ref.index].kind === 'new';
    const fold = s => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
    function suggest(entry, ref, reason) {
      if (entry.kind === 'new' && !alerts.has(entry))
        alerts.set(entry, { ...ref, kind:'possible', reason });
    }
    function index(ref) {
      const r = row(ref.row), { patient, date, time, code, specimen, unit, value } = r;
      const source = fold(r.source), test = fold(r.test), series = [patient, source, test];
      const entry = ref.from === 'batch' && entries[ref.index];
      // The slot distinguishes complementary evidence such as time present
      // versus absent, or neighboring (never arbitrary) dates and minutes.
      function clue(fields, reason, slot = 0, seek = [slot], checkRun = false) {
        const prefix = JSON.stringify(fields) + ':';
        if (entry?.kind === 'new') {
          for (const other of seek) {
            const match = clues.get(prefix + other);
            if (!match) continue;
            const compare = () => {
              suggest(entry, match, reason);
              if (match.from === 'batch') suggest(entries[match.index], ref, reason);
            };
            // Repeated readings in a daily log are common. Suppress only
            // this weak hint within a run of three or more incoming days.
            if (checkRun && incoming(match)) {
              const start = Math.min(slot, other);
              daily.push(() => {
                if (!incoming(clues.get(prefix + (start - 1))) && !incoming(clues.get(prefix + (start + 2)))) compare();
              });
            } else compare();
          }
        }
        if (!clues.has(prefix + slot)) clues.set(prefix + slot, ref);
      }

      clue(['draw', ...series, date, time], 'Check the test, source and optional collection fields for the same draw.');
      if (code) clue(['code', patient, source, code, date, time], 'The code, source and collection details match.');
      clue(['untimed', ...series, date], 'The same test and source appear on this date with a collection time missing from one entry.',
        !!time, [!time]);
      const measure = reading(r);
      if (value) clue(['source', patient, test, date, time, measure],
        'The test, date and measurement match. Check the source labels.');

      function adjacent(fields, slot, reason) {
        if (!value) return;
        const neighbors = [slot - 1, slot + 1];
        clue(['reading', ...fields, measure], reason, slot, neighbors, fields[0] === 'date');
        const corrected = r.status === 'corrected';
        clue(['amendment', ...fields, unit], reason, slot + '/' + corrected,
          neighbors.map(n => n + '/' + !corrected));
      }
      adjacent(['date', ...series, code, specimen, time], Date.parse(date) / 86400000,
        'The collection dates are one day apart. Check the date against the original report.');
      if (!time) return;
      const zoned = time.length > 5;
      clue(['precision', ...series, date, time.slice(0,5)], 'One collection time has more detail. Check the original time and zone.',
        zoned, [!zoned]);
      // Compare zoned timestamps as instants without losing fractional
      // seconds to Date.parse. Never assign a local clock the browser zone.
      const fraction = (time.match(/\.\d+/)?.[0] || '').replace(/0+$/, '').replace(/^\.$/, '');
      const clock = zoned ? time.replace(/\.\d+/, '') : time + ':00Z';
      const seconds = Date.parse(date + 'T' + clock) / 1000;
      if (zoned) clue(['instant', ...series, seconds, fraction], 'Both zoned collection times describe the same instant.');
      adjacent(['minute', ...series, code, specimen, zoned, fraction, (seconds % 60 + 60) % 60], Math.floor(seconds / 60),
        'The collection times are one minute apart. Check whether these were separate draws.');
    }
    data.rows.forEach((row, i) => index({ from:'current', index:i, row }));
    data.history.forEach((row, i) => index({ from:'history', index:i, row }));
    // A changed measurement in a conflict may itself resemble a new row.
    // Flag both sides of a new pair so file order never chooses a winner.
    for (const kind of ['conflict','new']) entries.forEach((e, i) => {
      if (e.kind === kind) index({ from:'batch', index:i, row:e.row });
    });
    for (const compare of daily) compare();
    return alerts;
  }

  function checkedBatch(rows) {
    check(rows.length, 'No results were found.');
    stage([], rows);
    return rows;
  }

  // Parse complete logical records, including newlines and doubled quotes
  // inside quoted fields. No spreadsheet expressions are interpreted.
  function csv(raw) {
    const state = {rows:[]};
    csvBatch(input(raw),state);
    return checkedBatch(state.rows);
  }

  // A quoted newline is data. Split only outside quotes, even when doubled
  // quotes, UTF-8 or CRLF straddle file chunks. No partial batch can escape.
  async function csvFile(file) {
    check(file.size > 0 && file.size <= maxBytes, 'Choose a non-empty CSV up to 256 MiB.');
    const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
    if (!file.stream) return csv(decoder.decode(await file.arrayBuffer()));
    const reader = file.stream().getReader();
    const state = {rows:[]};
    let pending = '', quoted = false, bytes = 0, first = true;
    try {
      while (true) {
        const {value,done} = await reader.read();
        if (done) break;
        bytes += value.length;
        check(bytes <= maxBytes, 'Imports are limited to 256 MiB.');
        let chunk = decoder.decode(value,{stream:true});
        if (first && chunk.length) {
          chunk = chunk.replace(/^\uFEFF/,'');
          first = false;
        }
        // A trailing CR waits for the next character to resolve CRLF.
        let cut = pending.endsWith('\r') && !quoted && chunk && chunk[0] !== '\n' ? pending.length : 0;
        for (let i = 0; i < chunk.length; i++) {
          const ch = chunk[i];
          if (ch === '"') quoted = !quoted;
          if (!quoted && (ch === '\n' || (ch === '\r' && i+1 < chunk.length && chunk[i+1] !== '\n')))
            cut = pending.length + i + 1;
        }
        pending += chunk;
        if (cut) {
          csvBatch(pending.slice(0,cut),state);
          pending = pending.slice(cut);
        }
        check(pending.length <= 65536, 'A CSV record exceeds the supported field lengths.');
      }
      check(bytes === file.size, 'The file changed while reading it.');
      csvBatch(pending + decoder.decode(),state);
      return checkedBatch(state.rows);
    } finally {
      try { await reader.cancel(); } catch {}
      reader.releaseLock();
    }
  }

  function csvBatch(text,state) {
    let pos = 0, headers = state.headers;
    const rows = state.rows;
    while (pos < text.length) {
      const fields = [];
      const label = 'CSV record ' + (headers ? rows.length + 2 : 1) + '. ';
      while (true) {
        check(fields.length < names.length, label + 'Too many columns.');
        const start = pos;
        let field = '';
        if (text[pos] === '"') {
          ++pos;
          while (true) {
            const end = text.indexOf('"', pos);
            check(end >= 0, label + 'Unclosed quoted field.');
            field += text.slice(pos, end);
            check(field.length <= limits.note, label + 'Field too long.');
            pos = end + 1;
            if (text[pos] !== '"') break;
            field += '"';
            ++pos;
          }
        } else {
          while (pos < text.length && !',\r\n'.includes(text[pos])) {
            check(text[pos] !== '"', label + 'Unexpected quote.');
            ++pos;
          }
          field = text.slice(start, pos);
        }
        fields.push(field);
        if (text[pos] !== ',') break;
        ++pos;
      }
      if (pos < text.length) {
        check(text[pos] === '\r' || text[pos] === '\n', label + 'Unexpected text after closing quote.');
        if (text[pos++] === '\r' && text[pos] === '\n') ++pos;
      }
      if (!headers) {
        check(fields.every(name => own(limits, name)) && new Set(fields).size === fields.length,
          'Use the exact template column names, each at most once.');
        check(['patient', 'date', 'test', 'value', 'source'].every(name => fields.includes(name)),
          'Include patient, date, test, value and source columns.');
        headers = fields;
      } else {
        check(fields.length === headers.length, label + 'Column count differs from the header.');
        check(rows.length < maxRows, 'Use at most 1,000,000 results per import.');
        const rawRow = {};
        headers.forEach((name, i) => { rawRow[name] = fields[i]; });
        try {
          rows.push(row(rawRow));
        } catch (error) {
          throw new Error(label + error.message);
        }
      }
    }
    state.headers = headers;
  }

  // This reader accepts the JSON subset used below. Ordinary JSON.parse on
  // an entire document would discard duplicate keys and decimal precision.
  // Delegate quoted string escapes to JSON.parse and bound nested structures.
  class DecimalToken {
    constructor(text) { this.text = text; }
  }

  function readResource(text) {
    const invalid = 'Invalid or unsupported FHIR JSON.';
    let pos = 0, nodes = 0;
    const numeric = /-?(?:0|[1-9]\d*)(?:\.\d+)?/y;
    function space() {
      while (pos < text.length && ' \t\r\n'.includes(text[pos])) ++pos;
    }
    function quoted() {
      const start = pos;
      check(text[pos++] === '"', invalid);
      while (pos < text.length && text[pos] !== '"') {
        if (text[pos] === '\\') ++pos;
        ++pos;
      }
      check(text[pos++] === '"', invalid);
      try {
        return JSON.parse(text.slice(start, pos));
      } catch {
        throw new Error(invalid);
      }
    }
    function next(depth) {
      check(depth <= 12 && ++nodes <= 300000, 'FHIR file exceeds the supported complexity.');
      space();
      if (text[pos] === '"') return quoted();
      if (text[pos] === '[' || text[pos] === '{') {
        const array = text[pos++] === '[';
        const container = array ? [] : Object.create(null);
        const close = array ? ']' : '}';
        space();
        check(text[pos] !== close, 'This FHIR export contains an empty array or object. Keep the original and request a fresh export.');
        let count = 0;
        while (true) {
          check(++count <= (array ? maxRows : 20), 'Too many FHIR entries or fields.');
          if (array) {
            container.push(next(depth + 1));
          } else {
            const key = quoted();
            check(!own(container, key), 'Repeated JSON property. Check the original data.');
            space();
            check(text[pos++] === ':', invalid);
            container[key] = next(depth + 1);
          }
          space();
          if (text[pos] === close) {
            ++pos;
            return container;
          }
          check(text[pos++] === ',', invalid);
          space();
        }
      }
      numeric.lastIndex = pos;
      const token = numeric.exec(text);
      check(token && token[0].length <= limits.value, invalid);
      pos = numeric.lastIndex;
      return new DecimalToken(token[0]);
    }
    const result = next(0);
    space();
    check(pos === text.length, invalid);
    return result;
  }

  function fields(obj, allowed) {
    check(obj && typeof obj === 'object' && !Array.isArray(obj) && !(obj instanceof DecimalToken)
      && Object.keys(obj).every(name => allowed.includes(name)), 'Unsupported FHIR fields or structure.');
    return obj;
  }

  function one(list, allowed) {
    check(Array.isArray(list) && list.length === 1, 'Expected a single FHIR item.');
    return fields(list[0], allowed);
  }

  function required(text, name) {
    const clean = stringField(name, text);
    check(clean.trim() && clean === text, 'Supply a nonblank FHIR ' + name + ' field.');
    return clean;
  }

  function identifier(obj) {
    if (own(obj, 'id')) {
      check(typeof obj.id === 'string' && /^(?!\.{1,2}$)[A-Za-z0-9.-]{1,64}$/.test(obj.id), 'Invalid FHIR resource id.');
    }
  }

  // Compare plain identifiers only. Never resolve a reference or follow a URL.
  function systemURI(value) {
    if (/^urn:[a-z0-9][a-z0-9-]{0,30}[a-z0-9]:[\w.:+~-]+$/i.test(value)) return true;
    if (!/^https?:\/\//.test(value)) return false;
    const [host, ...path] = value.slice(value.indexOf('//') + 2).split('/');
    return host.length <= 253
      && host.split('.').every(label => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))
      && path.every(part => /^(?!\.{1,2}$)[\w.~-]+$/.test(part));
  }

  function concept(obj, name) {
    fields(obj, ['text', 'coding']);
    let label = own(obj, 'text') ? required(obj.text, name) : '';
    let code = '';
    if (own(obj, 'coding')) {
      const item = one(obj.coding, ['system', 'code', 'display']);
      const system = required(item.system, 'code'), token = required(item.code, 'code');
      check(systemURI(system) && !/\||  /.test(token),
        'Use one FHIR coding with a system URI and code.');
      code = stringField('code', system + '|' + token);
      if (own(item, 'display')) {
        const display = required(item.display, name);
        check(!label || label === display, 'FHIR display and text differ. Confirm the intended label.');
        label = display;
      }
    }
    return { label, code };
  }

  function quantity(obj, range) {
    fields(obj, range ? ['value', 'unit', 'system', 'code'] : ['value', 'unit', 'system', 'code', 'comparator']);
    check(obj.value instanceof DecimalToken, 'Use a JSON number for a FHIR quantity.');
    const unit = required(obj.unit, 'unit');
    if (own(obj, 'system') || own(obj, 'code')) {
      check(obj.system === 'http://unitsofmeasure.org' && obj.code === unit,
        'Only matching UCUM codes and unit labels are supported.');
    }
    const qualifier = own(obj, 'comparator') ? obj.comparator : '';
    check(!own(obj, 'comparator') || ['<', '<=', '>', '>='].includes(qualifier), 'Unsupported quantity comparator.');
    return { value: qualifier + obj.value.text, unit };
  }

  function observation(obj) {
    fields(obj, ['resourceType', 'id', 'status', 'subject', 'effectiveDateTime', 'code', 'performer',
      'valueQuantity', 'dataAbsentReason', 'referenceRange', 'specimen', 'note', 'interpretation']);
    check(obj.resourceType === 'Observation', 'Only FHIR Observations are supported.');
    identifier(obj);
    check(['final', 'corrected'].includes(obj.status), 'Use final or corrected FHIR Observations.');
    const patient = required(fields(obj.subject, ['reference']).reference, 'patient');
    check(/^Patient\/(?!\.{1,2}$)[A-Za-z0-9.-]{1,64}$/.test(patient),
      'Use a relative Patient reference in each Observation.');
    check(typeof obj.effectiveDateTime === 'string' && obj.effectiveDateTime.length <= 35,
      'A complete FHIR collection day or zoned date-time is required.');
    const parts = obj.effectiveDateTime.split('T');
    check(calendar(parts[0]) && (parts.length === 1 || (parts.length === 2 && clock(parts[1], true))),
      'Use a complete FHIR date or a date and time with seconds and a time zone.');
    const test = concept(obj.code, 'test');
    check(test.label, 'Include a FHIR test name as text or coding display.');
    const result = {
      patient, date: parts[0], time: parts[1] || '', test: test.label, code: test.code,
      status: obj.status, source: 'FHIR import', note: ''
    };
    if (own(obj, 'performer')) result.source = required(one(obj.performer, ['display']).display, 'source');
    if (own(obj, 'specimen')) result.specimen = required(fields(obj.specimen, ['display']).display, 'specimen');
    if (own(obj, 'note')) result.note = required(one(obj.note, ['text']).text, 'note');
    check(own(obj, 'valueQuantity') !== own(obj, 'dataAbsentReason'),
      'Supply exactly one FHIR quantity or absent reason.');
    if (own(obj, 'dataAbsentReason')) {
      check(result.status === 'final' && !own(obj, 'referenceRange') && !own(obj, 'interpretation'),
        'Missing FHIR results must be final without ranges or interpretations.');
      const reason = concept(obj.dataAbsentReason, 'note');
      const detail = [reason.label, reason.code].filter(Boolean).join(' ');
      result.status = 'missing';
      result.note = 'Data absent. ' + detail + (result.note ? '\n' + result.note : '');
    } else {
      Object.assign(result, quantity(obj.valueQuantity, false));
      if (own(obj, 'interpretation')) result.flag = required(one(obj.interpretation, ['text']).text, 'flag');
      if (own(obj, 'referenceRange')) {
        const reference = one(obj.referenceRange, ['low', 'high']);
        for (const key of ['low', 'high']) {
          if (!own(reference, key)) continue;
          const limit = quantity(reference[key], true);
          check(limit.unit === result.unit, 'Use the same unit for all FHIR quantities in a result.');
          result[key] = limit.value;
        }
      }
    }
    return row(result);
  }

  function fhir(raw) {
    const resource = readResource(input(raw));
    if (resource.resourceType !== 'Bundle') return [observation(resource)];
    fields(resource, ['resourceType', 'id', 'type', 'entry']);
    identifier(resource);
    check(resource.type === 'collection' && Array.isArray(resource.entry),
      'Only a FHIR collection Bundle with Observation entries is supported.');
    const seen = new Set();
    let base = '';
    const rows = checkedBatch(resource.entry.map((entry, i) => {
      try {
        fields(entry, ['resource', 'fullUrl']);
        const url = entry.fullUrl;
        check(typeof url === 'string' && url.length <= 512 && url.startsWith('https://')
          && systemURI(url) && !url.includes('/_history/'), 'Use an HTTPS Observation fullUrl.');
        const match = /^(.*)\/Observation\/([A-Za-z0-9.-]{1,64})$/.exec(url);
        check(match && (!base || base === match[1]), 'Use one common REST base for Observation URLs.');
        base = match[1];
        check(!seen.has(url), 'Repeated Observation URL in collection.');
        seen.add(url);
        const out = observation(entry.resource);
        check(!own(entry.resource, 'id') || entry.resource.id === match[2],
          'Observation id differs from its URL.');
        return out;
      } catch (error) {
        throw new Error('FHIR entry ' + (i + 1) + '. ' + error.message);
      }
    }));
    check(stage([], rows).every(item => item.kind === 'new'),
      'Different Observation URLs share one result identity. Check each draw in the original report.');
    return rows;
  }

  function patient(value) {
    const alias = stringField('patient', value);
    check(alias, 'Enter one record alias.');
    return alias;
  }

  return Object.freeze({ csv, csvFile, fhir, row, stage, analyze, patient, calendar, template });
})();
