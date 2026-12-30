// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const web = require('node:crypto').webcrypto;
const {spawnSync} = require('node:child_process');
const read = p => fs.readFileSync(p,'utf8');
const prompt = read('PROMPT.txt').trim();
const version = '1.0.0-rc.4';
for(const doc of ['START-HERE.md','README.md','docs/quick-start.md']){
 const s=read(doc);
 assert(s.includes('v'+version),doc);
 assert(!s.includes('v'+version+'-rc.'),doc+' references an outdated release');
 if(doc==='START-HERE.md') assert.equal(s.split(prompt).length,2);
 else {
   assert(!s.includes(prompt) && s.includes('START-HERE.md#copy-the-ai-prompt'));
   assert(s.split(/\s+/).length <= (doc==='README.md'?550:150));
 }
}
const welcome = 'Import your health data into a longitudinal health data visualizer.';
const landing = read('src/index.html');
assert(landing.includes('<h1>'+welcome+'</h1>'));
assert(landing.includes('class="btn primary" data-action="guide">Get started</button>'));
assert(landing.includes('data-action="open"') && landing.includes('Open a saved dashboard</button>'));
assert(landing.includes('class="btn quiet small" data-action="new">Import medical records</button>'));
assert(prompt.includes('v'+version));
if(fs.existsSync('gallery')){
 const home=read('gallery/src/gallery.js');
 assert(home.includes(welcome) && home.includes('LongitudinalHealthVisualizer-v'+version+'.html'));
 assert(home.includes('blob/main/START-HERE.md') && home.includes('Get started'));
 assert.equal(read('gallery/shared/PROMPT.txt'),read('PROMPT.txt'));
}
// An invalid argument may contain a private path or label. Use only markers here.
for(const args of [
 ['prepare.py','--demo','demo-sentinel','--out','unused'],
 ['combine.py','--manifest','unused','--out','unused','extra-sentinel']
]){
 const result=spawnSync('python3',['-B','scripts/'+args[0],...args.slice(1)],{encoding:'utf8'});
 assert.equal(result.status,2);
 assert.equal(result.stdout,'');
 assert.equal(result.stderr.trim(),'Check the options with --help.');
}
const opening = '> We did our best to build something useful, and we hope it helps you. We share the code as is, without guarantees. Please decide whether it meets your needs. You are responsible for protecting your data. See the licenses and third-party notices.';
assert.equal(read('README.md').split('\n\n')[1],opening);
const filename = 'LongitudinalHealthVisualizer-v'+version+'.html';
for(const doc of ['README.md','START-HERE.md']){
 const s=read(doc);
 assert(s.includes('(offline/'+filename+')') && s.includes('`'+filename+'`'));
 for (const label of ['Download raw file','Get started','Myself','Someone I help','Choose MyChart folder',
     'Choose ZIP or XML files','Help me get my records','Yes, add these records','Save dashboard',
     'Choose the file that you just downloaded.','Verify and view my results','Verify and lock',
     'Open a saved dashboard','Add data','Results worth discussing']) {
   assert(s.includes(label),doc+' lacks '+label);
 }
 assert(s.includes('Export your records') && s.includes('Import the supported files') && s.includes('encrypts the imported data'));
 assert(s.includes('automatic backups') && s.includes('no password reset'));
}
assert(read('START-HERE.md').split('## Find your portal')[0].split(/\s+/).length<=600);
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
  assert(!e.isSymbolicLink(),'Expected a regular source tree');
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
const pre = ['enrich','import','vault','catalog','care','ledger','withdraw','dimensions','metrics','insights'].map(s=>read('src/'+s+'.js')).join('\n;\n');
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
