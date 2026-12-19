// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

const read = path => readFileSync(path, 'utf8');
const context = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
const { csv, fhir, row, stage, template } = vm.runInContext(read('src/import.js') + '\nIntake', context);
const input = { patient: 'Example-A', date: '2024-02-29', test: 'Marker', source: 'Example clinic', value: '4.10', unit: 'u' };
const result = { ...input, time: '', low: '', high: '', flag: '', code: '', specimen: '', panel: '', note: '', status: 'final' };
const header = 'date,patient,test,source,value,unit';
const line = '2024-02-29,Example-A,Marker,Example clinic,4.10,u';
const obs = {
  resourceType: 'Observation', status: 'final', subject: { reference: 'Patient/Example-A' },
  code: { text: 'Marker' }, effectiveDateTime: '2024-02-29', valueQuantity: { value: 4.1, unit: 'u' }
};
const parse = resource => fhir(JSON.stringify(resource));
const bundle = (...resources) => ({
  resourceType: 'Bundle', type: 'collection',
  entry: resources.map((resource, i) => ({ fullUrl: 'https://example.org/fhir/Observation/r' + i, resource }))
});
const shape = entries => Array.from(entries, entry => [entry.kind, entry.index]);

test('canonical rows keep decimal strings, comparator, source flag and units', () => {
  assert.equal(template, 'patient,date,time,test,value,unit,low,high,source,flag,status,note,code,specimen,panel\r\n');
  assert.deepEqual({ ...row(input) }, result);
  assert.deepEqual({ ...row(result) }, result);
  assert.equal(row({ ...input, source: '  Example clinic ' }).source, input.source);
  for (const value of ['<0.05', '<=1', '>4', '>=-1.2', '0', '-.1', '+5', '000.20', '-1000000000000', '0.000000000001']) {
    const out = row({ ...input, value, flag: 'reported', low: '-50', high: '1' });
    assert.equal(out.value, value);
    assert.equal(out.unit, 'u');
    assert.equal(out.flag, 'reported');
  }
  assert.equal(row({ ...input, value: '', status: 'missing', unit: '' }).value, '');
  assert.equal(row({ ...input, time: '23:59:59.123456789+14:00' }).time, '23:59:59.123456789+14:00');
});

test('reject invalid scalar types, text controls, wrong calendar days, ambiguous times and inconsistent measurements', () => {
  for (const raw of [null, [], 1, {}, { ...input, extra: 'x' }, { ...input, value: 1 }, { ...input, note: null }]) {
    assert.throws(() => row(raw));
  }
  const invalid = {
    date: ['2025-02-29', '0000-01-01', '2024-04-31', '2024-13-01', '2024-00-01', '2024-01-00', '2024-2-03'],
    time: ['24:00', '00:60', '1:01', '00:00Z', '03:00:00', '12:10:60Z', '01:00:00+14:01', '12:10:00-00:00'],
    value: ['', '≤5', '< 1', 'NaN', '2e30', 'Infinity', '4,5', '5.', '--5', '1/2', '0x10', '>=', '=1',
      '0.0000000000001', '1000000000001', '1000.123456789012', '0'.repeat(33)],
    status: ['preliminary', 'missing', 'Final'], unit: ['', 'a'.repeat(49)], low: ['>1', '10.'], high: ['twelve'],
    patient: [' ', 'a'.repeat(81)], test: ['', '\u202e', '\u0000'], source: ['\n', ''], flag: ['x\tx'],
    code: ['a'.repeat(161)], panel: ['\ud800'], specimen: ['\uFEFF'], note: ['a'.repeat(2001), '\u0001']
  };
  for (const [field, items] of Object.entries(invalid)) {
    for (const item of items) assert.throws(() => row({ ...input, [field]: item }), field);
  }
  assert.throws(() => row({ ...input, low: '1', high: '0' }));
  assert.throws(() => row({ ...input, unit: '', value: '', status: 'missing', low: '1' }));
});

test('CSV supports arbitrary column order, quoted delimiters, Unicode, BOM, CR/LF and multiline notes', () => {
  for (const eol of ['\n', '\r', '\r\n']) {
    const rows = csv('\uFEFF' + header + eol + line + eol + line.replace('Marker', 'Other') + eol);
    assert.equal(rows.length, 2);
    assert.deepEqual({ ...rows[0] }, result);
    assert.equal(rows[1].test, 'Other');
  }
  const [out] = csv(header + ',note\n' + line.replace('Marker', '"A, B"').replace(',u', ',µg') + ',"  ""x""\r\nβ,\t🙂  "');
  assert.equal(out.test, 'A, B');
  assert.equal(out.unit, 'µg');
  assert.equal(out.note, '  "x"\r\nβ,\t🙂  ');
  assert.equal(csv('source,date,patient,test,status,value\ns,2024-01-01,a,t,missing,')[0].status, 'missing');
});

