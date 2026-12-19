// SPDX-License-Identifier: 0BSD
(()=> {
const all = (q,d=document) => [...d.querySelectorAll(q)], one=(q,d=document)=>d.querySelector(q);
const get=(s,d=document)=>all('button',d).find(b=>b.textContent.trim()===s);
const click=(s,d=document)=>{let n=get(s,d);if(!n) throw Error('Missing '+s);n.click();};
const set = (n,value)=>{n.value=value;n.dispatchEvent(new Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}));};
let test='',checks=0,errors=[],out=[],bad=[];
window.addEventListener('error',e=>errors.push(e.message));
const ok=(cond,msg)=>{checks++;if(!cond)throw Error(test+' '+msg)};
const width=()=>{let n=document.documentElement.scrollWidth;if(n>innerWidth)bad.push([test,n,all('.jy-root *').filter(e=>e.getBoundingClientRect().right>innerWidth).slice(0,3).map(e=>[e.nodeName,e.className,e.textContent.slice(0,25)])]);};
const open=(k)=>one('[data-case="'+k+'"]').click();
const browse=()=>{if(getComputedStyle(one('.jy-side')).display==='none')one('.jy-toggle').click();};
const close=()=>{ok(one('dialog').open,'dialog');click('Done',one('dialog'));};
const tab=i=>all('.jy-tabs button')[i].click();
try {
for (const key of ['gut','move','heart']) {
 test=key+' opening';open(key); width();
 ok(all('.jy-story').length===4,'feature count');ok(all('.jy-visit').length===6,'visit count');
 one('.jy-detail .visit-check').click();
 ok(one('#visit-count').textContent==='1','include check');
 click('Open visit note');close();
 for(let i=0;i<4;i++) {
   test=key+' feature '+i;
   all('.jy-story')[i].click();width();
   ok(one('.jy-story[aria-pressed=true]')===all('.jy-story')[i],'selected story');
   ok(one('.jy-visit[aria-current=true]'),'selected visit');
   const head=one('.jy-detail h2').textContent;
   tab(0);width();
   if (one('.jy-note')){ one('.jy-note').click();close(); }
   if (one('.jy-review')){ click('Open source note',one('.jy-review'));close(); }
   tab(1);width();
   ok(all('.jy-result').length<=10,'first page limited');
   if (one('.jy-result')) {
     one('.jy-open-row').click(); close();
     let name=one('.jy-result-name strong').textContent;
     one('.jy-result .btn').click();width();
     ok(JSON.parse(one('.jy-compare-tools select').value)[0]===name,'same test');
   } else tab(2);
   width();
   set(all('.jy-compare-tools select')[1],'30'); width();
   ok(all('.jy-phase').length===3,'comparison phases');
   if(one('.jy-reading')) {one('.jy-reading').click();close();}
   if(i===2){
     click('Open in Trends');ok(one('.tr-root'),'Trends');width();
     click('Care timeline');
     ok(one('.jy-detail h2').textContent===head && one('.jy-compare-tools'),'restore comparison');width();
   }
 }
 test=key+' filters';
 browse(); width();
 set(one('.jy-side input'),'no record of this label');
 ok(!one('.jy-visit') && one('.jy-detail').innerText.includes('No visits match'),'empty results');
 click('Clear filters');width();
 set(one('.jy-filters select'),'acute');width();
 ok(all('.jy-visit').length>0 && all('.jy-visit').length===all('.jy-acute').length,'acute filter');
 click('Clear filters');
 click('Next',one('.jy-side'));width();
 click('Previous',one('.jy-side'));
 if(key==='move') {
  test='dense episode'; set(one('.jy-side input'),'2011-09-08');one('.jy-visit').click();
  tab(0);width();
  if(one('.jy-chunks > button.btn'))one('.jy-chunks > button.btn').click();
  tab(1);width();
  ok(all('.jy-result').length===10,'dense labs');
  click('Next',one('.jy-records')); width();
  set(one('.jy-result-tools input'),'Lactate');width();
  ok(all('.jy-result').every(r=>r.innerText.includes('Lactate')),'test filter');
  set(all('.jy-result-tools select')[1],'2011-10-02');width();
  ok(all('.jy-result').length>0 && all('.jy-result').every(r=>r.innerText.includes('2011-10-02')),'date filter');
  one('.jy-result .btn').click();width();
  if(one('.jy-phase .jy-chunks > .btn'))one('.jy-phase .jy-chunks > .btn').click();
  ok(all('.jy-reading').length>=10,'repeat draws preserved');
 }
 click('Gallery'); 
}
test='final';open('gut');tab(2);
 const select=one('.jy-compare-tools select');
 for(const seriesName of ['Pain days','Stool calprotectin']){
   const key=[...select.options].find(n=>JSON.parse(n.value)[0]===seriesName).value;
   set(select,key);
   const before=all('.jy-phase')[0],during=all('.jy-phase')[1];
   const dates=all('.jy-reading',before).map(n=>one('small.muted',n).textContent);
   ok(dates[0].startsWith('2023-07-10'),'July first for '+seriesName);
   ok(dates.every((d,i)=>!i || d<=dates[i-1]),'reverse dates '+seriesName);
   ok(one('.jy-reading small.muted',during).textContent.startsWith('2023-10-10'),'Oct during for '+seriesName);
   ok(one('.jy-reading',before).innerText.includes(seriesName==='Pain days'?'6':'1260'),'July value '+seriesName);
 }
 one('.jy-tabs').scrollIntoView({block:'start'});width();
}catch(e){errors.push(test+' '+e.toString()+' '+e.stack)}
window.results=JSON.stringify({errors,checks,bad,w:innerWidth});
})();
