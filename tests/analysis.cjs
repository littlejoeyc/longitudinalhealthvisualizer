// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs'), vm = require('node:vm');
const assert = require('node:assert/strict');

let focused, dialog, opened;
function el(tag, attrs = {}, ...children) {
  return {
    tag, attrs, disabled:!!attrs.disabled, children:children.flat(Infinity).filter(v => v != null && v !== false),
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(name, handler) { this.attrs['on' + name] = handler; },
    focus() { focused = this; },
    scrollIntoView() {},
    get text() { return this.children.map(c => c.text ?? c).join(' '); },
    get nodes() { return [this, ...this.children.flatMap(c => c.nodes || [])]; },
    find(cls) { return this.nodes.filter(n => n.attrs.class?.split(' ').includes(cls)); }
  };
}
const document = {createElementNS(ns, tag) {
  assert.equal(ns, 'http://www.w3.org/2000/svg');
  return el(tag);
}};
const source = ['import', 'dimensions', 'catalog', 'analysis'].map(name => fs.readFileSync('src/' + name + '.js', 'utf8')).join('\n');
const {Intake, Catalog, Analysis, Dimensions} = vm.runInNewContext(source + '\n;({Intake, Catalog, Analysis, Dimensions})',
  {document}, {codeGeneration:{strings:false, wasm:false}});
const context = {
  state:{trends:{advanced:false}}, el,
  div:(cls, ...children) => el('div', {class:cls}, children),
  line:text => el('p', {}, text), title:text => el('h3', {}, text), tag:text => el('span', {}, text),
  button:(label, onclick) => el('button', {onclick}, label),
  field:(label, input) => el('label', {}, label, input),
  select:(label, items, value, onchange) => el('select', {label, items, value, onchange}),
  join:parts => parts.filter(Boolean).join(' · '), when:r => r.date + ' ' + r.time,
  count:(n, noun) => n + ' ' + noun + (n === 1 ? '' : 's'),
  valueOf:r => r.status === 'missing' ? 'Missing' : r.value + ' ' + r.unit,
  resultsTable:rows => el('table', {rows}),
  modal:(heading, content) => { dialog = content; }, detail:row => { opened = row; }
};
const day = n => '2024-01-' + String(n).padStart(2, '0');
const range = [day(1), day(31)];
const sample = (test, n, value, patch = {}) => Object.freeze(Intake.row({
  patient:'Synthetic', test, date:day(n), time:'08:15', unit:test + ' unit',
  source:'Example clinic', value:String(value), ...patch
}));
const group = rows => ({key:rows[0].test, test:rows[0].test, rows:Object.freeze(rows)});
const numbers = (test, list) => group(list.map((v, i) => sample(test, i+1, v)));
const analyze = (g, dates = range) => Analysis.series(g, dates);
const compare = (a, b) => Analysis.compare(analyze(a), analyze(b));

const left = numbers('One', [1, 2, 3, 4]);
const right = numbers('Two', [8, 6, 4, 2]);
assert.equal(compare(left, right).r, -1);
assert.equal(compare(left, right).pairs.length, 4);
assert.equal(compare(left, left).pairs.length, 0);
assert.equal(compare(left, numbers('Flat', [3, 3, 3, 3])).r, null);
assert.equal(compare(numbers('Short', [0, 1]), right).r, null);
assert.equal(compare(numbers('Small', ['.000000000001', '.000000000002', '.000000000003']),
  numbers('Large', ['999999999999.01', '999999999999.02', '999999999999.03'])).r, 1);
assert.equal(compare(numbers('A', [-1, 0, 1]), numbers('B', [1, 0, 1])).r, 0);
assert.equal(analyze(left, [day(2), day(3)]).numbers.length, 2);
assert.equal(analyze(left, [day(4), day(4)]).numbers[0], left.rows[3]);

// Missing and qualified entries still make a second same-day draw ambiguous.
const ambiguous = group([...left.rows, sample('One', 1, '<9', {time:'09:00'}),
  sample('One', 2, '', {panel:'Repeat', status:'missing'})]);
