// SPDX-License-Identifier: 0BSD
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
// Static analyzers parse the template before the compiler fills in the fictional data.
new vm.Script(fs.readFileSync('src/showcase.js','utf8'),{filename:'src/showcase.js'});
const [keys,profiles]=JSON.parse(fs.readFileSync(0,'utf8'));
const code=['import','catalog','vault','care','trends','analysis'].map(n=>fs.readFileSync('shared/'+n+'.js','utf8')).join('\n;\n');
const {Intake,Vault,Catalog,Care,Trends,Analysis}=vm.runInNewContext(code+'\n;({Intake,Vault,Catalog,Care,Trends,Analysis})',{TextEncoder,TextDecoder});
const unpack=r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]]));
const plain=({_visit,_lab,...r})=>r;
assert.deepEqual(profiles.map(p=>p.key),['gut','move','heart']);
for(const p of profiles){
 const rows=p.rows.map(unpack),history=p.history.map(unpack), n=p.notes;
 const visits=new Set(p.visits.map(e=>e.id));
 const record=Vault.record({rows:rows.map(plain),notes:n,history:history.map(plain),patient:'Patient/Demo'});
 assert.equal(n.length,record.notes.length);
 assert.ok(rows.every(r=>!r._visit||visits.has(r._visit)));
 assert.ok(n.every(note=>!note.visitId||visits.has(note.visitId)));
 assert.ok(p.visits.every(v=>n.some(note=>note.id===v.id && note.date===v.date && ['Visit','Episode'].includes(note.kind))));
 assert.ok(p.stories.length>=3 && p.stories.every(s=>s.title&&s.detail&&visits.has(s.visitId)));
 assert.equal(p.stats.labs,rows.filter(r=>r._lab && r.status!=='missing').length);
 assert.ok(p.stats.labs>=2000 && p.stats.acute>=1 && p.stats.dates>10);
 assert.equal(p.stats.current,p.stats.labs+p.stats.missing+p.stats.other);
 assert.ok(new Set(rows.filter(r=>r._lab).map(r=>JSON.stringify([r.date,r.time,r.source,r.specimen,r.test]))).size===rows.filter(r=>r._lab).length);
 for(const name of p.focus)assert(rows.some(r=>r.test===name && r.status!=='missing'),name);
 const meds=n.filter(s=>s.review);
 assert.ok(meds.length>0);
 for (const note of meds){
  const test=Care.checkReview(note,n);
  assert.ok(!test.issue,[note.id,test.issue].join(' '));
  assert.ok(test.source && test.source.date<=note.date && test.source.visitId && visits.has(test.source.visitId));
  assert.ok(note.review.decision && note.review.monitoring);
 }
 const unplaced=[...new Set(rows.filter(r=>Catalog.group(r)==='Other').map(r=>r.test))];
 console.log(p.key,p.stats.labs,'components,',visits.size,'visits,',meds.length,'reviews, additional labels',unplaced);
 const brief=Vault.report([plain(rows[0])],[n[0]],true);
 assert(brief.includes('Fictional')&&!brief.includes('Patient/Demo')&&!/<(?:script|iframe|form|img|link)\b/i.test(brief));
 assert.ok(rows.some(r=>Trends.flag(r)==='flagged'));
}
