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
    // Unlike el(), native append converts booleans into visible text.
    append(...items) {
      this.children.push(...items.map(c => c && typeof c === 'object' ? c : String(c)));
    },
    replaceChildren(...items) { this.children = children(items); },
    querySelector(selector) { return walk(this).find(c => c.attrs['data-tr'] === selector.split('"')[1]); },
    get text() { return this.children.map(c => typeof c === 'object' ? c.text : c).join(' '); }
  };
}
const div = (cls, ...items) => el('div', { class: cls }, items);
const document = { createElementNS: (ns, name) => el(name) };
const Plot = { view: (x, groups, range, options) => el('plot', { groups, range, options }) };
const Analysis = { view: (x, groups, range, mode) => el('analysis', { groups, range, mode }) };
const code = ['import', 'dimensions', 'catalog', 'trends'].map(f => fs.readFileSync('src/' + f + '.js', 'utf8')).join('\n');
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
  input: (type, opts) => el('input', { type, value:'', ...opts }),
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
const applyDates = () => walk(popup).find(n => n.name === 'button' && n.text === 'Apply dates').onclick();
const draftDates = () => walk(popup).filter(n => n.type === 'date').map(n => n.value);
const custom = (a, b) => {
  click('dates');
  const [from, to] = walk(popup).filter(n => n.type === 'date');
  from.value = a; to.value = b;
  applyDates();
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
click('Standard');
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
const yearPick = walk(popup).find(n => n.label === 'Calendar year');
yearPick.onchange({target: {value: '2025'}});
same(draftDates(), ['2025-01-01', '2025-12-31']);
yearPick.onchange({target: {value: '2024'}});
same(draftDates(), ['2024-01-01', '2024-12-31']);
same(x.dayRange, ['2024-02-14','2025-08-07']);
applyDates();
same(x.dayRange, ['2024-01-01', '2024-12-31']);
custom('2025-02-01','2025-01-01');
check.ok(popup);
same(x.dayRange, ['2024-01-01', '2024-12-31']);
click('dates');
walk(popup).find(n => n.label === 'Calendar quarter').onchange({target:{value:'2024 Q2'}});
same(draftDates(), ['2024-04-01','2024-06-30']);
same(x.dayRange, ['2024-01-01', '2024-12-31']);
applyDates();
same(x.dayRange, ['2024-04-01','2024-06-30']);
x.state.results = { query: 'old', filter: 'missing', order: 'asc', limit: false };
x.go = destination => { x.destination = destination; };
walk(root).find(n => n.name === 'button' && n.text === 'Review results').onclick();
check.equal(x.destination, 'results');
same(x.state.results, { query: '', filter: '', order: 'desc', limit: true });
same(x.state.trendKeys, ['Creatinine', 'Potassium']);
same(x.dayRange, ['2024-04-01','2024-06-30']);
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
check.match(root.text, /Observed min–max · 0 to 0.77/);
byClass('tr-read')[0].onclick();
check.equal(walk(popup).find(n => n.name === 'table').rows.length, 2);
check.match(Trends.view({ ...x, groupRows: () => [] }).text, /No results/);
const qualitative = {...extra,_meta:{method:'Screening',qualitative:'Trace'}, status:'missing', value:'', flag:'A'};
same(Trends.flags([qualitative]),{flagged:1,normal:0,missing:0,unclassified:0});
const textGroup = {...groups[0],rows:[qualitative]};
root = Trends.view({...x,state:{},dayRange:null,groupRows:()=>[textGroup]});
check.match(root.text,/Trace/);
check.match(root.text,/Text result/);

check.match(root.text,/Screening/);
check.doesNotMatch(byClass('tr-read')[0].text,/Missing/);
check.match(byClass('tr-read')[0].attrs['aria-label'], /Trace · A · Text result/);
const filter = walk(root).find(n => n.label === 'Test filter across all dates');
filter.onchange({target:{value:'missing'}});
check.match(root.text,/No matching tests/);
filter.onchange({target:{value:'text'}});
check.doesNotMatch(root.text,/No matching tests/);
const corrected = {...groups[0], rows:[{...extra, flag:'L', status:'corrected'}]};
root = Trends.view({...x,state:{},dayRange:null,groupRows:()=>[corrected]});
check.match(byClass('tr-read')[0].attrs['aria-label'], /L · Corrected/);
const mixed = {...groups[0],rows:[...groups[0].rows,{...extra,_meta:{method:'Second'}}]};
root = Trends.view({...x,state:{},dayRange:null,groupRows:()=>[mixed]});
check.equal(plots().length,0);
check.match(root.text,/Separate methods/);
// A leap day falls within this shared window. Newer notes, search and chart dates never shift it.
const result = (date, flag, add = {}) => ({ ...extra, date, flag, ...add });
const recentGroups = [
  { ...groups[0], group: Catalog.groups[0], rows: [
    result('2024-01-01', 'H'), result('2024-01-02', 'L'), result('2024-02-29', 'high'),
    result('2024-03-01', 'H', { status: 'missing', value: '' }), result('2024-03-02', '', { value: '99', high: '3' })] },
  { ...groups[1], group: Catalog.groups[0], rows: [{...qualitative, date: '2024-03-03'}] },
  { ...groups[2], group: Catalog.groups[1], rows: [result('2024-03-31', 'N')] }
];
root = Trends.view({ ...x, state: {}, dayRange: ['2024-01-01', '2024-01-01'], groupRows: () => recentGroups,
  data: { rows: recentGroups.flatMap(g => g.rows), notes: demo.notes } });
check.match(root.text, /90 days ending on the latest result across all groups/);
const sidebar = walk(root).find(n => n.name === 'aside');
check.match(sidebar.text, /Clinical groups/);
check.doesNotMatch(sidebar.text, /\bfalse\b|reported lab result|No results marked as labs/);
check.match(root.text, /2024-01-02 – 2024-03-31/);
check.match(find('group-0').text, /3 flagged 2 series/);
check.match(find('group-0').attrs['aria-label'], /3 flagged by the source, 2024-01-02 – 2024-03-31, 2 series/);
check.match(find('group-1').text, /0 flagged 1 series/);
walk(root).find(n => n.type === 'search').oninput({target:{value:'no matching tests'}});
check.match(find('group-0').text, /3 flagged 2 series/);
const missingGroup = {...groups[0],group:Catalog.groups[0],rows:[result('2024-03-31','',{status:'missing',value:''})]};
root = Trends.view({...x,state:{},dayRange:null,groupRows:()=>[missingGroup],data:{rows:missingGroup.rows,notes:[]}});
check.match(find('group-0').text,/Missing results only/);
check.match(root.text,/90 days ending 2024-03-31/);
check.match(root.text,/Conflicting labels or unsupported interpretation codes/);
console.log('Trend selection and date navigation checks passed.');

// Same-label specimens must remain identifiable before a details panel opens.
const specimens = ['Arterial whole blood', 'Venous whole blood'].map(specimen => ({
  ...groups[0], key:specimen, rows:[{...extra, specimen, _meta:{issuer:'Lab A'}}]
}));
root = Trends.view({...x, state:{trendKeys:specimens.map(g=>g.key)}, groupRows:()=>specimens,
  dayRange:null, data:{rows:specimens.flatMap(g=>g.rows),notes:[]}});
for (const [i, {key}] of specimens.entries()) {
  const card = walk(root).filter(n=>n.class?.includes('tr-card '))[i];
  const summary = walk(card).find(n=>n.name==='summary');
  for (const label of [summary.text,byClass('tr-read')[i].attrs['aria-label']])
    for (const token of [key, extra.source, 'Lab A']) check.ok(label.includes(token));
}

// Exercise each optional public package through the same ledger and
// non-enumerable result links as the viewer. No external DOM library required.
if (fs.existsSync('gallery')) {
  const profiles = JSON.parse(require('node:child_process').execFileSync('python3', ['-B','-c',
    'import sys,json;sys.path.insert(0,"scripts");import practice;print(json.dumps(practice.profiles()))'
  ], {encoding:'utf8',maxBuffer:8_000_000}));
  const read = n => fs.readFileSync('src/'+n+'.js','utf8');
  const modules = ['import','enrich','vault','catalog','care','ledger','withdraw','metrics','insights','dimensions','analysis','episodes','practice','trends']
    .map(read).join('\n;\n').replace('/*@@CASES@@*/ []','fixtureProfiles');
  const app = read('app').split("  for (const node of document.querySelectorAll('[data-action]'))")[0];
  const stub = {addEventListener(){}, replaceChildren(){}}, main=el('main');
  const gallery=vm.runInNewContext(fs.readFileSync('gallery/src/gallery.js','utf8')+'\n;Gallery');

  const api = vm.runInNewContext(modules+'\n;'+app+
    'render=()=>{};return {start,context,Analysis,Practice,Trends,Episodes};})();Client',
    {fixtureProfiles:profiles, SamplePage:{hosted:true,prompt:'test'}, Gallery:{view(){},privacy:gallery.privacy}, document:{...document,createElement:name=>el(name),getElementById:id=>id==='main'?main:stub}, window:stub, Plot, clearTimeout(){}, setTimeout(){},
      TextEncoder, TextDecoder, atob, btoa, crypto:require('node:crypto').webcrypto});
  check.match(main.text,/Cloudflare processes connection details/);
  check.equal(walk(main).filter(n=>n.name==='a' && n.attrs.rel==='noreferrer').length,3);
  check.match(main.text,/Terms of use · LOINC notice/);
  const expect = {
    gut:['+5',74,'Stool calprotectin','Clinic lab',76],
    move:['-20.2',8,'School route breaks','School team',36],
    heart:['-52',4,'Peak oxygen uptake','Center B',0]
  };
  for (const p of profiles) {
    const [delta,n,test,source,recentLabs] = expect[p.key];
    const record = api.Practice.open(p);
    api.start(record,true,p);
    const {data,state,groupRows,when} = api.context();
    const all = groupRows(), defaults = api.Analysis.example(data,all);
    check.equal(defaults.changes.test,test);
    check.equal(defaults.changes.rows.at(-1).source,source);
    check.equal(api.Analysis.example({...data,ledger:{...data.ledger,practice:false}},all),null);
    check.equal(api.Analysis.example({...data,patient:'Other'},all),null);
    check.equal(api.Analysis.example({...data,patient:'Patient/Fiction-'+p.key,
      ledger:{...data.ledger,issuer:'fiction-'+p.key}},all),null);
    for (const story of p.stories)
      check.ok(defaults.stories[story.visitId].rows.some(r=>r._visit===story.visitId),story.visitId);
    const view = {...x,data,state,groupRows,when,dayRange:null,check:(name,ctrl)=>div('',name,ctrl)};
    const episodes = api.Episodes.view(view);
    check.ok(episodes.text.includes('Last minus first eligible reading within visit · '+delta));
    same([...state.episodes.ids],[defaults.visit]);
    check.equal(state.episodes.test,defaults.measurement.key);
    state.episodes.test = defaults.changes.key;
    api.Episodes.view(view);
    check.equal(state.episodes.test,defaults.changes.key);
    root = api.Trends.view(view);
    const original = [...state.trendKeys];
    check.ok(root.text.includes(recentLabs ? recentLabs+' reported lab results in this window' :
      'No results marked as labs in this window'));
    if (p.key==='move') {
      check.ok(original.includes(defaults.assisted.key));
      check.match(root.text,/37 cm\/s/);
      check.match(root.text,/2025-04-16/);
      const gaps = walk(root).filter(node=>node.name==='button' && node.text.includes('No walker count'));
      same(gaps.map(node=>node.text.slice(0,10)).sort(),['2024-10-03','2025-05-06']);
      check.ok(defaults.focus.every(g=>g.rows.some(r=>r.status!=='missing')));
    }
    change('chart','scatter');
    check.ok(root.text.includes('n = '+n+' pairs'));
    check.equal(state.analysis.horizontal,defaults.pair[0].key);
    check.equal(state.analysis.vertical,defaults.pair[1].key);
    walk(root).find(node=>node.label==='Horizontal test').onchange({target:{value:'1'}});
    change('chart','timeline');
    same(state.trendKeys,original);
    change('chart','scatter');
    check.equal(state.analysis.horizontal,defaults.pair[1].key);
    change('chart','timeline');
    click('remove-0');
    const manual = [...state.trendKeys];
    change('chart','scatter');
    same(state.trendKeys,manual);
  }
  console.log('Fictional starting comparisons, assisted walking, recency and manual controls passed.');
}

{
  const system = 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation';
  const flagged = (code,flag) => Trends.flag({flag,_meta:{interpretation:system+'|'+code}});
  for (const [code,flag] of [['H','Normal'],['L','High'],['N','Critical high'],['N','A'],['HH','Low']])
    check.equal(flagged(code,flag),'unclassified');
  for (const label of ['Critically high','High (H)','abnormal high','critical  high','Unknown wording'])
    check.equal(flagged('N',label),'unclassified');
  check.equal(flagged('H','Élevé'),'flagged');
  check.equal(flagged('A','High'),'flagged');
  check.equal(flagged('N','Normal'),'normal');
  check.equal(flagged('X','High'),'unclassified');
  check.equal(Trends.flag({test:'Sodium',code:'LN|2823-3',flag:'N'}),'unclassified');
}

// Readable labels are scoped to the local record; the full provenance is
// disclosed only on demand. Series dates describe actual exact readings.
const opaque='cda-org-'+'a'.repeat(64), another='cda-org-'+'b'.repeat(64);
const measured={...groups[0].rows[0],source:opaque,specimen:'Blood specimen (specimen)',date:'2024-02-03',
  code:'2160-0',_meta:{issuer:opaque,system:'2.16.840.1.113883.6.1'}};
const second={...measured,source:another,date:'2024-02-04',_meta:{...measured._meta,issuer:another}};
const missingUnit={...measured,date:'2024-02-05',unit:'',value:'',low:'',high:'',status:'missing',note:'Reported quantity · 0.71 (unit not reported)',
  _meta:{...measured._meta,representation:'String',qualitative:'0.71 (unit not reported)'}};
const localGroups=[measured,second,missingUnit].map((r,i)=>({key:'example-'+i,test:r.test,group:groups[0].group,rows:[r],keywords:['creatinine']}));
root=Trends.view({...x,data:{...demo,rows:[measured,second,missingUnit]},state:{},dayRange:null,groupRows:()=>localGroups});
const visibleText=n=>typeof n==='object' ? (n.name==='details'&&!n.attrs.open ? visibleText(n.children[0]) : n.children.map(visibleText).join(' ')) : String(n);
check.match(visibleText(root),/Clinical document source 1/);
check.match(visibleText(root),/Clinical document source 2/);
check.ok(!visibleText(root).includes(opaque));
check.ok(root.text.includes(opaque)); // still inspectable
check.match(visibleText(root),/1 without units/);
check.match(root.text,/Numeric source result · unit not reported/);
check.match(root.text,/Observed min–max · .*2024-02-03/);
check.ok(walk(root).some(n=>/3 of 3 series/.test(n.textContent||''))); 


// Private records fit the actual selected series by default. The All control
// restores the entire record timeline, including historical notes.
const privateUI={...x,demo:false,data:{rows:[measured,second],notes:[{date:'2010-01-01',kind:'Visit'}]},state:{},dayRange:null,
  groupRows:()=>localGroups.slice(0,2),setDayRange: d=>{privateUI.dayRange=d;}};
root=Trends.view(privateUI);
same(plots()[0].range,['2024-02-03','2024-02-04']);
click('all');
same(plots()[0].range,['2010-01-01','2024-02-04']);
click('fit');
same(plots()[0].range,['2024-02-03','2024-02-04']);