test('CSV rejects structural defects and mixed or conflicting batches before staging', () => {
  for (const data of [
    '', header, header + '\n', 'date,patient,test,source\n' + line,
    header + ',unit\n' + line + ',u', header + ',__proto__\n' + line + ',x',
    header + ',other\n' + line + ',x', header + '\n' + line + '\n\n',
    header + '\n' + line + ',x', header + '\n' + line.slice(0, -2),
    header + '\n' + line + '"', header + '\n' + line.replace('Marker', '"Marker"x'),
    header + '\n' + line.replace('Marker', '"Marker'), header + '\n' + line + '\n' + line.replace('4.10', '7'),
    header + '\n' + line + '\n' + line.replace('Example-A', 'Example-B')
  ]) assert.throws(() => csv(data));
});

test('stage classifies repeated rows and corrections without mutating either side', () => {
  const saved = Object.freeze({ ...result });
  const other = { ...input, time: '14:05' };
  const change = { ...input, status: 'corrected', value: '5.2' };
  const extra = { ...input, time: '14:06' };
  const batch = [input, extra, extra, change, change];
  const staged = stage([other, saved], [extra, extra, change, change]);
  assert.deepEqual(shape(staged), [['new', -1], ['duplicate', -1], ['conflict', 1], ['duplicate', 1]]);
  assert.deepEqual(shape(stage([other, saved], [input])), [['duplicate', 1]]);
  assert.deepEqual(shape(stage([], [])), []);
  assert.deepEqual(saved, result);
  assert.equal(extra.note, undefined);
  assert.throws(() => stage([saved], batch), /Conflicting/);
  assert.throws(() => stage([saved, saved], []));
  assert.throws(() => stage([saved], [{ ...input, patient: 'Example-B' }]));
  assert.throws(() => stage([], [saved, { ...input, patient: 'Example-B' }]));
  for (const [key, value] of Object.entries({ unit: 'other', status: 'corrected', note: 'text', value: '4.1', flag: 'f', high: '9', low: '1' })) {
    assert.equal(stage([saved], [{ ...input, [key]: value }])[0].kind, 'conflict');
  }
  for (const [key, value] of Object.entries({ date: '2024-03-01', time: '12:00', test: 't', source: 's', code: 'c', specimen: 'tube', panel: 'p' })) {
    assert.equal(stage([saved], [{ ...input, [key]: value }])[0].kind, 'new');
  }
  const left = { ...input, source: 'a|b', test: 'c' }, right = { ...input, source: 'a', test: 'b|c' };
  assert.equal(stage([left], [right])[0].kind, 'new');
});

test('Observation preserves JSON decimals, coding, signed offset, qualifiers, limits and source metadata', () => {
  assert.deepEqual({ ...parse(obs)[0] }, { ...result, value: '4.1', patient: 'Patient/Example-A', source: 'FHIR import' });
  const coding = [{ system: 'urn:example:markers', code: 'token', display: 'Marker' }];
  const data = {
    ...obs, id: 'r1', status: 'corrected', code: { coding },
    effectiveDateTime: '2024-02-29T07:43:01.01-03:30', performer: [{ display: 'Lab' }],
    valueQuantity: { value: 4.1, comparator: '<=', unit: 'u', code: 'u', system: 'http://unitsofmeasure.org' },
    referenceRange: [{ low: { value: -2, unit: 'u' }, high: { value: 8, unit: 'u' } }],
    interpretation: [{ text: 'as supplied' }], specimen: { display: 'Tube' }, note: [{ text: 'Line\n"two"' }]
  };
  const [out] = fhir('\uFEFF' + JSON.stringify(data, null, 2).replace('4.1', '4.1000'));
  assert.deepEqual({ ...out }, {
    ...result, patient: 'Patient/Example-A', status: 'corrected', source: 'Lab', value: '<=4.1000',
    time: '07:43:01.01-03:30', code: 'urn:example:markers|token', low: '-2', high: '8',
    flag: 'as supplied', specimen: 'Tube', note: 'Line\n"two"'
  });
});

test('collection preserves distinct draws, keeps absent reason separate from measured values and discards URL and id', () => {
  const missing = { ...obs, id: 'r1', effectiveDateTime: '2025-01-01', valueQuantity: undefined,
    dataAbsentReason: { coding: [{ system: 'https://example.org/reasons', code: 'held' }] }, note: [{ text: 'Review' }] };
  const rows = parse(bundle(obs, missing));
  assert.equal(rows.length, 2);
  assert.deepEqual({ ...rows[1] }, {
    ...result, date: '2025-01-01', patient: 'Patient/Example-A', source: 'FHIR import',
    status: 'missing', unit: '', value: '', note: 'Data absent. https://example.org/reasons|held\nReview'
  });
  assert.equal(parse({ ...missing, dataAbsentReason: { text: 'Not measured' } })[0].note, 'Data absent. Not measured\nReview');
});

