// SPDX-License-Identifier: 0BSD
// Hosted-only Practice.open body. No imports or writes on the public gallery.
    const apply = (previous,wrapper)=>{
      const verified=Agent.verify(wrapper);
      const choices=Ledger.preview(previous,wrapper.package).entries.map(e=>e.kind==='conflict'?'replace':'keep');
      const next=Ledger.apply(previous,wrapper.package,choices);
      const retained=Agent.prune(next,[...verified,...(previous.agentLabels||[])]);
      const labels=Agent.prune(next,[...retained,...Agent.suggest(next,retained)]);
      return Vault.record({...next,agentLabels:labels});
    };
    let data={rows:[],notes:[],history:[]};
    if(p.prior) data=apply(data,p.prior);
    const record=apply(data,{format:'lhv-agent-1',engine:'catalog-knn-1',package:p.intake,labels:p.labels});
