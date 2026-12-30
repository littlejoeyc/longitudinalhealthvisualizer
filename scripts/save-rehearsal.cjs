// SPDX-License-Identifier: 0BSD
// Save only an exactly reproduced, invented practice handoff with the same
// import, encryption and portable-shell code used by the desktop viewer.
// This is not a command-line password interface for personal records.
'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const {webcrypto,createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=fs.realpathSync(path.resolve(__dirname,'..'));
const cases=['gut','move','heart'];
const [key,directory]=process.argv.slice(2);
assert(cases.includes(key) && process.argv.length===4);
const dest=fs.realpathSync(directory);
assert(dest!==root && !dest.startsWith(root+path.sep));
const get=name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8');
const code=['import','catalog','ledger','dimensions','agent','withdraw','vault','fhir','combine','package']
  .map(get).join('\n;\n');
const globals={crypto:webcrypto,TextEncoder,TextDecoder,atob,btoa,CompressionStream,DecompressionStream,
  Blob,Response,ReadableStream,Uint8Array};
const {Review,Agent,Vault,Ledger}=vm.runInNewContext(code+'\n;({Review:PackageReview,Agent,Vault,Ledger})',globals,
  {codeGeneration:{strings:false,wasm:false}});
const filename='LongitudinalHealthVisualizer-v1.0.0-rc.4.html';
const blank=fs.readFileSync(path.join(root,'offline',filename),'utf8');
const client=blank.split('<script>')[1].split('</script>')[0];
const mark='const Portable = (() => {\n  const shell = ';
const shell=JSON.parse(client.split(mark)[1].split(';\n  const original = ')[0]);
const port=get('portable').replace("/*@@PORTABLE_SHELL@@*/ ''",JSON.stringify(shell));
const {Portable}=vm.runInNewContext(port+';({Portable})',{...globals,
  document:{currentScript:{textContent:client},getElementById:()=>null}},
  {codeGeneration:{strings:false,wasm:false}});
const password='practice-demo'; // public fixture only; never for personal data
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function verified(name,before){
  const raw=fs.readFileSync(path.join(dest,name),'utf8');
  const expected=execFileSync('python3',['-B','-c',
    'import sys;sys.path.insert(0,"scripts");import rehearse,prepare;sys.stdout.buffer.write(prepare.encode(rehearse.canonical(sys.argv[1],before=sys.argv[2]=="yes")))'
    ,key,before?'yes':'no'],{cwd:root,maxBuffer:30*1024*1024,encoding:'utf8'});
  assert.equal(digest(raw),digest(expected),'Practice handoff differs from its independent generator');
  const wrapper=JSON.parse(raw);
  assert.equal(wrapper.package.practice,true);
  assert.equal(wrapper.package.patient,'Patient/Fiction-'+key+'-v2');
  return wrapper;
}
async function apply(data,wrapper){
  const verified=Agent.verify(wrapper);
  const plan=await Review.prepare(data,[wrapper.package]);
  const prior=plan.next.agentLabels||[];
  const retained=Agent.prune(plan.next,[...verified,...prior]);
  const labels=Agent.prune(plan.next,[...retained,...Agent.suggest(plan.next,retained)]);
  return {record:Vault.record({...plan.next,agentLabels:labels}),stats:plan.stats};
}
(async()=>{
  const final=verified('full-practice-agent.json',false);
  let data={rows:[],notes:[],history:[]};
  if(key==='gut') data=(await apply(data,verified('earlier-practice-agent.json',true))).record;
  const {record,stats}=await apply(data,final);
  assert.equal(record.rows.length,final.package.results.length);
  assert.equal(record.notes.length,final.package.notes.length);
  assert.equal(stats.held,0);
  if(key==='gut') {assert(record.history.length>=1);assert(stats.updated>=1);}
  const replay=await apply(record,final);
  assert.equal(replay.record.rows.length,record.rows.length);
  assert.equal(replay.stats.added,0);
  assert.equal(replay.stats.updated,0);
  const sealed=await Vault.seal(record,password);
  const saved=await Portable.wrap(sealed);
  assert.equal(Portable.extract(saved),sealed);
  assert(!saved.includes(final.package.patient),'Source alias must not be plaintext in the saved file');
  const reopened=await Vault.open(Portable.extract(saved),password);
  assert.equal(JSON.stringify(reopened),JSON.stringify(record));
  await assert.rejects(Vault.open(Portable.extract(saved),'not-the-demo-password'));
  const file=key+'-fictional-offline-dashboard.html';
  fs.writeFileSync(path.join(dest,file),saved,{flag:'wx',mode:0o600});
  fs.writeFileSync(path.join(dest,'saved-record-report.json'),JSON.stringify({
    case:key,results:record.rows.length,notes:record.notes.length,history:record.history.length,
    labels:record.agentLabels.length,linked:record.rows.filter(r=>Ledger.meta(record,r).visitId).length,
    duplicate_replay:{added:replay.stats.added,updated:replay.stats.updated},
    encrypted_file:file,bytes:Buffer.byteLength(saved),sha256:digest(saved),
    authenticated_roundtrip:true,wrong_password_rejected:true,format:JSON.parse(sealed).format
  },null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(fs.readFileSync(path.join(dest,'saved-record-report.json'),'utf8'));
})().catch(e=>{console.error(e.message);process.exitCode=1});
