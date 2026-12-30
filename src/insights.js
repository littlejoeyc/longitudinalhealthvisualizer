// SPDX-License-Identifier: 0BSD
// This layer derives information on demand. Never mix a computed value into a source row.
const Insights = (() => {
  'use strict';
  const cache=new WeakMap();
  // Resolve gaps against the entire record before partitioning. An ambiguous
  // missing unit must never become comparable because of a display filter.
  function seriesIndex(rows) {
    const gaps=Dimensions.gaps(rows,r=>r._meta||{}).links;
    const groups=new Map(), membership=new WeakMap();
    for (const row of rows) {
      const key=JSON.stringify([row.patient,gaps.get(row)||Dimensions.key(row,row._meta||{})]);
      if (!groups.has(key)) groups.set(key,[]);
      const group=groups.get(key);
      group.push(row);
      membership.set(row,group);
    }
    // Keep only the selected series' rolling windows while browsing.
    let active, derived;
    return Object.freeze({size:rows.length,get(row){
      const group=membership.get(row);
      if (!group) return;
      if (active!==group) {
        derived=Metrics.compute(group);
        active=group;
      }
      return derived.get(row);
    }});
  }
  function metrics(data) {
    if (!cache.has(data)) cache.set(data,data.rows.length>15000
      ? seriesIndex(data.rows) : Metrics.compute(data.rows));
    return cache.get(data);
  }
  const fmt = v => v == null || !Number.isFinite(v) ? '—' : String(+v.toPrecision(5));
  const signed = v => (v>0?'+':'') + fmt(v);
  const measured = (v,unit,change=false) => v==null ? '—' : [(change?signed:fmt)(v),unit].filter(Boolean).join(' ');
  const withheld = m => m.eligible && !!m.reason;
  function changeHint(m) {
    if (m.previous) return 'From the median on '+m.previous.date+' · '+m.previous.days+(m.previous.days===1?' day':' days');
    if (withheld(m)) return m.reason;
    if (m.reason==='Qualified or nonnumeric result' && /^[<>]/.test(m.row.value))
      return 'This result gives a limit. Change unavailable.';
    return m.reason ? m.reason+'. Change unavailable.' : 'No earlier eligible reading in this series.';
  }
  const descriptor = r => [r.test,r.unit,r.source,r.specimen,r._meta?.bodySite,r.code,r._meta?.method,r._meta?.issuer,r._meta?.system,
    r._meta?.unitCode && r._meta.unitCode!==r.unit && 'Unit code '+r._meta.unitCode].filter(Boolean).join(' · ');
  function stories(data,visits) {
    const linked=new Map(), focus=new Set(data.focus?.keys||[]);
    for (const r of data.rows) if (r._visit) {
      if (!linked.has(r._visit)) linked.set(r._visit,[]);
      linked.get(r._visit).push(r);
    }
    const ordered=visits.slice().sort((a,b)=>b.date.localeCompare(a.date));
    const selected=[], seen=new Set();
    function add(v,caption,explain) {
      if(!v || seen.has(v.id)) return;
      seen.add(v.id);
      selected.push({date:v.date,title:caption,detail:explain,visitId:v.id});
    }
    if (focus.size) add(ordered.find(v=>linked.get(v.id)?.some(r=>focus.has(Dimensions.key(r)))),
      'My selected tests','Most recent visit with a documented link to a test in My focus.');
    add(ordered[0],'Most recent visit','Latest start date among the visits in this record.');
    add(ordered.find(v=>!seen.has(v.id)&&['Admission','Emergency','Urgent'].includes(v.category||v.kind)),
      'Urgent or hospital care','A recorded visit of this type. Open its note to see what happened.');
    add(ordered.find(v=>!seen.has(v.id)&&linked.has(v.id)),'With results','The source or a reviewer linked results to this visit.');
    add(ordered.at(-1),'First visit on file','Earliest recorded visit. Other care may have happened earlier.');
    return selected.slice(0,3);
  }

  function grid(x,pairs) {
    return x.el('dl',{class:'changes-facts'},pairs.filter(([,v])=>v!==undefined && v!==null && v!=='')
      .map(([label,v])=>x.div('',x.el('dt',{},label),x.el('dd',{},String(v)))));
  }
  function range(x,m) {
    const ref=m.reference;
    if(ref.position==null) return x.line('Position needs an exact value and two distinct reference limits.');
    const pos=Math.min(100,Math.max(0,50+ref.position*25));
    return x.div('changes-range',x.line('Position in this report’s reference interval'),
      x.el('div',{class:'changes-rail','aria-hidden':true},x.el('span',{style:'left:'+pos+'%'})),
      x.div('changes-labels',x.line('−1  Lower limit'),x.line('0  Midpoint'),x.line('+1  Upper limit')),
      x.line('Position '+signed(ref.position)+' · '+ref.side+' the reported interval. The marker stops at the edge. The number is unbounded.'));
  }
  function windows(x,m) {
    if (withheld(m)) return x.line(m.reason);
    const unit=m.row.unit;
    return x.table('Earlier daily medians',['Window (calendar days)','Dates used','Readings excluded','Median','Slope per day','Percentile','Z','Robust Z'],
      Metrics.spans.map(n=>{
        const w=m.windows[n];
        return x.el('tr',{},x.cell(n),x.cell(w.n),x.cell(w.excluded),x.cell(measured(w.median,unit)),x.cell(measured(w.slope,unit,true)),
          x.cell(fmt(w.percentile)),x.cell(fmt(w.z)),x.cell(fmt(w.robustZ)));
      }));
  }
  function inputs(x,m) {
    const {el,button,cell,div,line,select,table}=x;
    const box=div('stack'), caption=el('p',{'aria-live':'polite',class:'muted'});
    const picker=select('Prior calendar days',Metrics.spans.map(String),'90',()=>draw());
    function draw() {
      const span=Number(picker.value), w=m.windows[span], records=Metrics.inputs(m,span);
      caption.textContent=x.count(w.n,'date')+' used'+(w.n?' · '+(w.first===w.last?w.first:w.first+' to '+w.last):'')+' · '+w.excluded+' excluded readings · before '+m.row.date;
      function page(i) {
        const items=records.slice(i*12,i*12+12).map(a=>{
          const r=a.row;
          return el('tr',{},cell(button(x.join([x.when(r),r._meta?.originalId||r._meta?.id]),()=>x.detail(r),'small quiet')),
            cell(x.valueOf(r)),cell(a.eligible?'Used':a.reason),cell(measured(a.daily.median,m.row.unit)));
        });
        box.replaceChildren(items.length ? table('Baseline source records',['Recorded date','Reading','Use','Daily median'],items)
          : line('No earlier readings in this window.'));
        const nav=x.pager(i,records.length,12,j=>{page(j);box.querySelector('.table-wrap')?.focus();});
        if(nav) box.append(nav);
      }
      page(0);
    }
    let ready=false;
    return el('details',{ontoggle:e=>{if(e.target.open&&!ready){ready=true;draw();}}},
      el('summary',{},'Check the readings behind a baseline'),div('stack',x.field('Prior calendar days',picker),
        line('Each date contributes one median. A repeated median in this table still counts once. Open a date to inspect the original result.'),
        caption,box));
  }
  function details(x,row,prior=false) {
    const {el,line,div,join,button,title}=x, meta=row._meta||{}, dim=Dimensions.describe(row,meta,prior?undefined:x.state.rules), conversion=prior?null:Dimensions.rescale(row,x.state.rules), c=Metrics.calendar(row);
    const m=prior?null:metrics(x.data).get(row);
    return div('stack',
      meta.id && line('From a local package. Use a revised package to correct this entry.'),
      row._uncertainGap && line('Reference units are absent. This entry cannot be assigned to a single measured series.','notice'),
      row._gapKey && line('Shown as a gap in the only matching series. No unit or result was assigned.'),
      meta.collected && meta.effective && meta.collected!==meta.effective &&
        line('The chart uses the observation date. Specimen collected '+meta.collected+'.'),
      m && div('stack',title('At this reading','h3'),m.reason && line(m.eligible?m.reason:m.reason+' · no exact comparison.'),
        m.eligible && range(x,m),
        grid(x,[['Previous measured date',m.previous?.date],['Median on that date',measured(m.previous?.value,row.unit)],['Change from that median',measured(m.previous?.delta,row.unit,true)],
          ['Elapsed days',m.previous?.days],['Change per day',measured(m.previous?.velocity,row.unit,true)],
          ['Percentage change',m.previous?.percent==null?'—':signed(m.previous.percent)+'%'],
          ['Distance outside limits',fmt(m.reference.distance)],['Interval midpoint',fmt(m.reference.midpoint)],
          ['Interval width',fmt(m.reference.width)]]),
        m.previousReading && button('Previous distinct reading · '+x.when(m.previousReading.row)+' · '+x.valueOf(m.previousReading.row),
          ()=>x.detail(m.previousReading.row),'quiet small'),
        m.previous && el('details',{},el('summary',{},'Previous measured date · '+m.previous.date),
          m.previous.rows.map(r=>button(join([x.when(r),x.valueOf(r),r.panel]),()=>x.detail(r),'quiet small'))),
        el('details',{},el('summary',{},'Daily summary and earlier baselines'),
          div('stack',grid(x,[['Exact readings',m.daily.n],['Excluded',m.daily.excluded],['Median',measured(m.daily.median,row.unit)],
            ['Mean',fmt(m.daily.mean)],['Minimum',fmt(m.daily.min)],['Maximum',fmt(m.daily.max)],['Sample SD',fmt(m.daily.sd)]]),
            windows(x,m),!(m.reason && m.eligible) && inputs(x,m),legend(x)))),
      el('details',{open:prior},el('summary',{},'Source and classification'),div('stack',
        grid(x,[['Specialty',dim.specialty],['Related specialties',dim.secondary.join(', ')],['Group',dim.group],
          ['Subgroup',dim.subgroup],['System',dim.system],['Search label',dim.label],['Grouping basis',dim.basis],
          ['Vocabulary',dim.vocabulary],['Code system',dim.codingSystem],['Unit code',meta.unitCode],['Local rule',dim.version],['Rule evidence',dim.evidence],
          ['Rescaled display only',conversion && (conversion.value+' '+conversion.unit)],
          ['Rescaled limits',conversion && x.interval(conversion)],
          ['Body site',meta.bodySite],['Interpretation code',meta.interpretation],['Specimen collected',meta.collected],['Observation effective',meta.effective],['Filler order',meta.fillerOrder],['Method',meta.method],['Issuer',meta.issuer],['Source ID',meta.originalId||meta.id],['Local ID',meta.originalId&&meta.id],['Revision',meta.revision],['Accession',meta.accession],
          ['Document',meta.document],['Location',meta.locator],['Issued',meta.issued],['Updated',meta.updated],['Source visit',meta.visitId],
          ['Recorded date',join([c.weekday,'Q'+c.quarter,c.year,'ISO '+c.weekYear+'-W'+String(c.week).padStart(2,'0')])],['Precision',c.precision],['UTC',c.utc]]),
        dim.review && line(dim.review))));
  }
  function legend(x) {
    return x.div('stack',x.line('Each prior date counts once, using the median of its comparable readings. The current date is excluded. Calculated values are rounded to five significant digits. A dash means the calculation is unavailable.'),
      x.el('details',{},x.el('summary',{},'How the numbers are calculated'),
        x.line('The previous measured date is the last earlier date with an eligible reading in this series. Change is this result minus that date’s median. Percentage change is 100 × change ÷ that median and is unavailable when the median is zero. Change per day divides the change by elapsed calendar days.'),
        x.line('A window of N days begins N calendar days before this result. Slope is the least-squares change per day across earlier daily medians. Percentile compares this reading with those medians. Ties count half. Z divides the difference from their mean by their sample standard deviation. Robust Z uses 0.67449 times the difference from their median divided by median absolute deviation. Zero spread leaves the corresponding score blank.'),
        x.line('Position is the difference from the interval midpoint divided by half its width. A reference interval is specific to the report. Its midpoint is not a personal target.'),
        x.line('Missing, qualified and qualitative entries stay visible. Comparisons require compatible series and exact measurements. This history uses the current corrections and can differ from what was known at the time. Calculation version '+Metrics.version+'.')));
  }
  function flat(r,m,visit={},rules) {
    const a=r._meta||{}, d=Dimensions.describe(r,a,rules), scaled=Dimensions.rescale(r,rules);
    const o={...r,result_kind:a.qualitative?'qualitative':r.status==='missing'?'missing':/^[<>]/.test(r.value)?'bound':'number',qualitative:a.qualitative,source_id:a.originalId||a.id,source_subject:a.subject || (a.id ? r.patient : undefined),local_id:a.id,issuer:a.issuer,
      mapping_version:d.version,mapping_evidence:d.evidence,rescaled_value:scaled?.value,rescaled_unit:scaled?.unit,
      rescaled_low:scaled?.low,rescaled_high:scaled?.high,document:a.document,locator:a.locator,
      revision:a.revision,issued:a.issued,accession:a.accession,method:a.method,code_system:d.codingSystem,
      unit_code:a.unitCode,vocabulary:d.vocabulary,normalized_label:d.label,classification_basis:d.basis,
      classification_review:d.review,specialty:d.specialty,secondary:d.secondary.join(' | '),clinical_group:d.group,
      subgroup:d.subgroup,organ_system:d.system,topics:d.topics.join(' | '),series:r._gapKey || Dimensions.key(r),
      linked_visit:r._visit,source_visit:a.visitId,lab:r._visit?r._lab:a.lab,encounter:visit.kind,visit_start:visit.start,visit_end:visit.end,
      episode:visit.episodeId,comparable:m.eligible,exclusion:m.reason,calculation_version:m.version};
    for(const [key,value] of Object.entries(m.calendar)) o['calendar_'+key]=value;
    for(const [key,value] of Object.entries(m.reference)) o['range_'+key]=value;
    for(const key of ['n','excluded','min','max','median','mean','sd']) o['day_'+key]=m.daily[key];
    for(const key of ['date','value','days','delta','percent','velocity']) {
      o['previous_day_'+key]=m.previous?.[key];
      o['previous_reading_'+key]=m.previousReading?.[key];
    }
    o.previous_day_ids=m.previous && JSON.stringify(m.previous.ids);
    o.previous_reading_id=m.previousReading?.id;
    o.previous_reading_hours=m.previousReading?.elapsedHours;
    for(const span of Metrics.spans) for(const key of ['n','excluded','min','max','median','mean','sd','slope','mad','first','last','z','robustZ','percentile'])
      o['prior_'+span+'d_'+key]=withheld(m)?null:m.windows[span][key];
    o.updated=a.updated;
    o.source_status=a.sourceStatus;
    o.original_source_visit=a.originalVisit || a.visitId;
    o.body_site=a.bodySite;
    o.interpretation_code=a.interpretation;
    o.specimen_collected=a.collected;
    o.observation_effective=a.effective;
    o.filler_order=a.fillerOrder;
    return o;
  }
  // Quote every field and neutralize spreadsheet formulas, including after leading whitespace.
  const formulaLike = s => typeof s==='string' && /^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(s) &&
    !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s);
  function quote(value) {
    let s=String(value??'');
    if(formulaLike(value)) s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }
  // Produce the wide analytical export one row at a time in input order.
  // Use a single all-series pass for export so interleaved series do not
  // cause repeated recomputation. Do not retain the export after download.
  function* materialize(data,rules) {
    const derived=data.rows.length>15000 ? Metrics.compute(data.rows) : metrics(data);
    const visits=new Map();
    for (const n of data.notes) if (['Visit','Episode'].includes(n.kind)) {
      const v=Ledger.encounter(data,n);
      visits.set(n.id,{kind:v.kind||n.encounterKind||n.kind,start:v.start||n.date,end:v.end||n.through,episodeId:v.episodeId});
    }
    for(const row of data.rows) yield flat(row,derived.get(row),visits.get(row._visit),rules);
  }
  function csv(data,rules) {
    const out=[], practice=Ledger.practice(data);
    let fields, bytes=0;
    const encoder=new TextEncoder();
    const add=s=>{
      bytes+=encoder.encode(s).length+2;
      if(bytes>64*1024*1024) throw Error('The complete export would exceed 64 MiB. No partial file was created.');
      out.push(s);
    };
    for(const obj of materialize(data,rules)) {
      if(Ledger.practiceAlias(obj.patient)!==practice) throw Error('Keep fictional practice and personal results separate.');
      if(Ledger.labeled(data)) obj.fictional_practice='Fictional practice';
      if(!fields) {fields=Object.keys(obj);add(fields.map(quote).join(','));}
      add(fields.map(k=>quote(obj[k])).join(','));
    }
    return out.join('\r\n')+'\r\n';
  }
  // Detect the wide table by its header alone, even if renamed. Never try to
  // reconstruct source identities or remove spreadsheet escapes from a CSV.
  function checkCsvHeader(text) {
    const header=new Set(text.slice(0,4096).split(/[\r\n]/,1)[0].split(',')
      .map(name=>name.trim().replace(/^"(\w+)"$/,'$1')));
    if(['patient','result_kind','source_id','calculation_version','prior_90d_median'].every(k=>header.has(k)))
      throw Error('This analysis CSV from Export all results cannot be imported. Nothing changed. Choose Open a saved dashboard for your .lhv. For basic results, use Changes → Export for re-import in the original record. If you only have this CSV, check the original reports or use the original package. Do not delete columns to force an import.');
  }

  // A package result can look exactly like a basic row. Consult the ledger
  // even before any of the display-only properties have been attached.
  const basicRows = data => data.rows.filter(r=>!Ledger.meta(data,r).id && !r._meta?.id);
  const noBasicRows='No basic results to export. Package results need their source IDs. Use Save to keep them, or EHR files for a verified update.';
  function resultsCsv(data) {
    if(Ledger.labeled(data) || data.rows.some(r=>Ledger.practiceAlias(r.patient) || r.patient==='Patient/Demo'))
      throw Error('Keep fictional examples separate. Use the matching practice package or demo.');
    const rows=basicRows(data);
    if(!rows.length) throw Error(noBasicRows);
    const fields=Intake.template.trim().split(','), out=[Intake.template], encoder=new TextEncoder();
    let bytes=encoder.encode(Intake.template).length;
    for(const [i,row] of rows.entries()) {
      const line=fields.map(name=>{
        // Prefixing an apostrophe here would silently change a value on import.
        if(formulaLike(row[name])) throw Error('Basic result '+(i+1)+' has formula-like text in '+name+'. No CSV was created. Save an encrypted file to preserve the original text.');
        return quote(row[name]);
      }).join(',')+'\r\n';
      bytes+=encoder.encode(line).length;
      if(bytes>256*1024*1024) throw Error('The results CSV would exceed the 256 MiB import limit. No partial file was created. Save an encrypted file instead.');
      out.push(line);
    }
    // Use the real reader and identity checks. Even identical repeated draws
    // must never collapse into a single result after a round trip.
    const text=out.join(''), restored=Intake.csv(text);
    if(restored.length!==rows.length || !Intake.stage(rows,restored).every((entry,i)=>
      entry.kind==='duplicate' && entry.index===i && fields.every(k=>entry.row[k]===rows[i][k])))
      throw Error('These results would change on import. No CSV was created. Save an encrypted file instead.');
    return text;
  }

  function exportResults(x) {
    const included=basicRows(x.data).length, excluded=x.data.rows.length-included;
    if(!included) return x.modal('Export for re-import',x.line(noBasicRows,'notice'));
    const confirm=x.input('checkbox',{required:true});
    x.modal('Export for re-import',x.form('Download results CSV',()=>{
      const text=resultsCsv(x.data);
      return ()=>{x.download('results-import-'+Vault.newId().slice(0,12)+'.csv',text,'text/csv;charset=utf-8');x.dismiss();};
    },x.line('This unencrypted CSV includes '+x.count(included,'current basic result')+' across all dates, including the alias, sources, codes and result comments. Keep the download in a private folder outside the project.','notice'),
    excluded>0 && x.line('Excluded '+x.count(excluded,'package result')+' to protect source IDs. Use EHR files for updates.','notice'),
    x.line('Includes manual, CSV and basic FHIR results only. Standalone notes, visit links, history, focus, mappings and calculations stay out. Use Save to keep the full record.'),
    x.line('Choose Import medical records or Add data. Open Other files and select the unedited CSV on its own. Avoid spreadsheets, which can change dates and IDs. Limit of 1,000,000 results and 256 MiB. Formula-like text stops the export.'),
    x.destinationWarning(),
    x.check('I want an unencrypted copy of these basic results.',confirm)));
  }
  function exportData(x) {
    const confirm=x.input('checkbox',{required:true});
    x.modal('Export all results for analysis?',x.form('Download unencrypted analysis CSV',()=>{
      const result=csv(x.data,x.state.rules);
      return ()=>{x.download((Ledger.labeled(x.data)?'fictional-practice-measurements-':'measurements-')+Vault.newId().slice(0,12)+'.csv',result,'text/csv;charset=utf-8');x.dismiss();};
    },x.line('This unencrypted file includes every current result, alias, original chart and source identifiers, result comments, mapping evidence, links and calculated columns across all dates. It leaves out note text, review entries and prior versions.','notice'),
    x.line('This analysis CSV cannot be imported. Use Save to save and reopen your work.'),
    !Ledger.labeled(x.data) && x.line('For basic results you can load through CSV, choose Export for re-import instead.'),
    x.line('Keep it outside the project in a private folder. Import as text in a spreadsheet.'),
    x.destinationWarning(),
    x.check('I want an unencrypted copy of all current results.',confirm)));
  }
  function view(x) {
    const {el,div,line,title,button,field,select,table,cell,join}=x;
    if(!x.data.rows.length) return div('panel empty',title('No results to compare'),line('Add a measurement first.'));
    const groups=x.groupRows(), ms=metrics(x.data), controls=div('stack'), body=div('stack');
    const s=x.state.changes ||= {};
    const all=groups.map(g=>[g.key,descriptor(g.rows.find(r=>r.unit)||g.rows[0])]);
    if(!groups.some(g=>g.key===s.key)) {
      const example=x.data.ledger?.practice && Analysis.example(x.data,groups);
      const selected=x.state.trendKeys||[];
      const defaultFocus=example && (!selected.length || (selected.length===example.focus.length &&
        example.focus.every(g=>selected.includes(g.key))));
      s.key=(defaultFocus && example.changes?.key) || selected.find(key=>groups.some(g=>g.key===key)) ||
        groups.find(g=>g.rows.some(r=>ms.get(r).previous))?.key || groups[0].key;
    }
    const pick=select('Measurement',all,s.key,e=>{s.key=e.target.value;draw();});
    const caption=el('div',{'aria-live':'polite'});
    const filter=x.input('search',{placeholder:'Name, method or specialty',maxlength:100});
    filter.addEventListener('input',()=>{
      const q=filter.value.trim().toLowerCase();
      const filtered=all.filter((a,i)=>!q||a[1].toLowerCase().includes(q)||groups[i].keywords.some(t=>t.includes(q)));
      pick.replaceChildren(...filtered.map(([value,t])=>el('option',{value,selected:value===s.key},t)));
      pick.disabled=!filtered.length;
      caption.textContent=filtered.length+' matching series';
      if(filtered.length) {s.key=pick.value;draw();}
      else body.replaceChildren(line('No measurements match this search.'));
    });
    const warnings=x.data.ledger?.warnings||[];
    const unplaced=x.data.rows.filter(r=>r._uncertainGap).length;
    const section=div('panel stack',div('panel-head',div('',line('All recorded dates','eyebrow'),title('How has this changed?')),
        !x.demo && div('actions',button('Export all results',()=>exportData(x),'small','download'),
          !Ledger.labeled(x.data) && button('Export for re-import',()=>exportResults(x),'small','download'))),
      line('Choose one measurement. Each reading is compared with the earlier history in this file, even if Trends shows a shorter period.'),
      div('grid two',field('Find a measurement',filter),field('Measurement',pick)),caption,
      (warnings.length>0||unplaced>0) && el('details',{},el('summary',{},'Source checks · '+(warnings.length+unplaced)),
        warnings.map(w=>line(w)),unplaced>0 && line(unplaced+' missing results have no unique series. Review them in Results.')));
    function stat(name,value,hint) {
      return div('changes-tile',line(name,'eyebrow'),el('strong',{},value),line(hint));
    }
    function draw(){
      const g=groups.find(item=>item.key===s.key), rows=g.rows.slice().reverse();
      const r=rows[0], m=ms.get(r), p=m.previous, w=m.windows[90], dim=Dimensions.describe(r,r._meta,x.state.rules);
      const onDate=rows.filter(a=>a.date===r.date).length, tied=onDate>1;
      const history=div('stack');
      const display=page=>{
        const list=table('Every reading',['Recorded date','Reading','Previous measured date','Median on that date','Change','Change %','Per day','Range position'],
          rows.slice(page*15,page*15+15).map(row=>{
            const a=ms.get(row), prior=a.previous;
            return el('tr',{},cell(button(x.when(row),()=>x.detail(row),'small quiet')),cell(x.valueOf(row)),
              cell(prior?.date||'—'),cell(measured(prior?.value,row.unit)),cell(measured(prior?.delta,row.unit,true)),cell(signed(prior?.percent)),cell(measured(prior?.velocity,row.unit,true)),cell(signed(a.reference.position)));
          }));
        history.replaceChildren(list);
        const nav=x.pager(page,rows.length,15,p=>{display(p);history.querySelector('.table-wrap')?.focus();});if(nav)history.append(nav);
      };
      display(0);
      body.replaceChildren(div('panel stack',div('panel-head',div('',line(join([dim.specialty,dim.group,dim.subgroup]),'eyebrow'),
        title(r.test)),div('row',button('Open trend',()=>{x.setDayRange(null);x.focusTest(g);},'small','chart'),
          button('See source and math',()=>x.detail(r),'small'))),
        line(descriptor(rows.find(t=>t.unit)||r)),
        tied && line(onDate+' results on '+r.date+'. The cards and baselines use the first row on page 1 below. Check each result.','notice'),
        div('grid three',stat(tied?'First row on page 1':'Latest entry',x.valueOf(r),x.when(r)),
          stat('Change',measured(p?.delta,r.unit,true),changeHint(m)),
          !withheld(m) && stat('Prior 90 days',measured(w.median,r.unit),x.count(w.n,'date')+' used · median'+(w.n?' · '+(w.first===w.last?w.first:w.first+' to '+w.last):''))),
        m.eligible && range(x,m)),
        div('panel stack',title('Earlier baselines'),windows(x,m),legend(x)),
        div('panel stack',title('Every reading'),line('Choose a date for the source, calculations and previous readings.'),history));
    }
    draw();
    controls.append(section);
    if(!x.demo) controls.append(LocalMap.view(x));
    controls.append(body);
    return controls;
  }
  return Object.freeze({metrics,flat,csv,resultsCsv,checkCsvHeader,view,stories,details});
})();
