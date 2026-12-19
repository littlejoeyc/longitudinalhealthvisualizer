// SPDX-License-Identifier: 0BSD
// Exercise note navigation with a small, inert DOM stand-in. No browser or package installation needed.
'use strict';
const assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const code = ['import', 'notebook'].map(name => fs.readFileSync('src/' + name + '.js', 'utf8')).join('\n');
const { Intake, Notebook } = vm.runInNewContext(code + '\n;({ Intake, Notebook })');

function el(name, attrs = {}, ...children) {
  const node = {
    name, attrs, open: !!attrs.open, value: attrs.value, focus() {},
    setAttribute(key, value) { this.attrs[key] = value; },
    replaceChildren(...items) { this.content = []; this.append(...items); },
    append(...items) { this.content.push(...items.flat(Infinity).filter(v => v != null && v !== false)); },
    get textContent() { return this.content.map(x => x.textContent ?? x).join(' '); },
    set textContent(value) { this.replaceChildren(value); },
    all(tag) {
      return (this.name === tag ? [this] : []).concat(this.content.flatMap(c => c.all?.(tag) || []));
    },
    fire(action = 'onclick', value) {
      if (value !== undefined) this.value = value;
      this.attrs[action]({ currentTarget: this, target: this });
    }
  };
  node.replaceChildren(...children);
  return node;
}

const day = '2024-02-29';
const notes = [
  { kind: 'Visit', id: 'v', date: day, text: 'Visit body', source: 'West' },
  { kind: 'Episode', date: day, text: 'Separate episode' },
  { kind: 'Question', date: day, visitId: 'v', topic: 'Test A', source: 'West', status: 'Open',
    author: 'Team A', specialty: 'Testing', text: 'Check the <b>label</b> and Test B?' },
  { kind: 'Evidence', visitId: 'v', date: '2024-03-01', text: 'Linked evidence', status: 'Signed' },
  { kind: 'Order', date: 'Around 2024-02-29', topic: 'Test A', text: 'Different order' },
  { kind: 'Report', date: '2025-02-29', text: 'Invalid calendar day', visitId: 'orphan' },
  { kind: 'Missing report', date: '', text: 'Unlinked gap', visitId: 'orphan' },
  { kind: 'Treatment', date: '2024-02-01', text: 'Care context' },
  { kind: 'Medication', date: '', text: 'Legacy medication note' },
  { kind: 'Medication', date: day, text: 'Review only', review: {} }
];
const row = (test, source, date = day) => Intake.row({patient:'Synthetic', date, source,
  test, value:'<3', unit:'units', status:'corrected'});
const rows = [row('Test A','East'), row('Test A','West'), row('Test B','East','2024-02-01'),
  row('Test','East','2024-01-01'), row('est','East','2024-01-01'), row('A','East','2024-01-01')];
const original = JSON.stringify({notes, rows});
const events = [];
const record = (e, value) => events.push([e, value]);
const x = {
  el, demo: true, state: {}, data: {notes, rows}, dayRange: [day, day],
  div: (cls, ...children) => el('div', {class: cls}, children),
  title: (v, tag = 'h2') => el(tag, {}, v), line: v => el('p', {}, v), tag: v => el('span', {}, v),
  count: (num, noun) => num + ' ' + noun + (num === 1 ? '' : 's'), join: v => v.filter(Boolean).join(' · '),
  button: (v, onclick) => el('button', {onclick}, v),
  field: (v, input) => el('label', {}, v, input), check: (v, b) => el('label', {}, v, b),
  select: (label, options, value, onchange) => el('select', {label, options, value, onchange}),
  input: (type, attrs) => el('input', {type, ...attrs}),
  include: n => el('input', {type:'checkbox', item:n}), editNote: n => record('edit', n),
  removeNote: n => record('delete', n), noteDetail: n => record('note', n),
  detail: r => record('result', r), go: target => record('go', target), addData: target => record('add', target),
  groupRows: () => rows.map(r => ({test:r.test, rows:[r]})),
  when: r => r.date, valueOf: r => r.value + ' ' + r.unit,
  chart: rs => el('chart', {rows:rs}), resultsTable: rs => el('table', {rows:rs}),
  modal: (title, body) => record(title, body)
};
let page = Notebook.view(x);
const cards = () => page.all('article');
const button = (pattern, root = page) => root.all('button').find(n => pattern.test(n.textContent));
const choose = (name, value) => page.all('select').find(n => n.attrs.label === name).fire('onchange', value);
const search = term => page.all('input').find(n => n.attrs.type === 'search').fire('oninput', term);
const reset = () => button(/^Reset$/).fire();
const expand = card => {
  const d = card.all('details')[0];
  d.open = true;
  d.fire('ontoggle');
  return d;
};
const question = () => cards().find(n => n.all('h3')[0].textContent === 'Question');

