// SPDX-License-Identifier: 0BSD
// The browser, not the converter, makes the final validation and review decision.
const PackageReview = (() => {
  'use strict';
  function inputForm(x) {
    const {el,div,title,line,input,form,field,readFile,checkAlias} = x;
    const file = input('file',{required:true,accept:'.json,application/json'});
    return form('Review package', async current => {
      const raw = await readFile(file,24);
      if (!current()) return;
      const pkg = Ledger.parse(raw);
      const plan = Ledger.preview(x.data,pkg);
      checkAlias(pkg.patient,plan.practice);
      return () => review(x,pkg,plan.entries,plan.roster,plan.practice);
    }, title('Results, visits and notes together','h3'),
    line('Choose a local JSON package for one person. Check each source chart. Keep practice cases in separate records.'),
    field('Local intake package (.json)', file),
    el('details',{},el('summary',{},'How do I prepare a package?'),
      div('stack',line('Use the local converter in the matching source kit. It reads supported FHIR, clinical XML, XDM and ORU exports. Read the import guide first.'),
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
            clash && field('Choose which version to keep',select('Decision for '+label(e),
              [['','Choose a version'],['keep','Keep saved'],['replace','Use incoming and retain prior version']],
              decisions[i]||'',ev=>{decisions[i]=ev.target.value;}))));
      }));
      const nav=pager(page,shown.length,per,n=>{draw(n);cards.querySelector('summary')?.focus({preventScroll:true});cards.scrollIntoView({block:'start'});});
      if(nav) cards.append(nav);
    }
    draw(0);
    const confirm=input('checkbox',{required:true});
    const first=div('stack',title(pkg.patient,'h3'),
      practice && line('Fictional practice · This example stays labeled in saved files, printouts and exports. Use invented details only.','notice'),
      roster ? div('stack',title('Confirm every source chart','h3'),
        line('Each organization assigns its own identifiers. Continue only after checking that every source belongs to this person.'),
        roster.sources.map(s=>check('Checked '+s.issuer+' · '+s.patient,input('checkbox',{required:true}))))
        : line('Issuing system · '+pkg.issuer),
      div('row',tag(pkg.results.length+' results'),tag(pkg.encounters.length+' visits with details'),
        tag(pkg.notes.length+' clinical entries including visits'),tag(pkg.results.filter(r=>r.meta.visitId).length+' visit links')),
      entries.some(e=>e.simultaneous) && line('Separate source identifiers share collection details. Verify each draw before applying.', 'notice'),
      line(join(priorities.map(k=>(counts.get(k)||0)+' '+({conflict:'to resolve',new:'new',stale:'older versions skipped',duplicate:'unchanged'})[k]))),
      (x.data.rows.length>0 || x.data.notes.length>0) && line('Applying changes clears temporary visit selections. Save any questions you want to keep as notes first.'),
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
  return Object.freeze({inputForm});
})();
