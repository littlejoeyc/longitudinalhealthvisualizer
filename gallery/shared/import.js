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
  const maxRows = 5000;
  const maxBytes = 4 * 1024 * 1024;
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
      check(bytes <= maxBytes, 'Imports are limited to 4 MiB.');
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
  function stage(previous, rows) {
    check(Array.isArray(previous) && Array.isArray(rows), 'Expected lists of results.');
    check(previous.length <= maxRows && rows.length <= maxRows, 'Use at most 5,000 results per set.');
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
        check(++count <= maxRows, 'The current set would exceed 5,000 results.');
        kind = 'new';
      }
      incoming.set(key, result);
      preview.push({ row: result, kind, index: found ? found.index : -1 });
    }
    return preview;
  }

  function checkedBatch(rows) {
    check(rows.length, 'No results were found.');
    stage([], rows);
    return rows;
  }

  // Parse complete logical records, including newlines and doubled quotes
  // inside quoted fields. No spreadsheet expressions are interpreted.
  function csv(raw) {
    const text = input(raw);
    let pos = 0, headers;
    const rows = [];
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
        check(rows.length < maxRows, 'Use at most 5,000 results per import.');
        const rawRow = {};
        headers.forEach((name, i) => { rawRow[name] = fields[i]; });
        try {
          rows.push(row(rawRow));
        } catch (error) {
          throw new Error(label + error.message);
        }
      }
    }
    return checkedBatch(rows);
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
        check(text[pos] !== close, 'Remove empty FHIR arrays or objects.');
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

  return Object.freeze({ csv, fhir, row, stage, patient, calendar, template });
})();
