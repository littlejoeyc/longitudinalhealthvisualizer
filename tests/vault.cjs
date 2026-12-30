// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { randomBytes, webcrypto, createCipheriv, pbkdf2Sync } = require('node:crypto');

const source = ['enrich','import','vault','ledger','withdraw','metrics','insights','catalog','dimensions','care','episodes','treatments']
  .map(name => fs.readFileSync('src/'+name+'.js','utf8')).join('\n;\n');
const run = crypto => vm.runInNewContext("'use strict';\n" + source + '\n({Intake,Vault});',
  {crypto, TextEncoder, TextDecoder, atob, btoa, CompressionStream, DecompressionStream}, {codeGeneration: {strings:false, wasm:false}});
const {Intake, Vault} = run(webcrypto);

const token = () => randomBytes(12).toString('hex');
const alias = token(), rowComment = token(), oldReport = token(), omitted = token();
const payload = '"><img src=x><script>1</script>&\'';
const result = Intake.row({
  patient: alias, date: '2024-02-29', time: '10:17:48.12+02:00',
  test: 'Example ' + payload, value: '<=1.00', unit: 'U/L', low: '0', high: '3.0',
  source: 'Source ' + payload, flag: 'Flag ' + payload, status: 'corrected', note: rowComment,
  code: 'Code ' + payload, specimen: 'Specimen ' + payload, panel: 'Panel ' + payload
});
const missing = Intake.row({
  patient: alias, date: '2025-01-01', test: 'Missing example', status: 'missing', source: omitted
});
const original = {...result, status: 'final', value: '2.10', note: oldReport};
const note = {date:'About winter 2024', text:'Report missing\n\t' + token() + ' 🚀', kind:'Missing report'};
const hiddenNote = {date:'', text:token(), kind:'Question'};
const record = {rows:[result, missing], notes:[note, hiddenNote], history:[original]};

// A separate implementation exercises the exact KDF, raw password encoding,
// authenticated version, tag placement and schema checks after authentication.
function fixtureMaker(password) {
  const format = 'lhv-1';
  const salt = randomBytes(16);
  const key = pbkdf2Sync(password, salt, 600000, 32, 'sha256');
  return function fixture(plaintext, aad = format) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(aad));
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
    return JSON.stringify({format, salt:salt.toString('base64'), iv:iv.toString('base64'),
      ciphertext:ciphertext.toString('base64')});
  };
}

// Prepend a duplicate top-level key to an otherwise valid JSON fixture.
function withDuplicateKey(json, key, value) {
  assert.equal(json[0], '{');
  assert.ok(Object.hasOwn(JSON.parse(json), key));
  return '{' + JSON.stringify(key) + ':' + JSON.stringify(value) + ',' + json.slice(1);
}

