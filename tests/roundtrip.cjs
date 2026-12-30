// SPDX-License-Identifier: 0BSD
// Only newly written fiction or the public gallery. Temporary files stay outside the checkout.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const web = require('node:crypto').webcrypto;
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname,'..');
const code = ['import','catalog','dimensions','ledger','withdraw','vault','metrics','insights','episodes'].map(x =>
  fs.readFileSync(path.join(root,'src',x+'.js'),'utf8')).join('\n;\n');
const {Ledger, Vault, Insights, Episodes} = vm.runInNewContext(code + '\n;({Ledger, Vault, Insights, Episodes})',
  {crypto:web, TextEncoder,TextDecoder,atob,btoa});
const empty = () => ({rows:[],notes:[],history:[]});

function convert(dir, name, args) {
  const out = path.join(dir,name+'.json');
  const cli = spawnSync('python3',['-B','scripts/prepare.py',...args,'--out',out],
    {cwd:root,stdio:'ignore'});
  assert.equal(cli.status,0,'Expected a valid synthetic local conversion');
  if (process.platform !== 'win32') assert.equal(fs.statSync(out).mode & 0o077,0);
  return Ledger.parse(fs.readFileSync(out,'utf8'));
}

async function roundtrip(input,pkg) {
  const record = Vault.record({...input,focus:{question:'Which report was corrected?',
    keys:[Ledger.series(input,input.rows[0])],start:'',end:''}});
  const password = web.randomUUID();
  const sealed = await Vault.seal(record,password);
  const copy = await Vault.open(sealed,password);
  assert.ok(JSON.stringify(record) === JSON.stringify(copy),'A record changed after encryption and reopening');
  assert.ok(Ledger.preview(copy,pkg).entries.every(e=>e.kind==='duplicate'));
  assert.ok(Ledger.apply(copy,pkg) === copy);
  return copy;
}

// The original v0.1.0 Vault.seal produced this fixture from the exact
// fictional note below using src/import.js and src/vault.js at f9758191.
// Keep the historical bytes fixed. Generating them with the current writer
// would test only a self-round-trip. This source kit needs no Git history.
async function upgradeOriginal() {
  const password = 'fictional migration test';
  const fixture = JSON.stringify({
    format:'lhv-1',salt:'gjqPBYEWwRWsjTrXsjIM7A==',iv:'wlTkKl/YTmTt73b9',
    ciphertext:'4LJlzD/T9qP+cnPMml4g7hiUT9ekIPSiH3lX36dglJQFIyIeIHV9Puw0ONnBozkVthNrjUgaHXKOW1oQIdBvMFmsiVchhFG7go86cAjsS5fESFLba6rJxyTO7sSc2a1tt7mJmCr3oXyqHic4rAS9gps='
  });
  const expected = {rows:[],notes:[{date:'',text:'Start?',kind:'Question'}],history:[],patient:'Demo'};

  // Use the offline bundle with only rendering and user interaction detached.
  const build = spawnSync('python3',['-B','-c',
    'import sys;sys.path.insert(0,"scripts");import build;sys.stdout.buffer.write(build.render())'],
    {cwd:root,encoding:'utf8',maxBuffer:100000000});
  assert.equal(build.status,0);
  const script = build.stdout.split('<script>')[1].split('</script>')[0];
  const attach = script.lastIndexOf("  if (typeof Practice !== 'undefined') {");
  assert.ok(attach > 0);
  const stub = {addEventListener(){},replaceChildren(){},hidden:true,open:false};
  const app = vm.runInNewContext(script.slice(0,attach)+
    'render=()=>{};return {start,context,commit,reset,Vault,Ledger};})();return Client;})();',
    {crypto:web,TextEncoder,TextDecoder,atob,btoa,clearTimeout(){},setTimeout(){},
     document:{addEventListener(){},getElementById(){return stub;}},window:stub});
  const opened = await app.Vault.open(fixture,password);
  assert.equal(JSON.stringify(opened),JSON.stringify(expected));
  app.start(opened,false);
  const original = app.context().data;
  assert.ok(original.notes[0].id && original.notes[0].revision);
  assert.equal(original.ledger,undefined);
  const pkg = {format:'lhv-intake-1',patient:'Demo',issuer:'Fictional center',
    notes:[],encounters:[],warnings:[],results:[{
      row:{patient:'Demo',date:'2024-08-10',test:'Training signal',value:'1',unit:'u',source:'Fiction'},
      meta:{id:'new-reading',lab:true}
    }]};
  app.commit(app.Ledger.apply(original,pkg),'changes','Practice import');
  const next = app.context().data;
  const newPassword = web.randomUUID();
  const saved = await app.Vault.seal(next,newPassword);
  app.reset();
  app.start(await app.Vault.open(saved,newPassword),false);
  const migrated = app.context().data;
  assert.equal(JSON.stringify(migrated.notes),JSON.stringify(original.notes));
  assert.equal(migrated.rows.length,1);
  assert.equal(app.Ledger.meta(migrated,migrated.rows[0]).id,'new-reading');
  assert.equal(app.Ledger.apply(migrated,pkg),migrated);
  app.reset();
  // The earlier copy must still work independently with its original shape.
  assert.equal(JSON.stringify(await app.Vault.open(fixture,password)),JSON.stringify(expected));
}

