// SPDX-License-Identifier: 0BSD
// Optional local arithmetic. These outputs are never inserted into the record.
const Estimates = (() => {
  'use strict';
  const version = 'review-2';
  const modes = new Map([
    ['cr', ['CKiD U25 · Creatinine', ['cr','height']]],
    ['cys', ['CKiD U25 · Cystatin C', ['cys']]],
    ['combined', ['CKiD U25 · Both markers', ['cr','cys','height']]],
    ['gap', ['Serum anion gap · Without potassium', ['na','cl','bicarb']]],
    ['ratio', ['Serum chloride / sodium', ['na','cl']]]
  ]);
  const inputs = {
    cr:['Creatinine','mg/dL'], cys:['Cystatin C','mg/L'], height:['Height','cm'],
    na:['Sodium','mmol/L'], cl:['Chloride','mmol/L'], bicarb:['Bicarbonate','mmol/L']
  };
  function requireInput(ok, message) {
    if (!ok) throw Error(message);
  }
  const metadata = row => row._meta || {};
  function eligible(key, row, m) {
    const [label, unit] = inputs[key];
    return !!row && !!row.patient && !!row.source && !/^FHIR import$/i.test(row.source)
      && Intake.calendar(row.date) && ['final','corrected'].includes(row.status)
      && (!m.collected || m.collected === (m.effective || row.date + 'T' + row.time))
      && !m.qualitative && !Dimensions.coding(row,m).conflict
      && (!row.code || Dimensions.coding(row,m).expected===label)
      && (!m.unitCode || m.unitCode === unit) && row.unit === unit
      && /^\+?(?:\d+(?:\.\d+)?|\.\d+)$/.test(row.value) && +row.value > 0
      && Catalog.lookup(row)?.aliases[0] === label
      && (key === 'height' || (/^serum$/i.test(row.specimen) && !!row.time));
  }

  function coefficients(age, sex) {
    const female = sex === 'female';
    const crRate = age < 12 ? 1.008 : female ? 1.023 : 1.045;
    const cr = age >= 18 ? (female ? 41.4 : 50.8) : (female ? 36.1 : 39) * crRate ** (age-12);
    const cys = age >= 18 ? (female ? 68.3 : 77.1) : female ?
      79.9 * (age < 12 ? 1.004 : 0.974) ** (age-12) :
      87.2 * (age < 15 ? 1.011 : 0.960) ** (age-15);
    return {cr,cys};
  }

  // Data validation happens here as well as in the selection menus.
  function calculate(ctx, metaFor = metadata) {
    const {mode} = ctx;
    requireInput(modes.has(mode), 'Choose a calculation.');
    const [label, keys] = modes.get(mode);
    const first = ctx[keys[0]];
    for (const k of keys) {
      const row = ctx[k];
      requireInput(row && eligible(k,row,metaFor(row)), 'Select an eligible ' + inputs[k][0] + ' result.');
      requireInput(row.patient === first.patient && row.date === first.date,
        'Use measurements for the same person and collection date.');
      if (k !== 'height' && row !== first) {
        const a = metaFor(first), b = metaFor(row);
        requireInput(first.source === row.source && first.time === row.time &&
          first.specimen === row.specimen && (a.issuer || '') === (b.issuer || '') &&
          !/^unresolved-/.test(a.accession||'') &&
          ['accession','collected','effective','bodySite'].every(k => (a[k] || '') === (b[k] || '')) &&
          (a.accession || (row.panel && first.panel === row.panel)),
        'Use one serum collection with the same lab, timing details, body site, specimen and accession or matching named panel.');
      }
    }
    requireInput(ctx.confirmed === true,
      'Check the person, units, collection and source evidence for these selections first.');
    const result = {version, label, rows:keys.map(k=>ctx[k])};
    if (mode === 'ratio') return {...result, value:+ctx.cl.value / +ctx.na.value,
      formula:'Chloride ÷ sodium', unit:'unitless'};
    if (mode === 'gap') {
      // Keep decimal differences exact until display, including true zero.
      const units = r => {
        const [whole, fraction=''] = r.value.split('.');
        return BigInt(whole + fraction.padEnd(12,'0'));
      };
      return {...result, value:Number(units(ctx.na)-units(ctx.cl)-units(ctx.bicarb)) / 1e12,
        formula:'Sodium − (chloride + bicarbonate)', unit:'mmol/L'};
    }
    const {age,sex} = ctx;
    requireInput(Number.isFinite(age) && age >= 1 && age <= 25 && ['female','male'].includes(sex),
      'Use documented age at collection from 1 through 25 years and the recorded equation sex parameter.');
    requireInput(ctx.stable === true && ctx.assays === true,
      'Leave the estimate blank unless the clinical context and assay standards are confirmed.');
    const k = coefficients(age,sex);
    const cr = keys.includes('cr') ? k.cr * (+ctx.height.value / 100) / +ctx.cr.value : null;
    const cys = keys.includes('cys') ? k.cys / +ctx.cys.value : null;
    const formulas = [];
    if (cr !== null) formulas.push('Creatinine estimate = ' + +k.cr.toPrecision(8) + ' × height (m) ÷ creatinine (mg/dL)');
    if (cys !== null) formulas.push('Cystatin estimate = ' + +k.cys.toPrecision(8) + ' ÷ cystatin C (mg/L)');
    if (mode === 'combined') formulas.push('Average of both unrounded estimates');
    return {...result, value:mode === 'combined' ? (cr + cys)/2 : cr ?? cys, cr, cys, age, sex,
      formula:formulas.join(' · '), unit:'mL/min/1.73 m²'};
  }

  // Optional comparison against a documented plan. Keep these values distinct
  // from reference limits. Neither the interval nor the age input is persisted.
  const targetKinds = new Map([['point','One exact value'],['range','Inclusive range'],
    ['min','At least'],['max','At most']]);
  function evidence(n) {
    return n && !n.review && Intake.calendar(n.date) && (n.source || n.author) &&
      ['Clinical note','Evidence','Visit','Episode','Report','Order','Treatment','Medication'].includes(n.kind);
  }
  function ageAt(origin,date) {
    if (!origin) return null;
    requireInput(Intake.calendar(origin) && origin <= date,'Check the optional birth date against the recorded dates.');
    const years = Number(date.slice(0,4)) - Number(origin.slice(0,4));
    return years - (date.slice(4) < origin.slice(4) ? 1 : 0);
  }
  function scaled(text) {
    requireInput(typeof text === 'string' && /^[+-]?(?:\d{1,15}(?:\.\d{1,12})?|\.\d{1,12})$/.test(text)
      && Math.abs(Number(text)) <= 1e12,'Use a plain decimal target from the care plan.');
    const [whole,fraction=''] = text.split('.');
    return BigInt(whole+fraction.padEnd(12,'0'));
  }
  function target(data,ctx,derived = Metrics.compute(data.rows)) {
    const {series,note,kind,low,high,start,end,unit,birth} = ctx;
    requireInput(data.notes.includes(note) && evidence(note),
      'Choose a dated clinical note with a source or author and a documented target.');
    requireInput(Intake.calendar(start) && Intake.calendar(end) && start >= note.date && start <= end,
      'Choose a documented period on or after the plan date. Check both dates.');
    requireInput(targetKinds.has(kind),'Choose how the target is stated in the care plan.');
    const a = kind === 'max' ? null : scaled(low);
    const b = kind === 'min' ? null : kind === 'point' ? a : scaled(high);
    requireInput(kind !== 'range' || a < b,'For a range, enter the lower value first. Use one value for an exact target.');
    requireInput(ctx.confirmed === true,'Confirm the target, units and dates against the source note.');
    requireInput(data.patient && data.rows.every(r=>r.patient===data.patient),'Review the record identity before comparing.');
    const chosen = data.rows.filter(r=>(r._gapKey || Dimensions.key(r)) === series);
    const match = chosen.find(r=>derived.get(r).eligible);
    requireInput(match && Dimensions.compatible(chosen),'Choose one compatible series of exact measurements.');
    requireInput(match.unit === unit,'Enter the same unit shown in both the plan and the results. No conversion is applied.');
    const period = chosen.filter(r=>r.date>=start && r.date<=end);
    const entries = [];
    for (const r of period) {
      if (!derived.get(r).eligible) continue;
      const value = scaled(r.value);
      const below = a !== null && value < a, above = b !== null && value > b;
      const distance = below ? a-value : above ? value-b : 0n;
      entries.push({row:r,side:below ? 'Below' : above ? 'Above' : kind==='point' ? 'At target' : kind==='min' ? 'Meets minimum' : kind==='max' ? 'Meets maximum' : 'In range',
        distance:Number(distance)/1e12,age:ageAt(birth,r.date)});
    }
    entries.sort((l,r)=>l.row.date.localeCompare(r.row.date));
    return {version,note,unit,entries,excluded:period.length-entries.length,days:new Set(entries.map(e=>e.row.date)).size};
  }

  function targetView(x) {
    const {data,el,field,input,div,button,select,join,when,title,line,check,table,cell,pager} = x;
    const notes = data.notes.filter(evidence);
    const derived = Metrics.compute(data.rows);
    const groups = x.groupRows().map(g=>g.rows.find(r=>derived.get(r).eligible)).filter(Boolean);
    const box = div('stack',
      line('Use a goal recorded by the care team. Never substitute a reference limit, midpoint or desired outcome. '+
        'Compare one documented period at a time. A difference does not explain why a value changed.'));
    if (!notes.length || !groups.length) {
      box.append(line('This comparison needs an exact measurement and a dated clinical note with its source or author. '+
        'If a care plan exists, check the original wording in Clinical Notes before continuing.', 'notice'));
      return box;
    }
    const blank = (label,items,onchange) => select(label,[['','Choose'],...items],'',onchange);
    const unit = input('text',{maxlength:48}), start = input('date'), end = input('date');
    const birth = input('date'), confirm = input('checkbox'), body = div('stack');
    const output = el('div',{class:'stack','aria-live':'polite'});
    const source = div('stack'), limits = div('grid two');
    const low = input('text',{inputmode:'decimal',maxlength:32}), high = input('text',{inputmode:'decimal',maxlength:32});
    function reset() {
      confirm.checked = false;
      output.replaceChildren();
    }
    function clearPlan() {
      reset();
      low.value=high.value=unit.value=start.value=end.value='';
    }
    const measurements = new Map(groups.map(r=>[Dimensions.key(r),
      join([r.test,r.unit,r.source,r.specimen,r._meta?.bodySite || 'Site unspecified',r.code,
        r._meta?.method,r._meta?.issuer,r._meta?.system])]));
    const series = blank('Measurement',Array.from(measurements),clearPlan);
    const note = blank('Source note',notes.map((n,i)=>[String(i),join([n.date,n.kind,n.source||n.author,n.text.slice(0,90)])]),()=>{
      clearPlan();
      const n=notes[note.value];
      source.replaceChildren();
      if (n) source.append(line(join([n.date,n.kind,n.source,n.author,n.status])),line(n.text,'pre'),
        button('Review source note',()=>x.noteDetail(n),'quiet small'));
    });
    const kind = blank('Target type',Array.from(targetKinds),()=>{
      reset();
      low.value=high.value='';
      limits.replaceChildren();
      if (kind.value && kind.value!=='max') limits.append(field(kind.value==='point'?'Exact value':'Lower value, included',low));
      if (kind.value==='range' || kind.value==='max') limits.append(field('Upper value, included',high));
    });
    for (const control of [low,high,unit,start,end,birth]) control.addEventListener('input',reset);
    confirm.addEventListener('change',()=>output.replaceChildren());
    function compare() {
      const n = notes[note.value];
      let result;
      try {
        result = target(data,{note:n,series:series.value,kind:kind.value,low:low.value.trim(),high:high.value.trim(),
          start:start.value,end:end.value,unit:unit.value.trim(),birth:birth.value,confirmed:confirm.checked},derived);
      } catch (e) {
        output.replaceChildren(line(e.message,'error'));
        return;
      }
      const {entries,excluded,days} = result;
      const label = kind.value==='range' ? low.value+' to '+high.value : kind.value==='point' ? low.value :
        targetKinds.get(kind.value)+' '+(kind.value==='min' ? low.value : high.value);
      output.replaceChildren(title('Documented target · '+measurements.get(series.value)+' · '+label+' '+result.unit,'h3'),
        line(join([n.date,n.source||n.author,start.value+' through '+end.value])),
        line(entries.length+' eligible readings across '+days+' recorded dates · '+excluded+' excluded in this period.'),
        line('Distance is the amount beyond the nearest applicable limit, or zero at the target or inside the range. '+
          'Readings on a date keep their record order. A shared date cannot establish which came first.'),body);
      function draw(page) {
        const headers=['Recorded date','Reading','Position','Distance ('+result.unit+')'];
        if (birth.value) headers.push('Age in completed years');
        body.replaceChildren(table('Documented target comparisons',headers,
          entries.slice(page*20,page*20+20).map(e=>el('tr',{},
            cell(button(when(e.row),()=>x.detail(e.row),'quiet small')),cell(x.valueOf(e.row)),
            cell(e.side),cell(String(e.distance)),e.age!==null && cell(String(e.age))))));
        const nav=pager(page,entries.length,20,draw);
        if (nav) body.append(nav);
      }
      if (entries.length) draw(0);
      else body.replaceChildren(line('No eligible readings in this period. Check the source and dates.'));
    }
    box.append(field('Measurement',series),field('Dated care-plan source',note),source,
      div('grid two',field('Target type',kind),field('Exact unit in the care plan',unit)),limits,
      div('grid two',field('First day, included',start),field('Last day, included',end)),
      ...(x.demo || x.data.ledger?.practice ? [] : [el('details',{},el('summary',{},'Optional age on each recorded date'),
        line('If helpful, enter the documented birth date to see completed years during this comparison only. It stays out of the saved record.'),
        field('Birth date (optional)',birth))]),
      check('I verified this target, unit, site, measurement method and full calendar days against the original care plan. The plan applies throughout the chosen period.',confirm),
      div('actions',button('Compare with documented target',compare,'primary')),output);
    return box;
  }

  function view(x) {
    const {el,div,button,field,check,title,select,input,line,join,when,detail} = x;
    const rows = x.data.rows;
    const source = r => r._meta || (x.data.ledger ? Ledger.meta(x.data,r) : {});
    const menu = select('Calculation', [['','Choose a calculation'], ...Array.from(modes,([k,[label]])=>[k,label]),
      ['target','Compare with a documented care target']], '', draw);
    const pane = div('stack');
    function draw() {
      pane.replaceChildren();
      const mode = menu.value;
      if (mode === 'target') { pane.append(targetView(x)); return; }
      if (!modes.has(mode)) return;
      const keys = modes.get(mode)[1], kidney = !!(keys.includes('cr') || keys.includes('cys'));
      const picks = {}, fields = [], absent = [];
      const output = el('div',{role:'status','aria-live':'polite','aria-atomic':'true',class:'stack'});
      const confirmed = input('checkbox'), stable = input('checkbox'), assays = input('checkbox');
      const age = input('number',{min:1,max:25,step:'any',inputmode:'decimal'});
      const sex = select('Equation sex parameter', [['','Choose'],['female','Female'],['male','Male']], '', reset);
      function reset() {
        confirmed.checked = stable.checked = assays.checked = false;
        output.replaceChildren();
      }
      for (const k of keys) {
        const [label, unit] = inputs[k];
        const options = rows.map((r,i)=>({r,i,m:source(r)})).filter(o=>eligible(k,o.r,o.m))
          .sort((a,b)=>when(b.r).localeCompare(when(a.r))).map(({r,i,m})=>[String(i),join([
            when(r), r.test, r.value+' '+r.unit, r.source, r.panel, r.code, m.method, /^unresolved-/.test(m.accession||'')?'Unverified panel ID':m.accession, m.collected && 'Collected '+m.collected, m.effective && 'Observed '+m.effective, m.bodySite, m.id,
            !Dimensions.knownLabel(r,m) && 'Test identity unverified'
          ])]);
        if (!options.length) absent.push(label+' ('+unit+')');
        picks[k] = select(label,[['','Choose a reported value'],...options],'',reset);
        fields.push(field(label+' ('+unit+')',picks[k]));
      }
      pane.append(line('Use exact positive serum results with a verified draw time and named source. Conflicting observation and specimen times are excluded. ' +
        (keys.includes('height') ? 'Use measured height in cm from that date. ' : '') +
        (keys.filter(k=>k!=='height').length > 1 ? 'Select one draw with matching accession or named panel. ' : '') +
        'Check each test against the original report. Only six known LOINC identifiers are checked for label conflicts. Other codes and labels alone cannot verify test identity.'));
      if (absent.length) {
        pane.append(line('No eligible entry for '+absent.join(', ')+'. Check the original report. Leave missing inputs blank.', 'notice'));
        return;
      }
      age.addEventListener('input',reset);
      for (const item of [confirmed,stable,assays]) item.addEventListener('change',()=>output.replaceChildren());
      pane.append(div('grid two',fields));
      if (kidney) pane.append(
        line('CKiD U25 uses age and sex at collection. This viewer accepts ages from 1.0 through 25.0 years, including fractions. For a historical review, use only the documented context at that date. ' +
          'Leave this blank during dialysis, acute kidney injury, changing kidney function or uncertain eligibility.', 'notice'),
        div('grid two',field('Age at collection in years, including fractions',age),field('Equation sex parameter',sex)),
        check('The care team confirmed stable mild-to-moderate chronic kidney disease and suitability of this equation at collection. No dialysis or acute kidney injury.',stable),
        line('Check the assay method separately from standardization. '+[keys.includes('cr') && 'NIDDK recommends enzymatic creatinine testing in children when possible.', keys.includes('cys') && 'NIDDK recommends a nephelometric method for cystatin C.'].filter(Boolean).join(' ')),
        check('I verified the selected assay standards on the source report ('+
          [keys.includes('cr') && 'IDMS-traceable creatinine',keys.includes('cys') && 'IFCC-standardized cystatin C'].filter(Boolean).join(' and ')+').',assays));
      pane.append(check('I checked the person, measurements, units and date against the originals. The serum readings come from one draw.',confirmed),
        div('actions',button('Calculate locally',()=>{
          let result;
          try {
            const ctx = {mode, age:age.valueAsNumber, sex:sex.value, stable:stable.checked,
              assays:assays.checked, confirmed:confirmed.checked};
            for (const k of keys) if (picks[k].value) ctx[k] = rows[Number(picks[k].value)];
            result = calculate(ctx,source);
          } catch (e) {
            output.replaceChildren(line(e.message,'error'));
            return;
          }
          output.replaceChildren(title((kidney ? 'Estimated kidney filtration (eGFR)' : result.label)+' ≈ '+
            (kidney ? Math.round(result.value) : +result.value.toPrecision(6))+' '+result.unit,'h3'),
            line(join([result.label,result.formula,result.version])),
            kidney ? line('Age '+result.age+' years · '+ result.sex + ' parameter. Estimates have uncertainty. Compare with the original report and ask the care team about differences.') :
              line('Calculated from one sample. Check any difference from the laboratory report with the care team.'),
            line('Check each input'),
            div('actions',result.rows.map(r=>button(join([when(r),r.test,r.value+' '+r.unit,r.source]),()=>detail(r)))));
        },'primary')),output);
    }
    return div('panel stack',title('Check a calculation'),
      (x.demo || x.data.ledger?.practice) && line('Use fictional values only. Keep personal details out of this example.', 'notice'),
      line('Work from original reports. Results here are temporary. They stay separate from reported values and do not determine a diagnosis, treatment or dose.'),
      field('Calculation',menu),pane);
  }
  return Object.freeze({calculate,target,view});
})();
