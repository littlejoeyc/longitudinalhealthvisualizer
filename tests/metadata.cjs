// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {randomBytes, webcrypto} = require('node:crypto');
const source = ['src/import.js', 'src/vault.js'].map(path => fs.readFileSync(path, 'utf8')).join('\n');
const Vault = vm.runInNewContext("'use strict';\n" + source + '\nVault;',
  {crypto:webcrypto, TextEncoder, TextDecoder, atob, btoa}, {codeGeneration:{strings:false, wasm:false}});
const plain = value => JSON.parse(JSON.stringify(value));
const token = () => randomBytes(12).toString('hex');
const bad = /invalid, missing or unexpected fields/;
const legacy = {date:'About spring', text:'Ask for a copy', kind:'Question'};
const visit = {date:'2024-02-29', text:token(), kind:'Visit', id:Vault.newId(), revision:Vault.newId()};
const evidence = {
  date:visit.date, text:token(), kind:'Report', id:Vault.newId(), revision:Vault.newId(),
  source:token(), author:token(), specialty:token(), status:token(), visitId:visit.id, topic:token()
};
const medication = {
  ...evidence, text:'Discuss at visit', kind:'Medication', id:Vault.newId(), revision:Vault.newId()
};
const review = {
  name:token(), state:'active', priority:'first', decision:token(), monitoring:token() + '\n' + token(),
  followUp:token(), question:token(), teenQuestion:token(), group:token(), evidenceId:evidence.id,
  evidenceRevision:evidence.revision, reviewedRevision:medication.revision
};
const entry = {...medication, review};
const record = {rows:[], notes:[legacy, visit, evidence, entry], history:[], patient:token()};

function validate() {
  const ids = new Set(Array.from({length:128}, () => Vault.newId()));
  assert.equal(ids.size, 128);
  for (const id of ids) assert.match(id, /^[a-f0-9]{32}$/);
  const canonical = Vault.record(record);
  assert.deepEqual(plain(canonical), record);
  assert.notEqual(canonical.notes[3].review, review);
  assert.deepEqual(plain(Vault.note(legacy)), legacy);
  assert.throws(() => Vault.record({...record, notes:[visit, {...evidence, visitId:token(), id:visit.id}]}), bad);
  const stripped = {date:entry.date, kind:entry.kind, text:entry.text};
  // Byte-for-byte equality also catches disclosure inside comments or attributes.
  for (const demo of [true, false]) {
    assert.equal(Vault.report([], [entry], demo), Vault.report([], [stripped], demo));
  }
  const limits = {id:80, revision:80, source:200, author:160, specialty:120, status:80, visitId:80, topic:160};
  const invalid = [undefined, null, [], {}, 1, true, '\x00', 'a\x7f', 'a\x9f', 'a\udfff', 'a\u202e', 'a\ufeff'];
  for (const [key, size] of Object.entries(limits)) {
    const apply = value => Vault.note({...evidence, [key]:value});
    assert.equal(apply('a'.repeat(size))[key].length, size);
    for (const value of [...invalid, '', ' ', 'a'.repeat(size+1), 'a\nb', 'a\tb', 'a\rb', 'a\u2029b']) {
      assert.throws(() => apply(value), bad);
    }
  }
  for (const patch of [
    {id:'A B'}, {revision:'a/b'}, {visitId:'<bad>'}, {visitId:evidence.id},
    {extra:token()}, {review}, JSON.parse('{"__proto__":{}}')
  ]) assert.throws(() => Vault.note({...evidence, ...patch}), bad);
  for (const key of ['id', 'revision']) {
    const copy = {...entry};
    delete copy[key];
    assert.throws(() => Vault.note(copy), bad);
  }
  const change = patch => Vault.note({...entry, review:{...review, ...patch}});
  for (const key of Object.keys(review)) {
    const copy = {...review};
    delete copy[key];
    assert.throws(() => Vault.note({...entry, review:copy}), bad);
    for (const value of invalid) assert.throws(() => change({[key]:value}), bad);
  }
  for (const value of [null, [], {}, 'active', 0]) {
    assert.throws(() => Vault.note({...entry, review:value}), bad);
  }
  for (const patch of [
    {extra:token()}, {name:' '}, {name:'a\nb'}, {state:'other'}, {priority:'other'}, {group:'a\tb'},
    {evidenceId:entry.id}, {evidenceId:''}, {evidenceId:'a/b'}, {evidenceRevision:''},
    {reviewedRevision:'a b'}, {evidenceRevision:'x'.repeat(81)}, {evidenceSnapshot:evidence.text}
  ]) assert.throws(() => change(patch), bad);
  for (const key of ['name', 'group', 'decision', 'monitoring', 'followUp', 'question', 'teenQuestion']) {
    const limit = ['name', 'group'].includes(key) ? 120 : 600;
    const valid = (limit === 600 ? '🤝\n' : '🤝').padEnd(limit, 'a');
    assert.equal(change({[key]:valid}).review[key], valid);
    assert.throws(() => change({[key]:valid + 'a'}), bad);
  }
  for (const state of ['active', 'unclear', 'inactive', 'historical']) {
    for (const priority of ['first', 'next', 'later']) {
      const blank = {name:'Example', state, priority, decision:'', monitoring:'', followUp:'',
        question:'', teenQuestion:'', group:'', evidenceId:'', evidenceRevision:'', reviewedRevision:''};
      assert.deepEqual(plain(change(blank).review), blank);
    }
  }
}

async function roundTrips() {
  const pass = token() + token();
  const before = JSON.stringify(record);
  const protectedFile = await Vault.seal(record, pass);
  assert.equal(JSON.parse(protectedFile).format, 'lhv-1');
  for (const marker of [pass, record.patient, entry.id, evidence.text, evidence.author, review.name, review.question]) {
    assert.ok(!protectedFile.includes(marker));
  }
  const opened = await Vault.open(protectedFile, pass);
  assert.equal(JSON.stringify(opened), before);
  const [, , source, linked] = opened.notes;
  assert.equal(linked.review.evidenceId, source.id);
  assert.equal(linked.review.evidenceRevision, source.revision);
  assert.equal(linked.review.reviewedRevision, linked.revision);
  assert.ok(!Vault.report([], [linked], false).includes(source.text));

  // The source can change or disappear. Never rewrite an earlier review as current.
  const edited = {...source, text:token(), revision:Vault.newId()};
  for (const notes of [[visit, edited, linked], [visit, linked]]) {
    const next = {...opened, notes};
    const saved = await Vault.open(await Vault.seal(next, pass), pass);
    assert.deepEqual(plain(saved), plain(next));
    assert.ok(!JSON.stringify(saved).includes(source.text));
    assert.notEqual(saved.notes.at(-1).review.evidenceRevision, edited.revision);
  }
  assert.equal(JSON.stringify(record), before);
  console.log('Note metadata, review links and minimal summaries passed');
}

validate();
roundTrips().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
