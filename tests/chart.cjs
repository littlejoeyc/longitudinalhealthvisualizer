'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { plot } = vm.runInNewContext("'use strict';\n" + ['import','dimensions','chart'].map(n => fs.readFileSync('src/'+n+'.js','utf8')).join('\n') + '\nChart', {});
const row = (date, value, extra = {}) => Object.freeze({
  patient: 'Example-A', date, time: '', test: 'Example test', value, unit: 'u',
  low: '', high: '', source: 'Example clinic', flag: '', status: 'final',
  note: '', code: '', specimen: '', panel: '', ...extra
});
const dots = svg => Array.from(svg.matchAll(/<g data-point="(\d+)" tabindex="0" role="button" aria-label="[^"]+" transform="translate\(0 ([\d.]+)\)">[\s\S]*?<circle cx="([\d.]+)%"/g),
  m => ({ index: +m[1], x: +m[3], y: +m[2] }));
const trend = /vector-effect="non-scaling-stroke"/;
const countCaps = svg => (svg.match(/width="14" height="2"/g) || []).length;

// Leap day, irregular spacing, unmodified input, and offsets crossing midnight.
const irregular = plot(Object.freeze([
  row('2024-03-03', '4'),
  row('2024-02-28', '0'),
  row('2024-02-29', '1', { time: '23:45:00-05:00', status: 'corrected' })
]));
assert.match(irregular, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
assert.match(irregular, /2024-02-29, 23:45:00-05:00, 1 u, corrected/);
assert.match(irregular, trend);
const points = dots(irregular);
assert.deepEqual(points.map(p => [p.index, p.x]), [[1, 0], [2, 25], [0, 100]]);
assert.ok(points[0].y > points[1].y && points[1].y > points[2].y);
assert.equal(points[0].y - points[1].y, (points[0].y - points[2].y) / 4);

// Never fabricate an order within a day or bridge skipped results.
const same = plot([row('2025-01-02', '-.6', { time: '10:30' }), row('2025-01-02', '+.2', { time: '11:40' })]);
assert.deepEqual(dots(same).map(p => p.x), [50, 50]);
assert.doesNotMatch(same, trend);
const skipped = [
  row('2025-01-03', '<.6'), row('2025-01-04', '<=9'),
  row('2025-01-05', '>1'), row('2025-01-06', '>=2'),
  row('2025-01-07', '', { status: 'missing' })
];
const gaps = plot([row('2025-01-02', '-1'), ...skipped, row('2025-01-08', '2')]);
assert.deepEqual(dots(gaps).map(p => p.index), [0, 6]);
assert.match(gaps, /1 missing · 4 with &lt; or &gt;/);
assert.doesNotMatch(gaps, trend);
assert.match(plot(skipped), /No exact numeric results/);
assert.deepEqual(dots(plot(skipped)), []);
assert.match(plot([]), /No results in this period/);

// Shared ranges require matching complete bounds. Preserve original precision.
const a = row('2025-02-01', '.10', { low: '0.00', high: '.20' });
const b = row('2025-02-02', '.25', { low: '0', high: '.2' });
const shared = plot([a, b]);
assert.match(shared, /Reported range/);
assert.match(shared, /\.10 u, Lower limit 0\.00, Upper limit \.20/);
assert.equal(countCaps(shared), 0);
const varied = plot([a, { ...b, high: '.30' }]);
assert.match(varied, /Reported limits/);
assert.equal(countCaps(varied), 4);
assert.equal(countCaps(plot([a, { ...b, high: '' }])), 3);
assert.equal(countCaps(plot([{ ...a, low: '' }])), 1);
assert.equal(countCaps(plot([{ ...a, low: '', high: '' }])), 0);

// Runs retain their true endpoints. No interval belongs to a reading in a guide.
{
  const draw = (day, extra = {}) => row('2025-04-' + day, '3', {low:'1.0', high:'5.0', ...extra});
  const empty = {low:'', high:''};
  const readings = Object.freeze([draw('01'), draw('02'), draw('03',empty), draw('04',empty),
    draw('05',{low:'1',high:'5'}), draw('06'), draw('07',{high:'6'})]);
  const original = JSON.stringify(readings);
  const svg = plot(readings);
  const extents = Array.from(svg.matchAll(/class="chart-band" x="([\d.]+)%" width="([\d.]+)%"/g), m=>[+m[1],+m[2]]);
  assert.deepEqual(extents, [[0,16.666667],[66.666667,16.666666]]);
  assert.equal((svg.match(/class="chart-guide"/g)||[]).length,2);
  assert.match(svg,/Guide across missing limits/);
  assert.match(svg,/Reported range/);
  assert.match(svg,/Reported limits/);
  assert.equal(countCaps(svg),2);
  assert.equal(dots(svg).length,7);
  assert.doesNotMatch(svg.match(/data-point="2"[^>]+/)[0],/limit|flag/i);
  assert.equal(JSON.stringify(readings),original);

  const start = draw('01'), middle = draw('03',empty), end = draw('05');
  for (const change of [{high:'6'}, {low:''}, {source:'Elsewhere'}, {test:'Another'},
    {patient:'Example-B'}, {unit:'U'}, {specimen:'Sample B'}, {code:'Different'},
    {_meta:{method:'Other'}}, {_meta:{issuer:'Other'}}, {_meta:{unitCode:'U'}}]) {
    const split = plot([start,middle,{...end,...change}]);
    assert.doesNotMatch(split,/chart-band|chart-guide/);
  }
  for (const value of ['<1','<=1','>9','>=9','']) {
    const absent = row(middle.date,value,value ? {} : {status:'missing'});
    assert.doesNotMatch(plot([start,absent,end]),/chart-band|chart-guide/);
  }
  // A procedure can fall on the exact reading with no limits and so leave
  // both adjacent result segments intact. It still splits the guides.
  assert.doesNotMatch(plot([start,middle,end],[{kind:'Procedure',date:middle.date}]),/chart-guide/);
  assert.doesNotMatch(plot([start,middle,{...middle,time:'10:30'},end]),/chart-guide/);
  assert.doesNotMatch(plot([start,{...middle,date:'2026-04-01'},{...end,date:'2027-04-02'}]),/chart-guide/);
  const singles = plot([start,middle,end].map(r=>({...r,low:''})));
  assert.equal((singles.match(/class="chart-guide"/g)||[]).length,1);
  assert.doesNotMatch(singles,/chart-band/);
  assert.equal(countCaps(singles),2);
}

// No invented response at a procedure. A linked treatment on the first
// day of an episode establishes a line break even without a procedure code.
const before = row('2023-06-13','172', {low:'0',high:'200'});
const after = row('2024-05-13','114', {low:'0',high:'200'});
const intervention = Object.freeze({id:'event-a',date:'2023-11-13',kind:'Episode',topic:'Valve replacement'});
const treatment = Object.freeze({kind:'Treatment',date:intervention.date,visitId:intervention.id});
const pair = Object.freeze([after,before]);
const operation = plot(pair, Object.freeze([treatment,intervention]));
assert.doesNotMatch(operation,trend);
assert.deepEqual(dots(operation).map(p=>[p.index,p.x]),[[1,0],[0,100]]);
assert.equal(countCaps(operation),4);
assert.match(operation,/335 days between exact readings/);
assert.match(operation,/Valve replacement/);
assert.match(operation,/2023-11-13/);
assert.match(operation,/2023-06-13.*2024-05-13/);
assert.doesNotMatch(plot(pair,[{kind:'Procedure',date:intervention.date}]),trend);
assert.doesNotMatch(plot(pair,[{kind:'Visit',encounterKind:'Surgery',date:intervention.date}]),trend);
for(const note of [{kind:'Procedure',date:'2024-02-30'}, {kind:'Order',date:intervention.date},
   {kind:'Procedure',date:after.date}, {kind:'Procedure',date:before.date}, {kind:'Procedure',date:'Around 2023'},
   {...treatment,visitId:'unrelated'}, {...treatment,date:'2023-11-14'}, {...treatment,review:{}}]){
  assert.match(plot(pair,[intervention,note]),trend);
}
// Actual calendar days count leap years. Later short segments still connect.
const since = row('2022-05-14','1');
assert.match(plot([since,after]),trend); // exactly 730 days
const longBreak = plot([row('2022-05-13','2'),after,row('2024-05-15','3')]);
assert.match(longBreak,/731 days between exact readings/);
assert.equal(dots(longBreak).length,3);
assert.equal((longBreak.match(/M[\d.]+ [\d.]+L/g)||[]).length,1);
assert.doesNotMatch(plot([row('2011-09-08','1'),after]),trend);
assert.match(gaps,/6 days between exact readings/);

// A result can fall outside a one-sided limit. The limit still sets the domain.
for (const item of [
  row('2025-02-06', '8', { high: '2.5' }),
  row('2025-02-07', '-5', { low: '2.5' })
]) {
  const svg = plot([item]);
  const result = dots(svg)[0].y;
  const cap = +svg.match(/<rect x="50%" y="([^"]+)" width="14"/)[1];
  const stem = svg.match(/<line x1="50%" x2="50%" y1="([^"]+)" y2="([^"]+)"/);
  assert.ok(cap >= 17 && cap <= 191 && result >= 17 && result <= 191);
  assert.ok(item.high ? cap > result : cap < result);
  // Short stems may extend 7px beyond the grid, inside the SVG's padding.
  assert.ok(+stem[1] >= 10 && +stem[2] <= 198);
}

