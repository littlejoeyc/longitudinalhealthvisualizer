/* SPDX-License-Identifier: 0BSD */
const Client = (() => {
  const byId = id => document.getElementById(id);
  const welcome = byId('welcome');
  const dashboard = byId('dashboard');
  const header = byId('record-actions');
  const dialog = byId('dialog');
  const toast = byId('toast');
  const svgNS = 'http://www.w3.org/2000/svg';
  const demoAlias = 'Patient/Demo';
  const blank = () => ({ rows: [], notes: [], history: [] });
  const drafts = new Map();
  let state = {}, dayRange = null;
  const noteKinds = ['Question', 'Missing report', 'Family observation', 'Medication', 'Visit', 'Episode', 'Clinical note', 'Evidence', 'Order', 'Report', 'Treatment', 'Symptom', 'Other'];
  let data = blank(), active = false, demo = false, dirty = false, view = 'trends';
  let picked = new Set(), busy = false, timer;
  let generation = 0;

  // User-supplied strings enter the DOM only as text, values or inert attributes.
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat(Infinity)) {
      if (child != null && child !== false) node.append(child);
    }
    return node;
  }
  function icon(name) {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(svgNS, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  }
  const div = (cls, ...nodes) => el('div', { class: cls }, ...nodes);
  const line = (content, cls = 'muted') => el('p', { class: cls }, content);
  const title = (content, level = 'h2') => el(level, {}, content);
  const tag = (text, warn = false) => el('span', { class: 'tag' + (warn ? ' warn' : '') }, text);
  const button = (label, onclick, cls = '', glyph = '') =>
    el('button', { type: 'button', class: 'btn ' + cls, onclick }, glyph && icon(glyph), label);
  function iconButton(label, onclick, glyph) {
    const b = button('', onclick, 'quiet icon-only', glyph);
    b.setAttribute('aria-label', label);
    b.title = label;
    return b;
  }
  const input = (type, options = {}) => el('input', { type, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', ...options });
  function select(label, items, current, onchange) {
    return el('select', { 'aria-label': label, onchange }, items.map(item => {
      const [value, text] = Array.isArray(item) ? item : [item, item];
      return el('option', { value, selected: value === current }, text);
    }));
  }
  const field = (label, control) => el('label', { class: 'field' }, el('span', {}, label), control);
  const check = (label, control) => el('label', { class: 'check' }, control, el('span', {}, label));
  const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
  const join = values => values.filter(Boolean).join(' · ');
  const alias = () => data.patient || data.rows[0]?.patient || '';
  function checkAlias(patient, practice = Ledger.practice(data)) {
    if (!practice && Ledger.practiceAlias(patient))
      throw Error('This alias is reserved for a fictional practice package. Use a different alias for personal records.');
    if (patient === demoAlias) throw Error('Patient/Demo is reserved for the supplied examples. Use a different alias.');
    if (alias() && patient !== alias()) throw Error('The patient alias must match the open record. Use a separate file for each child.');
    return patient;
  }
  const when = row => [row.date, row.time].filter(Boolean).join(' ');
  const valueOf = row => row._meta?.qualitative || (row.status === 'missing' ? 'Missing' : row.value + ' ' + row.unit);
  const sourced = n => !!data.ledger && Ledger.imported(data,n);
  const sourceInfo = r => data.ledger ? Ledger.meta(data,r) : {};
  const protectedMessage = 'This is source evidence. Import a revised package or add a separate note.';
  function interval(row) {
    if (row.low && row.high) return row.low + ' – ' + row.high;
    return row.low ? 'Low ' + row.low : row.high ? 'High ' + row.high : '—';
  }
  function notify(text) {
    clearTimeout(timer);
    toast.textContent = text;
    toast.hidden = !text;
    if (text) timer = setTimeout(() => notify(''), 5200);
  }
  // Safari can leave focus on the page container when a button is clicked.
  // Remember that button across all steps of a single modal workflow.
  let trigger = null, returnFocus = null;
  window.addEventListener('click', event => {
    if (dialog.open) return;
    const target = event.target.closest?.('button,[data-point],[role="button"]');
    trigger = target;
    setTimeout(() => { if (trigger === target) trigger = null; }, 0);
  }, true);
  function dismiss() {
    if (busy) return;
    generation++;
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    const target = returnFocus;
    returnFocus = trigger = null;
    if (target?.isConnected && !target.disabled) target.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  function modal(heading, body, wide = false) {
    generation++;
    notify('');
    if (!dialog.open) returnFocus = trigger || document.activeElement;
    dialog.className = wide ? 'wide' : '';
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    const h = el('h2', { id: 'dialog-title', tabindex: '-1' }, heading);
    dialog.replaceChildren(div('dialog-body stack',
      div('dialog-head row between', h, iconButton('Close', dismiss, 'close')),
      !demo && Ledger.practice(data) && line('Fictional practice · Use invented details only. Keep personal data out of this record.', 'notice'),
      body));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    h.focus({ preventScroll: true });
  }
  // Disable the form while reading a file or running Web Crypto. A page exit
  // invalidates any outstanding callback, including a restored back/forward page.
  function form(caption, run, ...nodes) {
    const error = el('p', { class: 'error', role: 'alert', hidden: true, tabindex: '-1' });
    const submit = el('button', { type: 'submit', class: 'btn primary' }, caption);
    const f = el('form', { class: 'stack', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' },
      nodes, error, div('actions', button('Cancel', dismiss, 'quiet'), submit));
    f.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const token = generation;
      const current = () => token === generation && f.isConnected;
      error.hidden = true;
      const controls = [...dialog.querySelectorAll('button, input, textarea, select')].filter(x => !x.disabled);
      for (const c of controls) c.disabled = true;
      submit.textContent = 'Working…';
      busy = true;
      let done;
      try {
        done = await run(current);
      } catch (e) {
        if (current()) {
          error.textContent = e.message || 'Could not finish this action. Check the details and try again.';
          error.hidden = false;
          error.focus();
        }
      } finally {
        if (current()) {
          busy = false;
          for (const c of controls) c.disabled = false;
          submit.textContent = caption;
        }
      }
      if (current() && done) {
        try { done(); } catch (e) {
          if (current()) {
            error.textContent = e.message || 'Review these entries and try again.';
            error.hidden = false;
            error.focus();
          } else notify('That change did not finish. Review the open record.');
        }
      }
    });
    return f;
  }
  function download(filename, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = el('a', { href: url, download: filename, rel: 'noopener' });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function readFile(control, maxMB) {
    const file = control.files[0];
    if (!file || !file.size) throw Error('Choose a nonempty file.');
    if (file.size > maxMB * 1024 * 1024) throw Error('Choose a file up to ' + maxMB + ' MiB.');
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      throw Error('Cannot read this file. Choose a local UTF-8 file and try again.');
    }
  }
  function reset() {
    busy = false;
    dismiss();
    notify('');
    data = blank();
    state = {};
    dayRange = null;
    drafts.clear();
    picked.clear();
    demo = active = dirty = false;
    view = 'trends';
    header.hidden = dashboard.hidden = true;
    header.replaceChildren();
    dashboard.replaceChildren();
    welcome.hidden = false;
  }
  function lock() {
    function exit() {
      reset();
      document.querySelector('[data-action="open"]').focus();
      notify('Record closed. Reopen a saved .lhv file to continue.');
    }
    if (demo) {
      const key=state.practice?.key;
      reset();
      const trigger=key ? Array.from(document.querySelectorAll('[data-case]')).find(b=>b.dataset.case===key)
        : document.querySelector('[data-action="demo"]');
      trigger?.focus();
      return;
    }
    modal('Lock and close?', div('stack',
      line(dirty ? 'Unsaved changes will be lost.' : 'Check that your latest .lhv file is saved before closing.', 'notice'),
      line('Lock clears the open record and visit selections from this page. To return, open a saved .lhv file with its passphrase.'),
      div('actions', button('Cancel', dismiss, 'quiet'), button('Save first', saveFile, '', 'save'),
        button('Lock and close', exit, 'danger', 'lock'))));
  }
  window.addEventListener('beforeunload', event => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  window.addEventListener('pagehide', reset);

  function start(record, isDemo, practice=null) {
    reset();
    // Add random link targets only after authenticating the original version.
    data = { ...record, patient: record.patient || record.rows[0]?.patient, notes: record.notes.map(n => ({
      ...n, id: n.id || Vault.newId(), revision: n.revision || Vault.newId()
    })) };
    demo = isDemo;
    active = true;
    applyLinks();
    if (data.focus) restoreFocus();
    if (!data.rows.length) view = 'notes';
    if (practice) {
      state.practice=practice;
      view='journey';
    }
    render();
  }
  function passphrase(creating) {
    return input('password', { required: true, minlength: 12, maxlength: 1024,
      autocomplete: creating ? 'new-password' : 'off', autocapitalize: 'off', spellcheck: 'false' });
  }
  function openFile() {
    if (active) return;
    // Some system pickers disable unregistered extensions. Vault.open checks
    // the full envelope and authenticates the contents before use.
    const file = input('file', { required: true });
    const pass = passphrase(false);
    modal('Open encrypted file', form('Unlock', async current => {
      try {
        const text = await readFile(file, 32);
        if (!current()) return;
        const record = await Vault.open(text, pass.value);
        checkAlias(record.patient || record.rows[0]?.patient, Ledger.practice(record));
        return () => start(record, false);
      } finally {
        pass.value = '';
      }
    }, line('Select your saved .lhv file, not a source report. The picker shows all file types. Files open only in this tab.'),
    field('Encrypted record (.lhv)', file), field('Passphrase', pass)));
  }
  function saveFile() {
    if (!active || demo) return;
    const pass = passphrase(true), repeat = passphrase(true);
    modal('Save encrypted file', form('Download .lhv', async () => {
      try {
        if (pass.value !== repeat.value) throw Error('Passphrases do not match.');
        const sealed = await Vault.seal({ ...data, patient: alias() }, pass.value);
        return () => {
          // Some browsers append a counter after the extension on collisions.
          // Use a new opaque name for each download, including retries.
          const filename = line('');
          const retry = () => {
            const bytes = crypto.getRandomValues(new Uint8Array(6));
            const suffix = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
            const name = (Ledger.practice(data) ? 'fictional-practice-record-' : 'record-') + suffix + '.lhv';
            filename.textContent = 'Look for ' + name + ' in your downloads.';
            download(name, sealed, 'application/octet-stream');
          };
          const confirmSave = () => {
            dirty = false;
            dismiss();
            renderHeader();
            notify('Save confirmed. Save again after any changes.');
          };
          modal('Check your download', div('stack',
            filename,
            line('Choose File saved only after you see this file. Keep it in a private folder and store the passphrase separately.'),
            line('To reopen, choose Lock, then Open encrypted file and enter this passphrase. Keep your previous copy until you verify the new one.'),
            div('actions', button('Retry download', retry, '', 'download'), button('File saved', confirmSave, 'primary', 'check'))));
          retry();
        };
      } finally {
        pass.value = repeat.value = '';
      }
    }, line('Save a fresh copy after each change. The file includes all results, notes and correction history. Visit selections are temporary.'),
    field('New passphrase · at least 12 characters', pass), field('Repeat passphrase', repeat),
    line('Use a long, unique passphrase. A lost passphrase cannot be recovered.', 'notice')));
  }

  function validateSize(next) {
    if (next.notes.length > 1000) throw Error('A record can contain up to 1,000 notes.');
    if (next.history.length > 10000) throw Error('This change exceeds the 10,000 prior result limit.');
    if (new TextEncoder().encode(JSON.stringify(next)).length > 24 * 1024 * 1024 - 1024)
      throw Error('This would exceed the encrypted file limit. Use a smaller batch.');
  }
  function visitKey(r) {
    if (data.ledger) return Ledger.key(data,r);
    return JSON.stringify([r.patient,r.date,r.time,r.source,r.test,r.code,r.specimen,r.panel]);
  }
  const isEncounter = n => ['Visit','Episode'].includes(n.kind) && Intake.calendar(n.date);
  function applyLinks() {
    const links = new Map((data.links || []).map(l=>[l.key,l]));
    for (const row of data.rows) {
      const link = links.get(visitKey(row));
      // Derived, non-enumerable fields keep the original observation unchanged.
      Object.defineProperties(row, {
        _meta: {configurable:true, value:sourceInfo(row)},
        _visit: {configurable:true, value:link?.visitId || ''},
        _lab: {configurable:true, value:link?.lab || false}
      });
    }
    for (const row of data.history)
      Object.defineProperty(row,'_meta',{configurable:true, value:sourceInfo(row)});
    const gaps = Dimensions.gaps(data.rows);
    for (const row of data.rows) Object.defineProperties(row,{
      _gapKey: {configurable:true,value:gaps.links.get(row)},
      _uncertainGap: {configurable:true,value:gaps.ambiguous.has(row) || gaps.unmatched.has(row)}
    });
    state.journey = null;
  }
  function retainLinks(next) {
    const valid = new Set(next.notes.filter(isEncounter).map(n=>n.id));
    const rows = new Set(next.rows.map(r => next.ledger ? Ledger.key(next,r) : visitKey(r)));
    if (next.links) next.links = next.links.filter(l=>valid.has(l.visitId) && rows.has(l.key));
    return next;
  }
  function visitLink(row){
    if (demo) return;
    const visits = data.notes.filter(isEncounter);
    const menu = select('Confirmed visit', [['','No link'], ...visits.map(v=>[v.id,
      join([v.date,v.encounterKind||v.kind,v.topic,v.source,v.text.slice(0,70)])])], row._visit || '');
    const lab = input('checkbox',{checked:row._lab});
    const panel = input('checkbox');
    const same = data.rows.filter(r=>!r._meta?.visitId &&
      r._meta?.issuer===row._meta?.issuer &&
      (!row._meta?.id || (row._meta.accession && r._meta?.accession===row._meta.accession)) &&
      row.panel && row.time && r.date===row.date && r.time===row.time &&
      r.panel===row.panel && r.source===row.source && r.specimen===row.specimen);
    modal('Link to a visit', form('Apply link',()=>{
      const chosen = panel.checked ? same : [row];
      const keys = new Set(chosen.map(visitKey));
      const links = (data.links||[]).filter(l=>!keys.has(l.key));
      if (menu.value) for (const key of keys) links.push({key,visitId:menu.value,lab:lab.checked});
      const next={...data,links};
      validateSize(next);
      Vault.record(next);
      return ()=>commit(next,'journey', menu.value?'Visit link saved in this tab. Save an encrypted copy.':'Visit link removed.');
    }, summaryOf(row), field('Confirmed visit',menu), check('This is a laboratory result',lab),
    same.length>1 && check('Apply to all '+same.length+' matching panel entries at this time, replacing any existing links',panel),
    same.length>1 && el('details',{},el('summary',{},'Check the matching panel'),line(same.map(r=>r.test).join(', '))),
    line('Use only documented links. A shared date does not establish a visit. Choose No link to remove the association.')));
  }
  function timeline() {
    const visits = data.notes.filter(isEncounter).map(n=>({id:n.id,date:n.date,end:n.through||n.date,kind:(data.ledger && Ledger.encounter(data,n).kind)||n.encounterKind||n.kind, category:n.encounterKind}));
    if (!visits.length) return div('panel stack',title('Add a visit to start your timeline'),
      line('In Clinical Notes, choose Visit or Episode and enter its exact date. Keep approximate dates as notes.'),
      !demo && button('Add an entry',()=>addData('note'),'primary'));
    return div('stack',line('Use a result’s detail window to link it to a documented visit. The comparison view also shows nearby dates.'),
      Journey.view(context(),{key:'session',question:data.focus?.question || 'Care timeline',visits,stories:state.practice?.stories || Insights.stories(data,visits),
      focus:groupRows().filter(g=>state.trendKeys?.includes(g.key)).map(g=>g.test)}));
  }
  function commit(next, target, message, selected) {
    if (demo) return;
    if (state.rules && next.rows!==data.rows) {
      delete state.rules;
      message += ' Recheck local mappings for this update.';
    }
    // A confirmed, current comparison must be rechecked when clinical inputs
    // change. A retained historical entry remains dated to its earlier source.
    const evidence = n => !n.review && !['Question', 'Missing report'].includes(n.kind);
    const changed = selected || next.notes.some(n => evidence(n) && !data.notes.includes(n))
      || data.notes.some(n => evidence(n) && !next.notes.includes(n));
    if (changed) {
      let invalidated = 0;
      next.notes = next.notes.map(n => {
        if (!n.review?.reviewedRevision || n.review.state === 'historical') return n;
        invalidated++;
        return {...n, review:{...n.review, reviewedRevision:''}};
      });
      if (invalidated) message += ' Recheck the current medication entries against the updated record.';
    }
    dismiss();
    data = retainLinks(next);
    applyLinks();
    dirty = active = true;
    for (const item of picked) {
      if (!data.rows.includes(item) && !data.notes.includes(item)) picked.delete(item);
    }
    if (drafts.size) {
      drafts.clear();
      message += ' Review visit questions again after this change.';
    }
    if (selected) {
      state.trendKeys = [seriesKey(selected)];
      state.trends = null;
      state.results = null;
      dayRange = null;
    }
    if (target === 'notes') state.notebook = null;
    view = target;
    render();
    notify(message);
  }
  function nextNote(item, previous, patient) {
    if (demo || (previous && !data.notes.includes(previous))) throw Error('Reopen the note first.');
    if (previous && sourced(previous)) throw Error(protectedMessage);
    const note = Vault.note(item.review ? item : { ...item, id: previous?.id || Vault.newId(), revision: Vault.newId() });
    if (previous && previous.id !== note.id) throw Error('The record link changed.');
    const notes = previous ? data.notes.map(n => n === previous ? note : n) : [...data.notes, note];
    const next = retainLinks({ ...data, notes, patient: checkAlias(Intake.patient(patient)) });
    validateSize(next);
    Vault.record(next);
    return next;
  }
  function saveNote(item, previous = null, target = 'notes') {
    const next = nextNote(item, previous, alias());
    commit(next, target, previous ? 'Entry updated. Check your visit selections.' : 'Entry added.');
  }
  function noteForm(previous) {
    const recordAlias = input('text', { maxlength: 80, required: true, value: alias(), readonly: !!alias(),
      placeholder: 'Use the same alias for each import' });
    const types = [...new Set([...noteKinds, previous?.kind].filter(Boolean))];
    const kind = select('Note type', types, previous?.kind || types[0]);
    const date = input('text', { maxlength: 80, placeholder: 'YYYY-MM-DD, approximate or unknown', value: previous?.date });
    const text = el('textarea', { required: true, rows: 5, maxlength: 4000, placeholder: 'What happened or what would you like to ask?' },
      previous?.text || '');
    const visits = data.notes.filter(n => n !== previous && ['Visit','Episode'].includes(n.kind));
    const targets = [['', 'No link'], ...visits.map(n => [n.id, join([n.date, n.kind, n.text.slice(0,100)])])];
    if (previous?.visitId && !visits.some(n => n.id === previous.visitId))
      targets.push([previous.visitId, 'Linked visit unavailable']);
    const encounterKind = select('Encounter type', [['','Unspecified'],'Clinic','Therapy','Urgent','Emergency',
      'Admission','Surgery','Follow-up','Telehealth','Planned admission','Other'], previous?.encounterKind || '');
    const through = input('date',{value:previous?.through});
    const options = div('grid two', field('Encounter type',encounterKind), field('End date if known',through));
    const showOptions=()=>{options.hidden=!['Visit','Episode'].includes(kind.value);};
    kind.addEventListener('change',showOptions);showOptions();
    const visit = select('Linked visit or episode', targets, previous?.visitId || '');
    const metadata = [['source','Source or page',200], ['author','Author',160], ['specialty','Specialty',120],
      ['status','Document status',80], ['topic','Topic',160]].map(([key, label, maxlength]) =>
      [key, label, input('text', { maxlength, value: previous?.[key] })]);
    return form(previous ? 'Update note' : 'Add note', () => {
      const item = { date: date.value.trim(), kind: kind.value, text: text.value.trim() };
      if (!item.text) throw Error('Enter a note or question.');
      for (const [key,,control] of metadata) if (control.value.trim()) item[key] = control.value.trim();
      if (visit.value) item.visitId = visit.value;
      if (!options.hidden && (encounterKind.value || through.value)) {
        if (!Intake.calendar(item.date) || (through.value && through.value < item.date))
          throw Error('Use an exact visit date and an end date on or after that day. Otherwise leave encounter details blank.');
        if (encounterKind.value) item.encounterKind = encounterKind.value;
        if (through.value) item.through = through.value;
      }
      const next = nextNote(item, previous, recordAlias.value);
      return () => commit(next, 'notes', previous ? 'Note updated. Check linked entries and visit selections.' : 'Note added.');
    }, field('Record alias *', recordAlias),
    !alias() && line('Use the same alias as your future imports. FHIR files use a subject reference such as Patient/local-id.'),
    div('grid two', field('Type', kind), field('When (optional)', date)), options, field('Note', text),
    line('Only exact calendar dates appear on the timeline. Keep uncertain dates in your own words.'),
    el('details', {open: !!previous}, el('summary', {}, 'Source details and visit link'),
      div('grid two', metadata.map(([,label,c]) => field(label, c)), field('Linked visit or episode', visit)),
      line('Link a visit only if the record confirms the connection. A shared date alone is insufficient.')),
    previous && isEncounter(previous) && line('Changing a visit to an undated or different note type removes linked results from that visit.'),
    previous && line('An edit replaces this note. Check any medication review that uses it.'));
  }
  function editNote(n) {
    if (demo) return;
    if (sourced(n)) return notify(protectedMessage);
    if (n.review) Care.edit(context(), n);
    else modal('Edit note', noteForm(n), true);
  }
  function noteDetail(n) {
    if (n.review) { dismiss(); go('meds'); return; }
    const visit = n.visitId && data.notes.find(v => v.id === n.visitId && ['Visit','Episode'].includes(v.kind));
    modal(n.kind, div('stack', line(join([n.date || 'Date unclear', n.status, n.topic])),
      line(n.text,'pre'), line(join([n.source, n.author, n.specialty]) || 'No source details recorded.'),
      data.ledger?.origins && sourced(n) && line(join([Ledger.origin(data,n.id)?.issuer, Ledger.origin(data,n.id)?.originalId])),
      n.visitId && (visit ? button('Open linked ' + visit.kind.toLowerCase(), () => noteDetail(visit)) : line('Linked visit unavailable.')),
      check('Include the note text in my visit summary', include(n, n.kind)),
      sourced(n) && line(protectedMessage),
      div('actions', !demo && !sourced(n) && button('Edit note', () => editNote(n), '', 'edit'),
        !demo && !sourced(n) && button('Delete', () => removeNote(n), 'quiet'), button('Done', dismiss, 'primary'))));
  }
  function removeNote(item) {
    if (sourced(item)) return notify(protectedMessage);
    if (demo) return;
    modal('Delete this note?', div('stack', line(item.text, 'pre'),
      line('This removes the note from the open record. Previous downloads are unchanged.'),
      div('actions', button('Cancel', dismiss, 'quiet'), button('Delete note', () => {
        const notes = data.notes.filter(n => n !== item);
        if (notes.length || data.rows.length || data.focus) commit({ ...data, notes }, item.review ? 'meds' : 'notes', 'Entry deleted. Check any linked reviews.');
        else reset();
      }, 'danger', 'trash'))));
  }
  function manualForm(previous, back) {
    const controls = {};
    const textField = (key, name, max, options = {}, fixed = false) => {
      const control = input('text', { maxlength: max, value: previous?.[key] || '', ...options,
        readonly: (fixed && previous != null) || (key === 'patient' && !!alias()) });
      controls[key] = control;
      return field(name, control);
    };
    const tests = [...new Set([...Catalog.examples, ...data.rows.map(row => row.test)])];
    const required = { required: true };
    controls.status = select('Result status', [['final', 'Final'], ['corrected', 'Corrected'], ['missing', 'Missing']],
      previous ? (previous.status === 'missing' ? 'missing' : 'corrected') : 'final', toggleMissing);
    controls.note = el('textarea', { maxlength: 2000, rows: 2 }, previous?.note || '');
    function toggleMissing() {
      const missing = controls.status.value === 'missing';
      controls.value.disabled = missing;
      controls.unit.required = controls.value.required = !missing;
    }
    const f = form('Review result', () => {
      const raw = {};
      for (const [key, control] of Object.entries(controls)) {
        raw[key] = key === 'value' && controls.status.value === 'missing' ? '' : control.value;
      }
      const row = Intake.row(raw);
      checkAlias(row.patient);
      const stage = data.ledger ? Ledger.stage(data,[row]) : Intake.stage(data.rows, [row]);
      if (previous && stage[0].index !== data.rows.indexOf(previous))
        throw Error('The patient, collection details and source must stay the same for a correction.');
      return () => review(stage, back);
    }, line(previous ? 'Check the replacement against the original report. Collection details stay fixed.'
        : 'Copy one reported result exactly. Use a note for an estimate or a value you remember.'),
    div('grid two',
      textField('patient', 'Record alias *', 80, { ...required, value: alias(), placeholder: 'One alias per child' }, true),
      textField('source', 'Source or lab *', 160, required, true)),
    div('grid two', textField('date', 'Collection date *', 10, { ...required, type: 'date' }, true),
      textField('time', 'Time (24-hour clock)', 24, { placeholder: 'HH:MM' }, true)),
    div('grid two', textField('test', 'Test name *', 160, { ...required, list: 'test-names' }, true),
      field('Result status *', controls.status)),
    el('datalist', { id: 'test-names' }, tests.map(value => el('option', { value }))),
    div('grid three', textField('value', 'Result *', 32, { placeholder: 'Include < or > if shown' }),
      textField('unit', 'Unit *', 48), textField('flag', 'Reported flag', 80)),
    div('grid two', textField('low', 'Reference low', 32), textField('high', 'Reference high', 32)),
    el('details', { open: !!previous }, el('summary', {}, 'Specimen, panel, code and report note'),
      div('stack', div('grid three', textField('specimen', 'Specimen', 160, {}, true),
        textField('panel', 'Panel', 160, {}, true), textField('code', 'Code', 160, {}, true)),
      field('Report note (private)', controls.note))),
    line('Use the same alias and source spelling each time. Include the time to distinguish separate draws. Missing results need no value or unit.'));
    toggleMissing();
    return f;
  }
  function editResult(row) {
    if (demo) return;
    const show = () => modal('Correct result', draft, true);
    const draft = manualForm(row, show);
    show();
  }
  function importForm(fhir, back) {
    const file = input('file', { accept: fhir ? '.json,application/json' : '.csv,text/csv', required: true });
    return form('Review file', async current => {
      if (Ledger.practice(data)) throw Error('Use a matching fictional package for updates to this practice record.');
      const text = await readFile(file, 4);
      if (!current()) return;
      const rows = fhir ? Intake.fhir(text) : Intake.csv(text);
      if (!rows.length) throw Error('No results found in this file.');
      if (rows[0].patient === demoAlias && active)
        throw Error('Patient/Demo is reserved. Save and lock this record before previewing the supplied examples.');
      if (rows[0].patient === demoAlias) {
        const examples = fhir ? [Catalog.sampleObservation()] : Catalog.demo().rows;
        const matches = examples.length === rows.length && Intake.stage(examples, rows)
          .every((entry, i) => entry.kind === 'duplicate' && entry.index === i);
        if (!matches) throw Error('The reserved alias Patient/Demo can only be used with the supplied examples.');
        return () => modal('Fictional example file', div('stack',
          line('Patient/Demo is reserved for examples. Preview ' + count(examples.length, 'result') + ' in a separate, read-only demo.'),
          div('actions', button('Cancel', dismiss, 'quiet'),
            button('Preview demo', () => start({ ...blank(), rows: examples }, true), 'primary', 'eye'))));
      }
      checkAlias(rows[0].patient);
      const stage = data.ledger ? Ledger.stage(data,rows) : Intake.stage(data.rows, rows);
      return () => review(stage, back, fhir);
    }, title(fhir ? 'FHIR JSON' : 'CSV results', 'h3'),
    fhir ? line('Choose one Observation or a collection Bundle of Observations for one Patient/local-id. Use final or corrected quantities. Component panels and unsupported fields may require manual entry.')
         : div('stack', line('Use the template headers. Include patient, date (YYYY-MM-DD), test, value and source. Numeric results need a unit. For a missing result, leave value blank and use status missing.'),
           div('row', button('Download CSV template', () => download('results-template.csv', Intake.template, 'text/csv;charset=utf-8'), 'small', 'download'))),
    fhir && line('Different providers may use the same patient ID for different children. Check the source and child before importing.', 'notice'),
    alias() && line('The ' + (fhir ? 'subject reference' : 'patient column') + ' must match ' + alias() + '.', 'notice'),
    field(fhir ? 'FHIR file (.json)' : 'Results file (.csv)', file),
    line('One child per record. UTF-8 files up to 4 MiB. A record can hold up to 5,000 current results. Review entries before adding them.'));
  }
  function addData(initial = 'manual') {
    if (demo) return;
    const drafts = new Map();
    function show(mode) {
      const back = () => show(mode);
      if (!drafts.has(mode)) drafts.set(mode, mode === 'manual' ? manualForm(null, back)
        : mode === 'package' ? PackageReview.inputForm({...context(),readFile,pager,checkAlias,validateSize,
          accept: next => {
            if (next === data) {dismiss(); notify('The current record is unchanged.'); return;}
            const lost = (data.focus?.keys.length||0) - (next.focus?.keys.length||0);
            state = {}; dayRange = null;
            commit(next,next.rows.length ? 'changes' : 'notes',
              'Package applied. Save an encrypted copy.' + (lost ? ' Recheck your saved tests.' : ''));
            if (data.focus) restoreFocus();
          }})
        : mode === 'note' ? noteForm() : importForm(mode === 'fhir', back));
      const tabs = div('tabs', [['manual', 'Manual'], ['csv', 'CSV'], ['fhir', 'FHIR'], ['package', 'Package'], ['note', 'Note']]
        .filter(([id]) => !Ledger.practice(data) || !['csv','fhir'].includes(id)).map(([id, name]) =>
        el('button', { type: 'button', 'aria-current': String(mode === id), 'aria-pressed': String(mode === id),
          onclick: () => show(id) }, name)));
      modal(active ? 'Add data' : 'Start a record', div('stack', tabs,
        !active && line(globalThis.crypto?.subtle && globalThis.crypto.getRandomValues
          ? 'Keep each child in a separate file. This tab has no autosave. Download an encrypted copy before leaving.'
          : 'This browser cannot save encrypted files here. Open the app in a browser with Web Crypto before entering private records.', 'notice'),
        drafts.get(mode)), true);
    }
    show(initial);
  }

  function summaryOf(row) {
    return div('stack', title(row.test, 'h3'), line(join([when(row), row.source, row.specimen, row.panel, row.code])),
      div('row', el('strong', {}, valueOf(row)), tag(row._meta?.qualitative?'Qualitative':row.status), row.flag && tag(row.flag, true)),
      line('Reference interval · ' + interval(row) + (row.unit ? ' ' + row.unit : '')),
      row.note && line(row.note, 'pre'));
  }
  function pager(page, total, size, draw) {
    if (total <= size) return null;
    const prev = button('Previous', () => draw(page - 1), 'small', 'back');
    const next = button('Next', () => draw(page + 1), 'small', 'arrow');
    prev.disabled = page === 0;
    next.disabled = (page + 1) * size >= total;
    return div('row between', prev, line('Page ' + (page + 1) + ' of ' + Math.ceil(total / size)), next);
  }
  function review(entries, back, fhir = false) {
    const conflicts = entries.filter(e => e.kind === 'conflict');
    const fresh = entries.filter(e => e.kind === 'new');
    const duplicates = entries.filter(e => e.kind === 'duplicate');
    const ordered = [...conflicts, ...fresh, ...duplicates];
    const pickedActions = new Map();
    const pageSize = 10;
    const listing = div('stack');
    const confirm = input('checkbox', { required: true });
    const changes = !!(fresh.length + conflicts.length);
    function draw(page) {
      const cards = ordered.slice(page * pageSize, (page + 1) * pageSize).map(e => {
        const row = e.row;
        if (e.kind === 'conflict') {
          const action = select('Decision for ' + row.test + ' ' + when(row),
            [['', 'Choose how to resolve'], ['keep', 'Keep existing result'], ['replace', 'Replace and retain prior result']],
            pickedActions.get(e) || '', event => pickedActions.set(e, event.target.value));
          return div('panel stack', tag('Needs review', true),
            div('grid two', div('stack', line('Existing', 'eyebrow'), summaryOf(data.rows[e.index])),
              div('stack', line('Incoming', 'eyebrow'), summaryOf(row))),
            field('Same test and collection details', action));
        }
        return el('details', { class: 'list-item', open: ordered.length === 1 },
          el('summary', {}, join([e.kind === 'duplicate' ? 'Duplicate · skip' : 'New', when(row), row.test, valueOf(row)])),
          summaryOf(row));
      });
      listing.replaceChildren(...cards);
      const nav = pager(page, ordered.length, pageSize, changePage);
      if (nav) listing.append(nav);
    }
    function changePage(page) {
      draw(page);
      listing.scrollIntoView({ block: 'start' });
    }
    draw(0);
    const preface = div('stack', div('row between', line('Record · ' + ordered[0].row.patient, 'eyebrow'),
      button('Back to entry', back, 'small quiet', 'back')),
      line(fresh.length + ' new · ' + conflicts.length + ' to resolve · ' + duplicates.length + ' duplicates skipped'),
      fhir && line('The same ID can refer to different children at different providers. Confirm the original source and child for every entry.', 'notice'),
      conflicts.length > 0 && line('For separate draws, go back and specify the correct collection times. A replacement moves the earlier result to History and clears its visit link and summary selection. Review that link again.', 'notice'),
      listing);
    const content = changes ? form('Apply reviewed results', () => {
      const unresolved = conflicts.findIndex(e => !pickedActions.get(e));
      if (unresolved !== -1) {
        draw(Math.floor(unresolved / pageSize));
        throw Error('Choose an action for every conflicting result on the review pages.');
      }
      const rows = [...data.rows], history = [...data.history];
      let replacements = 0, chosen;
      for (const e of conflicts) {
        if (pickedActions.get(e) !== 'replace') continue;
        if (sourceInfo(rows[e.index]).id) throw Error(protectedMessage);
        history.push(rows[e.index]);
        rows[e.index] = e.row;
        chosen ||= e.row;
        replacements++;
      }
      for (const e of fresh) rows.push(e.row);
      if (!fresh.length && !replacements) return () => { dismiss(); notify('No changes applied.'); };
      const next = { rows, notes: data.notes, history, patient: rows[0].patient };
      if (data.ledger) next.ledger=data.ledger;
      if (data.links) next.links = data.links.filter(l=>!conflicts.some(e=>rows[e.index]!==data.rows[e.index] && l.key===visitKey(data.rows[e.index])));
      let lost = 0;
      if (data.focus) {
        const series = new Set(rows.map(seriesKey));
        const keys = data.focus.keys.filter(k => series.has(k));
        lost = data.focus.keys.length - keys.length;
        next.focus = {...data.focus, keys};
      }
      validateSize(next);
      return () => commit(next, 'trends',
        fresh.length + ' added · ' + replacements + ' replaced · ' + duplicates.length + ' duplicates skipped.' + (lost ? ' A saved test changed. Check My focus.' : ''),
        chosen || fresh[0].row);
    }, preface, check('I checked the entries and confirmed they belong to the same child as this record.', confirm))
      : div('stack', preface, line('No new results. For a distinct draw, include its collection time.', 'notice'),
        div('actions', button('Done', dismiss, 'primary')));
    modal('Review results', content, true);
  }

  // Selection uses object identity. Corrected values and edited notes always
  // require a fresh decision, even when the displayed label stays the same.
  const selections = new WeakMap();
  function updateCount() {
    const n = byId('visit-count');
    if (n) n.textContent = String(picked.size + drafts.size);
  }
  function setDraft(key, text) {
    if (text) drafts.set(key, text);
    else drafts.delete(key);
    updateCount();
  }
  function include(item, label) {
    const checkbox = input('checkbox', { checked: picked.has(item), class: 'visit-check',
      'aria-label': 'Include in visit summary · ' + label,
      onchange: () => {
        if (checkbox.checked) picked.add(item);
        else picked.delete(item);
        for (const twin of document.querySelectorAll('.visit-check')) {
          if (selections.get(twin) === item) twin.checked = checkbox.checked;
        }
        updateCount();
      } });
    selections.set(checkbox, item);
    return checkbox;
  }
  const pickRow = row => include(row, join([row.test, when(row), valueOf(row), row.panel]));
  function detail(row, previous = false) {
    modal(previous ? 'Prior result' : 'Result details', div('stack',
      summaryOf(row),
      Insights.details(context(),row,previous),
      !demo && !previous && !row._meta?.visitId && data.notes.some(isEncounter) && button(row._visit?'Change visit link':'Link to a visit',()=>visitLink(row),'small'),
      !previous && !!row._visit && button('Open linked encounter',()=>noteDetail(data.notes.find(n=>n.id===row._visit)),'small'),
      previous ? line('This version was replaced. It stays out of charts and visit summaries.', 'notice')
        : check('Include in visit summary', pickRow(row)),
      div('actions', !previous && !demo && !row._meta?.id && button('Correct result', () => editResult(row), '', 'edit'),
        button('Done', dismiss, 'primary'))));
  }
  function chart(rows) {
    const box = div('chart-wrap');
    const drawing = new DOMParser().parseFromString(Chart.plot(rows, data.notes), 'image/svg+xml').documentElement;
    if (drawing.namespaceURI !== svgNS || drawing.localName !== 'svg')
      return line('This chart is unavailable. All results are in the table.', 'notice');
    box.append(document.importNode(drawing, true));
    function openPoint(event) {
      const point = event.target.closest('[data-point]');
      if (!point || !box.contains(point)) return;
      if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      const row = rows[Number(point.getAttribute('data-point'))];
      if (row) detail(row);
    }
    box.addEventListener('click', openPoint);
    box.addEventListener('keydown', openPoint);
    return box;
  }
  // Observe only connected tables. A removed record must release its content.
  if (typeof customElements !== 'undefined' && typeof ResizeObserver !== 'undefined') {
    customElements.define('lhv-columns', class extends HTMLElement {
      connectedCallback() {
        const region=this.lastElementChild, controls=this.firstElementChild;
        const [left,right]=controls.querySelectorAll('button');
        const update=()=>{
          const end=region.scrollWidth-region.clientWidth;
          controls.hidden=end<=1;
          left.setAttribute('aria-disabled',String(region.scrollLeft<=1));
          right.setAttribute('aria-disabled',String(region.scrollLeft>=end-1));
        };
        this.observer=new ResizeObserver(update);
        this.observer.observe(region);
        this.observer.observe(region.querySelector('table'));
        region.onscroll=update;
        update();
      }
      disconnectedCallback() {
        this.observer?.disconnect();
        if (this.lastElementChild) this.lastElementChild.onscroll=null;
      }
    });
  }
  function scrollTable(region) {
    const scroll=dir=>{ region.scrollLeft+=dir*Math.max(64,Math.floor(region.clientWidth*.72)); };
    const step=(dir,label,arrow)=>el('button',{type:'button',class:'btn small',
      'aria-label':label,onclick:()=>scroll(dir)},arrow);
    region.addEventListener('keydown',e=>{
      if(e.target!==region || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if(e.key==='ArrowRight') scroll(1);
      else if(e.key==='ArrowLeft') scroll(-1);
      else if(e.key==='Home') region.scrollLeft=0;
      else if(e.key==='End') region.scrollLeft=region.scrollWidth;
      else return;
      e.preventDefault();
    });
    return el('lhv-columns',{},div('row column-tools',
      step(-1,'Scroll table left','←'),line('More columns · use arrows or swipe'),
      step(1,'Scroll table right','→')),region);
  }
  function table(name, headings, bodies) {
    return scrollTable(el('div', { class: 'table-wrap', role: 'region', 'aria-label': name, tabindex: '0' },
      el('table', { 'aria-label': name },
        el('thead', {}, el('tr', {}, headings.map(h => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, bodies))));
  }
  const cell = (...nodes) => el('td', {}, nodes);
  function resultsTable(rows) {
    const box = div('panel stack');
    const pageSize = 20;
    function draw(page) {
      const batch = rows.slice(page * pageSize, (page + 1) * pageSize);
      const nav = pager(page, rows.length, pageSize, draw);
      box.replaceChildren(div('panel-head', title('Results'), line(count(rows.length,'result'))),
        table('Result details and visit selection', ['Visit', 'Collected', 'Test', 'Result', 'Reference', 'Report'],
          batch.map(row => el('tr', {},
            cell(pickRow(row)),
            cell(button(row.date, () => detail(row), 'quiet small'), row.time && div('muted', row.time)),
            cell(button(row.test, () => { dismiss(); focusTest({key:seriesKey(row)}); }, 'quiet small'), div('muted', row.specimen)),
            cell(el('strong', {}, valueOf(row)), row.flag && div('row', tag(row.flag, Trends.flag(row) === 'flagged'))),
            cell(interval(row)), cell(row.source, div('muted', join([row.panel,row._meta?.qualitative?'Qualitative':row.status])))))),
        line('Select a date for details or a test to see the trend. Check Visit to include a result in your summary. Flags and reference limits come from the report.'));
      if (nav) box.append(nav);
    }
    draw(0);
    return box;
  }
  function seriesKey(row) {
    return row._gapKey || Dimensions.key(row);
  }
  function describeRow(row) {return Dimensions.describe(row,row._meta,state.rules);}
  function groupRows() {
    const map = new Map();
    for (const row of data.rows) {
      const key = seriesKey(row);
      if (!map.has(key)) map.set(key, { key, test: row.test, group: describeRow(row).group, rows: [] });
      map.get(key).rows.push(row);
    }
    const all = [...map.values()];
    for (const group of all) {
      group.group=describeRow(group.rows.find(r=>!r._gapKey)||group.rows[0]).group;
      group.rows.sort((a, b) => when(a).localeCompare(when(b)));
      group.keywords = group.rows.map(r => (Catalog.search(r)+' '+describeRow(r).terms).toLowerCase());
    }
    return all.sort((a, b) => a.test.localeCompare(b.test));
  }
  function focusTest(group) {
    state.trendKeys = [group.key];
    if (state.trends) Object.assign(state.trends, {group: '', query: '', filter: '', chart: 'timeline'});
    go('trends');
  }
  function inRange(r) { return !dayRange || (r.date >= dayRange[0] && r.date <= dayRange[1]); }
  function results() {
    if (!data.rows.length) return div('panel empty', title('No results yet'),
      line('You can record questions and visits before you add your first report.'),
      !demo && button('Add a result', () => addData(), 'primary'));
    const s = state.results ||= { query: '', filter: '', order: 'desc', limit: false };
    const groups = groupRows(), slot = div('stack');
    const search = input('search', {value: s.query, placeholder: 'Test, source, panel or code', maxlength: 120,
      oninput: event => { s.query = event.target.value; draw(); }});
    function choice(label, key, options) {
      return field(label, select(label, options, s[key], event => { s[key] = event.target.value; draw(); }));
    }
    function draw() {
      const needle = s.query.toLowerCase().trim();
      const rows = groups.filter(g => !s.limit || state.trendKeys?.includes(g.key))
        .flatMap(g => g.rows.filter((r,i) => inRange(r)
          && (!s.filter || (s.filter === 'corrected' ? r.status === 'corrected' : Trends.flag(r) === s.filter))
          && (!needle || (g.keywords[i] + ' ' + join([r.source,r.code,r.panel,r.date,r.specimen]).toLowerCase()).includes(needle))));
      rows.sort((a,b) => s.order === 'test' ? a.test.localeCompare(b.test) || when(b).localeCompare(when(a))
        : (s.order === 'asc' ? 1 : -1) * when(a).localeCompare(when(b)));
      slot.replaceChildren(rows.length ? resultsTable(rows) :
        div('panel empty', title('No results match', 'h3'), line('Try all dates or clear the search and filter.')));
    }
    draw();
    return div('stack', div('panel stack', div('panel-head', title('Result finder'),
      button('Reset results and dates', () => { state.results = null; dayRange = null; render(); }, 'small')),
      div('grid two', field('Search results', search),
        div('grid two', choice('Show','filter',[['','All results'], ['flagged','Flagged'], ['missing','Missing'],
          ['normal','Marked normal'], ['unclassified','Unclassified'], ['corrected','Corrected']]),
        choice('Order','order',[['desc','Newest first'],['asc','Oldest first'],['test','By test']]))),
      div('row', tag(dayRange ? dayRange.join(' – ') : 'All dates'),
        button('Change dates in Trends', () => go('trends'), 'quiet small'),
        !!state.trendKeys?.length && check('Selected tests only', input('checkbox', {checked: s.limit,
          onchange: e => {s.limit = e.target.checked; draw();}})))), slot);
  }
  function history() {
    const prior=data.ledger?.priorNotes || [];
    const summary=div('stack',!!prior.length && el('details', {class:'panel'},el('summary',{},'Earlier clinical entries · '+prior.length),
      [...prior].reverse().map(({note:n,encounter:v})=>div('list-item stack',
        title(join([n.kind,n.date,n.revision]),'h3'),line(n.text,'pre'), line(join([v?.kind,v?.start,v?.end,n.source])),
        n.review && line(join([n.review.decision,n.review.monitoring,n.review.followUp]))))));
    if (!data.history.length && prior.length) return summary;
    if (!data.history.length) return div('panel empty', title('No replaced results'),
      line('When you replace a result during review, the earlier version appears here.'));
    const box = div('panel stack');
    const rows = [...data.history].reverse();
    function draw(page) {
      const cards = rows.slice(page * 20, (page + 1) * 20).map(row =>
        div('list-item row between', div('', title(join([row.test, valueOf(row)]), 'h3'),
          line(join([when(row), row.source, row.specimen]))),
        button('View prior result', () => detail(row, true), 'small', 'clock')));
      box.replaceChildren(summary,title('Replaced results'),
        line('Latest replacements first. The dates are collection dates. Prior versions stay out of charts and visit summaries.'),
        div('compact-list', cards));
      const nav = pager(page, rows.length, 20, draw);
      if (nav) box.append(nav);
    }
    draw(0);
    return box;
  }
  function summary() {
    const rows = data.rows.filter(r => picked.has(r)).sort((a, b) => when(b).localeCompare(when(a)));
    const selectedNotes = data.notes.filter(n => !n.review && picked.has(n));
    for (const [key, text] of drafts) selectedNotes.push({date:'', kind:'Question', text, key});
    function newQuestion() {
      if (demo) return;
      const q = el('textarea', {required:true, rows:4, maxlength:600, placeholder:'Type one question for this visit.'});
      modal('Question for this visit', form('Include question', () => {
        const question = Vault.note({date:'',kind:'Question',text:q.value.trim()});
        return () => {setDraft('visit:' + Vault.newId(), question.text); dismiss(); render();};
      }, line('Included in your print selection only. This question clears on record changes or lock.'), field('Question', q)));
    }
    if (!picked.size && !drafts.size) return div('panel empty', title('Choose what to bring'),
      line('Check Visit next to any result, or include a note. You can prepare a summary with questions and missing reports alone.'),
      div('row', !demo && button('Add a visit question', newQuestion, 'primary'), data.rows.length > 0 && button('Choose results', () => go('results'), '', 'flask'),
        data.notes.length > 0 ? button('Choose notes', () => go('notes'), '', 'note')
          : !demo && button('Add a question', () => addData('note'), '', 'plus')));
    function remove(item) {
      if (item.key) setDraft(item.key, '');
      else picked.delete(item);
      render();
    }
    function confirmExport() {
      if (selectedNotes.length > 1000) { notify('Select no more than 1,000 notes and questions.'); return; }
      const practice = Ledger.practice(data);
      const prefix = demo ? 'fictional-demo-' : practice ? 'fictional-practice-' : '';
      const filename = prefix + 'visit-summary-' + Vault.newId().slice(0,12) + '.html';
      modal('Download visit summary?', div('stack',
        line(join([count(rows.length, 'result'), count(selectedNotes.length, 'note'), demo ? 'Fictional demo' : practice && 'Fictional practice'])),
        line('This HTML file is unencrypted. Review notes and source details for names or identifying information. Keep the download private.', 'notice'),
        line('To print, open ' + filename + ' in your browser. Turn off print headers and footers to omit local file paths.'),
        line('Before sharing a PDF, check its properties. Your computer may include your account name as the author.'),
        div('actions', button('Back', dismiss, 'quiet'), button('Download summary', () => {
          const documentText = Vault.report(rows, selectedNotes.map(({date,kind,text}) => ({date,kind,text})), demo, practice);
          download(filename, documentText, 'text/html;charset=utf-8');
          dismiss();
          notify('Open ' + filename + ' to view or print your summary.');
        }, 'primary', 'download'))));
    }
    return div('panel stack', div('panel-head', title(demo ? 'Fictional visit summary' : Ledger.practice(data) ? 'Fictional practice · Visit summary' : 'Visit summary'),
      div('actions', !demo && button('Add a visit question', newQuestion, 'small'), button('Clear selection', () => { picked.clear(); drafts.clear(); render(); }, 'quiet small'),
        button('Print brief', confirmExport, 'primary', 'download'))),
      line('This unencrypted copy includes the details below. The record alias field, private result comments and history are omitted. Check selected text for identifying details.', 'notice'),
      !!rows.length && title(count(rows.length, 'result'), 'h3'),
      !!rows.length && table('Selected results', ['Collected', 'Test', 'Result', 'Reference', 'Source', 'Selection'],
        rows.map(row => el('tr', {}, cell(when(row)),
          cell(row.test, div('muted', join([row.code, row.specimen, row.panel]))),
          cell(valueOf(row), row.status === 'missing' && !row._meta?.qualitative && row.unit && ' ' + row.unit, row.flag && div('muted', row.flag)),
          cell(interval(row)), cell(row.source, div('muted', row._meta?.qualitative?'Qualitative':row.status)),
          cell(iconButton('Remove ' + row.test + ' from summary', () => remove(row), 'close'))))),
      !!selectedNotes.length && title(count(selectedNotes.length, 'note'), 'h3'),
      !!selectedNotes.length && div('compact-list', selectedNotes.map(n => div('list-item stack',
        div('row between', title(join([n.kind, n.date || 'Undated']), 'h3'),
          iconButton('Remove note from summary', () => remove(n), 'close')), line(n.text, 'pre')))),
      line('Selections clear on lock. Visit-only questions also clear when you change the record. Save lasting questions in Clinical Notes.'));
  }
  function renderHeader() {
    header.hidden = false;
    if (demo) header.replaceChildren(tag('Fictional demo'), button(state.practice?'Back to gallery':'Exit demo', lock, 'small', 'close'));
    else header.replaceChildren(...(Ledger.practice(data) ? [tag('Fictional practice',true)] : []),
      line(dirty ? 'Unsaved changes' : 'No new changes'),
      button('Save encrypted file', saveFile, 'small', 'save'), button('Lock', lock, 'small', 'lock'));
  }
  function go(next) {
    view = next;
    render();
    dashboard.querySelector('.tabs [aria-current="page"]').focus();
  }
  function render() {
    welcome.hidden = true;
    dashboard.hidden = false;
    renderHeader();
    const heading = el('h1', { tabindex: '-1' }, demo ? (state.practice?.title || 'Fictional record') : alias() || 'My notes');
    const head = div('record-head', div('', line(demo ? 'Read-only demo' : Ledger.practice(data) ? 'Fictional practice · Invented details only' : 'Open record', 'eyebrow'),
      heading, line(join([count(data.rows.length, 'result'), count(data.notes.filter(n => !n.review).length, 'note'), data.notes.some(n => n.review) && count(data.notes.filter(n => n.review).length, 'review')]))),
      div('actions', !demo && button('My focus', focusForm, 'small'),
        !demo && button(view === 'notes' ? 'Add note' : 'Add data', () => addData(view === 'notes' ? 'note' : 'manual'), 'primary', 'plus'),
        view === 'trends' && data.rows.length > 0 && button('Review flags by test', () => tour(0), '', 'chart')));
    const sections = [
      ['trends', 'Trends', () => Trends.view(context())], ['changes','Changes',()=>Insights.view(context())],
      ['journey','Care timeline',timeline], ['episodes','Compare visits',()=>Episodes.view(context())], ['visit','Prepare for Visit',summary],
      ['notes','Clinical Notes',() => Notebook.view(context())], ['meds','Medications',() => div('stack', Treatments.view(context()), Care.view(context()))],
      ['results','Results',results], ['history','History',history], ['estimates','Calculations',()=>Estimates.view(context())], ['about','About this site',methods]
    ];
    const tabs = el('nav', { class: 'tabs', 'aria-label': 'Record sections' },
      sections.map(([key, text]) => el('button', { type: 'button', 'aria-current': view === key ? 'page' : null,
        'aria-pressed': String(view === key), onclick: () => go(key) }, text,
      key === 'visit' && el('span', { id: 'visit-count', class: 'total', 'aria-live': 'polite' }, String(picked.size + drafts.size)))));
    const body = sections.find(([key]) => key === view)[2]();
    dashboard.replaceChildren(head);
    if (view === 'trends' && data.focus) {
      dashboard.append(div('focus-bar row between', div('',
        el('strong',{}, data.focus.question || 'My saved view'),
        el('p',{id:'range-hint',class:'muted',hidden: !dayRange || !data.rows.some(r => !inRange(r))}, 'Some results are outside this window. Select All to see every date.')),
        button('Restore my view', () => {restoreFocus(); render();}, 'quiet small')));
    }
    dashboard.append(tabs, body);
    heading.focus({ preventScroll: true });
  }
  function restoreFocus() {
    const f = data.focus;
    state.trendKeys = [...f.keys];
    state.trends = null;
    dayRange = f.start ? [f.start, f.end] : null;
  }
  function focusForm() {
    if (demo) return;
    const f = data.focus;
    const q = el('textarea', {rows:3, maxlength:600,
      placeholder:'For example, how have my results changed around visits?'}, f?.question || '');
    const groups = groupRows();
    const keys = (state.trendKeys || []).filter(key => groups.some(g => g.key === key));
    const pin = input('checkbox', {checked: !!keys.length, disabled: !keys.length});
    const window = input('checkbox', {checked: !!(dayRange && f?.start === dayRange[0] && f.end === dayRange[1]), disabled: !dayRange});
    modal('My focus', form('Use this view', () => {
      const question = q.value.trim();
      const next = {...data};
      if (question || (pin.checked && keys.length) || window.checked) {
        next.focus = {question, keys: pin.checked ? keys : [],
          start: window.checked ? dayRange[0] : '', end: window.checked ? dayRange[1] : ''};
      } else delete next.focus;
      Vault.record(next);
      validateSize(next);
      return () => {
        dismiss();
        data = next;
        dirty = true;
        if (next.focus) restoreFocus();
        else { state.trendKeys = []; state.trends = null; dayRange = null; }
        go(data.rows.length ? 'trends' : 'notes');
        notify('Save an encrypted file to keep this change.');
      };
    }, field('What do you want to understand?', q),
    check('Open with the tests currently selected in Trends', pin),
    keys.length ? el('ul', {}, keys.map(key => {
      const row = groups.find(g => g.key === key).rows[0];
      return el('li',{},join([row.test,row.unit,row.source,row.specimen,row.code]));
    })) : line('Select up to eight tests in Trends to keep them here.'),
    check(dayRange ? 'Keep the dates ' + dayRange.join(' – ') : 'All dates are visible', window),
    line('Leave dates unchecked to include new results. Clear the question and both boxes to remove your saved view.'),
    line('Your question stays in the encrypted record. Visit-only drafts, searches and Advanced mode stay out of the file.')));
  }
  function context() {
    return { get data(){return data;}, demo, state, el, div, line, title, tag, button, input, select, field, check,
      count, join, when, valueOf, interval, notify, modal, dismiss, form, detail, include, go, render, addData, editNote, sourced, table, scrollTable, cell, pager, download, focusTest, readFile,
      removeNote, noteDetail, groupRows, resultsTable, chart, saveNote, get alias(){return alias();}, get dayRange(){return dayRange;},
      setDayRange(value){
        dayRange = value && [...value];
        const hint = byId('range-hint');
        if (hint) hint.hidden = !dayRange || !data.rows.some(r => !inRange(r));
      }, setDraft, get drafts(){return drafts;} };
  }
  function tour(index) {
    const items = groupRows().map(g => ({ ...g, rows: g.rows.filter(inRange) }))
      .flatMap(g => {
        const day = g.rows.filter(r => r.date === g.rows.at(-1).date);
        return day.filter(r => Trends.flag(r) === 'flagged').map(row => ({...g,row,day}));
      }).sort((a,b) => b.row.date.localeCompare(a.row.date) || a.key.localeCompare(b.key));
    if (!items.length) return modal('Latest flags by test', div('stack',
      line('No latest result has a recognized high, low or abnormal flag in this date range. A missing flag tells us nothing about the result.'),
      button('See results', () => { dismiss(); go('results'); })));
    const g = items[index], row = g.row;
    const anchor=data.notes.reduce((last,n)=>n.date>last?n.date:last,
      data.rows.reduce((last,r)=>r.date>last?r.date:last,row.date));
    const age=Math.round((Date.parse(anchor)-Date.parse(row.date))/86400000);
    const later=data.rows.filter(r=>r.test===row.test && r.date>row.date && r.status!=='missing' &&
        seriesKey(r)!==g.key).sort((a,b)=>when(b).localeCompare(when(a)))[0];
    const linked = row._visit && data.notes.find(n=>n.id===row._visit && isEncounter(n));
    const related = data.notes.filter(n => !n.review && n!==linked && n.date === row.date);
    modal('Latest flags by test', div('stack',
      line('Flagged results · ' + (index + 1) + ' of ' + items.length, 'eyebrow'),
      line('This review checks the latest calendar day for each test in the date window. Each series can end on a different date, even years ago. A flag cannot show current urgency.'),
      line(age===0 ? 'Recorded on the last date in this record, '+anchor+'.' :
        'Historical result · '+row.date+' · '+count(age,'day')+' before the last date on file ('+anchor+').',
        age>90?'notice':'muted'),
      later && div('stack',line('Another series has a later report with this test name. It stays separate. Check the source, sample and method before comparing.'),
        button(join(['See later report',later.date,later.source,later.specimen,later._meta?.issuer]),()=>detail(later),'small')),
      g.day.length > 1 && line(count(g.day.length, 'result') + ' on this date. Check each draw in Results.'),
      summaryOf(row), check('Include in visit summary', pickRow(row)),
      linked && button('Open linked encounter · '+linked.date,()=>noteDetail(linked),'small'),
      button('Check source and calculations',()=>detail(row),'small quiet'),
      !!related.length && el('details', {}, el('summary',{}, 'Also recorded that day · ' + related.length),
        line('A shared date does not show a cause or confirm a link.'),
        related.map(n => button(n.kind + ' · ' + n.text.slice(0,70), () => noteDetail(n), 'quiet small'))),
      div('actions', button('Exit review', dismiss, 'quiet'), button('See trend', () => { dismiss(); focusTest(g); }),
        index > 0 && button('Previous', () => tour(index-1)),
        index+1 < items.length && button('Next', () => tour(index+1),'primary'))));
  }
  function methods() {
    const groups = groupRows();
    return div('stack', div('panel stack', title('How to read this dashboard'),
      line('Choose a test in Trends. Its source, specimen, unit and code stay separate. Select a plotted point to see the original entry.'),
      line('Changes compares each exact measurement with earlier collection days. Select a date for the input records, exclusions and formulas. A reference midpoint is not a treatment target.'),
      line('Compare visits separates documented links from nearby readings. Calculations shows optional estimates with their assumptions.'),
      line('Normal shows the main results. Advanced adds event groups and date controls. Notes with approximate dates stay in Clinical Notes.'),
      line('Each result keeps its own reference limits and report flag. A blank flag or a missing value is not a normal result.'),
      line('The flag review checks every draw on the latest date for each series in this window. Only recognized source flags count. For ties, check each draw in Results.'),
      line('Check original records for corrections. A date or correlation cannot show why a result changed. A review can only reflect the sources someone selected.'),
      line('Care timeline shows documented connections. Explicit visit links stay in your encrypted record. Recheck links after replacing a result.'),
      line('A saved record contains the notes and review wording you entered. My focus saves your chosen question, tests and optional dates with the encrypted record. Lock clears visit selections, visit-only questions and search filters.'),
      button('About the offline viewer', about, 'small')),
      div('panel stack', title('Test groups in this file'),
        line('Groups and search terms help you find entries. Similar names may represent different measurements.'),
        !groups.length && line('Groups appear as you add results.'),
        Catalog.groups.filter(n=>groups.some(g=>g.group===n)).map(name => el('details', {}, el('summary',{},name),
          groups.filter(g => g.group === name).map(g => button(join([g.test, g.rows[0].unit, g.rows[0].source, g.rows[0].specimen, g.rows[0].code]),
            () => focusTest(g), 'quiet small'))))));
  }
  function about() {
    if (typeof Practice !== 'undefined') {
      modal('Exploring the examples',div('stack',
        line('Every history is fictional. The size of a record and the course of a condition here cannot predict another person’s experience.'),
        line('Care timeline starts at a highlighted visit. Use Changes to examine earlier readings or Compare visits to explore a different period.'),
        line('This practice gallery runs offline. Avoid entering personal information. Use the separate offline viewer for real records.'),
        button('Done',dismiss,'primary')));
      return;
    }
    modal('About this tool', div('stack',
      line('Longitudinal Health Visualizer · v0.2.0-preview.2', 'eyebrow'),
      title('One local file per child', 'h3'),
      line('No account or portal connection is needed. Only open records on a trusted device. Save an encrypted .lhv copy after changes. Lock closes the record and clears this page.'),
      title('Reading the charts', 'h3'),
      line('Select a point or collection date to inspect the source. Series separate test names, units, sources, specimen labels and codes. Multiple draws on the same day may overlap.'),
      line('A break can mark a missing value, a long interval or a recorded intervention. Open the break details for dates. The line between measurements does not show what happened between them.'),
      line('Compare exact readings only. Check the details for missing values or reported limits. Group labels help you find tests. They do not establish that tests are equivalent.'),
      title('Preparing for a visit', 'h3'),
      line('Choose individual results and notes, then open Prepare for Visit. Downloaded summaries are unencrypted. Print only from the separate summary file.'),
      line('Check entries against original reports. Ask your care team about results, medication changes and treatment decisions.', 'notice'),
      div('actions', button('Done', dismiss, 'primary'))));
  }
  const actions = {
    new: () => { if (!active) addData(); },
    demo: () => {
      if (!active) {
        const example = Catalog.demo();
        example.notes.push(...Care.demo());
        example.notes.push({date:example.notes[0].date, kind:'Report', text:'The lab did not report a value for this sample.',
          topic:'Missing result', visitId:'example-visit', source:'Fictional Clinic', status:'Final'});
        example.notes[0].id = 'example-visit';
        start(example, true);
      }
    },
    open: openFile,
    about,
    theme: () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      byId('theme').setAttribute('aria-pressed', String(dark));
    }
  };
  if (typeof Practice !== 'undefined') {
    byId('main').append(Gallery.privacy({el}),
      el('details',{class:'muted'}, el('summary',{},'Terms and attribution'),
        line('Use these invented examples for learning. LOINC® identifiers accompany selected fictional results. LOINC is a registered trademark of Regenstrief Institute, Inc.'),
        el('a',{href:'https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC',rel:'noreferrer'},
          'LOINC copyright notice and license · section 10.1')));
    welcome.replaceChildren(Practice.home({el,div,button,title},profile=>{
      if (active) return;
      try {
        const record=Practice.open(profile);
        start(record,true,profile);
        window.scrollTo(0,0);
      } catch {
        reset(); notify('Could not open the example. Check the matching offline build.');
      }
    }));
  }
  for (const node of document.querySelectorAll('[data-action]')) {
    node.addEventListener('click', actions[node.dataset.action]);
  }
})();
