// SPDX-License-Identifier: 0BSD AND CC0-1.0
// Verified navigation hints only. Never assign a code, specimen, unit, link or series.
const Agent = (() => {
  'use strict';
  // Literal tables are also read as data by the offline Python classifier.
  const words = {
    'abs':'absolute', 'pct':'%', 'percent':'%', 'percentage':'%', 'calc':'calculated',
    'conc':'concentration', 'tot':'total', 'hgb':'hemoglobin', 'haemoglobin':'hemoglobin',
    'hct':'hematocrit', 'haematocrit':'hematocrit', 'plt':'platelets',
    'na':'sodium', 'k':'potassium', 'cl':'chloride', 'trig':'triglycerides'
  };
  const modifiers = ['serum','plasma','urine','stool','fecal','faecal','fasting','calculated','absolute','total'];
  const specimens = ['','serum','plasma','blood','whole blood','arterial blood','venous blood','stool','urine'];
  // Preserve signs, ratios, numbers and word order within the measurement.
  const tokens = text=>text.toLowerCase().replace(/[_,():]+|\b-\b/g,' ').trim().split(/\s+/);
  function key(text) {
    const terms = tokens(text).map(t=>Object.hasOwn(words,t) ? words[t] : t);
    if (terms.length>1 && modifiers.includes(terms.at(-1))) terms.unshift(terms.pop());
    return terms.join(' ');
  }
  const rawFields = ['id','test','label','group','evidence'];
  const fields = [...rawFields,'engine','issuer','patient'];
  const engines = ['catalog-knn-1','local-model-1'];
  function check(ok) {
    if (!ok) throw Error('Unsupported or mismatched local agent labels. Keep the original export and prepare a fresh copy.');
  }
  function shape(value,names) {
    return value && typeof value==='object' && !Array.isArray(value) &&
      Object.keys(value).length===names.length && names.every(k=>Object.hasOwn(value,k));
  }
  function strings(value,names) {
    return shape(value,names) && names.every(k=>typeof value[k]==='string' && value[k].length<=256 &&
      value[k].trim() && value[k].trim()===value[k] &&
      !/[\x00-\x1f\x7f-\x9f\ud800-\udfff\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value[k]));
  }
  function grounded(row,a,legacy=false) {
    if (!row || a.test!==row.test || key(a.test)!==key(a.evidence)) return false;
    const specimen = (row.specimen || '').trim().toLowerCase();
    if (!specimens.includes(specimen)) return false;
    const term = key(a.test).split(' ');
    if ((specimen==='serum' && term.includes('plasma')) || (specimen==='plasma' && term.includes('serum')) ||
        (specimen==='venous blood' && term.includes('arterial'))) return false;
    // Previously saved PT hints must round-trip exactly for Vault validation.
    // Permit their original spelling only for reading, never for display or reuse.
    const oldPT = legacy && key(a.test)==='pt' && a.evidence==='PT' &&
      !['urine','stool'].includes(specimen);
    const oldGFR=legacy&&key(a.test)==='egfr'&&a.evidence==='eGFR';
    const entry = oldGFR?Catalog.lookup({test:'Estimated GFR'}):Catalog.lookup({test:oldPT ? 'Prothrombin time' : a.evidence,specimen,unit:row.unit});
    // A spelling that is already known must never move to a different concept.
    const known = Catalog.lookup(row);
    return !!entry && entry.aliases.includes(a.evidence) && entry.aliases[0]===a.label &&
      entry.group===a.group && (!known || known===entry);
  }
  const index = new WeakMap();
  const tag = (id,issuer,patient)=>JSON.stringify([id,issuer,patient]);
  const source = (row,meta)=>tag(meta.originalId || meta.id,meta.issuer,meta.subject || row.patient);
  const address = a=>tag(a.id,a.issuer,a.patient);
  function finish(map) {
    const result = Object.freeze([...map.values()]);
    index.set(result,map);
    return result;
  }
  // Package validation, including origin roster verification, still runs in Ledger.
  function verify(wrapper) {
    check(shape(wrapper,['format','engine','package','labels']) && wrapper.format==='lhv-agent-1' &&
      engines.includes(wrapper.engine));
    const {package:pkg,engine,labels} = wrapper;
    check(pkg?.format==='lhv-intake-1' && Array.isArray(pkg.results) && pkg.results.length<=1000000 &&
      Array.isArray(labels) && labels.length<=pkg.results.length);
    const rows = new Map(), refs = new Map(), output = new Map(), seen = new Set();
    if (pkg.origins) for (const item of pkg.origins.entries) {
      check(!refs.has(item.id));
      refs.set(item.id,item.originalId);
    }
    for (const {row,meta} of pkg.results) {
      check(row?.patient===pkg.patient && meta?.id && !rows.has(meta.id));
      rows.set(meta.id,row);
    }
    for (const item of labels) {
      check(strings(item,rawFields) && grounded(rows.get(item.id),item,true));
      const origin = pkg.origins ? pkg.origins.sources[+item.id.slice(0,2)] : pkg;
      const a = {...item,id:pkg.origins ? refs.get(item.id) : item.id,
        engine,issuer:origin?.issuer,patient:origin?.patient};
      check(strings(a,fields) && !seen.has(address(a)));
      seen.add(address(a));
      if (grounded(rows.get(item.id),item)) output.set(address(a),Object.freeze(a));
    }
    return finish(output);
  }
  function reconcile(data,labels,prune) {
    check(Array.isArray(labels) && (prune || labels.length<=data.rows.length));
    const current = new Map(), output = new Map();
    for (const row of data.rows) {
      const meta = Ledger.meta(data,row);
      if (meta.id) current.set(source(row,meta),row);
    }
    for (const a of labels) {
      check(strings(a,fields) && engines.includes(a.engine));
      const id = address(a);
      if (output.has(id) || !grounded(current.get(id),a,!prune)) {
        check(prune);
        continue;
      }
      output.set(id,Object.freeze({...a}));
    }
    // Canonical order makes re-import idempotent when files are reordered.
    return finish(new Map([...current.keys()].filter(k=>output.has(k)).map(k=>[k,output.get(k)])));
  }
  function label(row,meta,labels) {
    if (!meta?.id || !Array.isArray(labels)) return;
    const id = source(row,meta);
    const map = index.get(labels);
    const a = map ? map.get(id) : labels.find(item=>address(item)===id);
    if (a && (map || (strings(a,fields) && engines.includes(a.engine))) && grounded(row,a)) return a;
  }
  // Fit once from the public catalog. Query vectors and decisions stay local
  // to a single call. Never cache source text in the model.
  const count = (map,k,n=1)=>map.set(k,(map.get(k)||0)+n);
  function features(text) {
    const term = key(text), padded = ' '+term+' ', counts = new Map();
    for (const word of term.split(' ')) count(counts,'w:'+word);
    for (let i=0;i<padded.length-2;i++) count(counts,'c:'+padded.slice(i,i+3));
    for (const word of tokens(text)) count(counts,'s:'+word);
    return counts;
  }
  function fit() {
    const training = [], postings = new Map(), weights = new Map(), evidence = new Map();
    for (const label of Catalog.examples) {
      const {aliases,group} = Catalog.lookup({test:label,unit:label==='eGFR'?'mL/min/1.73m2':''});
      for (const alias of aliases) {
        const term=key(alias), sample=features(alias);
        if (!evidence.has(term)) evidence.set(term,new Set());
        evidence.get(term).add(label);
        training.push({sample,label,group,evidence:alias});
        for (const feature of sample.keys()) count(weights,feature);
      }
    }
    for (const [feature,n] of weights) weights.set(feature,1+Math.log((training.length+1)/(n+1)));
    function vector(counts) {
      const result = [];
      let sum = 0;
      for (const [feature,n] of counts) if (weights.has(feature)) {
        const value = n*weights.get(feature);
        sum += value*value;
        result.push([feature,value]);
      }
      const norm = Math.sqrt(sum);
      return result.map(([feature,value])=>[feature,value/norm]);
    }
    training.forEach(({sample},i)=>{
      for (const [feature,value] of vector(sample)) {
        if (!postings.has(feature)) postings.set(feature,[]);
        postings.get(feature).push([i,value]);
      }
    });
    return test=>{
      const supported = evidence.get(key(test));
      if (supported?.size!==1) return;
      const scores = new Map();
      for (const [feature,weight] of vector(features(test))) {
        for (const [i,value] of postings.get(feature)) count(scores,i,weight*value);
      }
      let top=-1, best=0;
      for (const [i,score] of scores) if (score>best) { top=i; best=score; }
      if (top<0 || !supported.has(training[top].label)) return;
      const {label,group,evidence:alias} = training[top];
      return {label,group,evidence:alias};
    };
  }
  let predict;
  function suggest(data,retained=[]) {
    if (!predict) predict=fit();
    const existing=new Set(retained.map(address));
    const cache = new Map(), output = new Map();
    for (const row of data.rows) {
      const meta = Ledger.meta(data,row);
      if (key(row.test)==='egfr'&&row.code)continue;
      if (!meta.id || existing.has(source(row,meta))) continue;
      if (!cache.has(row.test)) cache.set(row.test,predict(row.test));
      const proposal = cache.get(row.test);
      if (!proposal) continue;
      const a = {...proposal,id:meta.originalId || meta.id, test:row.test, issuer:meta.issuer,
        patient:meta.subject || row.patient,engine:'catalog-knn-1'};
      if (strings(a,fields) && grounded(row,a)) output.set(address(a),Object.freeze(a));
    }
    return finish(output);
  }
  return Object.freeze({verify,label,suggest,validate:(data,labels)=>reconcile(data,labels,false),
    prune:(data,labels)=>reconcile(data,labels,true)});
})();
