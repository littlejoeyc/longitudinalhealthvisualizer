// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const web = require('node:crypto').webcrypto;
const read = p => fs.readFileSync(p,'utf8');
const prompt = read('PROMPT.txt').trim();
const version = '0.2.0-preview.13';
for(const doc of ['START-HERE.md','README.md','docs/quick-start.md']){
 const s=read(doc);
 assert(s.includes('v'+version),doc);
 assert(!s.includes('v'+version+'-rc.'),doc+' references an outdated release');
 assert.equal(s.split(prompt).length,2,doc+' must have one matching prompt');
}
const opening = '> We built this tool to the best of our ability and are sharing it in the hope that others find it useful. The source code is available for anyone to inspect, modify and improve under the accompanying license. It is provided as-is, without guarantees. You are responsible for evaluating its suitability for your needs and protecting your data.';
assert.equal(read('README.md').split('\n\n')[1],opening);
const intro = '## Download and open the blank viewer';
const filename = 'LongitudinalHealthVisualizer-v'+version+'.html';
function instructions(doc) {
 const content=read(doc);
 assert.equal(content.split(intro).length,2);
 const section=content.split(intro)[1].split('\n## ')[0].split('[Explore three fictional dashboards]')[0].trim();
 const prefix=doc.startsWith('docs/')?'../':'';
 assert(section.includes('[Download the blank viewer]('+prefix+'offline/'+filename+')'));
 assert(section.includes('`'+filename+'`'));
 assert.deepEqual([...section.matchAll(/^### Step (\d)/gm)].map(m=>m[1]),['1','2','3','4']);
 return section.replace('](../offline/','](offline/');
}
const tutorial=instructions('README.md');
assert.equal(instructions('START-HERE.md'),tutorial);
assert.equal(instructions('docs/quick-start.md'),tutorial);
assert.ok(read('README.md').replace(opening+'\n\n','').replace(tutorial,'').indexOf(prompt) < 920);
assert(read('README.md').indexOf('#copy-this-prompt-for-your-ai') < 650);
for(const doc of ['resources/index.json','resources/portals.json']) assert.equal(JSON.parse(read(doc)).release,'v'+version);
assert.equal(JSON.parse(read('resources/portals.json')).routes.length,10);
for(const file of ['src/index.html','src/app.js']){
 const s=read(file);
 assert(s.includes('v'+version)&&!s.includes('v'+version+'-rc.'),file);
}
for(const name of ['qa/deps/package.json','qa/deps/package-lock.json']){
  assert.equal(JSON.parse(read(name)).version,version);
}
assert(read('docs/preview.md').includes('v'+version));
assert(read('docs/release-checks.md').includes('v'+version));
assert(read('README.md').includes('offline/LongitudinalHealthVisualizer-v'+version+'.html'));
assert(read('README.md').includes('offline/START-HERE.html'));
function walk(folder){
 for(const e of fs.readdirSync(folder,{withFileTypes:true})){
  if(e.name==='.git')continue;
  const file=path.join(folder,e.name);
  if(e.isDirectory())walk(file);
  else if(file.endsWith('.md')){
   for(const [,url] of read(file).matchAll(/\]\(([^)]+)\)/g)){
    if(url.startsWith('https://')||url.startsWith('#')) continue;
    const location=path.resolve(folder,url.split('#')[0]);
    if(location===path.resolve('gallery/README.md')&&!fs.existsSync('gallery'))continue;
    assert.ok(location.startsWith(process.cwd()+path.sep)&&fs.existsSync(location), file+' · '+url);
   }
  }
 }
}
walk('.');
const pre = ['import','vault','catalog','care','ledger','withdraw','dimensions','metrics','insights'].map(s=>read('src/'+s+'.js')).join('\n;\n');
// Run real session transitions with the screen and download controls detached.
const stub = {addEventListener(){},replaceChildren(){},hidden:true,open:false};
const attach = '  for (const node of document.querySelectorAll(\'[data-action]\'))';
const src = read('src/app.js');
assert.ok(src.includes(attach));
const api = vm.runInNewContext(pre+'\n;'+src.slice(0,src.indexOf(attach))+
  'render = () => {};return {actions,commit,reset,start,context,visitKey,saveNote, Vault,Catalog,Care};})();Client',
  {TextEncoder,TextDecoder,atob,btoa,crypto:web,clearTimeout(){},setTimeout(){},
   document:{getElementById(){return stub;}},window:stub});
const {start,context,reset,Catalog,Care,Vault,commit,visitKey}=api;
api.actions.demo();
const example=context().data;
assert.equal(example.rows.length,42);
assert.equal(example.notes.length,14);
assert.equal(example.notes.filter(n=>n.review).length,5);
assert.equal(example.notes.filter(n=>n.visitId).length,1);
assert.equal(example.history.length,1);
reset();
async function run(){
 const sample=Catalog.demo();
 const rows=sample.rows.map(r=>({...r,patient:'Example-A'}));
 const pw=Buffer.from(web.getRandomValues(new Uint8Array(24))).toString('hex');
 const legacy={rows,notes:sample.notes,history:[]};
 const unlocked=await Vault.open(await Vault.seal(legacy,pw),pw);
 start(unlocked,false);
 const initial=context().data;
 assert.equal(initial.patient,'Example-A');
 const visit=initial.notes[0];
 const r=rows[0];
 const key=visitKey(r);
 const link={key,visitId:visit.id,lab:true};
 const focus={question:'Which results came back?',keys:[context().groupRows()[0].key],start:'',end:''};
 const next={...initial,notes:[{...visit,encounterKind:'Urgent',through:visit.date},...initial.notes.slice(1),...Care.demo()],links:[link],focus};
 for(const error of [{key:'other'}, {visitId:'unknown'}, {lab:1}, {extra:'no'}])assert.throws(()=>Vault.record({...next,links:[{...link,...error}]}));
 assert.throws(()=>Vault.record({...next,links:[link,link]}));
 assert.throws(()=>Vault.note({...next.notes[0],through:'2000-01-01'}));
 assert.throws(()=>Vault.note({...next.notes[0],kind:'Order'}));
 start(await Vault.open(await Vault.seal(next,pw),pw),false);
 assert.equal(context().data.rows[0]._visit,visit.id);
 assert.equal(context().data.rows[0]._lab,true);
 assert.equal(context().data.focus.question,focus.question);
 assert.equal(context().state.trendKeys[0],focus.keys[0]);
 const report=Vault.report([context().data.rows[0]],[context().data.notes[0]],false);
 assert(!report.includes(visit.id)&&!report.includes('Example-A')&&!report.includes(focus.question));
 const n=context().data.notes.find(v=>v.review?.state==='active');
 assert.equal(Care.checkReview(n,context().data.notes).issue,'');
 context().setDraft('question','One-time draft');
 commit({...context().data},'trends','Updated',context().data.rows[0]);
 assert.equal(context().drafts.size,0);
 const current=context().data.notes.find(v=>v.id===n.id);
 assert.ok(Care.checkReview(current,context().data.notes).issue);
 commit({...context().data,notes:context().data.notes.filter(x=>x.id!==visit.id)},'notes','Removed');
 assert.equal(context().data.links.length,0);
 assert.equal(context().data.rows[0]._visit,'');
 reset();
 assert.equal(context().data.rows.length,0);
 assert.equal(context().drafts.size,0);
 console.log('Guide alignment, encounter links, session privacy and stale context passed.');
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
