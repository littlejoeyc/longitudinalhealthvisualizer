// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), check = require('node:assert/strict');

// Exercise the UI by activating the controls it actually renders.
const children = array => array.flat(Infinity).filter(c => c != null && c !== false);
const walk = n => typeof n === 'object' ? [n, ...n.children.flatMap(walk)] : [];
function el(name, attrs = {}, ...nodes) {
  return { name, attrs, ...attrs, children: children(nodes),
    focus() {}, scrollIntoView() {},
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(k, fn) { this.attrs['on' + k] = fn; },
    append(...items) { this.children.push(...children(items)); },
    replaceChildren(...items) { this.children = children(items); },
    querySelector(selector) { return walk(this).find(c => c.attrs['data-tr'] === selector.split('"')[1]); },
    get text() { return this.children.map(c => typeof c === 'object' ? c.text : c).join(' '); }
  };
}
const div = (cls, ...items) => el('div', { class: cls }, items);
const document = { createElementNS: (ns, name) => el(name) };
const Plot = { view: (x, groups, range, options) => el('plot', { groups, range, options }) };
const Analysis = { view: (x, groups, range, mode) => el('analysis', { groups, range, mode }) };
const code = ['import', 'catalog', 'trends'].map(f => fs.readFileSync('src/' + f + '.js', 'utf8')).join('\n');
const { Trends, Catalog } = vm.runInNewContext(code + '\n;({ Trends, Catalog })', { document, Plot, Analysis });
const same = (a, b) => check.deepEqual(JSON.parse(JSON.stringify(a)), b);
const demo = Catalog.demo();
demo.notes.push({ date: '2025-02-29', kind: 'Other', text: 'Invalid' },
  { date: '2024-02', kind: 'Other', text: 'Partial date' },
  { date: '2025-08-07', kind: 'Visit', text: 'Another note' });
const snapshot = JSON.stringify(demo);
const groups = [...new Set(demo.rows.map(row => row.test))].map(test => {
  const rows = demo.rows.filter(r => r.test === test);
  return { key: test, test, group: Catalog.group(rows[0]), rows, keywords: rows.map(r => Catalog.search(r).toLowerCase()) };
});
let popup, opened;
const x = { data: demo, demo: true, state: {}, el, div, dayRange: null,
  groupRows: () => groups,
  line: t => el('p', {}, t), title: t => el('h2', {}, t), tag: t => el('span', {}, t),
  input: (type, opts) => el('input', { type, ...opts }),
  select: (label, items, value, onchange) => el('select', { label, value, onchange, items }),
  button: (label, onclick) => el('button', { onclick }, label),
  field: (name, control) => div('', name, control),
  join: a => a.filter(Boolean).join(' · '),
  count: (n, what) => n + ' ' + what + (n === 1 ? '' : 's'),
  detail: r => { opened = r; }, noteDetail: n => { opened = n; },
  modal: (name, body) => { popup = body; }, dismiss: () => { popup = null; },
  setDayRange: d => { x.dayRange = d; }, notify: text => { x.message = text; },
  resultsTable: rows => el('table', { rows }), valueOf: r => r.value + ' ' + r.unit,
  interval: r => r.low + ' to ' + r.high
};
let root = Trends.view(x);
const find = id => root.querySelector('[data-tr="' + id + '"]');
const click = id => { const b = find(id); check.ok(!b.disabled); b.onclick(); };
const change = (id, value) => find(id).onchange({ target: { value } });
const plots = () => walk(root).filter(c => c.name === 'plot');
const byClass = name => walk(root).filter(c => c.class === name);
const custom = (a, b) => {
  click('dates');
  const [from, to] = walk(popup).filter(n => n.type === 'date');
  from.value = a; to.value = b;
  walk(popup).find(n => n.name === 'button' && n.text === 'Apply dates').onclick();
};

