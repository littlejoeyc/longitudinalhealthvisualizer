// SPDX-License-Identifier: 0BSD
// Invented receipt, conflict and repeated component evidence only.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const crypto=require('node:crypto').webcrypto;
const source=['import','catalog','dimensions','agent','vault','withdraw','ledger','fhir','combine','package','enrich','clinical']
  .map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n;');
const {Enrich,Vault,PackageReview}=vm.runInNewContext(source+';({Enrich,Vault,PackageReview})',
  {crypto,atob,btoa,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,CompressionStream,setTimeout});
const patient='Patient/Invented',issuer='Synthetic source';
const pkg={format:'lhv-intake-1',patient,issuer,notes:[],warnings:[],encounters:[],
  results:[{row:{patient,source:issuer,date:'2026-01-01',test:'Example',unit:'mg',value:'1'},
    meta:{id:'example',locator:'CDA/example',revision:'one',lab:true}}]};
const totals={found:4,repeated:0,ready:2,held:2,skipped:0};
const conflict=['CDA review v1 · end','<b>Inert original text</b>','a'.repeat(2100),'b'.repeat(2100)];
const review={categories:[{domain:'Findings',...totals}],totals,
  issues:[{domain:'Findings',reason:'Conflicting versions',count:2,skipped:false,examples:['omit-this-example']}],
  conflicts:[conflict],identity:{matched:1,absent:0,different:0,unrecognized:0,unlinked:0},
  summary:{observations:1,clinical:0,components:1,numeric:1,withRange:0,textOnly:0,unitless:0,missing:0,first:'2026-01-01',last:'2026-01-01'}};
(async()=>{
  const plan=await PackageReview.prepare({rows:[],history:[],notes:[]},[pkg]);
  const key='x'+Enrich.resultKey(plan.next,plan.next.rows[0]);
  const doc=(items,details=review)=>({format:'CDA',counts:[['Example',1]],review:details,
    rows:[[key,'Extended','CDA result','','',JSON.stringify([['CDA source','doc1.xml · sample'],...items.map(v=>['Reported component',v])]),[]]]});
  const first=Enrich.merge(Enrich.empty(),plan,[doc(['A','A','B'])]);
  assert.equal(plan.retainReview,true);
  const batch=first.batches[0];
  batch.splice(2,0,'Coverage notice · synthetic');
  batch.push('Whole dashboard · synthetic');
  const info=Enrich.receiptLines(batch);
  assert(info[0].includes('Coverage notice')&&info.at(-1).includes('Whole dashboard'));
  assert(!info.join(' ').includes('Inert'));
  assert(!batch.join(' ').includes('omit-this-example'));
  assert.equal(Enrich.readReview(batch).summary.components,1);
  const pass=crypto.randomUUID();
  const opened=await Vault.open(await Vault.seal({...plan.next,enrichment:first},pass),pass);
  assert.equal(JSON.stringify(Enrich.readReview(opened.enrichment.batches[0]).conflicts),JSON.stringify([conflict]));
  const again={...plan,retainReview:false};
  const same=Enrich.merge(opened.enrichment,again,[doc(['A','A','B'])]);
  assert.equal(same.facts[0][5],first.facts[0][5]);
  const second=Enrich.merge(opened.enrichment,again,[doc(['A','B','C','B'])]);
  assert(!again.retainReview);
  assert.equal(Enrich.readReview(second.batches[0]).replayed,1);
  assert.equal(Enrich.readReview(second.batches[0]).conflicts.length,0);
  const entries=JSON.parse(second.facts[0][5]);
  assert.equal(entries.filter(([n])=>n==='Reported component').map(([,v])=>v).join(''),'AABCB');
  assert.equal(entries.filter(([n])=>n==='CDA source').length,1);
  const replay=Enrich.merge(second,again,[doc(['A','B','C','B'])]);
  assert.equal(replay.facts[0][5],second.facts[0][5]);
  assert.throws(()=>Enrich.merge(second,again,[doc(Array(511).fill('A'))]),/512 fields/);
  assert.throws(()=>Enrich.merge(first,again,[doc([],{...review,conflicts:[['A'.repeat(2101)]]})]),/limit/);
  const legacy=['Example prior import','prior status','CDA review v1 · begin','|{}','CDA review v1 · end'];
  assert.equal(Enrich.readReview(legacy),null);
  assert.equal(Enrich.receiptLines(legacy).length,3);
  const atCap={...first,batches:[...Array(99).fill(legacy),batch]};
  assert.equal(Enrich.prependReceipt(atCap,legacy).at(-1),batch);
  const kept=Enrich.merge(atCap,again,[]);
  assert.equal(kept.batches.length,100);
  assert.equal(Enrich.readReview(kept.batches.at(-1)).conflicts.length,1);
  assert.throws(()=>Enrich.merge({...first,batches:Array(100).fill(batch)},again,[]),/100 saved reviews/);
  console.log('PASS saved CDA review, encrypted reopen, marker isolation, repeated components and capacity');
})().catch(err=>{console.error(err);process.exitCode=1;});