// Use the actual save snapshot, commit and lock paths without a browser.
// Only the renderer and event listeners are detached.
async function savedChoices(password, fixture) {
  const client = fs.readFileSync('src/app.js','utf8');
  const stub = {addEventListener(){},replaceChildren(){},open:false};
  const script = client.slice(0,client.indexOf("  for (const node of document.querySelectorAll('[data-action]'))"));
  const app = vm.runInNewContext(source + '\n;'+script+
    'render=renderHeader=()=>{};return {start,context,commit,reset,resetViews,recordForSave,Ledger,'+
    'get picked(){return picked;},get dirty(){return dirty;}};})();Client',
    {crypto:webcrypto,TextEncoder,TextDecoder,atob,btoa,document:{getElementById(){return stub;}},window:stub,
      setTimeout(){},clearTimeout(){}},{codeGeneration:{strings:false,wasm:false}});
  const {start,context,reset,commit,recordForSave,Ledger} = app;
  const entry = (kind,day,more={}) => ({id:token(),revision:token(),kind,date:'2024-02-'+day,text:token(),...more});
  const visit = entry('Visit',10,{encounterKind:'Emergency'}), follow = entry('Visit',18,{encounterKind:'Clinic'});
  const admin = entry('Administration',12,{status:'completed',topic:token()});
  const later = entry('Administration',15,{status:'completed',topic:admin.topic});
  const other = entry('Administration',19,{status:'completed',topic:token()});
  const question = entry('Question',11);
  const ids = [visit,follow,admin,later,other,question].map(n => n.id);
  const pkg = {format:'lhv-intake-1',patient:alias,issuer:'Fictional',
    results:[result,result,missing].map(row => ({row,meta:{id:token(),lab:true}})),
    notes:[visit,follow,admin,later,other,question],encounters:[{id:visit.id,kind:'Emergency'}],warnings:[]};
  const base = Ledger.apply({rows:[],history:[],notes:[]},pkg);
  const [test,,second] = base.rows.map(r => Ledger.series(base,r));
  start(base,false);
  const x = context();
  x.setDraft('temporary',token());
  x.state.episodes = {ids:new Set([ids[0]]),test,days:14,linked:true,pairs:new Map([[ids[0],ids[1]]])};
  assert.equal(app.dirty,false);
  assert.equal(recordForSave().choices,undefined); // suggestions and draft are temporary
  x.rememberVisits();
  assert.equal(app.dirty,true);
  x.rememberTreatment({start:x.data.notes[2],role:'administration',end:x.data.notes[3],
    endRole:'administration',test,days:7,confirmed:true});
  x.rememberAdministrations({ids:ids.slice(2,4),keys:[test,second],confirmed:true});
  app.picked.add(x.data.rows[1]); // one of two simultaneous, otherwise identical draws
  app.picked.add(x.data.notes[5]);
  const snapshot = Vault.record(recordForSave());
  const c = snapshot.choices;
  assert.equal(Object.keys(c).length,4);
  assert(!JSON.stringify(snapshot).includes(x.drafts.get('temporary')));
  assert.doesNotMatch(JSON.stringify(c),/confirmed/);
  const sealed = await Vault.seal(snapshot,password);
  assert(!ids.some(id => sealed.includes(id)));
  reset();
  assert.equal(app.picked.size,0);
  assert.equal(context().drafts.size,0);
  assert.equal(context().state.episodes,undefined);
  const opened = await Vault.open(sealed,password);
  start(opened,false);
  assert.equal(app.dirty,false);
  assert.equal(JSON.stringify(recordForSave().choices),JSON.stringify(c));
  assert.equal(app.picked.size,2);
  assert(app.picked.has(context().data.rows[1]) && app.picked.has(context().data.notes[5]));
  assert.equal(context().state.treatment.start,context().data.notes[2]);
  assert.equal(context().state.episodes.pairs.get(ids[0]),ids[1]);
  context().rememberTreatment(null);
  assert.equal(app.dirty,true);
  assert.equal(recordForSave().choices.treatment,undefined);
  start(opened,false);
  context().rememberAdministrations(null);
  assert.equal(app.dirty,true);
  assert.equal(recordForSave().choices.administrations,undefined);

  const {visits:v,brief:b,administrations:a,treatment:t} = c;
  const bad = [null,{},[],{irrelevant:true},{brief:{...b,notes:[ids[0]]}},
    {brief:{...b,rows:[b.rows[0],b.rows[0]]}}, {brief:{rows:[],notes:[]}},
    ...[{days:31},{stale:0},{test:''},{test:'unknown'},{ids:b.notes},{ids:[...v.ids,...v.ids]},
      {pairs:[v.pairs[0],v.pairs[0]]},{pairs:[[...v.pairs[0]].reverse()]},{pairs:[[v.ids[0],v.ids[0]]]},
      {ids:Array(1)},{linked:1}].map(change => ({visits:{...v,...change}})),
    ...[{days:2},{start:t.end},{role:'order'},{endRole:'change'},{confirmed:true},{end:''},
      {test:token()}].map(change => ({treatment:{...t,...change}})),
    ...[{keys:[]},{ids:[]},{keys:[test,test]},{keys:[test,second,token()]},{ids:v.ids},
      {ids:[a.ids[0],Vault.noteRef(other)]}].map(change => ({administrations:{...a,...change}}))];
  for (const choices of bad) assert.throws(() => Vault.record({...opened,choices}));
  const stale = {...opened,notes:opened.notes.map(n => n.id === ids[0] ? {...n,revision:token()} : n)};
  await assert.rejects(Vault.open(fixture(JSON.stringify(stale)),password),/Could not open/);

  // Package updates rebuild all objects. Keep exact copies, even if another
  // simultaneous draw is replaced. A reused revision alone proves nothing.
  start(opened,false);
  const apply = patch => {
    const p = {...pkg,results:[],notes:[],encounters:[],...patch};
    const next = Ledger.apply(context().data,p,Array(10).fill('replace'));
    app.resetViews();
    commit(next,'changes','Applied');
    return Vault.record(recordForSave()).choices;
  };
  const corrected = i => ({...pkg.results[i],row:{...result,value:'3.10'}});
  assert.equal(JSON.stringify(apply({results:[corrected(0)]})),JSON.stringify(c));
  assert(app.picked.has(context().data.rows[0]));
  const revised = apply({results:[corrected(1)],notes:[{...admin,text:token()},visit],
    encounters:[{...pkg.encounters[0],start:visit.date+'T12:00'}]});
  assert.equal(revised.brief.rows.length,0);
  assert.equal(revised.brief.notes.length,1);
  assert.equal(revised.visits.pairs.length,0);
  assert.equal(revised.visits.ids.length,0);
  assert.equal(revised.visits.stale,true);
  assert.equal(revised.administrations,undefined);
  assert.equal(revised.treatment,undefined);
  const changed = apply({results:[0,1].map(i => ({...pkg.results[i],row:{...result,unit:'new'}}))});
  assert.equal(changed.visits.test,'');
  start(await Vault.open(await Vault.seal(recordForSave(),password),password),false);
  assert.equal(context().state.episodes.test,'');
  assert.equal(context().state.episodesStale,true);
  // An earlier notes-only file gets local IDs after authentication. Saving a
  // brief does not require a result, a package, or a comparison.
  start({rows:[],notes:[note],history:[],patient:alias},false);
  app.picked.add(context().data.notes[0]);
  start(await Vault.open(await Vault.seal(recordForSave(),password),password),false);
  assert.equal(app.picked.size,1);
  assert(app.picked.has(context().data.notes[0]));
  start({rows:[],notes:[note],history:[],patient:token()},false);
  assert.equal(app.picked.size,0);
  assert.equal(recordForSave().choices,undefined);
}

