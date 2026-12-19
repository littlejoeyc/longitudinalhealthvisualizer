// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = ['import', 'vault', 'care'].map(n => fs.readFileSync('src/' + n + '.js', 'utf8')).join('\n;\n');
const {Care, Vault} = vm.runInNewContext(code + '\n;({Care,Vault})', {
  crypto: require('node:crypto').webcrypto, TextEncoder, TextDecoder, btoa, atob
});

// Exercise actual DOM callbacks with a small in-memory element tree.
function el(tag, attrs = {}, ...children) {
  const n = {
    tag, attrs, children: [], value: attrs.value ?? '', checked: false,
    setAttribute(name, value) { this.attrs[name] = value; },
    focus() { this.focused = true; },
    addEventListener(name, fn) { this.attrs['on' + name] = fn; },
    append(...content) { this.children.push(...content.flat(Infinity).filter(c => c != null && c !== false)); },
    replaceChildren(...content) { this.children = []; this.append(...content); },
    get textContent() { return this.children.map(c => c.textContent ?? c).join(' '); },
    set textContent(value) { this.replaceChildren(value); }
  };
  n.append(...children);
  if (tag === 'textarea') n.value = n.textContent;
  return n;
}
function find(n, tag) {
  return [n, ...n.children.filter(c => c.tag).flatMap(c => find(c, tag))].filter(c => c.tag === tag);
}
function context(notes, demo = false) {
  const drafts = new Map();
  const x = {
    data: {notes}, demo, drafts, el, alias: 'Example', state: {},
    div: (cls, ...children) => el('div', {class: cls}, children),
    line: t => el('p', {}, t), title: (t, tag = 'h2') => el(tag, {}, t),
    tag: t => el('span', {}, t), join: a => a.filter(Boolean).join(' · '),
    count: (n, label) => n + ' ' + label + (n === 1 ? '' : 's'),
    button: (t, click) => el('button', {onclick: click}, t),
    field: (t, input) => el('label', {}, t, input), check: (t, input) => el('label', {}, t, input),
    input: (type, attrs) => el('input', {type, ...attrs}),
    select: (name, options, value) => el('select', {name, value: options.some(([k]) => k === value) ? value : ''}),
    modal: (name, body) => { x.body = body; },
    form: (name, fn, ...children) => el('form', {submit: fn}, children),
    noteDetail: n => { x.opened = n; },
    saveNote: (n, previous, view) => { x.saved = {n, previous, view}; },
    setDraft: (key, t) => t ? drafts.set(key, t) : drafts.delete(key)
  };
  return x;
}
const click = (n, text) => find(n, 'button').find(b => b.textContent === text).attrs.onclick();
const field = (x, text) => find(x.body, 'label').find(label => label.children[0] === text).children[1];
const change = (x, text, value) => {
  const input = field(x, text);
  input.value = value;
  input.attrs.oninput();
};
const compare = x => find(x.body, 'input').find(n => n.attrs.type === 'checkbox');
const submit = x => x.body.attrs.submit()();
const notes = Care.demo();
const record = Vault.record({patient: 'Example', notes, rows: [], history: []});
const [source, active] = notes;
const before = JSON.stringify(notes);
assert.equal(record.notes.length, 10);
assert.equal(JSON.stringify(Care.demo()), before);
assert.ok(notes.every(n => n.id && n.revision));
for (const note of notes.filter(n => n.review)) {
  const checked = Care.checkReview(note, record.notes);
  assert.equal(checked.issue, '');
  assert.equal(checked.source.id, note.review.evidenceId);
  assert.equal(checked.state, note.review.state);
}

const demo = context(notes, true);
const screen = Care.view(demo);
assert.doesNotMatch(screen.textContent, /Add review|Edit review|Delete review|Add source/);
assert.match(screen.textContent, /Active \(1\).*Unclear \(1\).*Inactive \(1\).*Historical \(2\)/);
assert.match(screen.textContent, /Decision.*Monitoring.*Follow-up.*Optional visit question/);
assert.equal(find(screen, 'article').length, 5);
click(screen, 'Open source');
assert.equal(demo.opened, source);
assert.equal(demo.drafts.size, 0);
click(screen, 'Use family wording');
assert.deepEqual([...demo.drafts.values()], [active.review.question]);
click(screen, 'Use teen wording');
assert.deepEqual([...demo.drafts.values()], [active.review.teenQuestion]);
click(screen, 'Remove from visit');
assert.equal(demo.drafts.size, 0);
click(screen, 'Historical (2)');
assert.equal(find(screen, 'article').length, 2);
assert.match(screen.textContent, /Earlier visits · 2 records.*2024-10-18.*2024-08-02/);
assert.doesNotMatch(screen.textContent, /Example A/);
const search = find(screen, 'input').find(n => n.attrs.type === 'search');
search.value = '2024-10-18';
search.attrs.oninput();
assert.equal(find(screen, 'article').length, 1);
assert.match(screen.textContent, /Showing 1 of 5/);
search.value = 'no matches here';
search.attrs.oninput();
assert.match(screen.textContent, /No matching entries/);
click(screen, 'Show all');
assert.equal(find(screen, 'article').length, 5);
assert.ok(search.focused);
Care.edit(demo, active);
assert.equal(demo.body, undefined);
assert.equal(JSON.stringify(notes), before);

