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
assert.match(Care.view(privateView).textContent, /No saved reviews or medication notes/);
{
  const order={kind:'Order',id:'med1',date:'2021-01-18',status:'cancelled',topic:'Fictional item',text:'Not given',source:'MedicationRequest/med1'};
  const orders=context([order]);
  orders.sourced=()=>true;
  const page=Care.view(orders);
  assert.match(page.textContent,/Orders and requests \(1\)/);
  assert.doesNotMatch(page.textContent,/No medication entries/);
  const section=find(page,'details').find(n=>n.textContent.includes('Orders and requests'));
  section.open=true;
  section.attrs.ontoggle();
  click(section,'2021-01-18 · cancelled · Fictional item');
  assert.equal(orders.opened,order);
}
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

// Run all authored cases through the gallery and the ordinary import route.
// The fixture builder uses only the public tables. It is optional in a viewer-only kit.
function gallery() {
  if (!fs.existsSync('gallery')) return;
  const profiles = JSON.parse(require('node:child_process').execFileSync('python3', ['-B','-c',
    'import sys,json;sys.path.insert(0,"scripts");import practice;print(json.dumps(practice.profiles()))'
  ], {encoding:'utf8',maxBuffer:4_000_000}));
  const modules = ['import','catalog','dimensions','ledger','withdraw','vault','analysis','care','episodes','practice']
    .map(n => fs.readFileSync('src/' + n + '.js','utf8')).join('\n;\n')
    .replace('/*@@CASES@@*/ []','fixtureProfiles');
  const {Care,Ledger,Practice,Episodes} = vm.runInNewContext(modules + '\n;({Care,Ledger,Practice,Episodes})',
    {fixtureProfiles:profiles,crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,btoa,atob});
  const counts = {gut:[2,2,2,4],move:[3,2,2,3],heart:[1,1,2,6]};
  let prompts = 0, comparisons = 0, pending = 0;
  for (const p of profiles) {
    const record = Practice.open(p);
    // Client.start gives each top-level note a fresh object.
    const notes = record.notes.map(n => ({...n}));
    const before = JSON.stringify(notes);
    const x = context(notes,true), screen = Care.view(x);
    const [a,u,i,h] = counts[p.key];
    for (const text of ['Active (' + a + ')','Unclear (' + u + ')','Inactive (' + i + ')','Historical (' + h + ')'])
      assert.ok(screen.textContent.includes(text));
    assert.match(screen.textContent,/fictional reviews with matching sources/);
    assert.doesNotMatch(screen.textContent,/Needs review|Edit review|Add review/);
    for (const n of notes.filter(n => n.review)) {
      comparisons++;
      const checked = Care.checkReview(n,notes);
      assert.equal(checked.issue,'');
      assert.equal(checked.state,n.review.state);
      assert.equal(checked.source.id,n.review.evidenceId);
      assert.ok(checked.source.date <= n.date);
      if (n.review.state !== 'historical') assert.equal(n.review.reviewedRevision,'');
      if (!n.review.question) continue;
      const card = find(screen,'article').find(c => c.textContent.includes(n.review.question));
      click(card,'Open source');
      assert.equal(x.opened,checked.source);
      for (const [who,message] of [['family',n.review.question],['teen',n.review.teenQuestion]]) {
        assert.ok(message);
        click(card,'Use ' + who + ' wording');
        assert.deepEqual([...x.drafts.values()],[message]);
        prompts++;
      }
      click(card,'Remove from visit');
      assert.equal(x.drafts.size,0);
      // A changed source or review cannot keep the label even under the same ID and revision.
      assert.ok(Care.checkReview(n,[n,{...checked.source,text:'Changed'}]).issue);
      assert.ok(Care.checkReview({...n,date:'2027-02-15'},notes).issue);
    }
    assert.equal(JSON.stringify(notes),before);
    const {format,patient,issuer,practice,encounters,warnings} = p.intake;
    const pkg = {format,patient,issuer,practice,encounters,warnings,notes:p.intake.notes,results:[]};
    const imported = Ledger.apply({rows:[],notes:[],history:[]},pkg);
    // A clone with all of the same IDs and labels is still an editable import.
    Care.practice(imported, JSON.parse(JSON.stringify(pkg.notes)));
    assert.doesNotMatch(Care.view(context(imported.notes)).textContent,/Use family wording|Use teen wording/);
    for (const n of imported.notes.filter(n => n.review && n.review.state !== 'historical')) {
      pending++;
      assert.ok(Care.checkReview(n,imported.notes).issue);
      assert.equal(n.review.reviewedRevision,'');
    }
    if (p.key === 'heart') {
      assert.match(screen.textContent,/Source date 2026-11-18 · Review date 2026-12-08/);
      const stay = notes.find(n => n.kind === 'Episode' && n.date === '2025-04-21');
      assert.equal(stay.id,'heart-166');
      assert.equal(stay.through,'2025-04-24');
      const linked = notes.filter(n => n.visitId === stay.id);
      assert.deepEqual(Array.from(linked,n => n.kind),['Treatment','Treatment','Treatment','Clinical note','Report']);
      assert.equal(linked[4].date,'2025-04-27');
      assert.match(linked[4].text,/cultures drawn April 21/);
      const treatments = Episodes.care(notes).get(stay.id);
      assert.deepEqual(Array.from(treatments.filter(item => item.note.kind === 'Treatment'),item => item.note.id),
        ['heart-167','heart-168','heart-169']);
    }
    assert.equal(notes.filter(n => n.review && Care.checkReview(n,notes).source.date < n.date).length,
      {gut:10,move:5,heart:10}[p.key]);
  }
  assert.deepEqual([comparisons,pending,prompts],[30,17,26]);
}
gallery();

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