async function test() {
  const password = '  ' + token() + '🚀  ';
  const before = JSON.stringify(record);
  const first = await Vault.seal(record, password);
  const second = await Vault.seal(record, password);
  const envelope = JSON.parse(first);
  assert.deepEqual(Object.keys(envelope), ['format', 'salt', 'iv', 'ciphertext']);
  assert.equal(envelope.format, 'lhv-1');
  assert.equal(Buffer.from(envelope.salt, 'base64').length, 16);
  assert.equal(Buffer.from(envelope.iv, 'base64').length, 12);
  assert.equal(Buffer.from(envelope.ciphertext, 'base64').length, Buffer.byteLength(before) + 16);
  for (const name of ['salt','iv','ciphertext']) assert.notEqual(envelope[name], JSON.parse(second)[name]);
  for (const canary of [alias, rowComment, oldReport, omitted, note.text, hiddenNote.text, password]) {
    assert.ok(!first.includes(canary));
    assert.ok(!first.includes(Buffer.from(canary).toString('base64')));
  }
  assert.equal(JSON.stringify(await Vault.open(first, password)), before);
  assert.equal(JSON.stringify(await Vault.open(second, password)), before);
  assert.equal(JSON.stringify(record), before);

  const failed = /^Could not open this file\./;
  await assert.rejects(Vault.open(first, token()), {message: failed});
  await assert.rejects(Vault.open(first, password.trim()), {message: failed});
  for (const [field, index] of [['salt',0], ['iv',0], ['ciphertext',0], ['ciphertext',-1]]) {
    const bytes = Buffer.from(envelope[field], 'base64');
    bytes[index === -1 ? bytes.length-1 : index] ^= 1;
    const tampered = {...envelope, [field]:bytes.toString('base64')};
    await assert.rejects(Vault.open(JSON.stringify(tampered), password), {message: failed});
  }
  for (const invalid of [null, {}, '', 'null', first + '\n', first.slice(0,-1),
    withDuplicateKey(first, 'format', 'lhv-1'), 'a'.repeat(32 * 1024 * 1024 + 1),
    ...[{format:'lhv-0'}, {iterations:1}, {patient:alias}, {iv:'A'.repeat(15)+'='},
      {salt:null}, {ciphertext:envelope.ciphertext + ' '}, {ciphertext:'!' + envelope.ciphertext.slice(1)},
      {ciphertext:'AA=='}].map(patch => JSON.stringify({...envelope, ...patch}))]) {
    await assert.rejects(Vault.open(invalid, password), {message: failed});
  }

  const window = {issuer:'Invented clinic',from:'',through:'2025-01-31'};
  const large = {...record, patient:alias, exports:[window],
    rows:Array.from({length:5200},(_,i)=>({...result,panel:String(i),note:'Z'.repeat(850)})), history:[]};
  const zipped = await Vault.seal(large,password);
  assert.equal(JSON.parse(zipped).format,'lhv-2');
  assert(zipped.length < 4*1024*1024);
  assert(!zipped.includes(window.issuer));
  assert.equal(JSON.stringify(await Vault.open(zipped,password)),JSON.stringify(Vault.record(large)));
  await assert.rejects(Vault.open(zipped.replace('lhv-2','lhv-1'),password), {message:failed});
  await assert.rejects(Vault.open(zipped,token()), {message:failed});
  for (const bad of [{issuer:' '},{from:'2025-02-01'},{through:'2025-02-29'},{extra:true}])
    assert.throws(()=>Vault.record({...record,patient:alias,exports:[{...window,...bad}]}));
  // Check the decompressed bound without allocating a full-size expansion.
  const noGzip=vm.runInNewContext(source+'\n;Vault',{crypto:webcrypto,TextEncoder,TextDecoder,atob,btoa});
  await assert.rejects(noGzip.open(zipped,password),/gzip support/);
  await assert.rejects(noGzip.open(zipped,token()),{message:failed});
  const smaller = vm.runInNewContext(source.replace('maxData = 512 *','maxData = 1 *')+'\n;Vault',
    {crypto:webcrypto,TextEncoder,TextDecoder,atob,btoa,CompressionStream,DecompressionStream});
  await assert.rejects(smaller.open(zipped,password),{message:failed});
  const fixture = fixtureMaker(password);
  await savedChoices(password,fixture);
  assert.equal(JSON.stringify(await Vault.open(fixture(before), password)), before);
  // Before the marker was added, the public examples used a fixed pairing
  // of alias and source. Upgrade only that pair after canonical validation.
  const prior = {rows:[], notes:[hiddenNote], history:[], patient:'Patient/Fiction-gut',
    ledger:{version:1,issuer:'fiction-gut',results:[],archives:[],notes:[],encounters:[],priorNotes:[],warnings:[]}};
  const legacy = JSON.stringify(prior);
  const migrated = await Vault.open(fixture(legacy),password);
  assert.equal(migrated.ledger.practice,true);
  await assert.rejects(Vault.open(fixture(withDuplicateKey(legacy,'notes',[])),password), {message:failed});
  await assert.rejects(Vault.open(fixture(legacy.replace('fiction-gut','fiction-move')),password), {message:failed});
  const protectedPractice=await Vault.seal(migrated,password);
  assert.doesNotMatch(protectedPractice,/Fiction-gut|fiction-gut|"practice"/);
  assert.equal((await Vault.open(protectedPractice,password)).ledger.practice,true);
  // Both the original note shape and the extended shape use lhv-1.
  const linked = {...note, id:token(), revision:token(), source:token(), author:token()};
  const extended = {...record, notes:[linked, hiddenNote]};
  const revised = JSON.stringify(extended);
  assert.equal(JSON.stringify(await Vault.open(fixture(revised), password)), revised);
  const key = r => JSON.stringify([r.test, r.unit, r.source, r.specimen, r.code]);
  const focus = {question:token() + '\n' + token(), keys:[key(missing), key(result)],
    start:'2024-02-29', end:'2025-01-01'};
  await assert.rejects(Vault.open(fixture(before, 'lhv-2'), password), {message: failed});
  for (const invalid of [
    JSON.stringify({...record, history:[{...original, patient:token()}]}),
    JSON.stringify({...record, rows:[result, result]}),
    JSON.stringify({...record, patient:token()}),
    JSON.stringify({rows:[], notes:[note], history:[]}),
    JSON.stringify({rows:[], notes:[note], history:[], patient:' '}),
    JSON.stringify({...record, notes:[{...note, extra:alias}]}),
    JSON.stringify({...record, notes:[linked, {...hiddenNote, id:linked.id}]}),
    JSON.stringify({...record, notes:[{...linked, source:{text:token()}}]}),
    JSON.stringify({...record, notes:[{...linked, kind:'Medication', review:{name:token()}}]}),
    JSON.stringify({...record, focus}),
    JSON.stringify({...record, patient:alias, focus:{...focus, keys:[key(result), key(result)]}}),
    revised.replace('"revision":', '"revision":"repeated","revision":'),
    withDuplicateKey(before, 'rows', []),
    Buffer.from([0xff,0x7b,0x7d])
  ]) await assert.rejects(Vault.open(fixture(invalid), password), {message: failed});

  const named = {...record, patient:alias};
  const saved = await Vault.seal(named, password);
  assert.equal(JSON.stringify(await Vault.open(saved, password)), JSON.stringify(named));
  const focused = {...named, focus};
  const protectedFocus = await Vault.seal(focused, password);
  const ready = await Vault.open(protectedFocus, password);
  assert.equal(JSON.stringify(ready), JSON.stringify(focused));
  assert.ok(!protectedFocus.includes(focus.question.split('\n')[0]));
  assert.ok(!Vault.report(ready.rows, ready.notes, false).includes(focus.question.split('\n')[0]));
  assert.notEqual(Vault.record(focused).focus.keys, focus.keys);
  const empty = {question:'', keys:[], start:'', end:''};
  assert.deepEqual(JSON.parse(JSON.stringify(Vault.record({...named, focus:empty}).focus)), empty);
  const eight = Array.from({length:8}, (_, i) => ({...result, test:'Example ' + i}));
  const valid = {question:'x'.repeat(600), keys:eight.map(key), start:result.date, end:result.date};
  assert.equal(Vault.record({...named, rows:eight, history:[], focus:valid}).focus.keys.length, 8);
  for (const name of Object.keys(focus)) {
    const partial = {...focus};
    delete partial[name];
    assert.throws(() => Vault.record({...named, focus:partial}));
  }
  for (const invalid of [
    {...record, focus}, {...focused, rows:[{...result, unit:'changed'}, missing]},
    ...[null, undefined, false, [], {}, ''].map(focus => ({...named, focus})),
    ...[{unknown:1}, {question:null}, {question:'x'.repeat(601)}, {question:'x\u202e'},
      {keys:null}, {keys:'x'}, {keys:Array(1)}, {keys:[[]]}, {keys:[false]},
      {keys:[key(missing),key(missing)]}, {keys:['x'.repeat(5001)]}, {keys:[key({...result, code:'other'})]},
      {keys:Array(9).fill(key(result))}, {start:''}, {end:''}, {start:1}, {end:'2025-02-29'},
      {start:'2025-01-02'}, {start:'2024-2-15'}].map(patch => ({...named, focus:{...focus, ...patch}}))
  ]) await assert.rejects(Vault.seal(invalid, password), /invalid, missing or unexpected fields/);
  const tiny = {rows:[], notes:[note], history:[], patient:alias};
  const minimum = randomBytes(5).toString('hex') + '🚀🚀';
  const notesOnly = await Vault.seal(tiny, minimum);
  assert.ok(!notesOnly.includes(alias));
  const opened = await Vault.open(notesOnly, minimum);
  assert.deepEqual(JSON.parse(JSON.stringify(opened)), tiny);
  const notePage = Vault.report(opened.rows, opened.notes, false);
  assert.ok(notePage.includes(note.text) && !notePage.includes(alias));
  for (const invalid of [undefined, null, '', minimum.slice(0,-2), ' '.repeat(12),
    token() + '\ud800', token().repeat(43)]) {
    await assert.rejects(Vault.seal(record, invalid), /at least 12/);
  }
  const unsupported = run(undefined).Vault;
  assert.throws(() => unsupported.newId(), /Web Crypto/);
  await assert.rejects(unsupported.seal(record, password), /Web Crypto/);
  await assert.rejects(unsupported.open(first, password), /Web Crypto/);

  for (const bad of [
    null, {}, {...record, sourcePath:token()}, {...record, notes:null},
    {rows:[], notes:[note], history:[]}, {...record, patient:token()},
    {...named, history:[{...original, patient:token()}]},
    ...[null, undefined, 1, '', ' ', ' ' + alias, alias + '\t', 'a\nb', 'a\u202eb', 'a\ud800',
      'x'.repeat(81)].map(patient => ({...tiny, patient})),
    {...record, rows:Array(1)}, {...record, history:Array(10001)}, {...record, notes:Array(1001)},
    {...record, rows:Array(5001)}, {...record, rows:[]}, {...record, rows:[result, original]},
    {...record, rows:[result, result]}, {...record, rows:[result, {...missing, patient:token()}]},
    {...record, history:[{...original, patient:token()}]},
    {...record, history:[{...original, specimen:token()}]},
    {...record, history:[{...original, date:'2025-02-29'}]},
    {...record, rows:[{...result, source:' ' + result.source}]},
    {...record, rows:[{...result, status:''}]},
    {...record, rows:[{...result, value:2}]},
    {...record, rows:[{...result, filename:token()}]},
    {...record, rows:[{...result, note:undefined}]},
    ...[{text:''}, {text:' \t'}, {kind:'\n'}, {date:3}, {kind:token().repeat(3)},
      {date:token().repeat(4)}, {text:'x'.repeat(4001)}, {text:'x\ud800'}, {date:'x\u202e'},
      {text:'hi\x00'}, {source:''}, {extra:token()}].map(patch => ({...record, notes:[{...note, ...patch}]}))
  ]) await assert.rejects(Vault.seal(bad, password), e => !String(e).includes(alias));

  const selected = {date:'Around ' + payload, kind:'Visit ' + payload, text:'Text ' + payload};
  const html = Vault.report([result], [note, selected], false);
  for (const absent of [alias, rowComment, oldReport, omitted, hiddenNote.text, password, payload]) {
    assert.ok(!html.includes(absent));
  }
  assert.doesNotMatch(html, /<(?:script|img|svg|iframe|form|input|a|link|object|button)\b|url\s*\(|@import/i);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /&lt;=1\.00/);
  assert.match(html, /Reference/);
  assert.match(html, /Low 0/);
  assert.match(html, /High 3\.0/);
  assert.ok(html.includes(result.time) && html.includes(result.unit) && html.includes(result.status));
  assert.ok(html.includes(note.text) && html.includes(note.date) && html.includes(note.kind));
  const encoded = '&quot;&gt;&lt;img src=x&gt;&lt;script&gt;1&lt;/script&gt;&amp;&#39;';
  assert.equal(html.split(encoded).length - 1, 9);
  assert.match(Vault.report([missing], [], true), /Demo · Fictional visit summary/);
  assert.doesNotMatch(html,/Fictional practice|Fictional demo/);
  const practicePage=Vault.report([], [hiddenNote], false, true);
  assert.match(practicePage,/<h1>Fictional practice · Visit summary<\/h1>/);
  assert.match(practicePage,/<article><h3>Fictional practice/);
  assert.match(practicePage,/Check PDF properties/);
  const long='line of fictional text\n'.repeat(52)+'last line';
  const multi=Vault.report([], [{...hiddenNote,text:long}], false, true);
  const parts=[...multi.matchAll(/<article><h3>Fictional practice[^<]*<\/h3><p>([^<]*)<\/p>/g)];
  assert.ok(parts.length>=3);
  assert.equal(parts.map(m=>m[1]).join(''),long);
  assert.throws(()=>Vault.report([], [hiddenNote], false, 'true'));
  assert.match(Vault.report([missing], [], false), />missing</);
  assert.match(Vault.report([], [hiddenNote], false), /Undated/);
  assert.throws(() => Vault.report([], [], false));
  assert.throws(() => Vault.report([result, {...missing, patient:token()}], [], false));
  assert.throws(() => Vault.report([result], [], 'false'));
  assert.equal(JSON.stringify(record), before);
  console.log('Vault tests passed');
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