// A new revision, unavailable source, impossible chronology, unknown date,
// missing comparison or competing record cannot pass on a current label.
for (const [n, evidence] of [
  [active, []],
  [active, [{...source, revision: 'updated', text: 'A different account.'}]],
  [{...active, revision: 'updated'}, [source]],
  [{...active, review: {...active.review, reviewedRevision: ''}}, [source]],
  [{...active, date: '2025-02-29'}, [source]],
  [{...active, date: '2024-01-01'}, [source]],
  [active, [{...source, date: 'summer'}]],
  [active, [source, {...active, id: 'competing', review: {...active.review, state: 'inactive'}}]]
]) {
  const list = [n, ...evidence];
  const checked = Care.checkReview(n, list);
  assert.ok(checked.issue);
  assert.equal(checked.state, 'unclear');
  const display = Care.view(context(list));
  assert.match(display.textContent, /Active \(0\).*Needs review/);
  assert.doesNotMatch(display.textContent, /Use family wording|Use teen wording/);
  assert.ok(find(display, 'details').some(d => !d.attrs.open && d.textContent.includes(active.review.decision)));
}

const privateView = context([source]);
assert.match(Care.view(privateView).textContent, /No medication entries/);
Care.edit(privateView);
assert.throws(() => submit(privateView), /Enter a medication/);
change(privateView, 'Medication or treatment *', 'Fictional topic');
change(privateView, 'Review date', source.date);
change(privateView, 'Status as recorded', 'active');
change(privateView, 'Source note', source.id);
change(privateView, 'Decision', 'Example text.');
compare(privateView).checked = true;
change(privateView, 'Family wording', 'Can we compare our copies?');
assert.equal(compare(privateView).checked, false);
compare(privateView).checked = true;
submit(privateView);
const created = privateView.saved.n;
assert.equal(privateView.saved.view, 'meds');
assert.equal(privateView.saved.previous, null);
assert.equal(Care.checkReview(created, [source, created]).issue, '');
assert.ok(!JSON.stringify(created).includes(source.text));
assert.equal(created.review.evidenceRevision, source.revision);
assert.equal(created.review.reviewedRevision, created.revision);

// A date-only edit does not restore an earlier comparison.
privateView.data.notes.push(created);
Care.edit(privateView, created);
change(privateView, 'Review date', '2025-08-08');
submit(privateView);
const updated = privateView.saved.n;
assert.equal(updated.id, created.id);
assert.notEqual(updated.revision, created.revision);
assert.equal(privateView.saved.previous, created);
assert.equal(Care.checkReview(updated, [source, updated]).state, 'unclear');
assert.equal(updated.review.reviewedRevision, '');
Care.edit(privateView, updated);
compare(privateView).checked = true;
privateView.data.notes[0] = {...source, revision: 'edited'};
assert.throws(() => submit(privateView), /source changed/);

const noSources = context([]);
Care.edit(noSources);
change(noSources, 'Medication or treatment *', 'Unlinked example');
change(noSources, 'Status as recorded', 'active');
submit(noSources);
assert.equal(Care.checkReview(noSources.saved.n, []).state, 'unclear');
assert.equal(noSources.saved.n.review.evidenceId, '');
const raw = {date: 'Around spring', kind: 'Medication', text: 'Unconfirmed entry'};
assert.match(Care.view(context([raw])).textContent, /Unclear \(1\).*Unconfirmed entry/);
const extra = (id, priority) => ({...active, id, review: {...active.review, name: id, priority}});
const ordered = [source, extra('Z', 'later'), extra('B', 'first'), extra('A', 'first')];
const panel = Care.view(context(ordered));
assert.deepEqual(find(panel, 'h3').map(n => n.textContent), ['B', 'A', 'Z']);
const rendered = Care.view(context([source, extra('<em>Text</em>', 'first')]));
assert.match(rendered.textContent, /<em>Text<\/em>/);
assert.equal(find(rendered, 'em').length, 0);
async function roundTrip() {
  const secret = Vault.newId();
  const opened = await Vault.open(await Vault.seal(record, secret), secret);
  assert.equal(JSON.stringify(record), JSON.stringify(opened));
  for (const n of opened.notes.filter(n => n.review)) assert.equal(Care.checkReview(n, opened.notes).issue, '');
  const [evidence, n] = opened.notes;
  const summary = Vault.report([], [{date: '', kind: 'Question', text: n.review.teenQuestion}], false);
  assert.ok(summary.includes(n.review.teenQuestion));
  for (const omitted of [evidence.text, n.review.question, n.review.decision, n.id, n.revision])
    assert.ok(!summary.includes(omitted));
}
roundTrip().then(() => console.log('Medication review checks passed.')).catch(() => {
  console.error('Medication round trip failed.');
  process.exitCode = 1;
});
