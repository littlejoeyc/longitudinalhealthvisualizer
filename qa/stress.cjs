// SPDX-License-Identifier: 0BSD
// Deterministic fictional millennium-boundary history for the offline import engine.
// Run from the project root with Node 24. No inputs other than a mode and size.
// These are intentionally memory-intensive. Start with 2000 on modest devices.
// node --expose-gc --max-old-space-size=3200 qa/stress.cjs mixed 160000
// node --expose-gc --max-old-space-size=3200 qa/stress.cjs dom 100000
// node --expose-gc --max-old-space-size=2000 qa/stress.cjs stream 1000000
// mixed: structured FHIR panels, visits, reports and orders. fhir: panels only.
// dom: simulated desktop via qa/workflow.cjs and its pinned jsdom dependency.
// stream and csv measure CSV parsing and duplicate staging only, not UI or save.
// High-water RSS includes generating fictional files. Timings include assertions.
'use strict';
const assert = require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {webcrypto:crypto,createHash}=require('node:crypto');
const [mode='fhir',arg='100000']=process.argv.slice(2);
const count=Number(arg), start=1926, perPanel=20;
assert(['csv','stream','mixed','fhir','dom'].includes(mode));
assert(Number.isInteger(count)&&count>=2000&&count%2000===0&&count<=1000000);
// Bound the test workload separately from the product's acceptance limits.
assert(count <= (mode==='dom'?100000:['mixed','fhir'].includes(mode)?160000:1000000));
const panels=count/perPanel, issuer='https://century.example.invalid/r4',patient='Patient/Century';
const code=['import','catalog','dimensions','agent','withdraw','vault','ledger','fhir','combine','package']
 .map(s=>fs.readFileSync('src/'+s+'.js','utf8')).join('\n;\n');
const {PackageReview:Review,Vault,Intake}=vm.runInNewContext(code+'\n;({PackageReview,Intake,Vault})',
 {crypto,TextEncoder,TextDecoder,atob,btoa,CompressionStream,DecompressionStream,Response,Blob,ReadableStream,TransformStream,Uint8Array,ArrayBuffer,URL,setTimeout,clearTimeout},{codeGeneration:{strings:false,wasm:false}});