const paired = compare(ambiguous, right);
assert.equal(paired.pairs.length, 2);
assert.equal(paired.skipped, 2);
assert.equal(paired.r, null);
assert.equal(paired.reasons['Repeated tests'], 2);
for (const patch of [{time:''}, {time:'08:16'}, {time:'08:15:00Z'}, {patient:'Other'}, {source:'Other'}]) {
  const other = group(right.rows.map(row => ({...row, ...patch})));
  assert.equal(compare(left, other).pairs.length, 0);
  assert.equal(compare(left, other).skipped, left.rows.length);
}
const unknown = g => group(g.rows.map(row => ({...row, time:''})));
assert.equal(compare(unknown(left), unknown(right)).pairs.length, 0);
const fallback = g => group(g.rows.map(row => ({...row, source:'FHIR import'})));
const noSource = compare(fallback(left), fallback(right));
assert.equal(noSource.pairs.length, 0);
assert.equal(noSource.reasons['Different or unknown sources'], 4);
for (const key of ['test', 'source', 'unit', 'specimen', 'patient', 'code']) {
  const mixed = group([...left.rows, {...left.rows[0], [key]:'Other'}]);
  assert.ok(analyze(mixed).mixed);
  assert.equal(compare(mixed, right).pairs.length, 0);
  assert.equal(Analysis.distribution(analyze(mixed)), null);
}
const limits = group(['<1', '>2', '<=3', '>=4'].map((v, i) => sample('Bounds', i+1, v))
  .concat(sample('Bounds', 5, '', {status:'missing'})));
assert.equal(analyze(limits).skipped, 5);
assert.equal(compare(left, limits).skipped, 5);
assert.equal(Analysis.distribution(analyze(limits)), null);
const split = Analysis.distribution(analyze(numbers('Bins', [4, -2, 4, 2])));
assert.equal(split.mean, 2);
assert.equal(split.median, 3);
assert.equal(split.bins.length, 3);
assert.equal(split.bins.at(-1).length, 2);
const many = numbers('Many', Array.from({length:26}, (_, i) => i - 10));
const wide = Analysis.distribution(analyze(many));
assert.equal(wide.bins.length, 6);
assert.equal(wide.bins.at(-1).at(-1).value, '15');
assert.deepEqual(Array.from(wide.bins.flat()), many.rows);
const tenths = numbers('Tenths', ['.2', '.3', '.4', '.5', '.6', '.7', '.8']);
const decimalBins = Analysis.distribution(analyze(tenths));
assert.deepEqual(Array.from(decimalBins.bins, bin => bin.length), [1, 1, 1, 1, 1, 2]);
assert.equal(decimalBins.mean, 0.5);
assert.equal(compare(tenths, numbers('Fraction', ['-.4', '-.3', '-.2', '-.1', 0, '+.1', '+.2'])).r, 1);
assert.equal(Analysis.distribution(analyze(numbers('One value', [0, 0]))).bins.length, 1);

