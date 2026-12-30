// SPDX-License-Identifier: 0BSD
// The approved page is the exact same, inert document as the local preview.
// Suggestions never join the family's saved selection.
const Brief = (() => {
  'use strict';
  const maxRows = 6, maxNotes = 3;
  const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  const esc = value => String(value).replace(/[&<>"']/g, c => entities[c]);
  const join = parts => parts.filter(Boolean).join(' · ');
  const count = (n, name) => n + ' ' + name + (n === 1 ? '' : 's');
  const byDate = (a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
  const day = r => Date.parse(r.date + 'T00:00:00Z') / 86400000;
  const exact = (r,meta) => !meta.qualitative && r.status !== 'missing' && !!r.value && !/^[<>]/.test(r.value) && !Dimensions.conflict(r,meta);
  const tooLarge = 'This selection needs more space. Choose fewer entries or use Print brief for the detailed copy.';

  // Only suggest a single series. A saved question alone must not pull in
  // unrelated tests. A saved date window takes precedence over temporary dates.
  function suggest(data, keys = [], range = null) {
    const f = data.focus;
    const question = f?.question?.trim() ? f.question : '';
    const pinned = f?.keys?.length;
    const wanted = pinned ? f.keys : question ? [] : keys;
    const dates = f?.start ? [f.start, f.end] : pinned ? null : range;
    const options = new Map(wanted.map(key => [key, []]));
    for (const r of data.rows) {
      if (dates && (r.date < dates[0] || r.date > dates[1])) continue;
      const meta=Ledger.meta(data,r);
      const identity=Dimensions.coding(r,meta);
      if(meta.categoryCode==='social-history'||identity.molecular||identity.domain==='Social screening')continue;
      options.get(r._gapKey || Ledger.series(data,r))?.push(r);
    }
    const choices = [];
    for (const rows of options.values()) {
      if (!rows.length) continue;
      const r = rows.find(row => row.unit) || rows[0];
      choices.push({label:join([r.test,r.unit,Ledger.displaySource(r),r.specimen,r.code,Ledger.meta(data,r).method,Ledger.meta(data,r).bodySite]),
        total:rows.length, rows:rows.sort(byDate).slice(-maxRows)});
    }
    return {choices, question, dates, from:pinned || question ? 'My focus' : 'Trends'};
  }

  // Determine whether a selected result has superseded evidence without
  // exporting earlier values, counts, identifiers or original dates.
  function replacements(data) {
    const repairs = new Map((data.repairs || []).map(item => [item.index,item.key]));
    const keys = new Set(), ids = new Set();
    data.history.forEach((r,i) => {
      const id = Ledger.meta(data,r).id;
      if (id) ids.add(id);
      else keys.add(repairs.get(i) || Ledger.key(data,r));
    });
    return r => {
      const id = Ledger.meta(data,r).id;
      return id ? ids.has(id) : keys.has(Ledger.key(data,r));
    };
  }

  // Use isolated points, preserving the printed collection day. No line
  // crosses a gap, a same-day draw or an unselected observation.
  function trend(data,rows) {
    const groups = new Map();
    rows.forEach((r,i) => {
      if (!exact(r,Ledger.meta(data,r))) return;
      const key = Ledger.series(data,r);
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push({r,n:i+1});
    });
    const points = [...groups.values()].filter(p => p[0].r.date !== p.at(-1).r.date)
      .sort((a,b) => b.length - a.length)[0];
    if (!points || !Dimensions.compatible(points.map(p => p.r)))
      return '<p class="info">A trend needs comparable, exact numeric results on two or more dates. See the table for the selected evidence.</p>';
    const first = points[0].r, last = points.at(-1).r;
    const values = points.map(p => +p.r.value);
    const lo = values.reduce((a,b)=>Math.min(a,b)), hi = values.reduce((a,b)=>Math.max(a,b));
    const labels = [...new Set([hi,lo])].map(v => points[values.indexOf(v)].r.value);
    const left = Math.max(54, Math.max(...labels.map(s => s.length))*9 + 16);
    const x = r => (left + (628-left)*(day(r)-day(first))/(day(last)-day(first))).toFixed(2);
    const y = v => hi === lo ? 48 : (12 + 70*(hi-v)/(hi-lo)).toFixed(2);
    const gap = points.reduce((m,{r},i)=>i ? Math.max(m,day(r)-day(points[i-1].r)) : m,0);
    const name = join([first.test,first.unit,Ledger.displaySource(first)]);
    const caption = 'Table rows ' + points.map(p=>p.n).join(', ') + ' · Longest interval between plotted dates ' + count(gap,'day');
    return `<figure><h2>${esc(name)}</h2>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 116" role="img" aria-labelledby="chart-title chart-desc">
<title id="chart-title">${esc(name)} by recorded date</title>
<desc id="chart-desc">${caption}. See the table for exact readings. Dots on the same date may overlap.</desc>
${labels.map(v => `<line x1="${left}" x2="628" y1="${y(v)}" y2="${y(v)}" stroke="#97aaa8"/>
<text x="${left-12}" y="${+y(v)+4}" text-anchor="end">${esc(v)}</text>`).join('')}
<text x="${left}" y="108">${esc(first.date)}</text><text x="628" y="108" text-anchor="end">${esc(last.date)}</text>
${points.map(({r,n}) => `<circle cx="${x(r)}" cy="${y(+r.value)}" r="5" fill="#006c61" stroke="white" stroke-width="1.2"><title>Row ${n} · ${esc(join([r.date,r.time,r.value+' '+r.unit]))}</title></circle>`).join('')}
</svg><figcaption>${caption}. Dots may overlap. Gaps are left open.</figcaption></figure>`;
  }

  const style = `
@page { margin:12mm }
body { margin:0; padding:0; background:white }
main { font:13px/1.3 Arial,sans-serif; font-variant-numeric:tabular-nums; text-align:left; color:#142f31; background:white;
  box-sizing:border-box; width:177mm; margin:0 auto; padding:12px; overflow-wrap:anywhere; border-top:5px solid #006c61 }
h1,h2,p,figure { margin:0 }
header { display:flex; align-items:baseline; justify-content:space-between; gap:12px }
h1 { font: bold 25px Georgia,serif; letter-spacing:-.5px }
h2 { margin-bottom:4px; font-size:15px; color:#075a51 }
p,section,figure,footer { margin-top:10px }
strong { color:#743714 }
.intro,figcaption,footer,.info { font-size:12px; color:#394f53 }
.intro { margin-top:4px }
section { padding-left:12px; border-left:3px solid #006c61 }
article { white-space:pre-wrap; tab-size:2 }
article+article { margin-top:6px }
svg { display:block; width:100%; height:auto; font:13px Arial,sans-serif; fill:#304c4a }
figcaption { margin-top:3px }
table { width:100%; table-layout:fixed; border-collapse:collapse; margin-top:10px; font-size:12.5px }
td,th { text-align:left; vertical-align:top; border-bottom:1px solid #bdcdcb; padding:5px 3px }
thead th { color:#075a51; border-bottom:2px solid #006c61 }
th:first-child { width:4% }
th:nth-child(2) { width:19% }
th:nth-child(3) { width:27% }
th:nth-child(4) { width:19% }
th:nth-child(5) { width:12% }
small { display:block; font-size:12px; font-weight:400; color:#394f53 }
footer { padding-top:7px; border-top:1px solid #90aaa7 }
@media screen { body { padding:16px 0 } }
@media print { tr,section,figure { break-inside:avoid } }`;

  function result(r, i, revised, meta) {
    const small = t => t ? '<small>'+esc(t)+'</small>' : '';
    const qual = Ledger.qualitative(r);
    const reading = qual || r.value || meta.absent || 'Missing';
    const status = qual ? 'Qualitative' : r.status;
    const issue = Dimensions.coding(r,meta).issue;
    const detail = join([r.specimen,r.code,r.panel,meta.method,meta.bodySite,meta.collected && meta.collected!==meta.effective && ("Specimen collected "+meta.collected)]);
    const ref = r.low && r.high ? r.low+' – '+r.high : r.low ? 'Lower limit '+r.low : r.high ? 'Upper limit '+r.high : '—';
    return `<tr><th scope="row">${i+1}</th><td>${esc(r.date)}${small(r.time)}</td>
<td><b>${esc(r.test)}</b>${small(detail)}</td>
<td><b>${esc(reading)} ${esc(r.unit)}</b>${small(r.flag && 'Flag '+r.flag)}${small(issue)}${small(meta.unitCode && meta.unitCode!==r.unit && 'Unit label and code differ. Check original report.')}${small(issue && meta.interpretation && 'Source interpretation: '+meta.interpretation)}</td>
<td>${esc(ref)}</td><td>${esc(Ledger.displaySource(r))}${small(status)}${revised ? '<strong>Revised entry</strong>' : ''}</td></tr>`;
  }

  function report(data, selected, entries, demo, suggestion = null) {
    if (selected.length > maxRows || entries.length > maxNotes) throw Error(tooLarge);
    if ((!selected.length && !entries.length && !suggestion?.question) ||
        selected.some(r => !data.rows.includes(r)) || entries.some(n => n.review ||
          !(data.notes.includes(n) || (n.key && n.kind==='Question' && !n.date))))
      throw Error('Check the current visit selection.');
    Ledger.printSelection(selected);
    const rows = selected.slice().sort(byDate);
    rows.forEach(r => Intake.row(r));
    const notes = entries.map(({date,kind,text}) => Vault.note({date,kind,text}));
    const questions = notes.filter(n => n.kind === 'Question');
    const other = notes.filter(n => n.kind !== 'Question');
    const section = (heading,items) => `<section><h2>${heading}</h2>${items.map(n =>
      `<article>${n.kind === 'Question' && !n.date ? '' : '<b>'+esc(join([n.kind,n.date || 'Undated']))+'</b> · '}${esc(n.text)}</article>`).join('')}</section>`;
    const revised = replacements(data);
    const patient = data.patient || data.rows[0]?.patient;
    const fiction = demo || patient === 'Patient/Demo' ? 'Fictional demo' :
      Ledger.labeled(data) || Ledger.practiceAlias(patient) ? 'Fictional practice' : '';
    const choice = suggestion?.choices?.find(c=>c.rows.length===selected.length && c.rows.every((r,i)=>r===selected[i]));
    const scope = !rows.length ? 'Questions and notes only' : join([
      (suggestion ? 'Latest matching results from '+suggestion.from : 'Selected results'),
      choice && 'Latest '+rows.length+' of '+choice.total+' · '+(suggestion.dates ? suggestion.dates.join(' – ') : 'All dates'),
      count(rows.length,'result'), rows[0].date === rows.at(-1).date ? rows[0].date : rows[0].date + ' – ' + rows.at(-1).date]);
    const question = questions.length ? section('Questions for the specialist',questions) :
      section(suggestion?.question ? 'Question from My focus' : 'Suggested question',
        [{kind:'Question', text:suggestion?.question || 'What should we review together, and what information is still missing?'}]);
    return `<!doctype html>
<html lang="en" translate="no"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<title>${fiction ? fiction + ' · ' : ''}Specialist visit brief</title><style>${style}</style></head><body><main>
<header><h1>Specialist visit brief</h1><b>Private · Unencrypted</b></header>
${fiction ? '<strong>'+fiction+' · Invented example. Do not use for patient care.</strong>' : ''}
<p class="intro">${esc(scope)}</p>
${question}
${rows.length ? trend(data,rows) + `<table aria-label="Current results"><thead><tr>${['#','Recorded date','Test and details','Result and unit','Reference','Source and status'].map(t=>'<th scope="col">'+t+'</th>').join('')}</tr></thead>
<tbody>${rows.map((r,i)=>result(r,i,revised(r),Ledger.meta(data,r))).join('')}</tbody></table>
<p class="info">When several series qualify on two or more dates, the chart shows one with the most eligible readings. Missing, qualified and qualitative results stay in the table. Limits and flags come from the source. Revised entries omit earlier versions.</p>` : ''}
${other.length ? section('Selected notes',other) : ''}
<footer>${fiction ? fiction + ' · ' : ''}Partial record. ${notes.length ? 'Note dates may be approximate. ' : ''}Check gaps and corrections against original reports. Timing alone cannot establish cause. The alias, result comments and revision history are omitted.</footer>
</main></body></html>`;
  }

  function view(x, rows, notes) {
    const {data,demo,div,button,el,line,title,select,field,modal,dismiss,download,notify} = x;
    if (rows.length > maxRows || notes.length > maxNotes)
      return line('A one-page brief fits up to six results and three short notes or questions. '+tooLarge);
    const suggestion = rows.length || notes.length ? null : suggest(data,x.state.trendKeys,x.dayRange);
    const choices = suggestion?.choices || [];
    if (suggestion && !choices.length && !suggestion.question) return null;
    const picker = choices.length > 1 && select('Suggested series',choices.map((c,i) => [String(i),(i+1)+' · '+c.label]),'0');
    function preview() {
      const choice = choices[picker ? Number(picker.value) : 0];
      const current = choice?.rows || rows;
      let html;
      try {
        html = report(data,current,notes,demo,suggestion);
      } catch {
        notify('Check this selection against the current record before printing.');
        return;
      }
      // The viewer disallows frames. Isolate the same inert markup and type
      // sizes in a shadow tree, and measure at printable width before approval.
      const preview = el('div', {role:'region', 'aria-label':'One-page print preview', tabindex:'0',
        style:'overflow:auto;max-width:100%;background:white;border:1px solid var(--line)'});
      const doc = new DOMParser().parseFromString(html,'text/html');
      const sheet = document.importNode(doc.querySelector('main'),true);
      preview.attachShadow({mode:'open'}).append(document.importNode(doc.querySelector('style'),true),sheet);
      const prefix = demo ? 'fictional-demo-' : Ledger.labeled(data) ? 'fictional-practice-' : '';
      const filename = prefix+'visit-brief-'+Vault.newId().slice(0,12)+'.html';
      const actions = div('actions',button('Back',dismiss,'quiet'));
      const scope = join([count(current.length,'result'),count(notes.length,'selected note'),
        suggestion?.question && 'My focus question',
        choice && 'Latest '+current.length+' of '+choice.total+' for one series',
        choice && (suggestion.dates ? suggestion.dates.join(' – ') : 'All dates')]);
      modal('Review one-page brief',div('stack',line(scope),
        line('This HTML download is unencrypted. Check the entire preview, including names in source labels and selected text. Download only if you approve everything shown.','notice'),
        line('On a narrow screen, swipe across the page to review every column.','muted'),
        preview,actions),true);
      // A4 and US Letter, portrait at actual size, with room for rounding.
      if (sheet.offsetHeight > 920 || sheet.scrollWidth > sheet.clientWidth) {
        actions.prepend(line(suggestion ? 'This suggestion is too long for one page. Choose fewer results or a shorter question manually.' : tooLarge,'notice'));
        return;
      }
      actions.before(line('Open '+filename+' to print. Check the page count, turn off print headers and footers to hide local paths, and check PDF properties for identifying details.'));
      actions.append(x.approvedDownload('Download one-page brief',()=>{
        download(filename,html,'text/html;charset=utf-8');
        dismiss();
        notify('Open '+filename+' to check the brief before sharing.');
      }));
    }
    return div('panel stack',title('One-page specialist brief','h3'),
      line(suggestion ? join(['Suggestion from '+suggestion.from,
        choices.length && 'Up to six recent results from one series',
        choices.length === 1 && choices[0].label,suggestion.question && 'Your saved question'])+
        '. Review before downloading. Your selections stay unchanged.' :
        'Use these selections only. The chart shows one series with comparable numbers on two or more dates. Add a question or review a suggested one.'),
      picker && field('Suggested series',picker),
      div('row',button('Review one-page brief',preview,'primary','eye')));
  }

  return Object.freeze({suggest,report,view});
})();