// Extreme inputs within import bounds, constant series and narrow differences.
for (const values of [['0'], ['0.000000000001'], ['-1000000000000', '1000000000000'],
    ['999999999999.999', '1000000000000'], ['-.05', '-.05'], ['.0229', '.0246']]) {
  const svg = plot(values.map((value, n) => row('2025-02-0' + (n + 1), value)));
  assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  assert.equal(dots(svg).length, values.length);
  const labels = Array.from(svg.matchAll(/text x="-14"[^>]*>([^<]+)</g), m => +m[1]);
  assert.ok(labels.length >= 2 && labels.every(Number.isFinite));
  assert.ok(labels.every((v, i) => !i || v > labels[i-1]));
  assert.ok(labels[0] <= Math.min(...values) && labels.at(-1) >= Math.max(...values));
}

const unsafe = plot([{ ...a, test: 'A</title><image x="1">&', unit: "'u'", flag: '"><script>\u0000\ud800' }]);
const unsafeNote = plot(pair,[{kind:'Procedure',date:intervention.date,topic:'<image x="1"><script>'}]);
assert.doesNotMatch(unsafeNote,/<image|<script/);
assert.doesNotMatch(unsafe, /<image|<script|\x00|\ud800/);
assert.match(unsafe, /A&lt;\/title&gt;&lt;image x=&quot;1&quot;&gt;&amp;/);
assert.match(unsafe, /&apos;u&apos;/);
assert.doesNotMatch(unsafe, /&(?!amp;|lt;|gt;|quot;|apos;)/);
console.log('Chart checks passed.');
