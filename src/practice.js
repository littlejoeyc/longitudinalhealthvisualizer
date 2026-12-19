// SPDX-License-Identifier: 0BSD
// The viewer and the read-only gallery share the same fictional examples.
const Practice = (() => {
  const profiles=/*@@CASES@@*/ [];
  function open(p) {
    const {values,columns,items,prior,extras,extraValues,...rest}=p.intake;
    const results=items.map((v,i)=>{
      const row=Object.fromEntries(columns.map((name,k)=>[name,values[v[k]]]));
      const meta={id:v.at(-1),document:'Fictional '+p.key+' results',locator:'Observation '+(i+1),
        lab:!!v.at(-2),revision:prior?.meta.id===v.at(-1)?'2':'1'};
      if (v.at(-3)) meta.visitId=v.at(-3);
      Object.assign(meta,extraValues?.[extras?.[i]] || {});
      return {row,meta};
    });
    let data={rows:[],notes:[],history:[]};
    if(prior) data=Ledger.apply(data,{...rest,results:[prior]});
    const pkg={...rest,results};
    const choices=Ledger.preview(data,pkg).entries.map(e=>e.kind==='conflict'?'replace':'keep');
    const record=Ledger.apply(data,pkg,choices);
    const keys=new Set();
    for(const label of Analysis.focusLabels(p.key,p.focus))
      for(const r of record.rows) if(r.test===label && r.status!=='missing' && keys.size<8) keys.add(Ledger.series(record,r));
    return Care.practice(Vault.record({...record,focus:{question:p.question,keys:[...keys],start:'',end:''}}),p.intake.notes);
  }
  const home=(x,start,options)=>Gallery.view(x,profiles,k=>start(profiles.find(p=>p.key===k)),options);
  const authored=notes=>profiles.some(p=>p.intake.notes===notes);
  return Object.freeze({home,open,authored});
})();