test('unsupported statuses, shapes, mixed identity, unsafe conversion and incompatible ranges fail closed', () => {
  const q = obs.valueQuantity, one = bundle(obs).entry[0];
  const patches = [
    { resourceType: 'Patient' }, { status: 'amended' }, { status: 'entered-in-error' }, { status: undefined },
    { subject: { reference: 'Patient/..' } }, { subject: { display: 'Example-A' } },
    { subject: { reference: 'https://example.org/Patient/A' } }, { effectiveDateTime: '2024' },
    { effectiveDateTime: '2024-02-29T10:20' }, { effectiveDateTime: '2024-02-29T10:20:30' },
    { performer: [{ display: 'a' }, { display: 'b' }] }, { component: [{ code: obs.code }] }, { code: { text: '' } },
    { code: { coding: [{ system: 'https://example.org', code: 'X' }] } },
    { code: { text: 'Marker', coding: [{ system: 'urn:example:test', code: 'X', display: 'Other' }] } },
    { code: { text: 'Marker', coding: [{ system: 'https://bad' + '@' + 'host.test', code: 'X' }] } },
    { valueQuantity: undefined }, { valueQuantity: { ...q, comparator: '~' } }, { valueQuantity: { ...q, value: '4.1' } },
    { valueQuantity: { ...q, code: 'U', system: 'http://unitsofmeasure.org' } }, { valueQuantity: { ...q, unit: undefined } },
    { dataAbsentReason: { text: 'absent' } }, { valueQuantity: undefined, dataAbsentReason: { text: 'absent' }, status: 'corrected' },
    { referenceRange: [{ high: { value: 7, unit: 'other' } }] }, { referenceRange: [{ low: { ...q, comparator: '>' } }] },
    { referenceRange: [{ high: q }, { low: q }] }, { valueString: '4' }, { note: [{ text: 'ok', authorString: 'other' }] }
  ];
  for (const patch of patches) assert.throws(() => parse({ ...obs, ...patch }), Object.keys(patch).join(','));
  for (const bad of [
    bundle(), bundle(obs, obs), { ...bundle(obs), type: 'searchset' }, bundle(obs, { ...obs, subject: { reference: 'Patient/Example-B' } }),
    bundle(obs, { ...obs, valueQuantity: { ...q, value: 9 } }), bundle({ ...obs, id: 'mismatch' }),
    { ...bundle(obs), entry: [one, one] }, { ...bundle(obs), entry: [{ resource: obs }] },
    ...['https://other.example.org/fhir/Observation/r1', 'https://example.org/fhir/Observation/r1?q=1',
      'https://example.org/fhir/Observation/r1/_history/1', 'https://example.org/fhir/../Observation/r1',
      'http://example.org/fhir/Observation/r1'].map(fullUrl => ({ ...bundle(obs), entry: [one, { ...one, fullUrl }] }))
  ]) assert.throws(() => parse(bad));
});

test('JSON reader rejects duplicate keys even after unescaping and never exposes contents in errors', () => {
  const valid = JSON.stringify(obs);
  for (const bad of [
    valid.replace('"status"', '"status":"corrected","\\u0073tatus"'),
    valid.replace('4.1', '0,"value":4.1'), valid.replace('4.1', '4e1'), valid.replace('4.1', '04.1'),
    valid.replace('4.1', 'null'), valid.replace('4.1', 'true'), valid + '{}',
    valid.replace('Marker', 'INVALID_SENTINEL\\x00'), '{"__proto__":"INVALID_SENTINEL"}',
    '{{', '[1,]', '{"a":1,}', '['.repeat(20) + '0' + ']'.repeat(20)
  ]) assert.throws(() => fhir(bad), error => !error.message.includes('INVALID_SENTINEL'));
  assert.throws(() => csv(header + '\n' + line.replace('4.10', 'INVALID_SENTINEL')), error => !error.message.includes('INVALID_SENTINEL'));
});

test('untrusted strings remain inert data', () => {
  const note = '=1+1\n<img src=x onerror="globalThis.executed = true">\n<script>globalThis.executed = true</script>';
  assert.equal(csv(header + ',note\n' + line + ',"' + note.replaceAll('"', '""') + '"')[0].note, note);
  assert.equal(parse({ ...obs, note: [{ text: note }] })[0].note, note);
  assert.equal(context.executed, undefined);
});

test('limits apply to UTF-8 bytes, batch size and resulting current set', () => {
  assert.throws(() => csv('µ'.repeat(2 * 1024 * 1024 + 1)), /4 MiB/);
  assert.throws(() => csv(header + '\n' + (line + '\n').repeat(5001)), /5,000/);
  const rows = Array.from({ length: 5000 }, (_, i) => ({ ...input, test: String(i) }));
  assert.equal(stage(rows, [rows[0]])[0].kind, 'duplicate');
  assert.throws(() => stage(rows, [input]), /5,000/);
});

test('published synthetic CSV and Observation can be reviewed together', () => {
  const rows = csv(read('examples/synthetic/example.csv'));
  const extra = fhir(read('examples/synthetic/observation.json'));
  assert.ok(rows.length);
  assert.deepEqual(shape(stage(rows, extra)), [['new', -1]]);
});
