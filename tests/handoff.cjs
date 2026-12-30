// SPDX-License-Identifier: 0BSD
// Exercise the actual packed gallery, including the viewer's restored links and search index.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname,'..');
if (!fs.existsSync(path.join(root,'gallery'))) {
  console.log('Skipping fictional handoff checks without gallery inputs.');
  return;
}

function gallery() {
  const build = spawnSync('python3',['-B','-c',
    'import sys;sys.path.insert(0,"scripts");import build;sys.stdout.buffer.write(build.render(gallery=True))'],
    {cwd:root,encoding:'utf8',maxBuffer:18000000});
  assert.equal(build.status,0);
  const script = build.stdout.split('<script>')[1].split('</script>')[0];
  const attach = script.lastIndexOf("  if (typeof Practice !== 'undefined') {");
  assert.ok(attach > 0);
  // Intercept only the gallery cards and rendering. Keep Practice.open, start and groupRows.
  const stub = {addEventListener(){},replaceChildren(){},hidden:true,open:false};
  return vm.runInNewContext(script.slice(0,attach) + `
    render=()=>{};
    Gallery.view=(_,profiles)=>profiles;
    return {start,context,profiles:Practice.home(),Practice,Ledger,Analysis,Episodes,Metrics,Trends};
    })();return Client;})();`,
    {crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa,clearTimeout(){},setTimeout(){},
      document:{addEventListener(){},getElementById(){return stub;}},window:stub}, {codeGeneration:{strings:false,wasm:false}});
}
const app = gallery();
const {Ledger,Analysis,Episodes,Metrics,Trends} = app;

// These comparison fields have no embedded newlines or quoted delimiters.
function exported(comparison,linked=false) {
  const [fields,...rows] = Episodes.csv(comparison,linked).trimEnd().split('\r\n')
    .map(line=>line.slice(1,-1).split('","'));
  return rows.map(columns=>{
    assert.equal(columns.length,fields.length);
    return Object.fromEntries(fields.map((name,index)=>[name,columns[index]]));
  });
}

