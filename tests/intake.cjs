// SPDX-License-Identifier: 0BSD
// Synthetic archive integrity, file accounting and consent boundaries.
'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'), vm=require('node:vm');
let parsed=0;
const Review=vm.runInNewContext(fs.readFileSync('src/package.js','utf8')+';PackageReview',{
  TextDecoder,DecompressionStream:globalThis.DecompressionStream,setTimeout,
  HTMLFormElement:class {},Ledger:{labeled:()=>false,parse(){ parsed++; throw Error('Reached JSON validation'); }}
});
const zip=(names,method=0)=>execFileSync('python3',['-B','-c',`
import sys,io,zipfile
buffer=io.BytesIO()
with zipfile.ZipFile(buffer,'w',compression=int(sys.argv[1])) as archive:
 for name in sys.argv[2:]:
  archive.writestr(name,b'{}' if name.endswith('.json') else b'' if name.endswith('.empty') else bytes([0xff,0x00,0x01]))
sys.stdout.buffer.write(buffer.getvalue())
`,String(method),...names]);
const archive=bytes=>Object.assign(new Blob([bytes]),{name:'selection.zip'});
const inventory=bytes=>Review.inventory([archive(bytes)],()=>true);
const list=['one.json','a/b.xml','c.tsv','<fiction>.pdf','two.json','info.csv','other.empty'];
async function test() {
  for (const method of [0,8]) {
    if (method) {
      try { new DecompressionStream('deflate-raw'); } catch {continue;}
    }
    const data=zip(list,method);
    const {selected,skipped,omissions}=await inventory(data);
    assert.equal(selected.length,2);
    assert.equal(skipped.length,5);
    assert.equal(skipped.length+selected.length,list.length);
    assert.match(omissions.join(' '),/XML.*EHI tables.*PDF.*CSV.*Other/);
    assert(!omissions.join(' ').includes('fiction'));
    assert.equal(await Review.readJson(selected[0],()=>true),'{}');
    assert.equal(await Review.inventory([archive(data)],()=>false),undefined);
    await assert.rejects(Review.expandFiles([archive(data)],()=>true),/non-JSON/);
  }
  assert.equal((await inventory(zip(['only.xml']))).selected.length,0);
  for (const name of ['../bad.xml','inner.zip','/abs.pdf','One.json']) {
    await assert.rejects(inventory(zip(['one.json',name])));
  }
  const bad=zip(['skipped.pdf','one.json']);
  bad[30+'skipped.pdf'.length]^=1;
  await assert.rejects(inventory(bad),/checksum/);
  const encrypted=zip(['doc.xml','one.json']);
  encrypted[encrypted.indexOf(Buffer.from('504b0102','hex'))+8]|=1;
  await assert.rejects(inventory(encrypted),/unencrypted/);

  // Exercise the real inputForm state machine with minimal form controls.
  // A spy stops at the JSON parser so no patient records are needed.
  const controls=[],submit={};
  const el=(tag,props,...children)=>({tag,...props,children,firstElementChild:{},
    addEventListener(type,fn){this[type]=fn;},append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;},querySelector(){return submit;}});
  const x={el,data:{},div:(cls,...args)=>el('div',{},...args),field:()=>el('field',{}),
    check:()=>el('label',{}),line:s=>s,input:(type,opts)=>{
      const field=el(type,opts);controls.push(field);return field;
    },form:(caption,run)=>el('form',{run})};
  const form=Review.inputForm(x),run=()=>form.run(()=>true);
  const file=controls.find(c=>c.tag==='file'),allow=controls.find(c=>c.tag==='checkbox');
  file.files=[archive(zip(list))];
  file.change();await run();
  assert.equal(parsed,0);
  assert.equal(allow.checked,false);
  await assert.rejects(run(),/confirm the exclusions/);
  allow.checked=true;
  file.files=[archive(zip(list))];
  await assert.rejects(run(),/selection changed/);
  assert.equal(parsed,0);
  file.change();await run();
  assert.equal(allow.checked,false);
  allow.checked=true;
  await assert.rejects(run(),/Reached JSON validation/);
  assert.equal(parsed,1);
  file.files=[archive(zip(['one.xml']))];file.change();
  await assert.rejects(run(),/No files were imported/);
  assert.equal(parsed,1);
  console.log('PASS mixed ZIP inventory, partial consent, binary integrity and changed selection checks');
}
test().catch(err=>{ console.error(err); process.exitCode=1; });