const demo = Catalog.demo();
const snapshot = JSON.stringify(demo);
const demoGroups = [...new Set(demo.rows.map(r => r.test))].map(t => group(demo.rows.filter(r => r.test === t)));
const demoRange = ['2024-01-01', '2025-12-31'];
const [a, b] = demoGroups.map(g => analyze(g, demoRange));
const check = Analysis.compare(a, b);
assert.equal(check.pairs.length, 6);
assert.equal(check.skipped, 1);
assert.ok(check.pairs.some(p => p[1].status === 'corrected' && p[1].value === '4.1'));
assert.ok(!check.pairs.some(p => p.includes(demo.history[0])));
function view(mode, groups = [left, right], dates = range) {
  const root = Analysis.view(context, groups, dates, mode);
  for (const node of root.nodes) {
    assert.ok(!['script', 'img', 'foreignObject', 'a', 'style'].includes(node.tag));
    assert.ok(!['href', 'src', 'style'].some(key => key in node.attrs));
    for (const value of Object.values(node.attrs)) {
      if (typeof value === 'string') assert.doesNotMatch(value, /NaN|undefined|Infinity/);
    }
  }
  return root;
}
for (const mode of ['correlation', 'scatter', 'heatmap', 'distribution']) {
  view(mode, demoGroups, demoRange);
  assert.match(view(mode, [left], [day(6), day(7)]).text, /No results/);
}
assert.equal(JSON.stringify(demo), snapshot);
assert.match(view('scatter', [right]).text, /at least two/);
assert.match(view('scatter', [left, limits]).text, /No paired readings/);
assert.match(view('distribution', [limits]).text, /No exact readings/);
assert.match(view('scatter',[ambiguous,right]).text,/This viewer shows r only for at least three pairs/);
assert.equal(analyze(fallback(left)).numbers.length,0);
assert.match(view('distribution',[fallback(left)]).text,/0 · 4 skipped/);
assert.match(view('heatmap',[fallback(left)]).text,/0 eligible for shading · 4 excluded/);
for(const field of ['bodySite','collected','effective']) {
  const tagged=(g,value)=>group(g.rows.map(r=>({...r,_meta:{[field]:value}})));
  assert.equal(compare(tagged(left,'A'),tagged(right,'B')).pairs.length,0);
  assert.equal(compare(tagged(left,'A'),right).pairs.length,0);
  assert.equal(compare(tagged(left,'A'),tagged(right,'A')).pairs.length,field==='collected'?0:4);
}
const stampGroup=(g,shift)=>group(g.rows.map(r=>({...r,_meta:{effective:r.date+'T'+r.time,collected:r.date+'T'+(shift?'07:15':r.time)}})));
for (const shift of [true,false])
  assert.equal(compare(stampGroup(left,shift),stampGroup(right,shift)).pairs.length,shift?0:4);
const scatter = view('scatter');
const points = scatter.find('an-point');
assert.equal(points.length, 4);
assert.equal(points.filter(p => p.attrs.tabindex === 0).length, 1);
const key = (p, key) => p.attrs.onkeydown({key, preventDefault() {}});
key(points[0], 'ArrowRight');
assert.equal(focused, points[1]);
key(focused, 'Enter');
assert.equal(dialog.find('an-cell').length, 2);
dialog.find('an-cell')[0].attrs.onclick();
assert.equal(opened, left.rows[2]);
points[0].attrs.onclick();
assert.match(dialog.text, /2024-01-04/);
scatter.nodes.find(n => n.tag === 'select').attrs.onchange({target:{value:'1'}});
assert.equal(context.state.analysis.horizontal, right.key);
assert.equal(context.state.analysis.vertical, left.key);
const stacked = view('scatter', [numbers('X', [1, 1, 1]), numbers('Y', [2, 2, 2])]);
assert.equal(stacked.find('an-point').length, 1);
stacked.find('an-point')[0].attrs.onclick();
assert.equal(dialog.find('an-cell').length, 6);
const matrix = view('correlation');
assert.match(matrix.text, /-1\.000/);
matrix.find('an-cell')[0].attrs.onclick();
assert.equal(dialog.find('an-point').length, 4);
const heat = view('heatmap', [ambiguous, limits]);
assert.equal(heat.find('an-cell').length, ambiguous.rows.length + limits.rows.length);
assert.match(heat.text, /Missing/);
assert.match(heat.text, /<=3/);
const pages = view('heatmap', [many]);
assert.equal(pages.find('an-cell').length, 20);
pages.nodes.find(n => n.tag === 'button' && n.text === 'Older').attrs.onclick();
assert.equal(pages.find('an-cell').length, 6);
context.state.trends.advanced = true;
const hist = view('distribution', [many]);
assert.match(hist.text, /Mean/);
hist.find('an-bar').at(-1).attrs.onclick();
assert.equal(dialog.nodes.find(n => n.tag === 'table').attrs.rows[0], many.rows.at(-1));
const inert = numbers('<img src=x>', [1, 2, 3]);
assert.match(view('heatmap', [inert]).text, /<img src=x>/);
console.log('Analysis pairing, exclusions, counts and controls passed');