function handoff(data,groups,example) {
  const visits = Array.from(data.notes.filter(n=>n.kind==='Episode' && n.date==='2025-04-14'),
    n=>({...Ledger.encounter(data,n),date:n.date,through:n.through})).sort((a,b)=>a.start.localeCompare(b.start));
  assert.equal(visits.length,2);
  const [ed,stay] = visits;
  assert.deepEqual([ed.kind,ed.start,ed.end],['Emergency','2025-04-14T09:53:00-06:00','2025-04-14T11:46:00-06:00']);
  assert.deepEqual([stay.kind,stay.start,stay.end],['Admission',ed.end,'2025-04-16T13:08:00-06:00']);
  assert.notEqual(ed.id,stay.id);
  assert.ok(ed.episodeId && ed.episodeId===stay.episodeId);
  assert.equal(data.ledger.encounters.filter(e=>e.episodeId===stay.episodeId).length,2);
  assert.equal(example.visit,stay.id);
  const hospital = test=>groups.find(g=>g.test===test && g.rows[0].source==='Hospital lab');
  assert.equal(example.measurement,hospital('Sodium'));
  const sodium = example.measurement.rows;
  assert.deepEqual(Array.from(sodium,r=>[r.date,r.time,r.value,r.flag,r._visit]),[
    ['2025-04-14','10:36:00-06:00','131','L',ed.id],
    ['2025-04-14','13:42:00-06:00','133','L',stay.id],
    ['2025-04-14','21:08:00-06:00','135','',stay.id],
    ['2025-04-15','07:13:00-06:00','136','',stay.id],
    ['2025-04-16','07:54:00-06:00','138','',stay.id]
  ]);
  assert.ok(sodium.every(r=>r.unit==='mmol/L' && r.low==='135' && r.high==='145'));
  assert.equal(new Set(sodium.map(r=>r.panel)).size,2);
  const comparison = Episodes.compare(visits,sodium);
  const [door,ward] = comparison.events;
  assert.deepEqual([comparison.distinct,comparison.shared],[5,5]);
  assert.deepEqual([door.during.exact,door.linked.exact,door.linked.delta],[1,1,null]);
  assert.equal(door.during.first,sodium[0]);
  assert.equal(door.after.first,sodium[1]);
  assert.equal(ward.before.first,sodium[0]);
  assert.deepEqual([ward.during.exact,ward.linked.exact,ward.linked.delta],[4,4,'+5']);
  assert.equal(Episodes.hours(sodium[0],stay.start),-70/60);
  assert.equal(Episodes.hours(sodium[1],ed.end),116/60);
  assert.equal(Episodes.hours(sodium[1],stay.start),116/60);
  const lines = exported(comparison,true);
  assert.equal(lines.length,10);
  assert.equal(new Set(lines.map(r=>r.result)).size,5);
  assert.equal(new Set(lines.map(r=>r.episode)).size,1);
  assert.ok(lines.every(r=>r.episode && r.windows==='2'));
  const phases = lines.map(r=>[r.kind,r.phase,r.relationship,r.phase_change]);
  assert.deepEqual(phases,[
    ['Emergency','during','here',''],
    ...Array(4).fill(['Emergency','after','elsewhere','+5']),
    ['Admission','before','elsewhere',''],
    ...Array(4).fill(['Admission','during','here','+5'])
  ]);

  // The evening draw is the next UTC date, but belongs in the April 14 median.
  const metrics = Metrics.compute(data.rows);
  const [first,afternoon,evening,morning,last] = sodium.map(r=>metrics.get(r));
  assert.deepEqual([evening.calendar.offset,evening.calendar.utc],['-06:00','2025-04-15T03:08:00Z']);
  assert.equal(first.daily,evening.daily);
  assert.deepEqual([first.daily.n,first.daily.median,first.daily.mean],[3,133,133]);
  assert.equal(evening.previous,null);
  assert.equal(afternoon.previousReading.elapsedHours,186/60);
  assert.equal(evening.previousReading.elapsedHours,446/60);
  assert.equal(morning.previousReading.elapsedHours,605/60);
  assert.equal(morning.previousReading.delta,1);
  assert.deepEqual([morning.previous.date,morning.previous.value,morning.previous.delta],['2025-04-14',133,3]);
  assert.deepEqual([morning.windows[30].n,morning.windows[30].median],[1,133]);
  assert.deepEqual([last.windows[30].n,last.windows[30].median],[2,134.5]);
  assert.deepEqual(Array.from(hospital('Potassium').rows,r=>[r.value,r.low,r.high]),[
    ['3.2','3.5','5.1'],['3.4','',''],['3.7','',''],['3.9','',''],['4.1','','']
  ]);

  // A documented link is evidence of association only. Never invent a collection time.
  const protein = hospital('C-reactive protein').rows;
  assert.deepEqual(Array.from(protein,r=>[r.date,r.value]),[
    ['2025-04-14','17.6'],['2025-04-15','11.8'],['2025-04-16','5.9']
  ]);
  const crp = protein.filter(r=>r.date===ed.date);
  assert.equal(crp.length,1);
  const [report] = crp;
  assert.deepEqual([report.date,report.time,report.value,report.unit,report._visit],['2025-04-14','','17.6','mg/L',stay.id]);
  assert.equal(Episodes.hours(report,stay.start),null);
  const inpatient = Episodes.compare(visits,protein).events[1];
  assert.deepEqual([...inpatient.uncertain],[report]);
  assert.equal(inpatient.linked.first,protein[1]);
  assert.deepEqual([inpatient.during.exact,inpatient.linked.exact,inpatient.linked.delta],[2,2,'-5.9']);
  const uncertain = Episodes.compare(visits,crp);
  assert.deepEqual([uncertain.distinct,uncertain.shared],[1,1]);
  for (const event of uncertain.events) {
    assert.deepEqual([...event.uncertain],[report]);
    assert.deepEqual([event.during.exact,event.linked.exact,event.during.delta],[0,0,null]);
  }
  const all = exported(uncertain);
  assert.deepEqual(all.map(r=>r.relationship),['elsewhere','here']);
  assert.ok(all.every(r=>r.phase==='uncertain' && !r.hours_from_start && !r.phase_change && r.eligible==='false'));
  assert.deepEqual(exported(uncertain,true).map(r=>r.kind),['Admission']);
  const unlinked = Episodes.compare(visits,[{...report,_visit:'',_meta:{...report._meta,visitId:undefined}}]);
  assert.deepEqual(exported(unlinked).map(r=>r.relationship),['unlinked','unlinked']);
  assert.throws(()=>Episodes.csv(unlinked,true),/No readings/);
}