async function gallery(dir) {
  if (!fs.existsSync(path.join(root,'gallery'))) return;
  const cases = [
    ['gut', 3080, 2857, 3080, 201, 234, 10, 'School meeting'],
    ['move', 2129, 2071, 2109, 109, 145, 10, 'School meeting'],
    ['heart', 2341, 2171, 2341, 120, 185, 10, 'Well visit']
  ];
  for (const [id,total,labs,links,visits,notes,reviews,special] of cases) {
    const latest = convert(dir,id,['--demo',id]);
    assert.equal(latest.practice,true);
    assert.equal(latest.patient,'Patient/Fiction-'+id+'-v2');
    assert.equal(latest.issuer,'fiction-'+id+'-v2');
    let record = empty(), earlier;
    if (id === 'gut') {
      earlier = convert(dir,'before',['--demo',id,'--before-correction']);
      const correctedFirst = Ledger.apply(empty(), latest);
      const reverse = Ledger.preview(correctedFirst,earlier);
      assert.equal(reverse.entries.filter(e=>e.kind==='stale').length,1);
      assert.equal(Ledger.apply(correctedFirst,earlier),correctedFirst);
      record = await roundtrip(Ledger.apply(record,earlier),earlier);
      assert.equal(record.ledger.practice,true);
      const plan = Ledger.preview(record,latest);
      assert.equal(plan.entries.filter(e=>e.kind==='duplicate').length,total+notes-1);
      const conflicts = plan.entries.filter(e=>e.kind==='conflict');
      assert.equal(conflicts.length,1);
      assert.equal(conflicts[0].row.status,'corrected');
      assert.throws(()=>Ledger.apply(record,latest));
    }
    const answers = Ledger.preview(record,latest).entries.map(e=>e.kind==='conflict'?'replace':null);
    const saved = await roundtrip(Ledger.apply(record,latest,answers),latest);
    assert.equal(saved.ledger.practice,true);
    assert.equal(saved.rows.length,total);
    const sample = saved.rows[0];
    const page = Vault.report([sample],[saved.notes[0]],false);
    assert.match(page,/<title>Fictional practice · Visit summary<\/title>/);
    assert.match(page,/<small>Fictional practice<\/small>/);
    assert.match(page,/<article><h3>Fictional practice/);
    assert.ok(!page.includes(saved.patient));
    const visit = {date:sample.date,id:'test',kind:'Visit'};
    const compared = Episodes.compare([visit],[sample]);
    assert.throws(()=>Episodes.csv(compared,false,false));
    for (const [csv,count,columns] of [[Episodes.csv(compared),1,37],[Insights.csv(saved),total,159]]) {
      const header=csv.split('\r\n',1)[0];
      assert.equal(header.split(',').length,columns);
      assert.ok(header.endsWith(',"fictional_practice"'));
      assert.equal(csv.split(',"Fictional practice"\r\n').length-1,count);
    }
    assert.equal(saved.links.length,links);
    assert.equal(saved.rows.filter(r=>Ledger.meta(saved,r).lab && r.status!=='missing').length,labs);
    assert.equal(saved.notes.length,notes);
    assert.equal(saved.ledger.encounters.length,visits);
    assert.equal(saved.notes.filter(n=>n.review).length,reviews);
    assert.equal(saved.history.length,Number(!!earlier));
    if (earlier) {
      assert.equal(Ledger.preview(saved,earlier).entries.filter(e=>e.kind==='stale').length,1);
      assert.equal(saved.history[0].status,'missing');
      assert.equal(saved.history[0].value,'');
      assert.match(saved.history[0].note,/12\.7 g\/dL/);
      const source=Ledger.meta(saved,saved.history[0]).id;
      const active=saved.rows.filter(row=>Ledger.meta(saved,row).id===source);
      assert.equal(active.length,1);
      assert.equal(active[0].value,'11.7');
      assert.equal(active[0].date,'2022-09-21');
      assert.equal(active[0].time,'15:24');
    }
    const kinds = new Map(latest.encounters.map(e=>[e.id,e.kind]));
    assert.ok(saved.ledger.encounters.every(e=>kinds.get(e.id)===e.kind));
    assert.ok(saved.notes.some(n=>n.encounterKind==='Other' && Ledger.encounter(saved,n).kind===special));
    const visitsById = new Set(saved.ledger.encounters.map(e=>e.id));
    const linksByKey = new Map(saved.links.map(link=>[link.key,link]));
    for (const {meta,key} of saved.ledger.results) {
      const link = linksByKey.get(key);
      assert.equal(link?.visitId,meta.visitId);
      if (link) assert.ok(visitsById.has(link.visitId) && link.lab===meta.lab);
    }
    assert.ok(saved.notes.filter(n=>n.review).every(n=>saved.notes.some(s=>
      s.id===n.review.evidenceId && s.revision===n.review.evidenceRevision && visitsById.has(s.visitId))));
  }
}

