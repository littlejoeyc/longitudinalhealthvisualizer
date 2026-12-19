// SPDX-License-Identifier: 0BSD
// The browser, not the converter, makes the final validation and review decision.
const PackageReview = (() => {
  'use strict';
  function stage(x,pkg) {
    const plan = Ledger.preview(x.data,pkg);
    x.checkAlias(pkg.patient,plan.practice);
    return () => review(x,pkg,plan.entries,plan.roster,plan.practice);
  }
  function inputForm(x) {
    const {el,div,title,line,input,form,field,readFile} = x;
    const file = input('file',{required:true,accept:'.json,application/json'});
    return form('Review package', async current => {
      const raw = await readFile(file,24);
      if (!current()) return;
      const pkg = Ledger.parse(raw);
      if (pkg?.resourceType)
        throw Error('This looks like a FHIR export. Choose FHIR → Full record and select this file again. Nothing has been applied.');
      return stage(x,pkg);
    }, title('Results, visits and notes together','h3'),
    line('Choose a local JSON package for one person. Check each source chart. Keep practice cases in separate records.'),
    field('Local intake package (.json)', file),
    el('details',{},el('summary',{},'How do I prepare a package?'),
      div('stack',line('Have an original FHIR JSON export? Choose FHIR → Full record to open it directly. For supported XML, XDM and ORU files, use the converter in the source folder and follow docs/documents.md.'),
      line('A package is unencrypted. Keep it in a private folder outside the software. Never upload it to an online assistant.'),
      line('The 24 MiB limit applies to the package. Keep the originals for verification. For basic result files choose CSV or FHIR instead.'))));
  }

  function review(x,pkg,entries,roster,practice) {
    const {div,el,title,tag,line,button,check,field,input,form,select,join,modal,dismiss,pager,when}=x;
    const decisions=[], per=20, cards=div('stack'), counts=new Map(), indexes=entries.map((_,i)=>i);
    const refs=new Map((roster?.entries||[]).map(e=>[e.id,e.originalId]));
    function provenance(e) {
      if(!roster) return '';
      const id=e.type==='note'?e.row.id:e.meta.id;
      const {issuer,patient}=roster.sources[Number(id.slice(0,2))];
      return join([issuer,patient,refs.get(id)]);
    }
    const measure = (r,m)=>m?.qualitative || x.valueOf(r);
    const label = e=>e.type==='result'?join([when(e.row),e.row.test,measure(e.row,e.meta)])
      :join([e.row.date,e.row.kind,e.row.text.slice(0,90)]);
    const priorities = ['conflict','stale','new','duplicate'];
    const visits = new Map(x.data.notes.filter(n=>n.id).map(n=>[n.id,n]));
    function decision(e,i) {
      const link = e.localLink || e.changedLink;
      const visit = link && visits.get(link.visitId);
      const options = [['','Choose a version'],['keep','Keep saved']];
      if (e.localLink) options.push(['replace-linked','Replace and keep the verified visit link'],
        ['replace-unlinked','Replace and remove the visit link']);
      else options.push(['replace','Use incoming and retain prior version']);
      return div('stack',
        visit && line(join(['Current visit',visit.date,visit.encounterKind || visit.kind,visit.topic,visit.source,
          link.lab ? 'Marked as a lab result' : 'No lab designation']), 'notice'),
        e.localLink && line('The family linked this result. Check the report before keeping the visit and lab setting. Both replacement choices keep the prior version in History.'),
        e.changedLink && line(e.meta.visitId
          ? 'Using the incoming version changes the visit link or lab setting to match its source. Verify this change before applying.'
          : 'Using the incoming version removes the source visit link. Verify this change before applying.', 'notice'),
        field('Choose which version to keep',select('Decision for '+label(e),options,
          decisions[i]||'',ev=>{decisions[i]=ev.target.value;})));
    }
    for (const e of entries) counts.set(e.kind,(counts.get(e.kind)||0)+1);
    indexes.sort((a,b)=>priorities.indexOf(entries[a].kind)-priorities.indexOf(entries[b].kind));
    const values = item => Object.entries(item||{}).filter(([,v])=>v!=='' && v!=null)
      .map(([k,v])=>div('',el('dt',{},k),el('dd',{},String(v))));
    function images(row,meta,type) {
      const {review,...source}=row;
      return div('stack',type==='note' ? line(row.text,'pre') : line(join([row.test,measure(row,meta),row.source])),
        el('dl',{class:'changes-facts'},values(source)),
        review && el('dl',{class:'changes-facts'},values(review)),
        meta && el('dl',{class:'changes-facts'},values(meta)));
    }
    const search = input('search',{placeholder:'Test, date or note',maxlength:160});
    const filter = select('Review group',[['','Everything'],['conflict','Decisions'],['new','New entries'],
      ['stale','Older versions'],['duplicate','Unchanged'],['note','Notes and visits'],['result','Results']], '',()=>draw(0));
    search.addEventListener('input',()=>draw(0));
    function draw(page) {
      const q=search.value.trim().toLowerCase();
      const shown=indexes.filter(i=>{
        const e=entries[i];
        return (!filter.value || e.kind===filter.value || e.type===filter.value) && (!q || (label(e)+' '+provenance(e)).toLowerCase().includes(q));
      });
      cards.replaceChildren(line(shown.length+' in this view','eyebrow'), ...shown.slice(page*per,(page+1)*per).map(i=>{
        const e=entries[i], clash=e.kind==='conflict';
        return el('details',{class:'list-item',open:clash},
          el('summary',{},tag(e.kind,clash), e.simultaneous && tag('Check separate draws',true), ' ',label(e)),
          div('stack',roster && line(provenance(e),'notice'),e.prior && div('stack',title('Saved','h3'),images(e.prior,e.priorMeta,e.type)),
            div('stack',title('Incoming','h3'),images(e.row,e.meta,e.type)),
            clash && decision(e,i)));
      }));
      const nav=pager(page,shown.length,per,n=>{draw(n);cards.querySelector('summary')?.focus({preventScroll:true});cards.scrollIntoView({block:'start'});});
      if(nav) cards.append(nav);
    }
    draw(0);
    const confirm=input('checkbox',{required:true});
    const first=div('stack',title(pkg.patient,'h3'),
      (practice || Ledger.trial(pkg.patient,pkg.issuer)) && line('Fictional practice · This example stays labeled in saved files, printouts and exports. Use invented details only.','notice'),
      roster ? div('stack',title('Confirm every source chart','h3'),
        line('Each organization assigns its own identifiers. Continue only after checking that every source belongs to this person.'),
        roster.sources.map(s=>check('Checked '+s.issuer+' · '+s.patient,input('checkbox',{required:true}))))
        : line('Issuing system · '+pkg.issuer),
      div('row',tag(x.count(pkg.results.length,'result')),tag(x.count(pkg.encounters.length,'visit')+' with details'),
        tag(pkg.notes.length+(pkg.notes.length===1?' clinical entry':' clinical entries')+' including visits'),tag(x.count(pkg.results.filter(r=>r.meta.visitId).length,'visit link'))),
      pkg.notes.some(n=>n.source?.startsWith('EpisodeOfCare/')) &&
        line('Episodes of care · '+pkg.notes.filter(n=>n.source?.startsWith('EpisodeOfCare/')).length+
          '. These summaries can connect several visits. They do not add extra visits.'),
      entries.some(e=>e.simultaneous) && line('Separate source identifiers share collection details. Verify each draw before applying.', 'notice'),
      line(join(priorities.map(k=>(counts.get(k)||0)+' '+({conflict:'to resolve',new:'new',stale:'older versions skipped',duplicate:'unchanged'})[k]))),
      (x.data.rows.length>0 || x.data.notes.length>0) && line('Review your comparisons after the update. Changed entries may need new selections. Save any temporary questions you want to keep as notes first.'),
      !!pkg.warnings.length && el('details',{open:true,class:'notice'},
        el('summary',{},'Source checks · '+pkg.warnings.length),pkg.warnings.map(w=>line(w))),
      div('grid two',field('Find an entry',search),field('Show',filter)),cards);
    const apply=()=> {
      const missing=indexes.filter(i=>entries[i].kind==='conflict').findIndex(i=>!decisions[i]);
      if(missing!==-1){
        search.value='';filter.value='conflict';draw(Math.floor(missing/per));
        throw Error('Resolve every version conflict before applying. The first unfinished page is displayed.');
      }
      const result=Ledger.apply(x.data,pkg,decisions);
      x.validateSize(result);
      return ()=>x.accept(result);
    };
    modal('Review source package',counts.get('new') || counts.get('conflict')
      ? form('Apply reviewed package',apply,first,
        check(practice ? 'I checked this fictional case, its dates, links and any corrections. I will keep personal data separate.'
          : 'I verified the person, source, dates, links and discrepancies against the originals.',confirm))
      :div('stack',first,line('The current record is unchanged.'),button('Done',dismiss,'primary')),true);
  }
  return Object.freeze({inputForm, stage});
})();
