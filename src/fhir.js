// SPDX-License-Identifier: 0BSD
// Offline FHIR R4 subset. Keep extraction, warnings and stable source IDs in
// sync with scripts/fhir.py. The caller still validates and reviews the package.
const Fhir = (() => {
  'use strict';

  const CLINICAL = new Set(['Observation','Encounter','DiagnosticReport','MedicationRequest',
    'MedicationAdministration','MedicationStatement','DocumentReference','Condition','Specimen','EpisodeOfCare']);
  const REST = /^(https:\/\/[a-zA-Z0-9.-]+(?::[0-9]{1,5})?(?:\/[a-zA-Z0-9_.~-]+)*)\/([A-Z][A-Za-z0-9]+\/[A-Za-z0-9.-]{1,64})$/;
  const UUID = /^urn:uuid:[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/;
  const DATE = /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00)))?$/;
  const own = (obj, name) => Object.prototype.hasOwnProperty.call(obj, name);
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof DecimalToken);
  const isEmpty = obj => object(obj) && !Object.keys(obj).length;
  const badField = 'Unexpected FHIR field or structure. Check the original locally.';
  const badQuantity = 'Review a nonnumeric or high-precision quantity in the original report.';
  const badIssuer = 'Use the exact HTTPS FHIR server base without credentials, query, fragment or trailing slash.';

  class ConversionError extends Error {}
  function check(ok, message = badField) {
    if (!ok) throw new ConversionError(message);
  }

  // JSON.parse alone loses duplicate keys, large integers and reported decimal
  // places. Decode only string literals with it. Objects have no prototype.
  class DecimalToken {
    constructor(raw) { this.raw = raw; }
  }
  function load(raw) {
    const max = 512 * 1024 * 1024;
    // Measure UTF-8 without allocating another copy of the entire export.
    const encoder = new TextEncoder();
    function fits(str,limit) {
      if (str.length > limit) return false;
      if (str.length <= Math.floor(limit/3)) return true;
      let total = 0;
      for (let i=0; i<str.length;) {
        let end = Math.min(str.length,i+65536);
        if (end < str.length && /[\ud800-\udbff]/.test(str[end-1])) end--;
        total += encoder.encode(str.slice(i,end)).length;
        if (total > limit) return false;
        i = end;
      }
      return true;
    }
    check(typeof raw === 'string' && fits(raw,max), 'Use a UTF-8 FHIR file up to 512 MiB.');
    const malformed = 'Malformed, repeated or unsupported FHIR JSON. Check the original locally.';
    const numeric = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    let pos = raw.startsWith('\ufeff') ? 1 : 0, nodes = 0;
    function space() {
      while (pos < raw.length && ' \t\r\n'.includes(raw[pos])) pos++;
    }
    function quoted() {
      const start = pos;
      check(raw[pos++] === '"', malformed);
      while (pos < raw.length && raw[pos] !== '"') {
        if (raw[pos] === '\\') pos++;
        pos++;
      }
      check(raw[pos++] === '"', malformed);
      const literal = raw.slice(start,pos);
      check(fits(literal,16*1024*1024), 'Request a FHIR export without large embedded attachments.');
      let value;
      try { value = JSON.parse(literal); }
      catch { throw new ConversionError(malformed); }
      check(!/[\ud800-\udfff]/u.test(value), malformed);
      return value;
    }
    function next(depth, rawKey) {
      check(depth <= 40 && ++nodes <= 24000000, 'Split the FHIR file into smaller, simpler parts.');
      space();
      if (raw[pos] === '"') return quoted();
      if (raw[pos] === '[' || raw[pos] === '{') {
        const array = raw[pos++] === '[';
        const out = array ? [] : Object.create(null), close = array ? ']' : '}';
        space();
        if (raw[pos] === close) { pos++; return out; }
        while (true) {
          if (array) {
            // Permit a full top-level Bundle while bounding nested arrays.
            check(out.length < (depth === 1 && rawKey === 'entry' ? 1000000 : 400000), malformed);
            out.push(next(depth + 1));
          }
          else {
            const key = quoted();
            check(!own(out, key), malformed);
            check(key !== 'modifierExtension' && key !== 'implicitRules',
              'Review FHIR modifier extensions or implicit rules separately.');
            space();
            check(raw[pos++] === ':', malformed);
            out[key] = next(depth + 1, key);
          }
          space();
          if (raw[pos] === close) { pos++; return out; }
          check(raw[pos++] === ',', malformed);
          space();
        }
      }
      if (raw.startsWith('true', pos)) { pos += 4; return true; }
      if (raw.startsWith('false', pos)) { pos += 5; return false; }
      if (raw.startsWith('null', pos)) { pos += 4; return null; }
      numeric.lastIndex = pos;
      const match = numeric.exec(raw);
      check(match && match[0].length <= 64, malformed);
      pos = numeric.lastIndex;
      return new DecimalToken(match[0]);
    }
    const doc = next(0);
    space();
    check(pos === raw.length && object(doc) && !own(doc, 'format'), malformed);
    return doc;
  }

  function text(value, limit = 160) {
    check(typeof value === 'string' && value.length <= limit && value.trim() &&
      !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value)
      && (limit >= 2000 || !/[\t\r\n\u2028\u2029]/.test(value)),
    'A FHIR field is empty, unsafe or too long. Review it separately.');
    return value.trim();
  }

  function identifier(value) {
    check(typeof value === 'string' && /^(?!\.{1,2}$)[A-Za-z0-9.-]{1,64}$/.test(value),
      'A valid FHIR resource ID is needed.');
    return value;
  }

  function many(obj, name) {
    check(object(obj));
    if (!own(obj, name)) return [];
    const items = obj[name];
    check(Array.isArray(items) && items.every(object));
    return items;
  }

  function stamp(value) {
    check(typeof value === 'string' && value.length <= 35 && DATE.test(value) && !value.endsWith('-00:00'),
      'Use complete dates or FHIR date-times with seconds and an explicit zone.');
    const day = value.slice(0, 10), time = Date.parse(day + 'T00:00:00Z');
    check(!day.startsWith('0000') && Number.isFinite(time) &&
      new Date(time).toISOString().slice(0, 10) === day, 'Invalid FHIR calendar day.');
    return value;
  }

  // Match the UTF-8 bytes of Python's json.dumps(parts, ensure_ascii=False)
  // including separators. Only strings and tuples of strings are passed here.
  function tuple(value) {
    return Array.isArray(value) ? '[' + value.map(tuple).join(', ') + ']' : JSON.stringify(value);
  }
  async function token(...parts) {
    const bytes = new TextEncoder().encode(tuple(parts));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return 'fhir-' + Array.from(new Uint8Array(digest, 0, 20), x => x.toString(16).padStart(2, '0')).join('');
  }
  function noteSnapshot(entry) {
    // json.dumps(entry, sort_keys=True) uses ASCII escaping, including both
    // halves of supplementary characters. All note fields here are strings.
    const sorted = Object.keys(entry).sort().map(k => JSON.stringify(k) + ': ' + JSON.stringify(entry[k]));
    return ('{' + sorted.join(', ') + '}').replace(/[^\x00-\x7f]/g,
      c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  }

  function number(value) {
    check(value instanceof DecimalToken, badQuantity);
    const [,sign,whole,fraction = '',power = '0'] = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(value.raw);
    const digits = (whole + fraction).replace(/^0+/, '') || '0';
    const exponent = Number(power) - fraction.length;
    check(Math.abs(exponent) <= 12 && digits.length <= 15, badQuantity);
    // Move the decimal point as text, including signed zero and trailing zeros.
    const point = digits.length + exponent;
    const plain = exponent >= 0 ? (digits === '0' ? '0' : digits + '0'.repeat(exponent))
      : point <= 0 ? '0.' + '0'.repeat(-point) + digits : digits.slice(0, point) + '.' + digits.slice(point);
    check(Number(plain) <= 1e12, badQuantity);
    return sign + plain;
  }

  function concept(obj) {
    const codes = many(obj, 'coding');
    check(codes.length <= 1, 'Review a concept with more than one coding before conversion.');
    const item = codes[0] || {};
    const label = obj.text || item.display || item.code;
    const system = own(item, 'system') ? text(item.system) : '';
    const code = own(item, 'code') ? text(item.code) : '';
    check((!system || code) && !(system + code).includes('|'));
    return {label:text(label), code:system ? text(system + '|' + code) : code, system};
  }
  function dimension(obj, limit = 160) {
    const {label, code} = concept(obj);
    return text(label + (code ? ' [' + code + ']' : ''), limit);
  }
  function noteText(src) {
    return many(src, 'note').map(item => text(item.text, 2000)).join('\n');
  }

  function quantity(item) {
    check(object(item));
    const code = own(item, 'code') ? text(item.code, 48) : '';
    const unit = text(own(item, 'unit') ? item.unit : code, 48);
    check(!!item.system === !!code, 'A coded unit requires both system and code.');
    check(!own(item, 'system') || item.system === 'http://unitsofmeasure.org',
      'Review a unit from an unsupported coding system.');
    const comparator = own(item, 'comparator') ? item.comparator : '';
    check(['','<','<=','>','>='].includes(comparator));
    const raw = number(item.value);
    return {value:comparator + raw, raw, unit, code};
  }

  const valueField = key => key.startsWith('value') || key === 'dataAbsentReason';
  function reading(item, row, meta, warn) {
    const choices = Object.keys(item).filter(valueField);
    check(choices.length === 1, 'Review an ambiguous observation value.');
    const field = choices[0], value = item[field];
    if (field === 'valueQuantity') {
      const result = quantity(value);
      row.value = result.value;
      row.unit = result.unit;
      meta.unitCode = result.code;
      const ranges = many(item, 'referenceRange');
      if (ranges.length === 1 && Object.keys(ranges[0]).every(k => k === 'low' || k === 'high')) {
        for (const [key, limit] of Object.entries(ranges[0])) {
          const q = quantity(limit);
          check(!limit.comparator && q.unit === row.unit && (!q.code || !result.code || q.code === result.code),
            'A reference limit uses a different unit or a comparator.');
          row[key] = q.value;
        }
        check(!row.low || !row.high || Number(row.low) <= Number(row.high), 'The reported interval is reversed.');
      } else if (ranges.length) {
        warn('Check complex or conditional reference intervals in the report. No limits were selected.');
      }
    } else {
      row.status = 'missing';
      let message;
      if (field === 'dataAbsentReason') message = 'Data absent. ' + concept(value).label;
      else {
        if (field === 'valueCodeableConcept') meta.qualitative = dimension(value, 512);
        else if (field === 'valueBoolean' && typeof value === 'boolean') meta.qualitative = String(value);
        else if (field === 'valueString') meta.qualitative = text(value, 512);
        else throw new ConversionError('Unsupported observation value type. Review the original locally.');
        message = 'Qualitative result. ' + meta.qualitative;
      }
      row.note = [message, row.note].filter(Boolean).join('\n');
    }
    const flags = many(item, 'interpretation');
    if (flags.length) {
      check(flags.length === 1, 'Review multiple interpretations on one observation.');
      const {label, code} = concept(flags[0]);
      row.flag = text(label, 80);
      if (code) meta.interpretation = code;
    }
  }

  function verifyIssuer(value) {
    check(text(value, 256) === value && !value.endsWith('/'), badIssuer);
    if (value.startsWith('https://')) {
      check(REST.test(value + '/Patient/test'), badIssuer);
      const [authority, ...path] = value.slice(8).split('/');
      const [host, port] = authority.split(':');
      check(host.length <= 253 && host.split('.').every(label =>
        /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label))
        && (!port || (+port > 0 && +port <= 65535))
        && path.every(part => part !== '.' && part !== '..' && part !== '_history'), badIssuer);
    } else {
      check(!/[\/\\?#@]/.test(value) && !/^(?:https?|file|data|javascript|combined):/i.test(value),
        'Use a stable source label or an exact HTTPS FHIR server base.');
    }
    return value;
  }

  // Only a common REST fullUrl base can supply an issuer. Never guess from
  // names, a Patient identifier, a coding system or an unrelated link.
  function entries(doc, warn) {
    let list;
    if (doc.resourceType === 'Bundle') {
      check(['collection','document','searchset'].includes(doc.type),
        'Choose an R4 collection, document or searchset, not a transaction or history.');
      list = many(doc, 'entry');
      if (many(doc, 'link').some(link => link.relation === 'next'))
        warn('The search points to another page. Review additional pages separately.');
    } else list = [{resource:doc}];
    check(list.length && list.length <= 1000000, 'Choose between one and 1,000,000 FHIR resources.');
    const resources = new Map(), aliases = new Map();
    let base = '';
    for (const entry of list) {
      const src = entry.resource;
      check(object(src));
      const kind = text(src.resourceType);
      check(src.resourceType === kind && /^[A-Z][A-Za-z0-9]*$/.test(kind));
      check(!many(src, 'contained').length, 'Resolve contained resources before conversion.');
      const url = own(entry, 'fullUrl') ? entry.fullUrl : '';
      if (url !== '') check(text(url, 512) === url);
      const rest = REST.exec(url);
      let path;
      if (rest) {
        check(!base || base === rest[1], 'Use one exact HTTPS FHIR server base across this file.');
        if (!base) base = verifyIssuer(rest[1]);
        path = rest[2];
        const id = own(src, 'id') ? src.id : path.split('/')[1];
        check(path === kind + '/' + identifier(id), 'A resource and fullUrl disagree.');
      } else {
        check(!url || UUID.test(url), 'Use local resource IDs, an HTTPS REST fullUrl or an in-file UUID.');
        path = kind + '/' + identifier(src.id);
      }
      check(!resources.has(path) && !aliases.has(url), 'Repeated FHIR resource. Reconcile each revision separately.');
      resources.set(path, src);
      if (url) aliases.set(url, path);
    }
    return {base, resources, aliases};
  }

  function indexOf(doc, issuer, warn) {
    const {base, resources, aliases} = entries(doc, warn);
    if (issuer === '' || issuer === undefined) issuer = base;
    check(issuer, 'Enter a stable issuing system. This file has no shared HTTPS FHIR server base.');
    verifyIssuer(issuer);
    check(!base || issuer === base,
      'Set issuer to the exact HTTPS FHIR server base, including its path before ResourceType/id.');

    function ref(obj, ...kinds) {
      check(object(obj));
      let key = text(obj.reference, 512);
      check(key === obj.reference);
      if (aliases.has(key)) key = aliases.get(key);
      else if (issuer.startsWith('https://') && key.startsWith(issuer + '/')) key = key.slice(issuer.length + 1);
      const slash = key.indexOf('/'), kind = key.slice(0, slash);
      check(slash > 0 && kinds.includes(kind) && identifier(key.slice(slash + 1)),
        'Use an unambiguous reference in the same FHIR source.');
      check(!own(obj, 'type') || obj.type === kind || obj.type === 'http://hl7.org/fhir/StructureDefinition/' + kind,
        'FHIR reference type mismatch.');
      return key;
    }

    const patients = new Set(), skipped = new Map();
    for (const [path, src] of resources) {
      const kind = src.resourceType;
      if (kind === 'Patient') patients.add(path);
      if (CLINICAL.has(kind)) check(own(src, kind === 'EpisodeOfCare' ? 'patient' : 'subject'),
        'Every clinical resource needs an explicit patient.');
      for (const name of ['subject','patient']) if (own(src, name)) patients.add(ref(src[name], 'Patient'));
      // The chart owner and the person measured may differ. Check focus
      // before handling any status, including a withdrawal with no value.
      if (kind === 'Observation') for (const focus of many(src, 'focus'))
        patients.add(ref(focus, 'Patient'));
      if (!CLINICAL.has(kind) && !['Patient','Organization','Medication'].includes(kind))
        skipped.set(kind, (skipped.get(kind) || 0) + 1);
    }
    check(patients.size === 1, 'Use a single, verifiable patient per FHIR file.');
    for (const kind of Array.from(skipped.keys()).sort())
      warn('Unsupported FHIR type ' + kind + ' · ' + skipped.get(kind) + ' skipped. Review the original separately.');
    return {issuer, patient:patients.values().next().value, resources, ref};
  }

  function revision(src) {
    const meta = own(src, 'meta') ? src.meta : {};
    check(object(meta));
    return own(meta, 'versionId') ? identifier(meta.versionId) : '';
  }

  // A source update instant is distinct from collection, issue and visit
  // dates. A partial date cannot establish an order between two revisions.
  function updated(src, entry) {
    if (src.meta && own(src.meta, 'lastUpdated')) {
      entry.updated = stamp(src.meta.lastUpdated);
      check(entry.updated.includes('T'), 'A FHIR update needs a time with seconds and an explicit zone.');
    }
  }

  function period(obj = {}) {
    check(object(obj));
    const start = own(obj, 'start') ? stamp(obj.start) : '', end = own(obj, 'end') ? stamp(obj.end) : '';
    check(!end || start.slice(0, 10) <= end.slice(0, 10), 'Period dates are reversed.');
    if (start.includes('T') && end.includes('T')) {
      const instant = t => Date.parse(t.slice(0, 19) + (t.endsWith('Z') ? 'Z' : t.slice(-6)));
      const fraction = t => (t[19] === '.' ? t.slice(20).split(/[Z+-]/)[0] : '').padEnd(9, '0');
      const a = instant(start), b = instant(end);
      check(a < b || (a === b && fraction(start) <= fraction(end)), 'Period times are reversed.');
    }
    return {start, end};
  }

  function visit(src) {
    const {start, end} = period(src.period);
    check(start, 'Use an encounter with an explicit start.');
    const category = own(src, 'class') ? src.class : {};
    check(object(category));
    const names = many(src, 'type').map(x => concept(x).label);
    const original = text(category.display || category.code || 'Encounter');
    const kind = names.length === 1 ? names[0] : original;
    let broad = 'Other';
    if (category.system === 'http://terminology.hl7.org/CodeSystem/v3-ActCode') {
      if (category.code === 'AMB') broad = 'Clinic';
      if (category.code === 'EMER') broad = 'Emergency';
      if (category.code === 'IMP') broad = 'Admission';
      if (category.code === 'VR') broad = 'Telehealth';
    }
    const detail = [original, src.status, ...names, start, end].filter(Boolean).join(' · ');
    return {kind, broad, start, end, detail};
  }

  function organization(index, obj) {
    check(object(obj));
    if (!own(obj, 'reference')) return text(obj.display);
    const path = index.ref(obj, 'Organization'), name = obj.display || index.resources.get(path)?.name;
    return name ? text(name) + ' [' + path + ']' : path;
  }

  function episode(index, src) {
    const {start, end} = period(src.period);
    const parts = ['EpisodeOfCare · ' + text(src.status, 80)];
    for (const type of many(src, 'type')) parts.push('Type ' + dimension(type, 512));
    if (start) parts.push('Start ' + start);
    if (end) parts.push('End ' + end);
    if (own(src, 'managingOrganization')) parts.push('Managing organization ' + organization(index, src.managingOrganization));
    return {day:start.slice(0, 10), detail:parts.join('\n')};
  }

  async function observations(index, path, src, document, visitId, warn, results) {
    const status = src.status;
    if (!['final','corrected','amended'].includes(status)) {
      warn('Preliminary or unsupported observation statuses were excluded. Check the original.');
      return;
    }
    const members = many(src, 'hasMember').map(item => index.ref(item, 'Observation'));
    if (members.length) {
      warn('Review panel membership in the original. Included members are processed only once as observations.');
      if (members.some(path => !index.resources.has(path)))
        warn('A referenced panel member was not included in this file. Check the original report.');
    }
    check(!Object.keys(src).some(k => k.startsWith('effective') && k !== 'effectiveDateTime'),
      'Review competing observation dates.');
    const effective = stamp(src.effectiveDateTime), issued = own(src, 'issued') ? stamp(src.issued) : '';
    const method = own(src, 'method') ? dimension(src.method, 512) : '';
    const performers = many(src, 'performer');
    check(performers.length <= 1, 'Review the originating lab when multiple performers are present.');
    let origin = 'FHIR import';
    if (performers.length && ('reference' in performers[0] || 'display' in performers[0]))
      origin = text(organization(index, performers[0]));
    if (origin === 'FHIR import') warn('A performer was not identified. Confirm the originating source before comparing.');
    let bodySite = own(src, 'bodySite') ? dimension(src.bodySite, 512) : '';
    // Preserve the field of origin in the site already carried by the ledger, series keys and exports.
    const fromSpecimen = 'Specimen collection · ', fromBoth = 'Observation and specimen collection · ';
    check(!bodySite.startsWith(fromSpecimen) && !bodySite.startsWith(fromBoth),
      'Review an observation site that overlaps a reserved collection label.');
    let specimen = '', accession = '', collected = '';
    if (own(src, 'specimen')) {
      const ref = src.specimen;
      check(object(ref));
      if (own(ref, 'reference')) {
        const key = index.ref(ref, 'Specimen'), item = index.resources.get(key) || {};
        if (own(item, 'type')) specimen = dimension(item.type);
        else {
          check(own(ref, 'display'), 'Review the specimen type in the source before converting.');
          specimen = text(ref.display);
          warn('A specimen type was unavailable. Verify the supplied specimen display.');
        }
        if (own(item, 'collection')) {
          const c = item.collection;
          check(object(c));
          if (own(c, 'bodySite')) {
            const site = dimension(c.bodySite, 512);
            check(!bodySite || bodySite === site,
              'Observation and specimen collection sites differ. Review the source before converting this file.');
            bodySite = text((bodySite ? fromBoth : fromSpecimen) + site, 512);
          }
          if (own(c, 'collectedPeriod')) {
            check(!own(c, 'collectedDateTime'), 'Review competing specimen collection times.');
            warn('Check the specimen collection period in the source. Only observation time was plotted.');
          } else if (own(c, 'collectedDateTime')) {
            collected = stamp(c.collectedDateTime);
            if (collected !== effective)
              warn('Specimen collection and observation timestamps differ. Check both before comparing.');
          }
        }
        if (own(item, 'accessionIdentifier')) accession = text(item.accessionIdentifier?.value);
      } else specimen = text(ref.display);
    }
    const categories = many(src, 'category');
    const lab = categories.some(category => many(category, 'coding').some(code =>
      code.system === 'http://terminology.hl7.org/CodeSystem/observation-category' && code.code === 'laboratory'));
    if (!categories.length) warn('Uncategorized observations are not counted as confirmed laboratory results.');
    const parent = concept(src.code).label;
    const components = many(src, 'component'), main = Object.keys(src).some(valueField);
    const count = components.length + (main ? 1 : 0);
    check(count || members.length, 'An observation lacks a supported value or panel members.');
    check(count <= 5000, 'Request a smaller panel.');
    check(results.length + count <= 1000000, 'Use at most 1,000,000 results.');
    const readings = components.map((item, i) => [item, '/component/' + i]);
    if (main) readings.unshift([src, '']);
    if (!main && count && (own(src, 'referenceRange') || own(src, 'interpretation')))
      warn('Panel-level ranges and interpretations were not assigned to individual components.');
    const comment = noteText(src), seen = new Set();
    if (comment) text(comment, 2000);
    for (const [part, suffix] of readings) {
      const {label, code, system} = concept(part.code);
      let identity = ['main'];
      if (suffix) {
        identity = own(part, 'id') ? ['component-id', identifier(part.id)]
          : code ? ['component-code', code] : ['component-label', label];
        const key = tuple(identity);
        check(!seen.has(key), 'Ambiguous panel components. Confirm distinct component identifiers.');
        seen.add(key);
      }
      const row = {patient:index.patient, date:effective.slice(0, 10), time:effective.slice(11), test:label,
        value:'', unit:'', low:'', high:'', source:origin, flag:'', status:status === 'final' ? 'final' : 'corrected',
        note:comment, code, specimen, panel:suffix ? parent : ''};
      const meta = {id:await token(index.issuer, index.patient, path, identity), document, issued, revision:revision(src),
        accession, method, qualitative:'', system, unitCode:'', locator:path + suffix, visitId, lab};
      meta.sourceStatus = status;
      if (bodySite) meta.bodySite = bodySite;
      if (collected) Object.assign(meta, {effective, collected});
      updated(src, meta);
      reading(part, row, meta, warn);
      if (status !== 'final') row.note = ('FHIR status ' + status + '. ' + row.note).trim();
      if (row.note) text(row.note, 2000);
      results.push({row, meta});
    }
  }

  // Keep source quantities and timing literal. No schedule expansion, unit
  // conversion, or inference that a requested treatment was given.
  function medicineQuantity(item) {
    const {value, raw, unit, code} = quantity(item);
    check(Number(raw) >= 0, 'Review a negative medication quantity in the original.');
    const label = value + ' ' + unit + (code && code !== unit ? ' [' + code + ']' : '');
    return {label, unit, code, numeric:Number(raw)};
  }
  function medicineAmounts(item, parts, administration = false) {
    if (own(item, 'type')) parts.push('Amount type ' + dimension(item.type, 512));
    const dose = administration ? ['dose'] : ['doseQuantity','doseRange'];
    for (const [label, fields] of [['Dose', dose], ['Rate', ['rateQuantity','rateRatio','rateRange']]]) {
      const keys = fields.filter(key => own(item, key));
      check(keys.length <= 1, 'Review competing dose or rate fields in the original.');
      if (!keys.length) continue;
      const key = keys[0], amount = item[key];
      check(object(amount));
      if (key.endsWith('Range')) {
        const low = own(amount, 'low') && medicineQuantity(amount.low);
        const high = own(amount, 'high') && medicineQuantity(amount.high);
        check(low || high);
        check(!amount.low?.comparator && !amount.high?.comparator && (!low || !high ||
          (low.unit === high.unit && (!low.code || !high.code || low.code === high.code)
            && low.numeric <= high.numeric)), 'Review a reversed or inconsistent medication range.');
        const limits = [low && 'low ' + low.label, high && 'high ' + high.label];
        parts.push(label + ' range · ' + limits.filter(Boolean).join(' · '));
      } else if (key === 'rateRatio') {
        const top = medicineQuantity(amount.numerator), bottom = medicineQuantity(amount.denominator);
        check(bottom.numeric > 0, 'Review a rate with a zero denominator.');
        parts.push(label + ' ' + top.label + ' / ' + bottom.label);
      } else parts.push(label + ' ' + medicineQuantity(amount).label);
    }
  }

  function positiveInteger(value) {
    const shown = number(value);
    check(Number.isInteger(Number(shown)) && Number(shown) > 0,
      'Use positive whole numbers for sequence, count and frequency.');
    return shown;
  }

  function schedule(timing, fields, parts) {
    fields(timing, ['event','repeat','code']);
    if (own(timing, 'code')) parts.push('Schedule ' + dimension(timing.code, 512));
    const events = own(timing, 'event') ? timing.event : [];
    check(Array.isArray(events));
    for (const event of events) parts.push('Scheduled event ' + stamp(event));
    const repeat = own(timing, 'repeat') ? timing.repeat : {};
    const names = ['count','countMax','duration','durationMax','durationUnit','frequency','frequencyMax',
      'period','periodMax','periodUnit','dayOfWeek','timeOfDay','when','offset'];
    fields(repeat, [...names, 'boundsPeriod']);
    if (own(repeat, 'boundsPeriod')) {
      const {start, end} = period(repeat.boundsPeriod);
      if (start) parts.push('Schedule start ' + start);
      if (end) parts.push('Schedule end ' + end);
    }
    for (const name of ['duration','period']) {
      check(!(own(repeat, name) || own(repeat, name + 'Max')) || own(repeat, name + 'Unit'),
        'Review schedule duration or period with no unit.');
    }
    const details = [];
    for (const name of names) {
      if (!own(repeat, name)) continue;
      const value = repeat[name];
      let shown;
      if (['dayOfWeek','timeOfDay','when'].includes(name)) {
        check(Array.isArray(value) && value.length);
        shown = value.map(v => text(v, 48)).join(', ');
      } else if (name.endsWith('Unit')) shown = text(value, 48);
      else if (['count','countMax','frequency','frequencyMax'].includes(name)) shown = positiveInteger(value);
      else {
        shown = number(value);
        check(Number(shown) >= 0 && (name !== 'offset' || Number.isInteger(Number(shown))));
      }
      details.push(name + ' ' + shown);
    }
    if (details.length) parts.push('Schedule repeat · ' + details.join(' · '));
  }

  function directions(src, warn, parts) {
    let partial = false;
    function fields(item, names) {
      check(object(item));
      if (Object.keys(item).some(k => k !== 'id' && !names.includes(k))) partial = true;
    }
    const administration = src.resourceType === 'MedicationAdministration';
    const field = src.resourceType === 'MedicationRequest' ? 'dosageInstruction' : 'dosage';
    const items = administration ? (own(src, field) ? [src[field]] : []) : many(src, field);
    const allowed = administration ? ['dose','rateQuantity','rateRatio'] : ['sequence','patientInstruction',
      'additionalInstruction','timing','asNeededBoolean','asNeededCodeableConcept','doseAndRate'];
    items.forEach((item, i) => {
      fields(item, ['text','route','site','method',...allowed]);
      if (items.length > 1) parts.push('Instruction ' + (i + 1));
      if (own(item, 'sequence')) parts.push('Sequence ' + positiveInteger(item.sequence));
      if (own(item, 'text')) parts.push('Directions ' + text(item.text, 2000));
      if (own(item, 'patientInstruction')) parts.push('Patient instruction ' + text(item.patientInstruction, 2000));
      for (const instruction of many(item, 'additionalInstruction'))
        parts.push('Additional instruction ' + dimension(instruction, 512));
      for (const key of ['route','site','method'])
        if (own(item, key)) parts.push(key[0].toUpperCase() + key.slice(1) + ' ' + dimension(item[key], 512));
      if (own(item, 'asNeededBoolean')) {
        check(typeof item.asNeededBoolean === 'boolean' && !own(item, 'asNeededCodeableConcept'));
        parts.push('As needed ' + (item.asNeededBoolean ? 'yes' : 'no'));
      }
      if (own(item, 'asNeededCodeableConcept')) parts.push('As needed ' + dimension(item.asNeededCodeableConcept, 512));
      if (own(item, 'timing')) schedule(item.timing, fields, parts);
      if (administration) medicineAmounts(item, parts, true);
      else {
        const amounts = many(item, 'doseAndRate');
        amounts.forEach((amount, j) => {
          fields(amount, ['type','doseQuantity','doseRange','rateQuantity','rateRatio','rateRange']);
          if (amounts.length > 1) parts.push('Amount ' + (j + 1));
          medicineAmounts(amount, parts);
        });
      }
    });
    if (partial) {
      const message = 'Some dosage fields were not included. Check the complete instructions in the original.';
      warn(message);
      parts.push(message);
    }
  }

  function medicationKind(src) {
    return src.resourceType === 'MedicationRequest' && src.intent === 'order' && !src.doNotPerform
      ? 'Order' : 'Medication';
  }

  function medicine(index, src, warn, episodeContext, parts) {
    let medication;
    if (own(src, 'medicationCodeableConcept')) {
      check(!own(src, 'medicationReference'));
      medication = src.medicationCodeableConcept;
    } else {
      const med = src.medicationReference;
      check(object(med));
      if (own(med, 'reference')) medication = index.resources.get(index.ref(med, 'Medication'))?.code;
      if (!medication || isEmpty(medication)) medication = {text:med.display};
    }
    const {label, code} = concept(medication);
    parts.push([label, code].join(' ').trim());
    let when = '';
    if (src.resourceType === 'MedicationRequest') {
      check(!own(src, 'doNotPerform') || typeof src.doNotPerform === 'boolean');
      if (own(src, 'intent')) parts.push(text(src.intent));
      if (src.doNotPerform) parts.push('Do not perform');
      if (own(src, 'statusReason')) parts.push('Status reason ' + dimension(src.statusReason, 512));
      if (own(src, 'authoredOn')) {
        when = stamp(src.authoredOn);
        parts.push('Authored ' + when);
      }
      parts.push('A request alone cannot confirm use or administration.');
    } else {
      for (const reason of many(src, 'statusReason')) parts.push('Status reason ' + dimension(reason, 512));
      if (own(src, 'effectivePeriod')) {
        check(!own(src, 'effectiveDateTime'), 'Review competing medication dates.');
        const {start, end} = period(src.effectivePeriod);
        when = start;
        if (start) parts.push('Effective start ' + start);
        if (end) parts.push('Effective end ' + end);
      } else if (own(src, 'effectiveDateTime')) {
        when = stamp(src.effectiveDateTime);
        parts.push('Effective ' + when);
      }
      if (src.resourceType === 'MedicationStatement') {
        if (own(src, 'dateAsserted')) parts.push('Asserted ' + stamp(src.dateAsserted));
        if (own(src, 'informationSource')) {
          const info = src.informationSource;
          check(object(info));
          if (own(info, 'reference')) {
            const ref = index.ref(info, 'Patient','Practitioner','PractitionerRole','RelatedPerson','Organization');
            check(!ref.startsWith('Patient/') || ref === index.patient, 'Check the patient named in the medication statement.');
            parts.push('Information source ' + ref.split('/')[0]);
          } else parts.push('Information source ' + text(info.display));
        }
        parts.push('A statement alone cannot confirm administration.');
      } else parts.push('Check the administration status and original details.');
    }
    if (episodeContext) parts.push('Episode context ' + episodeContext);
    directions(src, warn, parts);
    warn('Medication entries show selected source fields. Verify directions, status and actual use in the original.');
    return {category:medicationKind(src), when, topic:label};
  }

  function narrative(index, src, warn, episodeContext) {
    const kind = src.resourceType, status = own(src, 'status') ? text(src.status, 80) : '';
    if (kind !== 'Condition' && !status) warn('Review entries with no supplied status against the original document.');
    const parts = [kind === 'Condition' ? kind : kind + ' · ' + (status || 'status unavailable')];
    let category, when = '', topic = '';
    if (kind === 'DiagnosticReport') {
      category = 'Report';
      if (own(src, 'effectiveDateTime')) when = stamp(src.effectiveDateTime);
      if (own(src, 'effectivePeriod') && !isEmpty(src.effectivePeriod)) {
        check(!when, 'Review competing report dates.');
        const {start, end} = period(src.effectivePeriod);
        when = start;
        parts.push('Period ' + [start, end].filter(Boolean).join(' – '));
      }
      if (own(src, 'issued')) parts.push('Issued ' + stamp(src.issued));
      parts.push(concept(src.code).label);
      if (own(src, 'conclusion')) parts.push(text(src.conclusion, 3000));
      const pointers = many(src, 'result').map(item => index.ref(item, 'Observation'));
      if (pointers.length) {
        parts.push('References ' + pointers.join(', '));
        if (pointers.some(p => !index.resources.has(p))) warn('A referenced observation was not included in this file.');
      }
      if (own(src, 'presentedForm')) warn('Report attachments were not opened or imported.');
    } else if (kind === 'DocumentReference') {
      category = 'Report';
      if (own(src, 'date')) when = stamp(src.date);
      parts.push(text(own(src, 'description') ? src.description : 'Document reference only', 3000));
      warn('Document descriptions only. Referenced content and attachments were not opened.');
    } else if (kind === 'Condition') {
      category = 'Evidence';
      if (own(src, 'recordedDate')) when = stamp(src.recordedDate);
      for (const name of ['code','clinicalStatus','verificationStatus']) {
        if (!own(src, name)) continue;
        const {label, code} = concept(src[name]);
        parts.push([label, code].join(' ').trim());
      }
      parts.push('Recorded entry. Check status and supporting evidence.');
    } else ({category, when, topic} = medicine(index, src, warn, episodeContext, parts));
    if (when && !topic) parts.push(when);
    parts.push(noteText(src));
    return {category, day:when.slice(0, 10), detail:parts.filter(Boolean).join('\n'), topic};
  }

  async function convert(raw, options) {
    check(object(options));
    const document = options.document === undefined || options.document === '' ? 'FHIR export' : options.document;
    check(text(document, 512) === document);
    const warnings = new Set();
    function warn(message) {
      warnings.add(message);
      check(warnings.size <= 1000, 'Split the file to review all FHIR warnings.');
    }
    const index = indexOf(load(raw), options.issuer, warn);
    const {issuer, patient, resources} = index;
    const person=resources.get(patient), profile=options.profile;
    if (person && profile) {
      if (profile.birthDate && typeof person.birthDate==='string' && Intake.calendar(person.birthDate))
        check(profile.birthDate===person.birthDate,'Birth dates differ. Stop and check the dashboard and the original chart.');
      if (!profile.aliasOnly && Array.isArray(person.name)) {
        const normalize=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
        const names=person.name.filter(n=>typeof n?.family==='string' && n.family.trim() &&
          Array.isArray(n.given) && typeof n.given[0]==='string' && n.given[0].trim());
        if (names.length && !names.some(n=>[n.given[0],n.given.filter(g=>typeof g==='string').join(' ')]
          .some(g=>normalize(g+' '+n.family)===normalize(profile.name))))
          warn('The name differs from the dashboard. Check the original chart and birth date. Cancel if unsure.');
      }
    }
    if (Array.from(resources.values()).some(src => own(src, 'extension') || own(src, 'text')))
      warn('This reader uses selected structured fields only. Review extensions and narratives locally.');
    check(globalThis.crypto?.subtle, 'Web Crypto is unavailable here. Open the offline app in a supported browser.');
    const results = [], notes = [], encounters = [], visits = new Map();

    async function note(path, kind, date, detail, extra) {
      check(notes.length < 100000, 'Use at most 100,000 entries.');
      const src = resources.get(path);
      const entry = {id:await token(issuer, patient, path), kind, date, text:text(detail, 4000), source:path, ...extra};
      if (own(src, 'status')) entry.status = text(src.status, 80);
      // Retain the legacy note identity when only the update instant is new.
      entry.revision = await token(revision(src), noteSnapshot(entry));
      if (kind !== 'Withdrawal' && revision(src)) entry.sourceVersion = revision(src);
      updated(src, entry);
      notes.push(entry);
      return entry.id;
    }

    // Establish only explicit visit links, including forward references.
    for (const [path, src] of resources) {
      if (src.resourceType !== 'Encounter') continue;
      if (!['in-progress','onleave','finished'].includes(src.status)) {
        warn('Planned, cancelled or unverified encounters were not used as visits.');
        continue;
      }
      const {kind, broad, start, end, detail} = visit(src);
      const episodes = many(src, 'episodeOfCare');
      check(episodes.length <= 1, 'Review an encounter associated with multiple episodes.');
      let episodeId = '';
      if (episodes.length) {
        const ref = index.ref(episodes[0], 'EpisodeOfCare'), target = resources.get(ref);
        if (!target) warn('An episode reference has no source entry in this file. Only its identifier was retained.');
        if (target?.status !== 'entered-in-error') episodeId = await token(issuer, patient, ref);
      }
      const extra = {encounterKind:broad};
      if (end) extra.through = end.slice(0, 10);
      const id = await note(path, 'Visit', start.slice(0, 10), detail, extra);
      visits.set(path, id);
      encounters.push({id, kind, start, end, episodeId});
    }
    for (const [path, src] of resources) {
      const kind = src.resourceType;
      if (!CLINICAL.has(kind) || kind === 'Encounter' || kind === 'Specimen') continue;
      // A resource may be withdrawn without repeating its value, components,
      // collection date or encounter. Retain only its identity and disposition.
      if (kind === 'Observation' && ['cancelled','entered-in-error'].includes(src.status)) {
        await note(path, 'Withdrawal', '',
          'Observation · ' + src.status + '. Do not use this result or its components.');
        warn('Withdrawn observations and their components move to History.');
        continue;
      }
      if (['DiagnosticReport','DocumentReference'].includes(kind) &&
          (src.status === 'entered-in-error' || (kind === 'DiagnosticReport' && src.status === 'cancelled'))) {
        await note(path,'Report','','The source withdrew this report. Its earlier text is no longer current.');
        warn('A withdrawn report is excluded. Separately issued observations keep their own status.');
        continue;
      }
      // A withdrawal must participate in ordinary revision review. Keep the
      // source identity but never reuse its date, visit or treatment details.
      if (src.status === 'entered-in-error' &&
          ['MedicationRequest','MedicationStatement','MedicationAdministration'].includes(kind)) {
        await note(path, medicationKind(src), '',
          'This medication record was marked in error. Do not use it as evidence of treatment.',
          {topic:'Withdrawn medication record'});
        warn('A withdrawn medication record moves to History automatically.');
        continue;
      }
      const verification = kind === 'Condition' && own(src, 'verificationStatus') ? src.verificationStatus : {};
      if (src.status === 'entered-in-error' || many(verification, 'coding').some(item => item.code === 'entered-in-error')) {
        warn('Entries marked in error were skipped. Check earlier imports for withdrawals.');
        continue;
      }
      if (kind === 'EpisodeOfCare') {
        const {day, detail} = episode(index, src);
        await note(path, 'Clinical note', day, detail, {topic:'Episode of care'});
        continue;
      }
      const link = ['MedicationAdministration','MedicationStatement'].includes(kind) ? 'context' : 'encounter';
      let visitId = '', episodeContext = '';
      if (own(src, link)) {
        const ref = link === 'context' ? index.ref(src[link], 'Encounter','EpisodeOfCare') : index.ref(src[link], 'Encounter');
        if (ref.startsWith('EpisodeOfCare/')) {
          episodeContext = ref;
          warn('A medication names an episode of care. Its source reference was kept without assigning a visit.');
        } else if (visits.has(ref)) visitId = visits.get(ref);
        else warn('An encounter reference could not be resolved. No link was added.');
      }
      if (kind === 'Observation') await observations(index, path, src, document, visitId, warn, results);
      else {
        const {category, day, detail, topic} = narrative(index, src, warn, episodeContext);
        const extra = {};
        if (visitId) extra.visitId = visitId;
        if (topic) extra.topic = topic;
        await note(path, category, day, detail, extra);
      }
    }
    check(results.length || notes.length, 'No supported observations or notes in this file.');
    return {format:'lhv-intake-1', patient, issuer, results, notes, encounters, warnings:Array.from(warnings)};
  }

  // Errors from native parsers may include excerpts of input. Only show
  // bounded, deliberate conversion messages to the caller.
  function failure(error) {
    return error instanceof ConversionError ? error : new ConversionError(badField);
  }
  function inferIssuer(raw) {
    try { return entries(load(raw), () => {}).base; }
    catch (error) { throw failure(error); }
  }
  async function parse(raw, options = {}) {
    try { return await convert(raw, options); }
    catch (error) { throw failure(error); }
  }
  return Object.freeze({parse, inferIssuer});
})();