for (const d of ['2024-02-29','0001-01-01','9999-12-31']) check.ok(Trends.day(d));
for (const d of ['2025-02-29','2024-04-31','0000-01-01','2024-01','yesterday','']) check.ok(!Trends.day(d));
same(Trends.flags([{ flag: 'H' }, { flag: 'low' }, { flag: 'Critical high' }, { flag: 'n' },
  { flag: 'L', status: 'missing' }, { flag: 'unclear' }, { value: '99', high: '3' }]),
{ flagged: 3, normal: 1, missing: 1, unclassified: 2 });
check.equal(plots().length, 1);
check.equal(plots()[0].options.advanced, false);
check.equal(plots()[0].options.events.length, 0);
check.equal(byClass('tr-event').length, 0);
check.equal(find('earlier'), undefined);
check.match(root.text, /1 flagged · 0 marked normal · 6 unclassified/);
byClass('tr-read')[0].onclick();
check.equal(opened, groups[0].rows.at(-1));
change('check-0', false);
check.match(x.message, /Keep/);
change('check-1', true);
same(x.state.trendKeys, ['Creatinine', 'Potassium']);
check.equal(plots().length, 2);
check.ok(!find('layout').items.some(([v]) => v === 'overlay'));
click('Advanced');
check.equal(byClass('tr-event').length, 3);
check.equal(plots()[0].options.events.length, 4);
byClass('tr-event')[0].onclick();
check.equal(opened, demo.notes[0]);
byClass('tr-event').at(-1).onclick();
check.match(popup.text, /Another note/);
click('7D');
same(x.dayRange, ['2025-08-01','2025-08-07']);
click('earlier');
same(x.dayRange, ['2025-07-25','2025-07-31']);
click('later');
click('in');
check.match(root.text, /No results in view/);
click('back');
same(x.dayRange, ['2025-08-01','2025-08-07']);
plots()[1].options.onRange(['2024-04-30','2024-08-02']);
for (const p of plots()) same(p.range, ['2024-04-30','2024-08-02']);
click('Normal');
same(x.dayRange, ['2024-04-30','2024-08-02']);
check.equal(byClass('tr-event').length, 0);
change('layout', 'combined');
check.equal(plots().length, 1);
check.equal(plots()[0].groups.length, 2);
click('6M');
same(x.dayRange, ['2025-02-08','2025-08-07']);
click('1Y');
same(x.dayRange, ['2024-08-08','2025-08-07']);
click('3Y');
same(x.dayRange, ['2024-02-14','2025-08-07']);
click('dates');
walk(popup).find(n => n.name === 'select').onchange({target: {value: '2024'}});
same(x.dayRange, ['2024-01-01', '2024-12-31']);
custom('2025-02-01','2025-01-01');
check.ok(popup);
same(x.dayRange, ['2024-01-01', '2024-12-31']);
custom('2024-08-02','2024-08-02');
check.equal(popup, null);
check.match(root.text, /1 missing/);
click('all');
check.equal(x.dayRange, null);
change('check-1', false);
change('check-4', true);
check.ok(find('layout').items.some(([v]) => v === 'overlay'));
change('layout', 'overlay');
check.equal(plots()[0].options.overlay, true);
click('expand');
check.equal(plots()[0].options.expanded, true);
root.attrs.onkeydown({ key: 'Escape', preventDefault() {} });
check.equal(plots()[0].options.expanded, false);
for (const mode of ['heatmap','correlation','distribution','scatter']) {
  change('chart', mode);
  check.equal(walk(root).find(n => n.name === 'analysis').mode, mode);
}
walk(root).find(n => n.type === 'search').oninput({ target: { value: 'UACR' } });
check.equal(find('only-1'), undefined);
click('only-0');
same(x.state.trendKeys, ['Urine albumin/creatinine ratio']);
custom('2024-10-18', '2024-10-18');
check.match(root.text, /<8/);
check.equal(walk(root).filter(n => n.name === 'svg').length, 0);
check.equal(JSON.stringify(demo), snapshot);

const extra = { ...groups[0].rows.at(-1), time: '16:00', value: '0' };
const repeated = { ...groups[0], rows: [...groups[0].rows, extra] };
root = Trends.view({ ...x, state: {}, dayRange: null, groupRows: () => [repeated] });
check.match(root.text, /2 results on this date/);
check.match(root.text, /Observed 0 to 0.77/);
byClass('tr-read')[0].onclick();
check.equal(walk(popup).find(n => n.name === 'table').rows.length, 2);
check.match(Trends.view({ ...x, groupRows: () => [] }).text, /No results/);
console.log('Trend selection and date navigation checks passed.');
