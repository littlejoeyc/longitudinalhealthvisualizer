// SPDX-License-Identifier: 0BSD
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Saving=Function(fs.readFileSync('src/saving.js','utf8')+';return Saving')();
(async()=>{
 let disk='original',pending='',aborted=0,current=true,mode;
 const handle={name:'fictional.html',getFile:async()=>new Blob([disk]),
   createWritable:async options=>{
    assert.equal(options.mode,'exclusive');
    if(mode==='denied')throw Error('denied');
    return {
     async write(bytes){
      pending=bytes;
      if(mode==='changed')disk='external';
      if(mode==='locked')current=false;
      if(mode==='full')throw Error('full');
     },
     async close(){disk=mode==='corrupt'?'truncated':pending;},
     async abort(){aborted++;}
    };
   }};
 const run=()=>Saving.write(handle,'original','encrypted',()=>current);
 for(const name of ['LongitudinalHealthVisualizer-v1.html','file.lhv','bad.html.txt'])
   assert.throws(()=>Saving.checkName(name));
 for(mode of ['denied','full','locked','changed','corrupt']){
   current=true;disk='original';
   await assert.rejects(run());
   assert.equal(disk,mode==='changed'?'external':mode==='corrupt'?'truncated':'original');
 }
 assert.equal(aborted,3);
 mode='ok';disk='original';await run();assert.equal(disk,'encrypted');
 await assert.rejects(run());
 await assert.rejects(Saving.write(handle,'','replacement',()=>true));
 assert.equal(disk,'encrypted');
 console.log('Save guards, cancellation, stale writes, permission, space and read-back checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
