// SPDX-License-Identifier: 0BSD
// Optional, session-only navigation decisions. Nothing here enters the saved record.
const LocalMap = (() => {
  'use strict';
  const format = 'lhv-map-1', limit = 200;
  function preview(raw, rows) {
    if (typeof raw !== 'string' || raw.length > 1048576 || new TextEncoder().encode(raw).length > 1048576)
      throw Error('Use a UTF-8 mapping file up to 1 MiB.');
    const doc = Ledger.parse(raw);
    if (!doc || !Object.hasOwn(doc,'format') || doc.format !== format || Object.keys(doc).length !== 2 ||
        !Object.hasOwn(doc,'rules') || !Array.isArray(doc.rules) || !doc.rules.length || doc.rules.length > limit)
      throw Error('Choose an lhv-map-1 file containing 1 to 200 rules.');
    const rules = doc.rules;
    for (const rule of rules) {
      if (!rule || Object.values(rule).some(v => typeof v === 'string' &&
          /[\ud800-\udfff\u061c\u200e\u200f\ufeff]/u.test(v)))
        throw Error('Check the mapping text for unsupported characters.');
    }
    // Validate the entire file, including rules that do not match this record.
    const all = Dimensions.reviewed(rules);
    const scope = (r,m) => JSON.stringify([m.issuer || '', r.source, r.test, r.code, m.system || '',
      r.unit, r.specimen, m.method || '', r.panel || '']);
    const index = new Map(rules.map(rule => [scope(rule,rule), {rule,count:0,copies:0}]));
    const labels = new Map();
    let count = 0, copies = 0;
    for (const row of rows) {
      if (row._gapKey) continue;
      const meta = row._meta || {}, d = Dimensions.describe(row,meta,all);
      // A panel-specific mapping must not recategorize a different panel by accident.
      const key = Dimensions.key(row,meta);
      if (labels.has(key) && labels.get(key) !== d.label)
        throw Error('One series would have different labels. Check every panel for that test.');
      labels.set(key,d.label);
      if (!d.version) continue;
      const entry = index.get(scope(row,meta));
      const copy = Dimensions.rescale(row,all,meta);
      if (!entry.count) entry.prior = Dimensions.describe(row,meta).label;
      if (copy && !entry.sample) entry.sample = {from:row.value,to:copy.value};
      ++entry.count;
      ++count;
      if (copy) { ++entry.copies; ++copies; }
    }
    const entries = [...index.values()].filter(item => item.count);
    if (!entries.length) throw Error('No exact match in the current record. Check the issuer, code, method, sample, unit and panel.');
    if (entries.some(e => e.rule.toUnit && !e.copies))
      throw Error('A scale change has no results with a matching unit code. Review the report or omit the scale change.');
    const handle = Dimensions.reviewed(entries.map(entry => entry.rule));
    return {handle,entries,count,copies,unmatched:rules.length-entries.length};
  }

  function activate(x,handle) {
    if (handle) x.state.rules = handle;
    else delete x.state.rules;
    x.dismiss();
    x.render();
    x.notify(handle ? 'Local mappings are active for this session.' : 'Local mappings cleared.');
  }

  function confirm(x,plan) {
    const {el,div,line,check,input,join,count} = x;
    const approval = input('checkbox',{required:true});
    const scales = input('checkbox',{required:true});
    const card = ({rule:r,prior,count:n,copies,sample}) => div('list-item stack',
      el('strong',{},r.test + ' → ' + r.label),
      line(join([count(n,'result'), 'Previous label ' + prior, 'Version ' + r.version])),
      line(join([r.issuer,r.source,r.system,r.code,r.method,r.specimen,r.unit,r.panel])),
      line('Evidence · ' + r.evidence),
      sample && line(join([copies + (copies === 1 ? ' rescaled copy' : ' rescaled copies'),
        'Example ' + sample.from + ' ' + r.unit + ' → ' + sample.to + ' ' + r.toUnit])));
    x.modal('Review local mappings', x.form('Use in this session', () => {
      if (!approval.checked || (plan.copies && !scales.checked))
        throw Error('Confirm the source and any scale changes before continuing.');
      return () => activate(x,plan.handle);
    }, line(join([count(plan.entries.length,'matching rule'),count(plan.count,'result'),
      plan.unmatched + ' unmatched rules ignored'])),
    x.state.rules && line('These choices will replace the active mappings.'),
    line('Source values, series and calculations stay intact. Export all results includes the local labels, evidence and any rescaled values in the unencrypted CSV.'),
    plan.entries.map(card),
    check('I verified these matches and the reference versions against the original reports.',approval),
    plan.copies > 0 && check('I checked the unit changes. Show the extra values separately from reported values.',scales)),true);
  }

  function choose(x) {
    const file = x.input('file',{accept:'.json,application/json',required:true});
    x.modal('Choose mapping file',x.form('Review matches', async current => {
      const raw = await x.readFile(file,1);
      if (!current()) return;
      const plan = preview(raw,x.data.rows);
      return () => confirm(x,plan);
    }, x.line('Select a reviewed lhv-map-1 file from a trusted local source. Leave uncertain codes unchanged.'),
    x.field('Local mapping file (.json)',file),
    x.line('This file may identify private sources. Keep it outside the software folder and online services.')));
  }

  function view(x) {
    if (x.demo) return null;
    const active = x.state.rules;
    return x.el('details',{open:!!active},
      x.el('summary',{},active ? 'Local mappings · ' + active.size + ' active' : 'Local mappings'),
      x.div('stack',
        x.line('A local mapping helps you find a coded test under a familiar label. You can review each match before using it.'),
        x.line('Rules apply only in this tab. They stay out of the encrypted record. Lock clears them.'),
        x.div('row', x.button('Choose mapping file',()=>choose(x),'small'),
          active && x.button('Clear mappings',()=>activate(x,null),'small quiet'))));
  }

  return Object.freeze({preview,view});
})();