let time=performance.now(),begin=time,phase='starting';
const mb=n=>Math.round(n/1048576*10)/10;
function log(event,extra={}) {
 const now=performance.now();
 console.log(JSON.stringify({mode,count,event,elapsed_s:+((now-time)/1000).toFixed(3),total_s:+((now-begin)/1000).toFixed(3),peak_MiB:mb(process.resourceUsage().maxRSS*1024),rss_MiB:mb(process.memoryUsage.rss()),...extra}));
 time=now;
}
function visit(i) {
 const day=date(i),subject={reference:patient},encounter={reference:'Encounter/v'+i};
 return [
  {resource:{resourceType:'Encounter',id:'v'+i,subject,status:'finished',class:{system:'http://terminology.hl7.org/CodeSystem/v3-ActCode',code:'AMB'},period:{start:day+'T07:55:00Z',end:day+'T09:05:00Z'}}},
  {resource:{resourceType:'DiagnosticReport',id:'r'+i,subject,encounter,status:'final',effectiveDateTime:day+'T08:00:00Z',code:{text:'Fictional screening'},conclusion:'Manufactured record for performance measurement',result:[{reference:'Observation/draw-'+i}]}},
  {resource:{resourceType:'MedicationRequest',id:'m'+i,subject,encounter,status:'completed',intent:'order',authoredOn:day,medicationCodeableConcept:{text:'Synthetic tablet '+i%3}}}
 ];
}
const blank=()=>({rows:[],notes:[],history:[]});
const date=i=>new Date(Date.UTC(start,0,1)+Math.floor(i*36524/(panels-1))*86400000).toISOString().slice(0,10);
const reading=(i,k)=>50+((i*11+k*3)%77);
function panel(i,corrected=false){
 const day=i===panels?'2026-01-02':date(i);
 return {resource:{resourceType:'Observation',id:'draw-'+i,subject:{reference:patient},
 status:corrected?'corrected':'final',category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:'laboratory'}]}],
 effectiveDateTime:day+'T08:00:00Z',meta:{versionId:corrected?'two':'one',lastUpdated:(corrected?'2026-01-03':day)+'T13:30:00Z'},
 code:{text:'Synthetic panel'},component:Array.from({length:perPanel},(_,k)=>({id:'k'+k,code:{text:'Synthetic assay '+k},valueQuantity:{unit:'u',value:corrected&&k===0?999:reading(i,k)}}))}};
}
function bundle(entries){return JSON.stringify({resourceType:'Bundle',type:'collection',entry:entries});}
const digest=record=>createHash('sha256').update(JSON.stringify(record)).digest('hex');
const collect=()=>global.gc?.();
async function domTrial(entries) {
 const {screen}=require(process.cwd()+'/qa/workflow.cjs');
 const {execFileSync}=require('node:child_process');
 const html=execFileSync('python3',['-B','-c','import sys;sys.path.insert(0,"scripts");import build;sys.stdout.buffer.write(build.render())'],{encoding:'utf8',maxBuffer:100e6});
 const {pathToFileURL}=require('node:url');
 const v=screen(html,pathToFileURL('demo-viewer.html').href,1366);
 const {dom,errors,requests,dialog,dash,one,click,checkFiles,importRecords,downloadRecord,verifyAndLock,tab}=v;
 Object.assign(dom.window,{CompressionStream,DecompressionStream});
 function file(items){
   for(const entry of items)entry.fullUrl=issuer+'/'+entry.resource.resourceType+'/'+entry.resource.id;
   return new File([bundle(items)],'century.json');
 }
 try{
   phase='guided import';
   click('Get started');one('.guide-choice',dialog).click();click('Help me get my records',dialog);click('I already have files',dialog);
   const sourceFile=file(entries);
   entries.length=0;
   collect();log('dom-generated',{bytes:sourceFile.size});
   await checkFiles(sourceFile);
   one('.guide-through',dialog).value='2025-12-31';
   log('dom-confirm');
   await importRecords({keepPrompt:true});
   collect();log('dom-imported',{nodes:dash.querySelectorAll('*').length});
   phase='download and lock';
   const key=crypto.randomUUID(),copy=await downloadRecord(key);
   assert(!(await copy.blob.text()).includes(patient));
   await verifyAndLock(copy,key);
   collect();log('dom-verified',{bytes:copy.blob.size});
   phase='unlock and update';
   click('Get started');click('Update an existing dashboard',dialog);
   v.setFile(new File([copy.blob],copy.name));
   one('input[type=password]',dialog).value=key;
   await v.submit('Unlock',()=>!dialog.open);
   tab('Record review');assert(dash.textContent.includes('Source coverage'));log('dom-review',{nodes:dash.querySelectorAll('*').length});
   tab('Results');log('dom-results',{nodes:dash.querySelectorAll('*').length});
   click('Add data');click('Help me get my records',dialog);
   assert.match(one('.guide-next',dialog).textContent,/2025-12-01/);
   click('I already have files',dialog);
   await checkFiles(file([panel(panels-1,true),panel(panels)]));
   one('.guide-from',dialog).value='2025-12-01';
   one('.guide-through',dialog).value='2026-01-03';
   await importRecords({keepPrompt:true});
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   collect();log('dom-updated',{requests:requests.length,errors:errors.length});
 } catch(err){console.error(errors,dialog.querySelector('[role=alert]:not([hidden])')?.textContent);throw err}
 finally {dom.window.close()}
}
async function main(){
 log('start',{runtime:process.version});
 if(mode==='csv'||mode==='stream'){
   phase='csv';
   const lines=['patient,date,time,test,value,unit,source'];
   for(let i=0;i<panels;i++)for(let k=0;k<perPanel;k++) lines.push('Century,'+date(i)+','+(i%2?'08:00':'09:00')+',Assay '+k+','+reading(i,k)+',u,Example');
   const raw=lines.join('\n'); lines.length=0;collect();log('generated',{bytes:Buffer.byteLength(raw)});
   const rows=mode==='stream'?await Intake.csvFile(new Blob([raw])):Intake.csv(raw);assert.equal(rows.length,count);assert.equal(rows.at(-1).value,String(reading(panels-1,19)));log('csv-parse',{rows:rows.length});return;
 }
 phase='generating';
 const visits=['mixed','dom'].includes(mode)?Math.min(1200,Math.floor(panels/2)):0;
 let entries=Array.from({length:panels},(_,i)=>panel(i));
 for(let n=0;n<visits;n++){
   const index=Math.floor(n*(panels-1)/visits);
   entries[index].resource.encounter={reference:'Encounter/v'+index};
   entries.push(...visit(index));
 }
 if(mode==='dom')return domTrial(entries);
 let raw=bundle(entries);entries=undefined;collect();log('generated',{bytes:Buffer.byteLength(raw)});
 phase='decode';
 let pkg=await Review.decode(raw,{issuer});raw=undefined;assert.equal(pkg.results.length,count);collect();log('decoded');
 phase='initial import';
 let data=(await Review.prepare(blank(),[pkg])).next;
 assert.equal(data.notes.length,visits*3);assert.equal(data.ledger.encounters.length,visits);assert.equal(data.rows.length,count);assert.equal(data.rows[0].date,'1926-01-01');assert.equal(data.rows.at(-1).date,'2025-12-31');
 for(let i=0;i<count;i++){const r=data.rows[i];assert.equal(r.value,String(reading(Math.floor(i/perPanel),i%perPanel)));assert.equal(r.test,'Synthetic assay '+(i%perPanel));}
 collect();log('imported',{first:data.rows[0].date,last:data.rows.at(-1).date,rows:data.rows.length,visits,reports:visits,orders:visits});
 phase='full replay';
 let replay=await Review.prepare(data,[pkg]);assert.equal(replay.stats.unchanged,count+visits*3);assert.equal(replay.next.rows.length,count);assert.equal(replay.next.history.length,0);assert.equal(digest(replay.next),digest(data));
 pkg=undefined;replay=undefined;collect();log('replay',{unchanged:count+visits*3});
 phase='incremental';
 const overlap=Math.max(1,Math.floor(30*(panels-1)/36524));
 const delta=await Review.decode(bundle([...Array.from({length:overlap},(_,j)=>panel(panels-1-overlap+j)),panel(panels-1,true),panel(panels)]),{issuer});
 let {next,stats}=await Review.prepare(data,[delta]);data=undefined;
 assert.equal(stats.held,0);assert.equal(stats.added,20);assert.equal(stats.updated,20);assert.equal(stats.unchanged,overlap*20);
 assert.equal(next.rows.length,count+20);assert.equal(next.history.length,20);assert.equal(next.rows.filter(x=>x.value==='999').length,1);
 for(let k=0;k<perPanel;k++){
   const prior=next.history.find(row=>row.test==='Synthetic assay '+k);
   assert.equal(prior.date,'2025-12-31');
   assert.equal(prior.value,String(reading(panels-1,k)));
 }
 collect();log('incremental',{added:stats.added,updated:stats.updated,unchanged:stats.unchanged,held:stats.held,history:next.history.length});
 phase='seal';
 const hash=digest(next), password=crypto.randomUUID(), bytes=Buffer.byteLength(JSON.stringify(next));
 let sealed=await Vault.seal(next,password);next=undefined;collect();log('sealed',{plaintext_bytes:bytes,protected_bytes:Buffer.byteLength(sealed)});
 phase='reopen';
 let opened=await Vault.open(sealed,password);sealed=undefined;assert.equal(digest(opened),hash);assert.equal(opened.rows.length,count+20);collect();log('reopened',{identical:true,rows:opened.rows.length});
 phase='replay after reopen';
 const again=await Review.prepare(opened,[delta]);assert.equal(again.stats.added,0);assert.equal(again.stats.updated,0);assert.equal(again.stats.held,0);assert.equal(digest(again.next),hash);log('replayed after reopen',{unchanged:again.stats.unchanged});
}
main().catch(e=>{log('failed',{phase,message:e.message.slice(0,160),trace:e.stack.match(/:\d+:\d+/g)?.slice(0,5)});process.exitCode=1;});