assert.equal(cards().length, 9);
assert.equal(cards()[0].all('h3')[0].textContent, 'Evidence');
assert.match(page.textContent, /Open · 1/);
assert.match(page.textContent, /No status recorded · 7/);
assert.doesNotMatch(page.textContent, /Review only/);
assert.match(page.textContent, /Legacy medication note/);
assert.equal(page.all('b').length, 0);
assert.match(question().textContent, /<b>label<\/b>/);
assert.equal(question().all('input')[0].attrs.item, notes[2]);
assert.ok(!button(/^(Edit|Delete)$/));
button(/medication review/).fire();
assert.deepEqual(events.pop(), ['go','meds']);

const context = expand(question());
assert.match(context.textContent, /Linked visit or episode \(1\)/);
assert.match(context.textContent, /Other notes linked to the same visit or episode \(1\)/);
assert.match(context.textContent, /Other notes with the same topic \(1\)/);
assert.match(context.textContent, /Other notes on this date \(1\)/);
assert.match(context.textContent, /Results on this date \(2\)/);
assert.match(context.textContent, /Test names in this note or topic · all dates \(4\)/);
assert.doesNotMatch(context.textContent, /Review only|Invalid calendar day|Unlinked gap/);
button(/Linked evidence/, context).fire();
assert.equal(events.pop()[1], notes[3]);
button(/<3 units.*West.*corrected/, context).fire();
assert.equal(events.pop()[1], rows[1]);
button(/Test A units · West/, context).fire();
const [series, modal] = events.pop();
assert.equal(series, 'Test A');
assert.equal(modal.all('table')[0].attrs.rows[0], rows[1]);
assert.equal(modal.all('chart')[0].attrs.rows.length, 1);

button(/^Visits & episodes/).fire();
assert.equal(cards().length, 2);
const visit = expand(cards().find(c => c.all('h3')[0].textContent === 'Visit'));
assert.match(visit.textContent, /Notes linked to this visit \(2\)/);
assert.match(visit.textContent, /Other notes on this date \(1\)/);
assert.match(visit.textContent, /Linked evidence/);
button(/^Investigation/).fire();
assert.equal(cards().length, 6);
assert.match(page.textContent, /Care context/);
const orphan = expand(cards().find(c => c.all('h3')[0].textContent === 'Report'));
assert.match(orphan.textContent, /unavailable/);
assert.doesNotMatch(orphan.textContent, /Unlinked gap|Results on this date/);
assert.match(orphan.textContent, /Same-day matches are off/);

reset();
search('TEAM LABEL West');
assert.equal(cards().length, 1);
assert.ok(question());
search('');
for (const [name, value] of [['Note type','Question'],['Provider or author','Team A'],['Topic','Test A'],
  ['Status','Open'],['Specialty','Testing'],['Institution or source','West']]) {
  choose(name, '+' + value);
  assert.equal(cards().length, ['Topic', 'Institution or source'].includes(name) ? 2 : 1);
  assert.ok(question());
  choose(name, '-');
  assert.ok(!question());
  choose(name, '');
}
choose('Note dates','window');
assert.equal(cards().length, 3);
choose('Note dates','custom');
const [from, through] = page.all('input').filter(n => n.attrs.type === 'date');
from.fire('onchange', day);
through.fire('onchange','2024-03-01');
assert.equal(cards().length, 4);
through.fire('onchange','2024-02-28');
assert.equal(cards().length, 0);
assert.match(page.textContent, /valid date range/);
choose('Note dates','uncertain');
assert.equal(cards().length, 4);
assert.ok(cards().every(c => !c.all('time').length));
button(/^Question \(1\)$/).fire();
assert.equal(cards().length, 1);
assert.ok(question());
reset();
choose('Sort notes','old');
assert.match(cards()[0].textContent, /Care context/);
assert.equal(cards().at(-1).all('time').length, 0);
assert.equal(JSON.stringify({notes, rows}), original);

page = Notebook.view({...x, demo:false, state:{}, data:{rows:[], notes:Array(13).fill(notes[1])}});
assert.equal(cards().length, 12);
button(/^Next$/).fire();
assert.equal(cards().length, 1);
button(/^Edit$/).fire();
assert.equal(events.pop()[1], notes[1]);
button(/^Delete$/).fire();
assert.equal(events.pop()[0], 'delete');
page = Notebook.view({...x, demo:false, data:{notes:[], rows:[]}});
button(/^Add note$/).fire();
assert.deepEqual(events.pop(), ['add','note']);
console.log('Notebook checks passed.');
