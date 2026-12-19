// SPDX-License-Identifier: 0BSD
const Vault = (() => {
  // The version fixes the encoding, KDF, algorithm, tag length and schema.
  // Untrusted files cannot choose the work factor or trigger a weaker mode.
  const format = 'lhv-1';
  const maxFile = 32 * 1024 * 1024;
  const maxData = 24 * 1024 * 1024 - 1024;
  const rowFields = [
    'patient', 'date', 'time', 'test', 'value', 'unit', 'low', 'high',
    'source', 'flag', 'status', 'note', 'code', 'specimen', 'panel'
  ];
  const noteLimits = {
    id: 80, revision: 80, source: 200, author: 160, specialty: 120,
    status: 80, visitId: 80, topic: 160, through: 10, encounterKind: 40
  };
  const reviewLimits = {
    name: 120, state: 10, priority: 5, decision: 600, monitoring: 600,
    followUp: 600, question: 600, teenQuestion: 600, group: 120,
    evidenceId: 80, evidenceRevision: 80, reviewedRevision: 80
  };
  const own = (item, key) => Object.prototype.hasOwnProperty.call(item, key);

  function check(valid) {
    if (!valid) throw new Error('The record has invalid, missing or unexpected fields.');
  }

  function fields(item, names, optional = []) {
    check(item && typeof item === 'object' && !Array.isArray(item)
      && names.every(name => own(item, name))
      && Object.keys(item).every(key => names.includes(key) || optional.includes(key)));
  }

  function row(item) {
    fields(item, rowFields);
    check(rowFields.every(key => typeof item[key] === 'string'));
    const validated = Intake.row(item);
    // Saving and reopening must never silently change a recorded value.
    check(rowFields.every(key => item[key] === validated[key]));
    return validated;
  }

  function newId() {
    if (!globalThis.crypto?.getRandomValues) {
      throw new Error('Web Crypto is unavailable here. Open the offline app in a supported browser.');
    }
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function checkedText(value, limit, multiline = false) {
    check(typeof value === 'string' && value.length <= limit
      && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value)
      && (multiline || !/[\t\r\n\u2028\u2029]/.test(value)));
    return value;
  }

  function identifier(value) {
    check(/^[A-Za-z0-9._:-]{1,80}$/.test(value));
  }

  function review(item) {
    fields(item, Object.keys(reviewLimits));
    const validated = {};
    for (const [key, limit] of Object.entries(reviewLimits)) {
      const prose = ['decision', 'monitoring', 'followUp', 'question', 'teenQuestion'].includes(key);
      validated[key] = checkedText(item[key], limit, prose);
    }
    const {name, state, priority, evidenceId, evidenceRevision, reviewedRevision} = validated;
    check(name.trim() && ['active', 'unclear', 'inactive', 'historical'].includes(state)
      && ['first', 'next', 'later'].includes(priority));
    for (const token of [evidenceId, evidenceRevision, reviewedRevision]) {
      if (token) identifier(token);
    }
    // A changed or deleted source leaves the old link unresolved. Keep only
    // the tokens so the viewer can flag it without retaining the source text.
    check((!reviewedRevision || evidenceRevision) && (!evidenceRevision || evidenceId));
    return validated;
  }

  function note(item) {
    fields(item, ['date', 'text', 'kind'], [...Object.keys(noteLimits), 'review']);
    // Preserve the exact key order of older protected notes. Adding missing
    // IDs here would change their authenticated, canonical JSON on read.
    const validated = {
      date: checkedText(item.date, 80),
      text: checkedText(item.text, 4000, true),
      kind: checkedText(item.kind, 64)
    };
    check(validated.kind.trim() && validated.text.trim());
    for (const [key, limit] of Object.entries(noteLimits)) {
      if (!own(item, key)) continue;
      const value = checkedText(item[key], limit);
      check(value.trim());
      if (['id', 'revision', 'visitId'].includes(key)) identifier(value);
      validated[key] = value;
    }
    check(!validated.revision || validated.id);
    check(!validated.visitId || validated.visitId !== validated.id);
    if (validated.through || validated.encounterKind) {
      check(['Visit','Episode'].includes(validated.kind) && Intake.calendar(validated.date));
      if (validated.through) check(Intake.calendar(validated.through) && validated.through >= validated.date);
      if (validated.encounterKind) check(['Clinic','Therapy','Urgent','Emergency','Admission','Surgery','Follow-up',
        'Telehealth','Planned admission','Other'].includes(validated.encounterKind));
    }
    if (own(item, 'review')) {
      check(validated.kind === 'Medication' && validated.id && validated.revision);
      validated.review = review(item.review);
      check(validated.review.evidenceId !== validated.id);
    }
    return validated;
  }

  // A print selection may consist solely of notes. It never needs an alias.
  function selection(results, entries, ledger = false, print = false) {
    check(Array.isArray(results) && results.length <= 5000
      && Array.isArray(entries) && entries.length <= 1000);
    const rows = Array.from(results, row);
    const notes = Array.from(entries, note);
    const ids = new Set();
    for (const {id} of notes) {
      if (!id) continue;
      check(!ids.has(id));
      ids.add(id);
    }
    // A ledger also validates the source IDs of separate, simultaneous
    // draws. Legacy records still require distinct eight-field identities.
    if (print && typeof Ledger !== 'undefined') Ledger.printSelection(results);
    else if (rows.length && !ledger) {
      const staged = Intake.stage([], rows);
      check(staged.length === rows.length && staged.every(entry => entry.kind === 'new'));
    }
    return {rows, notes};
  }

  function focus(input, data) {
    fields(input, ['question', 'keys', 'start', 'end']);
    const question = checkedText(input.question, 600, true);
    const start = checkedText(input.start, 10), end = checkedText(input.end, 10);
    check((!start && !end) || (Intake.calendar(start) && Intake.calendar(end) && start <= end));
    check(Array.isArray(input.keys) && input.keys.length <= 8
      && Object.keys(input.keys).length === input.keys.length);
    // Match the exact series key against current rows without parsing arbitrary
    // JSON from a saved selection. A replaced result may have changed units.
    const current = new Set(data.rows.map(r => data.ledger
      ? Ledger.series(data, r)
      : JSON.stringify([r.test, r.unit, r.source, r.specimen, r.code])));
    const keys = Array.from(input.keys, key => checkedText(key, 5000));
    check(new Set(keys).size === keys.length && keys.every(key => current.has(key)));
    return {question, keys, start, end};
  }

  function record(input) {
    const named = input && own(input, 'patient');
    fields(input, named ? ['rows', 'notes', 'history', 'patient'] : ['rows', 'notes', 'history'],
      named ? ['focus','links','ledger'] : []);
    check(Array.isArray(input.history) && input.history.length <= 10000);
    const {rows, notes} = selection(input.rows, input.notes, own(input,'ledger'));
    const history = Array.from(input.history, row);
    if (typeof Ledger !== 'undefined' && !own(input,'ledger')) {
      check(!Ledger.practiceAlias(input.patient || rows[0]?.patient));
    }
    // Only replacements enter history. Every revision needs a current
    // counterpart, using the same fields as Intake.stage (including patient).
    const identity = r => JSON.stringify([
      r.patient, r.date, r.time, r.source, r.test, r.code, r.specimen, r.panel
    ]);
    const current = new Set(rows.map(identity));
    // Ledger records also retain prior versions with a corrected collection
    // time, source or label. Validate those against the stable identifier.
    if (!own(input, 'ledger')) check(history.every(r => current.has(identity(r))));
    // A saved note always belongs to one alias, even before the first result.
    if (!named) {
      check(rows.length || !notes.length);
      return {rows, notes, history};
    }
    const {patient} = input;
    check(patient === Intake.patient(patient) && (!rows.length || rows[0].patient === patient));
    const validated = {rows, notes, history, patient};
    if (own(input, 'ledger')) {
      validated.ledger = Ledger.validate(input.ledger, {...validated,links:input.links});
      current.clear();
      for (const r of rows) current.add(Ledger.key(validated,r));
    }
    if (own(input, 'focus')) validated.focus = focus(input.focus, validated);
    if (own(input,'links')) {
      const visits = new Set(notes.filter(n => n.id && ['Visit','Episode'].includes(n.kind)
        && Intake.calendar(n.date)).map(n => n.id));
      const used = new Set();
      check(Array.isArray(input.links) && input.links.length <= rows.length);
      validated.links = Array.from(input.links, link => {
        fields(link, ['key','visitId','lab']);
        const {key,visitId,lab} = link;
        check(current.has(key) && visits.has(visitId) && !used.has(key) && typeof lab === 'boolean');
        used.add(key);
        return {key,visitId,lab};
      });
    }
    return validated;
  }

  function base64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 16384) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    }
    return btoa(binary);
  }

  function decode(value) {
    const binary = atob(value);
    check(btoa(binary) === value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; ++i) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function envelope(salt, iv, ciphertext) {
    return JSON.stringify({format, salt, iv, ciphertext});
  }

  function unpack(text) {
    check(typeof text === 'string' && text.length <= maxFile);
    // Parse only the four flat strings written by envelope(). Avoid parsing
    // arbitrary nested JSON before authentication. decode() checks padding.
    const match = /^\{"format":"([^"]{5})","salt":"([^"]{24})","iv":"([^"]{16})","ciphertext":"([^"]+)"\}$/.exec(text);
    check(match && match[1] === format);
    const [, , salt, iv, ciphertext] = match;
    const data = {salt: decode(salt), iv: decode(iv), ciphertext: decode(ciphertext)};
    check(data.salt.length === 16 && data.iv.length === 12
      && data.ciphertext.length > 16 && data.ciphertext.length <= maxData + 16);
    return data;
  }

  function requireCrypto(password) {
    if (!globalThis.crypto?.subtle || !globalThis.crypto.getRandomValues) {
      throw new Error('Web Crypto is unavailable here. Open the offline app in a supported browser.');
    }
    if (typeof password !== 'string' || password.length > 1024 || !password.trim()
      || /[\ud800-\udfff]/u.test(password) || [...password].length < 12) {
      throw new Error('Use at least 12 characters and at most 1,024 UTF-16 units, including a non-space character.');
    }
  }

  async function keyFor(password, salt, use) {
    const raw = new TextEncoder().encode(password);
    try {
      const material = await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        {name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256'},
        material, {name: 'AES-GCM', length: 256}, false, [use]
      );
    } finally {
      raw.fill(0);
    }
  }

  function algorithm(iv) {
    return {name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(format), tagLength: 128};
  }

  async function seal(input, password) {
    requireCrypto(password);
    const data = new TextEncoder().encode(JSON.stringify(record(input)));
    try {
      if (data.length > maxData) throw new Error('The record is too large for an encrypted file.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await keyFor(password, salt, 'encrypt');
      const encrypted = await crypto.subtle.encrypt(algorithm(iv), key, data);
      return envelope(base64(salt), base64(iv), base64(new Uint8Array(encrypted)));
    } finally {
      data.fill(0);
    }
  }

  async function open(text, password) {
    requireCrypto(password);
    let data;
    try {
      const {salt, iv, ciphertext} = unpack(text);
      const key = await keyFor(password, salt, 'decrypt');
      data = new Uint8Array(await crypto.subtle.decrypt(algorithm(iv), key, ciphertext));
      const json = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(data);
      const parsed = JSON.parse(json);
      const validated = record(parsed);
      // Compare against the original authenticated schema before upgrading a
      // legacy gallery record. Only the verified pair can add this one field.
      let canonical = validated;
      if (validated.ledger?.practice && !own(parsed.ledger,'practice')) {
        const ledger = {...validated.ledger};
        delete ledger.practice;
        canonical = {...validated,ledger};
      }
      check(json === JSON.stringify(canonical));
      return validated;
    } catch {
      throw new Error('Could not open this file. Check the password and use an intact, supported encrypted file.');
    } finally {
      if (data) data.fill(0);
    }
  }

  const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
  const escape = value => value.replace(/[&<>"']/g, ch => entities[ch]);

  function resultLine(r, label) {
    const detail = (label, value) => value ? `<small>${label ? label + ' ' : ''}${escape(value)}</small>` : '';
    return `<tr>
      <td>${escape(r.date)}${detail('', r.time)}</td>
      <th scope="row">${escape(r.test)}${detail('Code', r.code)}${detail('Specimen', r.specimen)}${detail('Panel', r.panel)}</th>
      <td>${escape(r.value || '—')} ${escape(r.unit)}${detail('Flag', r.flag)}</td>
      <td>${detail('Low', r.low)}${detail('High', r.high)}${r.low || r.high ? '' : '—'}</td>
      <td>${escape(r.source)}${detail('', r.status)}${detail('', label)}</td>
    </tr>`;
  }

  function noteBlock(n, label) {
    // Print engines can fragment a single article taller than a sheet.
    // Keep a fiction label with each short continuation, including pasted
    // multiline text. Leave the selected text (and personal notes) intact.
    const parts=[];
    if (!label) parts.push(n.text);
    else {
      let chunk='', lines=0;
      for (const token of n.text.match(/\r\n|[\r\n]|[^\S\r\n]|\S{1,90}/gu) || []) {
        if (chunk && (lines>=17 || chunk.length+token.length>760)) {
          parts.push(chunk); chunk=''; lines=0;
        }
        chunk+=token;
        if (/^[\r\n]/.test(token)) lines++;
      }
      if (chunk || !parts.length) parts.push(chunk);
    }
    return parts.map((part,i)=>`<article><h3>${label ? label + ' · ' : ''}${escape(n.kind)} · ${escape(n.date || 'Undated')}${i ? ' · continued' : ''}</h3><p>${escape(part)}</p></article>`).join('');
  }

  function report(selectedRows, selectedNotes, isDemo, isPractice = false) {
    check(typeof isDemo === 'boolean' && typeof isPractice === 'boolean');
    const {rows, notes: entries} = selection(selectedRows, selectedNotes, false, true);
    // Copy only the selected qualitative finding. Never substitute a comment,
    // and keep the original data and numeric eligibility unchanged.
    if (typeof Ledger !== 'undefined') rows.forEach((r,i) => {
      const value = Ledger.qualitative(selectedRows[i]);
      if (value) {
        r.value = value;
        r.status = 'qualitative';
      }
    });
    // Give the printable template only the explicitly selected note fields.
    const notes = entries.map(({date, text, kind}) => ({date, text, kind}));
    check(rows.length || notes.length);
    const practice = isPractice || (typeof Ledger !== 'undefined' && Ledger.practiceAlias(rows[0]?.patient));
    const label = isDemo ? 'Fictional demo' : practice ? 'Fictional practice' : '';
    const heading = isDemo ? 'Demo · Fictional visit summary' : practice ? 'Fictional practice · Visit summary' : 'Visit summary';
    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<title>${heading}</title>
<style>
@page { margin: 15mm }
body { max-width: 64rem; margin: 2rem auto; padding: 0 1rem; font: 100%/1.45 system-ui,sans-serif; color: #17323c }
header { border-top: 4px solid #17645e; padding-top: 1rem }
h1,h2,h3,p { margin: 0 0 .5rem }
h1 { font-size: 1.8rem; letter-spacing: -.02em }
h2 { font-size: 1.2rem; margin-top: 1.6rem }
h3 { color: #17645e; font-size: 1rem }
header p,footer,small { font-size: .9em; color: #40565d }
div { overflow-x: auto }
table { width: 100%; min-width: 40rem; border-collapse: collapse; table-layout: fixed; font-variant-numeric: tabular-nums }
td,th { padding: .6rem .4rem; text-align: left; vertical-align: top; border-bottom: 1px solid #bdcdd0 }
thead th { border-bottom: 2px solid #17645e; color: #17645e }
thead th:nth-child(2) { width: 26% }
thead th:nth-child(4) { width: 14% }
small { display: block; font-weight: 400 }
article,footer { border-top: 1px solid #bdcdd0; padding: .85rem 0 }
article p { white-space: pre-wrap }
article,td,th { overflow-wrap: anywhere }
footer { margin-top: 1.6rem }
@media print {
  body { color: black; font-size: 10pt; margin: 0; padding: 0 }
  table { min-width: 0 }
  thead { display: table-header-group }
  div { overflow: visible }
  tr,article { break-inside: avoid }
  h2,h3 { break-after: avoid }
}
</style></head><body>
<header><h1>${heading}</h1>
${label ? '<p><strong>Invented example. Do not use for patient care.</strong></p>' : ''}
<p>Selected results and notes only. This copy is unencrypted.</p></header>
${rows.length ? `<section><h2 id="results">Results (${rows.length})</h2>
<div role="region" aria-labelledby="results" tabindex="0"><table aria-labelledby="results">
<thead><tr><th scope="col">Collected</th><th scope="col">Test</th><th scope="col">Result</th><th scope="col">Reference</th><th scope="col">Source and status${label ? '<small>' + label + '</small>' : ''}</th></tr></thead>
<tbody>${rows.map(r => resultLine(r,label)).join('')}</tbody></table></div></section>` : ''}
${notes.length ? `<section><h2>Notes (${notes.length})</h2>
<p>Note dates may be approximate.</p>${notes.map(n => noteBlock(n,label)).join('')}</section>` : ''}
<footer>${label ? label + '. ' : ''}Patient alias, result comments and revision history are omitted. Notes include only the date, type and selected text. Selected text may contain identifying details. Check PDF properties for a name or other personal details before sharing.</footer>
</body></html>`;
  }

  return Object.freeze({seal, open, report, newId, note, record});
})();