const counts = {
  // Current observations, coded, labs with both limits, one-sided limits, explicit high and low flags.
  gut:[3080,468,311,49,12,8],
  move:[2129,57,41,0,4,7],
  heart:[2341,45,32,0,9,4]
};
assert.deepEqual(Array.from(app.profiles,p=>p.key),Object.keys(counts));
for (const profile of app.profiles) {
  app.start(app.Practice.open(profile),true,profile);
  const {data,groupRows} = app.context();
  const {rows} = data, before = JSON.stringify(data);
  assert.equal(data.agentLabels.length,{gut:3080,move:1698,heart:1822}[profile.key]);
  assert.equal(data.notes.length,{gut:234,move:145,heart:185}[profile.key]);
  assert.equal(data.history.length,profile.key==='gut'?1:0);
  const groups = groupRows(), example = Analysis.example(data,groups);
  const coded = rows.filter(r=>r.code);
  assert.deepEqual([rows.length,coded.length,rows.filter(r=>r._lab && r.low && r.high).length,
    rows.filter(r=>!!r.low!==!!r.high).length,rows.filter(r=>r.flag==='H').length,
    rows.filter(r=>r.flag==='L').length],counts[profile.key]);
  assert.equal(Trends.flags(rows).flagged,rows.filter(r=>r.flag).length);
  assert.equal(new Set(coded.map(r=>r.code)).size,6);
  assert.ok(coded.every(r=>r._meta.system==='http://loinc.org' && r._meta.method && r.specimen && r.unit));
  const search = term=>groups.flatMap(g=>g.rows.filter((r,i)=>g.keywords[i].includes(term)));
  assert.equal(search('loinc').length,coded.length);
  if (profile.key==='gut') handoff(data,groups,example);
  if (profile.key==='move') {
    const assisted = search('assisted walking speed');
    assert.equal(assisted.length,1);
    assert.equal(assisted[0].test,'Walking speed with hands-on help');
    assert.notEqual(example.speed,example.assisted);
    assert.ok(example.assisted.rows.includes(assisted[0]));
  }
  if (profile.key==='heart') {
    for (const [term,label] of [['rvedvi','Right ventricle size'],['pulmonary valve regurgitant fraction','Valve leakage']]) {
      const findings = search(term);
      assert.equal(findings.length,8);
      assert.ok(findings.every(r=>r.test===label && !r.code));
      assert.equal(new Set(findings.map(r=>Ledger.series(data,r))).size,2);
    }
    const metrics = Metrics.compute(rows);
    const unflagged = rows.filter(r=>!r.flag && ['above','below'].includes(metrics.get(r).reference.side));
    assert.deepEqual(Array.from(unflagged.filter(r=>r.test==='Platelets'),r=>r.date),['2025-04-24','2025-05-02']);
    assert.ok(unflagged.every(r=>Trends.flag(r)==='unclassified'));
    assert.ok(unflagged.some(r=>r.date==='2025-04-21' && r.test==='Glucose' && r.value==='163'));
  }
  assert.ok(JSON.stringify(data)===before,'Comparisons or searches changed the fictional record');
}
console.log('Fictional handoff, sample times, daily statistics and packed report checks passed.');
