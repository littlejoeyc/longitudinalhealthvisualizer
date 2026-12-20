// SPDX-License-Identifier: 0BSD
const Journey = (() => {
  'use strict';
  const format = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'});
  const date = d => d?.length === 10 ? format.format(new Date(d + 'T00:00:00Z')) : d || 'Undated';
  const shift = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const series = r => r._gapKey || Dimensions.key(r);
  const reported = r => r.status !== 'missing' || !!r._meta?.qualitative;
  const flagged = r => Trends.flag(r) === 'flagged';
  const terms = text => text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const textMatch = (text, query) => query.every(term => text.includes(term));
  const oldest = (a,b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '');
  const testText = ({_visit, _lab, ...r}) => Catalog.search(r).toLowerCase();

  // Dates are never used to attach notes, measurements or reviews to a visit.
  function visits(x, p) {
    const {notes, rows} = x.data;
    const index = new Map(notes.map(n => [n.id, n]));
    const byId = new Map(p.visits.map(v => [v.id, {
      ...v, end:v.end || v.date, record:index.get(v.id), rows:[], notes:[], reviews:[],
      acute:['Emergency', 'Urgent', 'Admission'].includes(v.category || v.kind)
    }]));
    for (const r of rows) byId.get(r._visit)?.rows.push(r);
    for (const n of notes) if (!n.review) byId.get(n.visitId)?.notes.push(n);
    for (const [id,items] of Episodes.care(notes))
      byId.get(id)?.reviews.push(...items.filter(item => item.note.review));
    for (const v of byId.values()) {
      v.notes.sort(oldest);
      v.reviews.sort((a,b) => oldest(a.note,b.note));
      v.rows.sort((a,b) => Number(flagged(b)) - Number(flagged(a)) || oldest(a,b));
      v.labs = v.rows.filter(r => r._lab && reported(r)).length;
      v.other = v.rows.filter(r => !r._lab && reported(r)).length;
      v.flags = v.rows.filter(flagged).length;
      v.missing = v.rows.length - v.labs - v.other;
      v.label = v.record.topic && v.record.topic !== v.kind ? v.record.topic : v.record.specialty || v.kind;
      v.episodeId = x.data.ledger ? Ledger.encounter(x.data, v.record).episodeId : '';
      v.episode = v.episodeId && Ledger.episodeNote(x.data, v.episodeId);
      v.search = [v.kind, date(v.date), v.end, v.episode?.source, v.episode?.text, ...[v.record,...v.notes].flatMap(n =>
        [n.date, n.kind, n.text, n.specialty, n.author, n.source, n.topic, n.status]),
        ...v.rows.map(testText), ...v.reviews.map(({note}) => note.review.name)
      ].join(' ').toLowerCase();
    }
    return [...byId.values()].sort((a,b) => oldest(b,a));
  }

  function view(x,p) {
    const {el, div, button, line, title, input, select, field, count, join, tag} = x;
    const items = visits(x,p);
    if (!items.length) return div('panel', title('No visits recorded'));
    const stories = p.stories.filter(story => items.some(v => v.id === story.visitId));
    const base = {query:'', type:'', year:''};
    if (x.state.journey?.key !== p.key) x.state.journey = {
      ...base, key:p.key, id:stories[0]?.visitId || items[0].id, span:'', section:''
    };
    const s = x.state.journey;
    const choices = s.comparisons ||= new Map();
    const chooseTest = key => { s.test=key; choices.set(s.id,key); };
    const small = text => el('small', {class:'muted'}, text);
    const control = (cls, attrs, ...children) => el('button', {type:'button', class:cls, ...attrs}, children);
    const status = () => el('small', {class:'muted', role:'status', 'aria-atomic':'true'});
    const resetVisit = () => Object.assign(s, {section:'', test:'', resultFilter:'', resultDate:'', resultQuery:'', resultPage:0});
    if (s.resultPage == null) resetVisit();
    function focus(node) {
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'nearest'});
    }
    const countRows = v => join([v.labs && count(v.labs,'lab'), v.other && count(v.other,'other measure'),
      v.missing && (v.missing + ' missing'), v.flags && (v.flags + ' flagged')]);
    const types = [['','All visits'], ['acute','Acute care'], ['other','Planned & other'],
      ['flags','With flags'], ['reviews','With medication reviews'], ['labs','With labs'],
      ...[...new Set(items.map(v => v.kind))].sort().map(k => ['kind-' + k, k])];
    const years = [...new Set(items.map(v => v.date.slice(0,4)))];
    const search = input('search', {'aria-label':'Search visits, notes and tests', placeholder:'Search visits, notes or tests',
      maxlength:120, value:s.query, oninput:e => { s.query = e.target.value; refresh(); }});
    const type = select('Visit type or records', types, s.type, e => { s.type=e.target.value; refresh(); });
    const year = select('Year visit started', [['','All years'], ...years], s.year, e => { s.year=e.target.value; refresh(); });
    function clear() {
      Object.assign(s, base);
      search.value = type.value = year.value = '';
    }
    const list = div('jy-list');
    const total = status();
    const pager = div('row jy-pager');
    const side = el('aside', {id:'jy-visits', class:'panel stack jy-side', 'aria-label':'Browse visits'},
      div('row between', title('Find a visit'), button('Clear filters', () => {clear(); refresh(); search.focus();}, 'small quiet')),
      search, div('jy-filters', type, year), div('row between jy-pages', total, pager), list);
    const toggle = control('btn jy-toggle', {'aria-expanded':'false', 'aria-controls':side.id, onclick:() => {
      browse(toggle.getAttribute('aria-expanded') !== 'true');
    }}, 'Browse ' + count(items.length, 'visit'));
    function browse(open) {
      toggle.setAttribute('aria-expanded', String(open));
      side.classList.toggle('jy-open', open);
    }
    const detail = el('article', {id:'jy-detail', class:'panel stack jy-detail', 'aria-label':'Selected visit'});
    const shortcuts = div('jy-stories');
    const pageSize = 6;
    function choose(id, reset = false) {
      if (reset) clear();
      if (s.id !== id) resetVisit();
      s.id = id;
      browse(false);
      refresh();
      focus(detail.querySelector('h2'));
    }
    function refresh() {
      const q = terms(s.query);
      const matches = items.filter(v => v.date.startsWith(s.year) && textMatch(v.search, q) &&
        (!s.type || s.type === 'kind-' + v.kind || (s.type === 'acute' && v.acute) ||
          (s.type === 'other' && !v.acute) || (s.type === 'flags' && v.flags) ||
          (s.type === 'reviews' && v.reviews.length) || (s.type === 'labs' && v.labs)));
      const idx = Math.max(0, matches.findIndex(v => v.id === s.id));
      const selected = matches[idx];
      if (s.id !== selected?.id) { resetVisit(); s.id=selected?.id; }
      const start = Math.floor(idx / pageSize) * pageSize;
      const batch = matches.slice(start, start + pageSize);
      shortcuts.replaceChildren(...stories.map(story => control('jy-story', {
        'aria-pressed':String(s.id === story.visitId), 'aria-controls':detail.id, onclick:() => choose(story.visitId, true)
      }, small(date(story.date)), el('strong', {}, story.title))));
      total.textContent = matches.length ? (start+1) + '–' + (start + batch.length) + ' of ' + matches.length : 'No matches';
      function step(n, label) {
        const target = matches[start + n * pageSize];
        return control('btn small', {'aria-label':label + ' page of visits', disabled:!target, onclick:() => {
          s.id = target.id;
          resetVisit();
          refresh();
          focus(list.querySelector('button'));
        }}, label);
      }
      pager.replaceChildren(step(-1,'Previous'), step(1,'Next'));
      list.replaceChildren(...batch.map(v => control('jy-visit' + (v.acute ? ' jy-acute' : ''), {
        'aria-current':v.id === s.id ? 'true' : null, 'aria-controls':detail.id, onclick:() => choose(v.id)
      }, small(join([date(v.date), v.kind])), el('strong', {}, v.label),
        small(countRows(v) || count(v.notes.length + 1,'note')))));
      if (!selected) {
        detail.replaceChildren(title('No visits match'), line('Try a shorter search or clear the filters. Dates refer to the start of each visit.'),
          div('row', button('Show all visits', () => { clear(); refresh(); search.focus(); }, 'small')));
        return;
      }
      openVisit(selected, matches[idx + 1], matches[idx - 1]);
    }

    function openVisit(v, earlier, later) {
      const n = v.record;
      const sameDay = v.date === v.end;
      const prefix = v.kind + (sameDay ? '' : ' through ' + v.end) + ' · ';
      const story = stories.find(t => t.visitId === v.id);
      const heading = el('h2', {tabindex:'-1'}, v.label);
      function move(target, caption) {
        const label = target?.date === v.date ? 'Same day' : caption;
        return control('btn quiet small', {disabled:!target, onclick:() => choose(target.id),
          'aria-label':target && join([label, date(target.date), target.label])}, label);
      }
      const related = v.episodeId ? items.filter(other=>other.id!==v.id && other.episodeId===v.episodeId)
        .sort((a,b)=>oldest(a,b)) : [];
      const episode = (v.episode || related.length>0) && el('details', {class:'jy-episode'},
        el('summary',{},join(['Episode of care', count(related.length+1,'linked visit')])),
        div('stack', v.episode ? div('stack',line(v.episode.text,'pre'),
          div('row',button('Open episode note',()=>x.noteDetail(v.episode),'small','note')))
          : line('The visits share an episode identifier. No separate episode summary was supplied.'),
          !!related.length && line('Other visits the source links to this episode'),
          div('row',related.map(other=>button(join([date(other.date),other.label]),()=>choose(other.id,true),'small')))));
      const body = div('stack jy-records');
      const nav = el('nav', {class:'tabs jy-tabs', 'aria-label':'Visit records'});
      const parts = [
        ['care','Care & follow-up',() => care(v)],
        ['results','Results (' + v.rows.length + ')',() => results(v, key => { chooseTest(key); show('compare',true); })],
        ['compare','Compare dates',() => compare(v)]
      ];
      function show(key, refocus) {
        s.section = key;
        nav.replaceChildren(...parts.map(([k,label]) => control('', {'aria-pressed':String(k === key),
          onclick:() => show(k,true)}, label)));
        body.replaceChildren(parts.find(([k]) => k === key)[2]());
        if (refocus) focus(nav.querySelector('[aria-pressed="true"]'));
      }
      detail.replaceChildren(
        div('row between jy-meta', div('row', tag(v.kind, v.acute),
          el('strong',{}, date(v.date) + (sameDay ? '' : ' – ' + date(v.end)))),
          div('row jy-pager', move(earlier,'Earlier visit'), move(later,'Later visit'))),
        div('stack jy-lead', heading,
          story?.detail && line(story.detail, 'jy-guide'),
          line(n.text.startsWith(prefix) ? n.text.slice(prefix.length) : n.text, 'pre'),
          line(join([...new Set([n.specialty, n.source, countRows(v)])]))),
        div('row between', button('Open visit note', () => x.noteDetail(n), 'small', 'note'),
          x.check('Include visit note in summary', x.include(n, join([n.date, v.label])))),
        episode, nav, body);
      show(s.section || (v.notes.length || v.reviews.length ? 'care' : v.rows.length ? 'results' : 'compare'),false);
    }

    // Add notes in small batches. Each button opens its original note.
    function chunks(records, renderer, noun) {
      const box = div('jy-chunks');
      function append(start) {
        const batch = records.slice(start,start + 5).map(renderer);
        const next = start + batch.length;
        box.append(...batch);
        if (next < records.length) {
          const more = button('Show more ' + noun + ' (' + (records.length - next) + ' left)', () => {
            more.remove();
            append(next);
          }, 'small');
          box.append(more);
        }
        if (start) focus(batch[0]);
      }
      append(0);
      return box;
    }
    function care(v) {
      function review({note,source,issue,state}) {
        const r = note.review;
        return el('article', {class:'stack jy-review', tabindex:'-1'},
          div('row between', el('strong',{}, r.name), small(join([date(note.date), issue ? 'Needs review' : state]))),
          source && source.date !== note.date && small(join(['Review ' + date(note.date), 'Source ' + date(source.date)])),
          issue ? line(issue, 'notice') : el('dl',{}, [['Decision',r.decision], ['Monitoring',r.monitoring], ['Follow-up',r.followUp]]
            .filter(([,text]) => text).map(([label,text]) => div('',el('dt',{},label), el('dd',{},text)))),
          div('row', button('Open source note', () => x.noteDetail(source),'small'),
            button('All medications', () => x.go('meds'),'small quiet')));
      }
      function note(n) {
        return control('jy-note', {onclick:() => x.noteDetail(n)},
          el('strong',{}, join([date(n.date), n.kind, n.status])), el('span',{}, n.text),
          small(join([...new Set([n.topic, n.specialty, n.source])])));
      }
      return div('stack', v.reviews.length > 0 && div('stack jy-group',
        title('Medication decisions','h3'), chunks(v.reviews,review,'decisions')),
        v.notes.length ? div('stack jy-group', title('Linked notes (' + v.notes.length + ')','h3'), chunks(v.notes,note,'notes'))
          : line('No additional notes are linked to this visit.'),
        div('row', button('Browse clinical notes', () => x.go('notes'), 'small'),
          button('Prepare for visit', () => x.go('visit'), 'small quiet')));
    }

    function reading(r) {
      return el('span', {class:'jy-value'}, el('strong',{}, x.valueOf(r)),
        r.flag && tag(r.flag, flagged(r)), r.status === 'corrected' && tag('Corrected'));
    }
    function results(v,onCompare) {
      if (!v.rows.length) return div('stack',line('No results are linked to this visit. Compare dates to look for nearby measurements.'),
        div('row',button('Browse all results', () => x.go('results'),'small')));
      const dates = [...new Set(v.rows.map(r => r.date))].sort();
      const options = [['','Flags first'], ['old','Oldest first'], ['new','Latest first'],
        ['flags','Flagged only'], ['lab','Lab results'], ['other','Other measures'], ['missing','Missing'], ['corrected','Corrected']];
      const list = div('jy-rows');
      const info = status(), pager = div('row jy-pager');
      const size = 10;
      function draw(page) {
        const q = terms(s.resultQuery), key = s.resultFilter;
        const filtered = v.rows.filter(r => (!s.resultDate || r.date === s.resultDate) && textMatch(testText(r),q) &&
          (!key || ['old','new'].includes(key) || (key === 'flags' && flagged(r)) ||
           (key === 'lab' && r._lab && reported(r)) || (key === 'other' && !r._lab && reported(r)) || (!r._meta?.qualitative && r.status === key)));
        if (key === 'old') filtered.sort(oldest);
        if (key === 'new') filtered.sort((a,b) => oldest(b,a));
        s.resultPage = page;
        const start = page * size;
        const batch = filtered.slice(start,start + size);
        info.textContent = batch.length ? (start + 1) + '–' + (start + batch.length) + ' of ' + filtered.length : 'No matching results';
        function step(next,label) {
          return control('btn small', {'aria-label':label + ' page of results', disabled:next < 0 || next * size >= filtered.length,
            onclick:() => { draw(next); focus(list.querySelector('button')); }}, label);
        }
        pager.replaceChildren(step(page-1,'Previous'),step(page+1,'Next'));
        list.replaceChildren(...batch.map(r => div('jy-result', control('jy-open-row', {onclick:() => x.detail(r)},
          el('span', {class:'jy-result-name'}, el('strong',{},r.test), small(join([x.when(r), r.specimen, r._meta?.bodySite, r.source, r.panel, r._meta?.issuer]))),
          reading(r)), control('btn small quiet', {'aria-label':'Compare ' + join([r.test,x.when(r),r.unit,r.source,r.specimen,r._meta?.bodySite,r.code,r._meta?.method,r._meta?.issuer]),
            onclick:() => onCompare(series(r))}, 'Compare'))));
      }
      draw(s.resultPage);
      return div('stack jy-group',
        line('Open a result for the source and reference range. An absent flag does not establish that a result is normal.'),
        div('jy-result-tools',
          input('search', {placeholder:'Find a test or panel', 'aria-label':'Find a test or panel in this visit',
            maxlength:120, value:s.resultQuery, oninput:e => {s.resultQuery = e.target.value; draw(0);}}),
          select('Filter or sort results', options, s.resultFilter, e => {s.resultFilter=e.target.value; draw(0);}),
          dates.length > 1 && select('Collection date', [['','All dates'],...dates], s.resultDate, e => {s.resultDate=e.target.value; draw(0);})),
        div('row between',info,pager), list);
    }

    // This deliberately uses the same date-only window and series identity as
    // Trends. Keep every measurement, qualifier, missing record and correction.
    function compare(v) {
      const groups = x.groupRows();
      const grouped = new Map(groups.map(g => [g.key,g.rows]));
      if (!grouped.size) return line('No measurements to compare.');
      const linked = new Set(v.rows.map(series));
      const options = [...grouped].map(([key,rows]) => {
        const r = rows.find(row => row.unit) || rows[0];
        return [key,join([r.test,r.unit,r.source,r.specimen,r._meta?.bodySite,r.code,r._meta?.method,r._meta?.issuer,r._meta?.system])];
      })
        .sort(([a,aa],[b,bb]) => Number(linked.has(b)) - Number(linked.has(a)) || aa.localeCompare(bb));
      // Prefer an explicitly linked series. Without a link, pick a nearby
      // measurement for the calendar comparison only. Keep every source separate.
      const focusTests = p.focus || [];
      const example = x.data.ledger?.practice && Analysis.example(x.data, groups);
      const story = example?.stories?.[v.id];
      if (!grouped.has(s.test) && grouped.has(choices.get(v.id))) s.test = choices.get(v.id);
      if (!grouped.has(s.test) && story && linked.has(story.key)) s.test = story.key;
      if (!grouped.has(s.test)) {
        const day = Date.parse(v.date);
        const distance = r => Math.abs(Date.parse(r.date) - day) / 86400000;
        const nearest = v.rows.length ? v.rows : x.data.rows.filter(r => distance(r) <= Number(s.span || 90))
          .sort((a,b) => distance(a) - distance(b));
        const preferred = [v.record.topic,...focusTests].map(name => nearest.find(r => r.test === name)).find(Boolean);
        const closest = nearest[0] || x.data.rows.reduce((a,b) => distance(a) <= distance(b) ? a : b);
        s.test = series(preferred || closest);
      }
      const longitudinal = focusTests.includes(grouped.get(s.test)[0].test) ||
        (story?.key === s.test && !v.acute && story.rows.some(r => Math.abs(Date.parse(r.date) - Date.parse(v.date)) > 90 * 86400000));
      const initialDays = s.span || (longitudinal ? '730' : '90');
      const test = select('Compare a test', options, s.test, e => { chooseTest(e.target.value); draw(); });
      const span = select('Days on each side', ['7','30','90','180','365','730'].map(n => [n,n + ' days']), initialDays,
        e => {s.span=e.target.value; draw();});
      const periods = div('stack jy-group');
      function draw() {
        const days = Number(s.span || initialDays);
        const from = shift(v.date,-days), to = shift(v.end,days);
        const rows = grouped.get(s.test).filter(r => r.date >= from && r.date <= to).sort(oldest);
        function phase(name,group) {
          return div('jy-phase',div('row between',title(name,'h3'),el('span',{class:'total'},String(group.length))),
            group.length ? chunks(group, r => control('jy-reading', {onclick:() => x.detail(r)}, reading(r),
              small(x.when(r)), r._visit === v.id && el('small',{class:'jy-linked'},'Linked to visit')), 'records') : line('No record'));
        }
        function plot() {
          x.state.trendKeys = [s.test];
          x.state.trends = null;
          x.setDayRange([from,to]);
          x.go('trends');
        }
        function includeVisit() {
          const selected = x.state.episodes ||= {ids:new Set(),linked:false};
          selected.ids.add(v.id);
          selected.test = s.test;
          selected.days = days;
          x.rememberVisits?.();
          x.go('episodes');
        }
        const first = grouped.get(s.test).find(row => row.unit) || grouped.get(s.test)[0];
        const before = rows.filter(r => r.date < v.date).reverse();
        periods.replaceChildren(
          line(join([first.test,first.unit,first.source,first.specimen,first._meta?.bodySite,first.code,first._meta?.method,first._meta?.issuer]), 'muted jy-series'),
          div('row between',line(date(from) + ' – ' + date(to)), div('row',
            button('Add to Compare visits',includeVisit,'small'),button('Open in Trends',plot,'small','chart'))),
          div('jy-phases',phase(before.length > 1 ? 'Before · latest first' : 'Before',before),
            phase('Visit dates',rows.filter(r => r.date >= v.date && r.date <= v.end)),
            phase('Later dates',rows.filter(r => r.date > v.end))),
          line('Later dates can include a hospital stay or another visit. Use Compare visits to check a linked follow-up. Timing alone cannot show what caused a change.'));
      }
      draw();
      return div('stack jy-group',line(v.rows.length
        ? 'Compare the same test across calendar dates, including records from other visits.'
        : 'No results are linked to this visit. Compare measurements on nearby dates.'),
        div('jy-compare-tools',field('Test, unit and source',test), field('On each side',span)), periods);
    }

    refresh();
    return div('stack jy-root', title(p.question || 'Care timeline'), shortcuts, toggle, div('jy-layout',side,detail));
  }

  return Object.freeze({view});
})();