const one = left.rows[0];
for (const patch of [{method:'Second method'},{issuer:'Other center'}, {unitCode:'g/L'},{system:'urn:local:two'}]) {
  const mixed = group([...left.rows, {...one,_meta:patch}]);
  assert.ok(analyze(mixed).mixed);
  assert.equal(compare(mixed,right).pairs.length,0);
  assert.equal(analyze(mixed).numbers.length,0);
}
const supplied = method => ({...left, key:method, rows:left.rows.map(r=>({...r,_meta:{method}}))});
assert.equal(compare(supplied('X'),supplied('Y')).pairs.length,0);
assert.equal(compare(supplied('X'),right).pairs.length,4);
const missing = {...one,status:'missing',unit:'',value:'',_gapKey:Dimensions.key(one)};
const interrupted = group([missing,...left.rows]);
assert.equal(analyze(interrupted).first.unit,one.unit);
assert.equal(compare(interrupted,right).pairs.length,3);
assert.equal(compare(interrupted,right).reasons['Repeated tests'],1);
assert.equal(analyze(interrupted).numbers.length,4);
assert.ok(analyze(group([{...missing,code:'different'},one])).mixed);
const qualitative = group([{...one,status:'missing',value:'',_meta:{qualitative:'Explicit text'}}]);
assert.equal(analyze(qualitative).numbers.length,0);
assert.equal(compare(qualitative,right).reasons['Text results'],1);
const unshaded = view('heatmap',[qualitative]);
assert.match(unshaded.text,/Explicit text/);
assert.equal(unshaded.find('an-shade-0').length,0);
assert.doesNotMatch(unshaded.find('an-cell')[0].attrs['aria-label'],/missing/i);
assert.equal(analyze(group([{...one,_meta:{unitCode:'different'}}])).numbers.length,0);
console.log('Method, unit and qualitative comparison safeguards passed.');

// Accessible names still identify each specimen and source outside the table.
const labelled = (base, specimen) => ({...base,key:specimen,rows:base.rows.map(row=>({
  ...row, specimen, _meta:{issuer:'Reporting site'}
}))});
const distinct = [labelled(left,'Venous blood'), labelled(right,'Arterial blood')];
for (const [mode,cls] of [['scatter','an-point'],['correlation','an-cell'],['heatmap','an-cell'],['distribution','an-bar']]) {
  const cells = view(mode,distinct).find(cls);
  assert.ok(cells.length);
  for (const cell of cells) {
    const name = cell.attrs['aria-label'];
    assert.match(name,/Reporting site/);
    assert.match(name,/Example clinic/);
    assert.match(name,/Venous blood|Arterial blood/);
    if (mode==='scatter' || mode==='correlation') {
      assert.match(name,/Venous blood/);
      assert.match(name,/Arterial blood/);
    }
  }
}

{
  const chemistry = code => group([142,144].map((v,i)=>sample('Sodium',i+1,v,
    {unit:'mmol/L',code,specimen:'Serum'})));
  for (const code of ['LN|2823-3','http://loinc.org|2823-3','https://loinc.org|2823-3']) {
    const wrong = chemistry(code);
    assert.equal(analyze(wrong).numbers.length,0);
    assert.equal(compare(wrong,right).pairs.length,0);
    assert.ok(!Analysis.distribution(analyze(wrong)));
    assert.match(Dimensions.describe(wrong.rows[0]).review,/test label/);
  }
  assert.equal(Analysis.distribution(analyze(chemistry('LN|2951-2'))).mean,143);
  assert.equal(Analysis.distribution(analyze(chemistry('local|2823-3'))).mean,143);
}

const nearLine=view('scatter',[left,numbers('Almost',[1,2,3,4.01])]);
assert.match(nearLine.text,/≈ 1\.000/);
assert.match(nearLine.text,/One pair can change/);
assert.match(view('scatter',[left,numbers('Constant',[2,2,2,2])]).text,/no variation/);