async function unseen(dir) {
  const subject = {reference:'Patient/Example'}, encounter = {reference:'Encounter/day'};
  const visit = {resourceType:'Encounter',id:'day',subject,status:'finished',
    period:{start:'2025-04-01T15:30:00Z',end:'2025-04-01T20:00:00Z'}};
  const note = {resourceType:'DiagnosticReport',id:'message',subject,status:'final',
    code:{text:'Fictional report'},encounter,effectiveDateTime:'2025-04-01',conclusion:'First note.'};
  const reading = {resourceType:'Observation',id:'one',subject,status:'final',encounter,
    effectiveDateTime:'2025-04-01',code:{text:'Example marker'},method:{text:'Method E'},
    performer:[{display:'Fictional unit'}],valueQuantity:{value:4,unit:'u'},
    category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:'laboratory'}]}]};
  function prepare(name,...resources) {
    const input = path.join(dir,name+'-in.json');
    fs.writeFileSync(input,JSON.stringify({resourceType:'Bundle',type:'collection',
      entry:resources.map(resource=>({resource}))}),{mode:0o600,flag:'wx'});
    return convert(dir,name,['--fhir',input,'--issuer','Practice','--document-id','Fiction']);
  }
  const first = prepare('v1',visit,note,reading);
  const a = await roundtrip(Ledger.apply(empty(),first),first);
  assert.equal(a.rows[0].time,'');
  const amended = {...reading,status:'corrected',effectiveDateTime:'2025-04-01T16:00:00Z',
    issued:'2025-04-02T03:00:00Z',valueQuantity:{value:3,unit:'u'}};
  const separate = {...reading,id:'two',effectiveDateTime:'2025-04-01T17:00:00Z'};
  delete separate.encounter;
  const next = prepare('v2',visit,{...note,conclusion:'Revised note.'},amended,separate);
  assert.throws(()=>Ledger.preview(a,{...next,issuer:'Another practice'}));
  assert.throws(()=>Ledger.apply(a,next));
  const plan = Ledger.preview(a,next).entries;
  assert.equal(plan.filter(e=>e.kind==='conflict').length,2);
  assert.equal(plan.filter(e=>e.kind==='new').length,1);
  const b = await roundtrip(Ledger.apply(a,next,plan.map(e=>e.kind==='conflict'?'replace':null)),next);
  assert.equal(b.rows.length,2);
  assert.equal(b.history.length,1);
  assert.equal(b.history[0].time,'');
  assert.equal(b.ledger.priorNotes.length,1);
  assert.equal(b.links.length,1);
  const corrected = b.rows.find(r=>r.status==='corrected');
  assert.equal(corrected.value,'3');
  const meta = Ledger.meta(b,corrected);
  assert.equal(meta.issued,amended.issued);
  assert.equal(meta.method,'Method E');
  assert.equal(meta.id,Ledger.meta(b,b.history[0]).id);
  assert.equal(meta.visitId,b.links[0].visitId);
  assert.equal(Ledger.meta(b,b.rows.find(r=>r!==corrected)).visitId,undefined);
  assert.equal(Ledger.preview(b,first).entries.filter(e=>e.kind==='stale').length,2);
  assert.ok(Ledger.apply(b,first)===b);
}

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'lhv-fiction-'));
  try {
    await upgradeOriginal();
    await unseen(dir);
    await gallery(dir);
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
run().then(()=>console.log('v0.1.0 upgrade, synthetic conversion and encrypted update checks passed.'))
  .catch(e=>{console.error(e.name, e.stack.match(/roundtrip\.cjs:\d+/)?.[0]);process.exitCode=1;});
