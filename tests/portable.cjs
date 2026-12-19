// SPDX-License-Identifier: 0BSD
// The saved file is built from a frozen shell and code, never from the live page.
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const crypto=webcrypto;
const frozen='<!doctype html>@@DIGEST@@<div id="lhv-data" hidden>@@SEALED@@</div>@@CLIENT@@';
const script=fs.readFileSync('src/portable.js','utf8').replace("/*@@PORTABLE_SHELL@@*/ ''",JSON.stringify(frozen));
const fake=(code,data)=>vm.runInNewContext(script+'; Portable',{
 document:{currentScript:{textContent:code},getElementById:id=>data&&{textContent:data}},
 crypto,btoa,TextEncoder});
const envelope=ciphertext=>JSON.stringify({format:'lhv-1',salt:'A'.repeat(22)+'==',iv:'A'.repeat(16),ciphertext});
const one=envelope('YQ=='),two=envelope('YmM=');
async function test(){
 const sample='/*LHV-SAMPLES-BEGIN*/extra/*LHV-SAMPLES-END*/';
 const core='Demo $& and <em>Δ</em>';
 const base=fake(core+sample);
 const saved=await base.wrap(one);
 assert.equal(base.embedded,null);
 assert(saved.endsWith(core));
 assert(!saved.includes(sample));
 assert(saved.includes(createHash('sha256').update(core).digest('base64')));
 assert.equal(base.extract(saved),one);
 assert.equal(base.extract(one),one);
 assert.equal(base.extract(saved+'<script>throw Error()</script>'),one);
 const opened=fake(core,one);
 assert.equal(opened.embedded,one);
 const updated=await opened.wrap(two);
 assert(!updated.includes(one));
 assert.equal(updated,await base.wrap(two));
 assert.equal(opened.extract(updated),two);
 for(const bad of [saved+saved,'<html>','',saved.replace('</div>',''),one.replace('YQ','<a'),one+'\n'])
   assert.throws(()=>base.extract(bad));
 await assert.rejects(base.wrap(one+'<div>'));
 await assert.rejects(fake('/*LHV-SAMPLES-BEGIN*/').wrap(two));
 console.log('Portable dashboard assembly, strict data extraction and resave passed.');
}
test().catch(err=>{console.error(err);process.exitCode=1});
