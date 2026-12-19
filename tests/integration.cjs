// SPDX-License-Identifier: 0BSD
// Exercise the complete fictional dataset through every non-UI module.
'use strict';
const fs = require('node:fs'), vm = require('node:vm');
const crypto = require('node:crypto');
const check = require('node:assert/strict');
const read = name => fs.readFileSync(name, 'utf8');
const load = ['import','vault','dimensions','chart','catalog'].map(n => read('src/'+n+'.js')).join('\n;\n');
const {Intake,Vault,Catalog,Chart} = vm.runInNewContext(
  load + '\n;({Intake,Vault,Catalog,Chart})',
  {crypto: crypto.webcrypto, TextDecoder,TextEncoder,atob,btoa}
);
const same = (a,b) => check.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));

async function run() {
  const demo = Catalog.demo(), rows = Intake.csv(read('examples/synthetic/example.csv'));
  const fhir = Intake.fhir(read('examples/synthetic/observation.json'));
  same(rows,demo.rows);
  check.equal(rows.length,42);
  check.equal(fhir.length,1);
  same(Catalog.sampleObservation(),fhir[0]);
  check.throws(()=>Intake.patient('   '));
  check.equal(Intake.patient(' Test-A '),'Test-A');
  const changed=rows.map((r,i)=>i===0?{...r,value:'0.52'}:r);
  check.equal(Intake.stage(rows,changed).filter(e=>e.kind==='conflict').length,1);
  check.equal(Intake.stage(rows,fhir)[0].kind,'new');
  check.ok(Intake.stage(rows,rows).every(x=>x.kind==='duplicate'));
  check.ok(rows.every(r=>r.patient==='Patient/Demo' && /^202[45]-/.test(r.date)));
  check.ok(rows.some(r=>r.status==='missing' && !r.value));
  check.ok(rows.some(r=>r.status==='corrected'));
  check.equal(Intake.stage(rows,demo.history)[0].kind,'conflict');
  const equivalent = Intake.row({...fhir[0]});
  check.equal(Intake.stage(fhir,[equivalent])[0].kind,'duplicate');
  check.throws(()=>Intake.stage(rows,[{...rows[0],patient:'Other-example'}]));
  const before = JSON.stringify(demo);
  for(const test of new Set(rows.map(r=>r.test))) {
    const series = rows.filter(r=>r.test===test);
    const svg = Chart.plot(series);
    check.ok(!/NaN|Infinity|undefined|<script|foreignObject/.test(svg));
    const points = Array.from(svg.matchAll(/data-point="(\d+)"/g), m=>+m[1]);
    check.equal(points.length,series.filter(x=>x.value && Number.isFinite(+x.value)).length);
    check.ok(points.every(i=>series[i].value && Number.isFinite(+series[i].value)));
    check.ok(Catalog.search(series[0]).includes(test));
  }
  check.equal(JSON.stringify(demo),before);
  const pw=crypto.randomBytes(32).toString('hex');
  const sealed=await Vault.seal(demo,pw);
  check.ok(!sealed.includes(pw) && !sealed.includes('Patient/Demo'));
  same(await Vault.open(sealed,pw),demo);
  check.match(Vault.report(rows.slice(0,2),demo.notes.slice(0,1),true), /Fictional/);
  const excluded = 'DO-NOT-PRINT-' + crypto.randomBytes(12).toString('hex');
  const candidate = {...rows[0],patient:excluded,note:excluded};
  const marker = '<img src=x onerror=alert(1)>';
  const html=Vault.report([candidate],[{date:'approximate',kind:'Question',text:marker}],false);
  check.ok(!html.includes(excluded));
  check.ok(!html.includes(marker) && html.includes('&lt;img'));
  check.ok(!/<(?:script|iframe|img|object|form|link|a)\b/i.test(html));
  check.ok(!html.includes(rows[1].date));
  const noResults={patient:'Example-N',rows:[],history:[],notes:[{date:'Around spring',kind:'Missing report',text:'Ask for a copy'}]};
  same(await Vault.open(await Vault.seal(noResults,pw),pw),noResults);
  const sheet=Vault.report([],noResults.notes,false);
  check.ok(sheet.includes('Ask for a copy') && !sheet.includes('<table'));
  console.log('Integration checks passed.');
}
run().catch(()=>{console.error('A synthetic integration check failed.');process.exitCode=1;});
