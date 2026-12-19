// SPDX-License-Identifier: 0BSD
// The gallery is a closed, read-only client of the offline viewer.
(() => {
  const profiles = /*@@PACKED@@*/ [];
  const prompt = /*@@PROMPT@@*/ '';
  const fields = /*@@FIELDS@@*/ [];
  const demo = true;
  let state={}, dayRange=null, profile=null, data=null, view='journey', cached=null;
  const picked=new Set(), drafts=new Map();
  /*@@HELPERS@@*/
  function inflate(p) {
    const row = values => Object.fromEntries(fields.map((key,i)=>[key,values[i]]));
    return {patient:'Patient/Demo',rows:p.rows.map(row),history:p.history.map(row),notes:p.notes};
  }
  function context() {
    return {data, demo, state, el, div, line, title, tag, button, input, select, field, check,
      count, join, when, valueOf, interval, notify, modal, dismiss, detail, include, go, render,
      noteDetail, groupRows, resultsTable, chart, get alias(){return profile?.title || '';},
      get dayRange(){return dayRange;}, setDayRange(value){dayRange=value&&[...value];},
      setDraft, get drafts(){return drafts;}};
  }
  function groupRows(){
    if (!cached) cached = computeGroups();
    return cached;
  }
  function noteDetail(n) {
    if (n.review) {dismiss();go('meds');return;}
    const v = n.visitId && data.notes.find(e=>e.id===n.visitId);
    const linked = data.rows.filter(r=>r._visit===n.id);
    const children = data.notes.filter(a=>a.visitId===n.id && !a.review);
    modal(n.kind,div('stack',line(join([n.date || 'Date unclear',n.topic,n.status])),
      line(n.text,'pre'),line(join([n.source,n.author,n.specialty])),
      v && button('Open linked visit · '+v.date,()=>noteDetail(v),'small'),
      !!children.length && el('details',{},el('summary',{},count(children.length,'linked note')),
        div('stack',children.map(a=>button(join([a.date,a.kind,a.text.slice(0,72)]),()=>noteDetail(a),'quiet small')))),
      !!linked.length && button('Open '+count(linked.length,'linked result'),()=>modal('Linked results',resultsTable(linked),true),'small'),
      check('Include the note text in my visit summary', include(n,n.kind)),
      div('actions',button('Done',dismiss,'primary'))));
  }
  function learn() {
    modal('Use this with your own assistant',div('stack',
      line('This gallery contains only invented examples. Keep real records out of this page and the public repository.'),
      line('Copy the starter message to an assistant of your choice. Use hosted assistants for directions only. Keep names, medical details, records and screenshots out of the chat.'),
      el('pre',{class:'show-prompt'},prompt),
      div('actions',button('Close',dismiss),button('Copy message',async()=>{
        try {await navigator.clipboard.writeText(prompt);notify('Message copied.');}
        catch {const r=document.createRange();r.selectNodeContents(dialog.querySelector('pre'));const s=window.getSelection();s.removeAllRanges();s.addRange(r);notify('Message selected. Use Copy on this device.');}
      },'primary'))),true);
  }
  function info(){
    const s=profile.stats;
    return div('stack',div('panel stack',title('Reading this example'),
      line(profile.question,'eyebrow'),line(profile.summary),line(profile.limit,'notice'),
      line('This is a selected, high-use fictional course. Dates, reference limits, decisions and responses were invented to demonstrate record review. No individual outcome or testing schedule is predicted.'),
      title('What the counts include','h3'),
      line(s.labs.toLocaleString('en-US')+' current laboratory components on '+s.dates+' calendar dates. A single blood draw can yield many results. Component counts do not measure the number of blood draws.'),
      line(join([s.other+' non-lab measurements', s.missing+' missing results', s.prior+' superseded results', s.visits+' encounters', s.acute+' urgent or unplanned encounters',s.otherNotes+' additional notes',s.reviews+' medication reviews'])),
      line('Emergency care and admission can be separate encounters within one illness. A source link connects a record to an encounter. A shared date alone does not. Measurements can precede or follow an encounter.'),
      title('How to compare results','h3'),
      line('A series keeps the same test label, unit, source, specimen and code. Panels, methods and reference limits can still change. Read the report before comparing. Unflagged values may have no limits.'),
      line('Only explicit flags count. The review uses every draw on the last day of each series in the selected window. That day can be many years ago. A flag is not a current assessment or an urgency score.'),
      line('A single date may have several draws. Values with limits and missing tests never become exact measurements. Scatter and correlation require matching time and source with one reading per series that day. Some values share a calculation, which can create a strong correlation by design. These examples cannot show a treatment effect.'),
      title('Sources and limits','h3'),line('The source package documents modeling choices and clinical reading for each example. The observations are original fiction. No clinician endorsement is implied.'),
      profile.reading.map(t=>line(t)),button('How to start your own dashboard',learn,'small')),
      div('panel stack',title('Test groups in this example'),
        Catalog.available(data.rows).map(name=>el('details',{},el('summary',{},name),
          groupRows().filter(g=>g.group===name).map(g=>button(join([g.test,g.rows[0].unit,g.rows[0].source,g.rows[0].specimen]),()=>focusTest(g),'quiet small'))))));
  }
  // Synthetic age anchors apply only to these three fictional courses.
  function ageAt(day){
    const birth={gut:'2009-04-08',move:'2011-09-08',heart:'2009-11-04'}[profile.key];
    const [y,m,d]=day.split('-').map(Number), [yr,mo,dy]=birth.split('-').map(Number);
    const age=12*(y-yr)+m-mo-Number(d<dy);
    if(age<1)return (Date.parse(day)-Date.parse(birth))/86400000+' days';
    if(age<24)return age+' mo';
    return Math.floor(age/12)+' yr'+(age%12?' '+age%12+' mo':'');
  }
  function confirmCSV(){
    modal('Download fictional results?',div('stack',
      line('This CSV includes every test in the date window, even if you filtered the list.'),
      line('The file is unencrypted. Copies may remain on your device or in synced folders.','notice'),
      div('actions',button('Back',dismiss,'quiet'),button('Download CSV',()=>{
        exportRows();
        dismiss();
      },'primary','download'))));
  }
  function exportRows(){
    const fields=['date','time','test','value','unit','low','high','flag','source','specimen','panel','status','note','_visit'];
    const cells=row=>row.map(val=>{
      let t=String(val??'');
      if (/^[\s]*[=+\-@]/.test(t) && !/^[+-]?\d+(\.\d+)?$/.test(t)) t="'"+t;
      return '"'+t.replace(/"/g,'""')+'"';
    }).join(',');
    const csv=[cells(['Fictional example','Age','Group','Measurement type',...fields]),...data.rows.filter(inRange).map(r=>cells([profile.title,ageAt(r.date),Catalog.group(r),r._lab?'Lab':'Other',...fields.map(f=>r[f])]))].join('\r\n');
    download('fictional-'+profile.key+'-results.csv','\ufeff'+csv+'\r\n','text/csv;charset=utf-8');
  }
  function go(next){
    dismiss();view=next;render();
    const t=dashboard.querySelector('[aria-current="page"]');
    if(t){t.focus({preventScroll:true});t.scrollIntoView({block:'nearest',inline:'nearest'});}
  }
  function render(){
    const s=profile.stats, x=context();
    const head=div('record-head',div('',line('Fictional example · '+s.first.slice(0,4)+'–'+s.last.slice(0,4),'eyebrow'),
      el('h1',{tabindex:'-1'},profile.title),line(join([s.labs.toLocaleString('en-US')+' lab results',s.visits+' visits',s.otherNotes+' notes',s.reviews+' reviews']))),
      div('actions',button('Start over',()=>open(profile.key),'quiet small'),view==='trends' && button('Review flags by test',()=>tour(0),'small'),
        view==='results'&&button('CSV · all tests in date window',confirmCSV,'small','download')));
    const sections=[['journey','Care timeline',()=>Journey.view(x,profile)],['trends','Trends',()=>Trends.view(x)],
      ['visit','Prepare for Visit',summary],['notes','Clinical Notes',()=>Notebook.view(x)],['meds','Medications',()=>Care.view(x)],
      ['results','Results',results],['history','History',history],['about','About this example',info]];
    const tabs=el('nav',{class:'tabs','aria-label':'Dashboard sections'},sections.map(([key,label])=>
      el('button',{type:'button','aria-current':view===key?'page':null,'aria-pressed':String(view===key),onclick:()=>go(key)},label,
      key==='visit'&&el('span',{class:'total',id:'visit-count','aria-live':'polite'},String(picked.size+drafts.size)))));
    const body=sections.find(a=>a[0]===view)[2]();
    dashboard.replaceChildren(head,tabs,body);
    header.hidden=false;
    header.replaceChildren(button('Gallery',home,'small','back'),button('Make your own',learn,'small primary'));
    dashboard.hidden=false;welcome.hidden=true;
  }
  function clear(){
    dismiss(); notify('');picked.clear();drafts.clear();cached=null;dayRange=null;state={};
    dashboard.replaceChildren();dashboard.hidden=true;data=null;profile=null;
  }
  function home(){
    const last=profile?.key;
    clear();header.hidden=true;header.replaceChildren();welcome.hidden=false;
    window.scrollTo(0,0);
    const target=last && welcome.querySelector('[data-case="'+last+'"]');
    if(target) {target.focus({preventScroll:true});target.closest('article').scrollIntoView({block:'nearest'});}
  }
  function open(key){
    clear();profile=profiles.find(p=>p.key===key);data=inflate(profile);view='journey';
    const groups=groupRows();
    const focus=profile.key==='move'?[...profile.focus,'Walking speed with hands-on help']:profile.focus;
    state.trendKeys=focus.flatMap(name=>groups.filter(g=>g.test===name)
      .sort((a,b)=>b.rows.at(-1).date.localeCompare(a.rows.at(-1).date)).map(a=>a.key)).slice(0,8);
    render();dashboard.querySelector('h1').focus({preventScroll:true});window.scrollTo(0,0);
  }
  byId('theme').addEventListener('click',()=>{
    const dark=document.documentElement.dataset.theme!=='dark';
    document.documentElement.dataset.theme=dark?'dark':'light';
    byId('theme').setAttribute('aria-pressed',String(dark));
  });
  document.querySelector('[data-action="about"]').addEventListener('click',learn);
  welcome.before(Gallery.privacy(context()));
  welcome.replaceChildren(Gallery.view(context(),profiles,open));
  window.addEventListener('pagehide',home);
})();
