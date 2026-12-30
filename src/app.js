/* SPDX-License-Identifier: 0BSD */
const Client = (() => {
  const byId = id => document.getElementById(id);
  const welcome = byId('welcome');
  const galleryOnly = typeof SamplePage !== 'undefined' && SamplePage.hosted;
  // A private file opened as a hosted page must never request records
  // or passwords. The public practice gallery keeps its own read-only mode.
  const remoteCopy = !!window.location && window.location.protocol !== 'file:' &&
    !(/^https?:$/.test(window.location.protocol) &&
      ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname));
  const savedPage = typeof Portable !== 'undefined' && Portable.embedded !== null;
  const dashboard = byId('dashboard');
  const header = byId('record-actions');
  const dialog = byId('dialog');
  const toast = byId('toast');
  const svgNS = 'http://www.w3.org/2000/svg';
  const demoAlias = 'Patient/Demo';
  const blank = () => ({ rows: [], notes: [], history: [] });
  const drafts = new Map();
  // On edits, keep the words in this session but require fresh selection.
  // Never copy a stale question automatically into a brief or an export.
  const pendingDrafts = new Map();
  const draftCount = () => drafts.size + pendingDrafts.size;
  let state = {}, dayRange = null;
  const noteKinds = ['Question', 'Missing report', 'Family observation', 'Medication', 'Visit', 'Episode', 'Clinical note', 'Evidence', 'Order', 'Report', 'Treatment', 'Symptom', 'Other'];
  let book=Enrich.empty();
  let profile = null, data = blank(), active = false, demo = false, dirty = false, view = 'trends';
  let picked = new Set(), busy = false, timer;
  let generation = 0, verifiedCopy = false;
  // Saving creates a new download. The original tab can still unlock its
  // original bytes, so make a return to the older snapshot explicit.
  let newerCopy = '', copyId = '';
  // A short label to compare with a private receipt, never a proof of freshness.
  async function identifyCopy(sealed) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sealed));
    return Array.from(new Uint8Array(digest,0,6), n=>n.toString(16).padStart(2,'0')).join('');
  }
  function rememberCopy(backup) {
    if (!savedPage) return;
    newerCopy = 'This is the earlier copy. For your latest verified changes, ' +
      (backup ? 'open the data-only download in the viewer.' : 'open the new dashboard where you saved it.');
    const panel = welcome.querySelector('.locked-home');
    panel.querySelector('h1').textContent = 'You’re viewing an earlier copy';
    const notice = panel.querySelector('h1 + p');
    notice.className = 'notice';
    notice.textContent = newerCopy;
    panel.querySelector('[data-action="unlock"]').textContent = 'Unlock earlier copy';
  }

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
  const destinationWarning = () => line('Your browser may save this readable file automatically. Check Downloads, synced folders and backups before continuing.', 'notice');
  function approvedDownload(label, action) {
    const consent = input('checkbox', {required:true, class:'approve-readable'});
    const save = button(label, () => {
      if (consent.checked) action();
    }, 'primary', 'download');
    save.disabled = true;
    consent.addEventListener('change', () => {save.disabled = !consent.checked;});
    return div('stack', destinationWarning(),
      check('I reviewed the contents and the download destination. I want an unencrypted copy.', consent), save);
  }
  const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
  const join = values => values.filter(Boolean).join(' · ');
  const alias = () => data.patient || data.rows[0]?.patient || '';
  function checkAlias(patient, practice = Ledger.practice(data), migration = false) {
    if (profile && practice) throw Error('Open fictional practice separately from a personal dashboard.');
    if (!practice && Ledger.practiceAlias(patient))
      throw Error('This alias is reserved for a fictional practice package. Use a different alias for personal records.');
    if (patient === demoAlias) throw Error('Patient/Demo is reserved for the supplied examples. Use a different alias.');
    if (!migration && alias() && patient !== alias()) throw Error('The patient alias must match the open record. Use a separate file for each person.');
    return patient;
  }
  const when = row => [row.date, row.time].filter(Boolean).join(' ');
  const valueOf = row => row._meta?.qualitative || row._meta?.absent || (row._meta?.representation==='Integer'?row.value:'') || (row.status === 'missing' ? 'Missing' : row.value + ' ' + row.unit);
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
  // Clear private inputs on every way out, including Escape and pagehide.
  let privateControls = null;
  function forgetInputs() {
    privateControls?.clear();
    privateControls = null;
  }
  function maskInputs() { privateControls?.mask(); }
  window.addEventListener('blur', maskInputs);
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) maskInputs();
  });
  let suspended=false;
  const canDismissBusy = () => !!privateControls || !!dialog.querySelector('.intake-picker');
  function dismiss() {
    if (busy && !canDismissBusy()) return;
    // The underlying file or crypto operation may still finish. An invalidated
    // form cannot act on it after the dialog is closed.
    busy = false;
    generation++;
    forgetInputs();
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    if (suspended) {
      suspended=false;
      scheduleSave();
    }
    const target = returnFocus;
    returnFocus = trigger = null;
    if (target?.isConnected && !target.disabled) target.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel', event => {
    // A file input also fires a bubbling cancel when the system chooser
    // closes without a new selection. Only dismiss the dialog itself.
    if (event.target !== dialog) return;
    event.preventDefault();
    dismiss();
  });
  function modal(heading, body, wide = false) {
    generation++;
    forgetInputs();
    notify('');
    if (!dialog.open) returnFocus = trigger || document.activeElement;
    dialog.className = wide ? 'wide' : '';
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    const h = el('h2', { id: 'dialog-title', tabindex: '-1' }, heading);
    dialog.replaceChildren(div('dialog-body stack',
      div('dialog-head row between', h, iconButton('Close', dismiss, 'close')),
      !demo && Ledger.labeled(data) && line('Fictional practice · Use invented details only. Keep personal data out of this record.', 'notice'),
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
      nodes, error, div('actions', button('Cancel', dismiss, 'quiet form-cancel'), submit));
    f.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const token = generation;
      const current = () => token === generation && f.isConnected;
      error.hidden = true;
      const controls = [...dialog.querySelectorAll('button, input, textarea, select')].filter(x => !x.disabled);
      for (const c of controls) {
        if (canDismissBusy() && c.matches('.form-cancel,.dialog-head .icon-only')) continue;
        c.disabled = true;
      }
      const idleCaption = submit.textContent;
      submit.textContent = 'Working…';
      busy = true;
      let done;
      try {
        done = await run(current, event.submitter);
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
          submit.textContent = idleCaption;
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
  // Only the fixed, bundled readers become code. File content and user choices
  // travel as structured data to a short-lived, dedicated local worker.
  async function backgroundDecode(raw,options) {
    if (galleryOnly || remoteCopy) throw Error('Open the downloaded viewer offline.');
    const direct=()=>PackageReview.decode(raw,options);
    if (typeof Worker!=='function' || typeof makeFhir!=='function') return direct();
    function decodeTask() {
      self.onmessage=async ({data})=>{
        try {
          const decoded=await PackageReview.decode(data.raw,data.options);
          self.postMessage({decoded});
        } catch(error) {
          self.postMessage({problem:error.message || 'Check the selected export.'});
        }
      };
    }
    const program=["'use strict';", 'const Fhir=('+makeFhir.toString()+')();',
      'const Ledger=('+makeLedger.toString()+')();',
      'const PackageReview=('+makePackageReview.toString()+')();',
      '('+decodeTask.toString()+')();'].join('\n');
    let url, reader;
    try {
      url=URL.createObjectURL(new Blob([program],{type:'text/javascript'}));
      reader=new Worker(url);
    } catch {
      if (url) URL.revokeObjectURL(url);
      return direct();
    }
    try {
      return await new Promise((resolve,reject)=>{
        reader.onmessage=({data})=>data.problem ? reject(Error(data.problem)) : resolve(data.decoded);
        reader.onerror=reader.onmessageerror=()=>reject(Error('The local reader stopped. Try a smaller export or a different desktop browser.'));
        reader.postMessage({raw,options});
      });
    } finally { reader.terminate(); URL.revokeObjectURL(url); }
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
  // Session-only capabilities. No handle or key is persisted between visits.
  let destination, encryptSession, snapshot, saveTimer, savedAt='', warning='', writing=false;
  let epoch=0, revision=0, latestEmbedded, attachedOriginal=false;
  function forgetSave() {
    epoch++;
    clearTimeout(saveTimer);
    destination = encryptSession = snapshot = null;
    writing = attachedOriginal = suspended = false;
    warning = savedAt = '';
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    if (!suspended && destination && dirty && !writing) saveTimer=setTimeout(saveNow,5000);
  }
  function recordChanged() {
    dirty=true;
    revision++;
    scheduleSave();
  }
  function complete(handle, sealed, id, at) {
    destination=handle;
    snapshot=sealed;
    verifiedName='';
    copyId=id;
    if (attachedOriginal) latestEmbedded=sealed;
    savedAt=new Date().toLocaleTimeString();
    warning='';
    dirty=at!==revision;
    verifiedCopy=!dirty;
  }
  async function saveNow() {
    if (!destination || suspended || writing || !dirty) return;
    const session=epoch, at=revision, handle=destination;
    const current=()=>epoch===session;
    writing=true;
    clearTimeout(saveTimer);
    renderHeader();
    try {
      const sealed=await encryptSession(recordForSave());
      if (!current()) return;
      const id=await identifyCopy(sealed);
      await Saving.write(handle,await Portable.wrap(snapshot),await Portable.wrap(sealed),current);
      if (current()) complete(handle,sealed,id,at);
    } catch {
      if (current()) {
        destination=null;
        warning=Saving.conflict;
      }
    } finally {
      if (current()) {
        writing=false;
        renderHeader();
        scheduleSave();
      }
    }
  }
  async function connect() {
    if (writing || !snapshot || !encryptSession || destination) return;
    const session=epoch;
    writing=true;
    renderHeader();
    try {
      const [handle]=await showOpenFilePicker({mode:'readwrite',multiple:false});
      Saving.checkName(handle.name);
      if (await handle.requestPermission({mode:'readwrite'})!=='granted') throw Error();
      if (session!==epoch) return;
      await Saving.compare(handle,await Portable.wrap(snapshot));
      if (session!==epoch) return;
      destination=handle;
      attachedOriginal=savedPage && snapshot===(latestEmbedded || Portable.embedded);
      warning='';
    } catch {
      if (session===epoch) warning='AutoSave off. Choose the matching dashboard and allow editing, or use Save As for a new file.';
    } finally {
      if (session===epoch) {
        writing=false;
        renderHeader();
        scheduleSave();
      }
    }
  }
  function backupCopy() {
    if (writing) return notify('Wait for saving to finish.');
    if (!snapshot) return;
    const session=epoch;
    const name='Health-Backup-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.html';
    Portable.wrap(snapshot).then(html=>{
      if (session!==epoch) return;
      download(name,html,'text/html;charset=utf-8');
      notify('Check Downloads for '+name+'. This is your last saved version. Unsaved changes are excluded.');
    }).catch(()=>{if (session===epoch) notify('Backup unavailable. Keep your original file.');});
  }
  function saveAs() {
    if (writing) return notify('Wait for saving to finish.');
    suspended=true;
    clearTimeout(saveTimer);
    saveFile('',false,true);
  }
  let verifiedName='';
  function reset(opening=false) {
    if (opening !== true) {
      Dimensions.clearLookups?.();
      if (typeof Clinical!=='undefined') Clinical.clearLookups?.();
    }
    verifiedName='';
    forgetSave();
    busy = false;
    dismiss();
    notify('');
    profile = null;
    book=Enrich.empty();
    data = blank();
    copyId = '';
    byId('verified')?.querySelector?.('.copy-id')?.remove();
    state = {};
    dayRange = null;
    drafts.clear();
    pendingDrafts.clear();
    picked.clear();
    verifiedCopy = demo = active = dirty = false;
    view = 'trends';
    header.hidden = dashboard.hidden = true;
    header.replaceChildren();
    dashboard.replaceChildren();
    welcome.hidden = false;
    const receipt = byId('verified');
    if (receipt) receipt.hidden = true;
  }
  function lock() {
    if (writing) return notify("Wait for saving to finish before locking.");
    function exit() {
      if (writing) return;
      reset();
      document.querySelector(savedPage ? '[data-action="unlock"]' : '[data-action="open"]')?.focus();
      notify('Record closed. Reopen your latest saved dashboard to continue.');
    }
    if (demo) {
      const key=state.practice?.key;
      reset();
      const trigger=key ? Array.from(document.querySelectorAll('[data-case]')).find(b=>b.dataset.case===key)
        : document.querySelector('[data-action="demo"]');
      trigger?.focus();
      return;
    }
    suspended=true;
    clearTimeout(saveTimer);
    modal('Lock and close?', div('stack',
      line(dirty ? 'Unsaved changes will be lost.' : 'Check that your latest encrypted copy is saved before closing.', 'notice'),
      line('Lock clears this page. Reopen your latest protected dashboard to restore the record and saved selections. Visit-only questions will be lost.'),
      div('actions', button('Cancel', dismiss, 'quiet'), button('Save first', () => saveFile(), '', 'save'),
        button('Lock and close', exit, 'danger', 'lock'))));
  }
  window.addEventListener('beforeunload', event => {
    if (dirty || writing || draftCount()) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  window.addEventListener('pagehide', reset);

  // Keep presentation choices out of the clinical record while editing.
  // Only explicit actions count. A suggested comparison, search, visit-only
  // question or treatment checkbox must stay out of the encrypted file.
  function markDirty() {
    if (active && !demo) {
      const refresh=!dirty;
      recordChanged();
      if (refresh) renderHeader();
    }
  }
  function rememberVisits() {
    state.keepVisits = true;
    state.episodesStale = !state.episodes.test;
    markDirty();
  }
  function rememberTreatment(choice) {
    const was = state.treatment;
    state.treatment = choice && {start:choice.start,role:choice.role,end:choice.end || null,
      endRole:choice.endRole || '',test:choice.test,days:choice.days};
    state.treatmentStale = false;
    if (JSON.stringify(was || null) !== JSON.stringify(state.treatment)) markDirty();
  }
  function rememberAdministrations(choice) {
    const was = state.administrations;
    state.administrations = choice && {ids:[...choice.ids],keys:[...choice.keys]};
    state.administrationsStale = false;
    if (JSON.stringify(was || null) !== JSON.stringify(state.administrations)) markDirty();
  }
  function resetViews() {
    const {keepVisits,episodes,episodesStale,treatment,treatmentStale,administrations,administrationsStale} = state;
    state = {keepVisits,episodes,episodesStale,treatment,treatmentStale,administrations,administrationsStale};
  }
  function recordForSave() {
    const record = {...data,patient:alias() || (profile ? 'Local-profile' : '')}, choices = {};
    if (profile) record.profile=profile;
    if (book.batches.length||book.labels.length||book.facts.length) record.enrichment=book;
    if (picked.size) choices.brief = {
      rows:data.rows.filter(r => picked.has(r)).map(r => Vault.rowRef(data,r)),
      notes:data.notes.filter(n => picked.has(n)).map(Vault.noteRef)
    };
    const refs = new Map(data.notes.map(n => [n.id,Vault.noteRef(n)]));
    const ref = id => refs.get(id);
    if (state.keepVisits) {
      const {ids,test,days,linked,pairs} = state.episodes;
      choices.visits = {ids:Array.from(ids,ref),test,days,linked,
        pairs:Array.from(pairs || [],pair => pair.map(ref)),stale:!!state.episodesStale};
    }
    if (state.treatment) {
      const {start,role,end,endRole,test,days} = state.treatment;
      choices.treatment = {start:Vault.noteRef(start),role,end:end ? Vault.noteRef(end) : '',endRole,test,days};
    }
    if (state.administrations) {
      const {ids,keys} = state.administrations;
      choices.administrations = {ids:ids.map(ref),keys:[...keys]};
    }
    if (Object.keys(choices).length) record.choices = choices;
    return record;
  }
  function restoreChoices({brief,visits,treatment,administrations}) {
    const notes = new Map(data.notes.map(n => [Vault.noteRef(n),n]));
    const id = key => notes.get(key).id;
    if (brief) {
      const rows = new Set(brief.rows);
      for (const r of data.rows) if (rows.has(Vault.rowRef(data,r))) picked.add(r);
      for (const key of brief.notes) picked.add(notes.get(key));
    }
    if (visits) {
      const {ids,test,days,linked,pairs,stale} = visits;
      state.keepVisits = true;
      state.episodesStale = stale;
      state.episodes = {ids:new Set(ids.map(id)),test,days,linked,pairs:new Map(pairs.map(pair => pair.map(id)))};
    }
    if (treatment) {
      const {start,role,end,endRole,test,days} = treatment;
      state.treatment = {start:notes.get(start),role,end:notes.get(end) || null,endRole,test,days};
    }
    if (administrations) state.administrations = {ids:administrations.ids.map(id),keys:[...administrations.keys]};
  }

  function start(record, isDemo, practice=null, id = '') {
    reset(true);
    copyId = id;
    const {choices,profile:identity,enrichment,...clinical} = record;
    book=enrichment||Enrich.empty();
    profile=identity || null;
    // Add random link targets only after authenticating the original version.
    data = { ...clinical, patient: record.patient || record.rows[0]?.patient, notes: record.notes.map(n => ({
      ...n, id: n.id || Vault.newId(), revision: n.revision || Vault.newId()
    })) };
    if (profile && data.patient==='Local-profile' && !data.rows.length && !data.notes.length && !data.ledger) delete data.patient;
    demo = isDemo;
    active = true;
    applyLinks();
    if (choices && !demo) restoreChoices(choices);
    if (data.focus) restoreFocus();
    if (!data.rows.length) view = 'notes';
    if (practice) {
      state.practice=practice;
      view='journey';
    }
    render();
  }
  function passwordEntry() {
    // Continue to open earlier 12-character files. Validate in Vault so a
    // password manager's pasted value is never silently truncated.
    const pass = input('password', {required:true, autocapitalize:'off'});
    const show = button('Show password', () => {
      if (pass.type === 'text') mask();
      else { pass.type = 'text'; show.textContent = 'Hide password'; }
    }, 'small');
    function mask() { pass.type = 'password'; show.textContent = 'Show password'; }
    function clear() { mask(); pass.value = ''; }
    return {pass, mask, clear, node:div('stack protect-entry',
      field('File password', pass), div('row', show))};
  }
  function encryptionAvailable() {
    if (remoteCopy || galleryOnly) return false;
    if (globalThis.crypto?.getRandomValues && globalThis.crypto?.subtle) return true;
    modal('Encryption unavailable', div('stack',
      line('Open this offline viewer in a full browser with Web Crypto before entering personal information. File previews may not support encrypted saving. You can still explore the demo.', 'notice'),
      button('Back', dismiss)));
    return false;
  }
  function encryptedPicker(label) {
    const picker = input('file', {required:true});
    const status = el('span', {role:'status', class:'muted'});
    const node = div('record-drop', field(label, picker), status);
    let dropped = null;
    function reset() {
      dropped = null;
      picker.required = true;
      picker.value = '';
      status.textContent = 'You can also drag the file here.';
    }
    reset();
    picker.addEventListener('change', () => {
      if (dropped) picker.required = true;
      dropped = null;
      status.textContent = picker.files.length ? 'One file selected.' : 'Choose one file.';
    });
    // Read only a local File. Never follow dragged links or read text from a drop.
    node.addEventListener('dragover', event => event.preventDefault());
    node.addEventListener('drop', event => {
      event.preventDefault();
      if (busy || !node.isConnected) return;
      reset();
      const items = event.dataTransfer?.files;
      if (items?.length !== 1 || !items[0].size) {
        status.textContent = 'Drop one nonempty file or choose it above.';
        return;
      }
      dropped = items[0];
      picker.required = false;
      status.textContent = 'Ready to check ' + dropped.name + '. Choosing another file will replace it.';
    });
    return {node, reset, get files() { return dropped ? [dropped] : picker.files; }};
  }
  // A missed drop must not replace the open record with a file navigation.
  for (const eventName of ['dragover', 'drop']) window.addEventListener(eventName, event => {
    if ((privateControls || dialog.querySelector('.intake-picker')) && event.dataTransfer?.types?.includes('Files')) event.preventDefault();
  });
  function openFile() {
    if (active || galleryOnly || !encryptionAvailable()) return;
    const file = savedPage ? null : encryptedPicker('Dashboard (.html) or encrypted record (.lhv)');
    const entry = passwordEntry();
    modal(newerCopy ? 'Unlock earlier copy' : savedPage ? 'Unlock dashboard' : 'Open encrypted file', form('Unlock', async current => {
      try {
        entry.mask();
        const text = file ? Portable.extract(await readFile(file, 770)) : latestEmbedded || Portable.embedded;
        if (!current()) return;
        let seal;
        const record = await Vault.open(text, entry.pass.value, fn=>{seal=fn;});
        if (!current()) return;
        checkAlias(record.patient || record.rows[0]?.patient, Ledger.practice(record));
        await Dimensions.loadLabs(record.rows);
        let references;
        if(record.enrichment){
          await Enrich.loadConditions(record.enrichment);
          if(current() && typeof Clinical!=='undefined' && Clinical.prepare)
            references=await Clinical.prepare(record.enrichment,record);
        }
        const id = await identifyCopy(text);
        if (current()) return () => {
          start(record,false,null,id);
          encryptSession=seal;
          snapshot=text;
          if (profile) render(); else renderHeader();
          if(references?.unavailable)notify('Some offline references could not be read. Check Record review and the original reports.');
        };
      } finally {
        entry.clear();
      }
    }, newerCopy && line(newerCopy, 'notice'),
    line(savedPage ? 'Check that you opened the latest verified file. Each copy keeps only the changes saved to it. Pause screen sharing before entering this file’s password.'
      : 'Choose the latest saved copy. Only the encrypted data will be read. Pause screen sharing and enter its password.'),
    file?.node, entry.node));
    privateControls = {mask:entry.mask, clear:() => { entry.clear(); file?.reset(); }};
    if (savedPage) entry.pass.focus();
  }
  function fileName(dataOnly) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const suffix = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
    return (Ledger.labeled(data) ? 'fictional-practice-record-' : 'My-Health-Dashboard-'+new Date().toISOString().slice(0,10)+'-') + suffix + (dataOnly ? '.lhv' : '.html');
  }
  function saveFile(importMessage = '', guided = false, separate = false) {
    if (!active || demo) return;
    if (writing && !destination) return notify("Wait for the file check to finish.");
    if (destination && !separate) {
      if (dialog.open) dismiss();
      if (importMessage) notify(importMessage);
      saveNow();
      return;
    }
    if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
      modal('Encryption unavailable', div('stack',
        line('Your record is still open. This browser cannot encrypt a download here. Keep the tab open and your originals safe. Use the offline viewer in a full browser with Web Crypto.', 'notice'),
        button('Back to record', dismiss)));
      return;
    }
    const password = Protect.create({el,button,div,line,input,field,check});
    const dataOnly = input('checkbox', {class:'data-only'});
    const filename = el('strong', {}, fileName(false));
    const direct=Saving.supported();
    const manual=input('checkbox',{class:'manual-save'});
    const caption=()=>dataOnly.checked ? 'Download .lhv' : direct && !manual.checked ? 'Save and enable AutoSave' : 'Save dashboard';
    const save = form(caption(), async current => {
      const backup = dataOnly.checked;
      const secret=password.read();
      const at=revision;
      const native=direct && !manual.checked && !backup;
      let handle;
      if (native) {
        try {
          handle=await showSaveFilePicker({suggestedName:filename.textContent});
          Saving.checkName(handle.name);
          if ((await handle.getFile()).size) throw Error();
        } catch {
          throw Error('Choose a new, empty .html file. Never replace a template or previous record. Or select manual saving.');
        }
        if (!current()) return;
      }
      const sealed = await Vault.seal(recordForSave(),secret);
      if (!current()) return;
      const contents = backup ? sealed : await Portable.wrap(sealed);
      if (native && current()) {
        const id=await identifyCopy(sealed);
        try {
          await Saving.write(handle,'',contents,current);
        } catch {
          throw Error('Could not verify the write. Keep this tab open. Try a new name or select manual saving.');
        }
        return () => verifyNative(handle,sealed,id,at);
      }
      return () => verifyDownload(contents, filename.textContent, backup);
    }, separate && line('Save As uses a new file and password. AutoSave pauses until verification. Cancel resumes your previous save mode.','notice'),
    guided && line('Protect and verify your dashboard','eyebrow'),
    div('protection-step', icon('shield'), '1 of 2 · Save a private copy'),
    typeof importMessage === 'string' && importMessage && line(importMessage, 'notice'),
    line('Pause screen sharing and remote control. This viewer encrypts your record on your device.'),
    line('Saving encrypts your profile and imported data inside one HTML file by default. Open it in a browser to explore your record offline. Use a new name. Keep the blank viewer separate. Synced folders and backups can make extra copies.'),
    direct && line('Choose a new file to turn on AutoSave for this session. Verify its password before continuing. After reopening, if available, choose Enable AutoSave and select that same dashboard.'),
    direct && check('Use manual saving instead. Download and verify a new copy.',manual),
    el('details', {class:'protect-format'}, el('summary', {}, 'Other file option'),
      check('Save an encrypted data-only file (.lhv) instead. It needs the separate viewer to open.', dataOnly)),
    div('protect-file', el('span', {}, 'Save the password under this filename'), filename),
    password.node,
    el('details', {class:'protect-scope'}, el('summary', {}, 'What does this protect?'),
      line('Each encrypted copy includes results, notes, correction history, My focus, saved comparison choices and selections for your brief. Visit-only questions and treatment source confirmations stay in this tab.'),
      line('Earlier files, original exports, CSVs and downloaded summaries stay as they were. Keep them private. Cancel returns to the previous save mode. AutoSave may resume on the earlier file.')));
    // Only one primary action at a time. Enter cannot download before a
    // password method is chosen and checked.
    const submit = save.querySelector('button[type="submit"]');
    manual.addEventListener('change',()=>{submit.textContent=caption();});
    dataOnly.addEventListener('change', () => {
      filename.textContent = filename.textContent.replace(/\.(lhv|html)$/, dataOnly.checked ? '.lhv' : '.html');
      submit.textContent = caption();
      const saved = password.node.querySelector('.protect-saved');
      if (saved) saved.checked = false;
    });
    submit.hidden = true;
    password.node.addEventListener('click', () => {
      submit.hidden = !password.node.querySelector('.protect-saved');
    });
    modal('Protect your record', save);
    privateControls = password;
    if (typeof importMessage === 'string' && importMessage)
      returnFocus = header.querySelector('.save-record');
  }
  function verifyNative(handle,sealed,id,at) {
    const entry=passwordEntry();
    const verify=form('Verify and enable AutoSave',async current=>{
      try {
        let seal;
        await Vault.open(sealed,entry.pass.value,fn=>{seal=fn;});
        if (!current()) return;
        await Saving.compare(handle,await Portable.wrap(sealed));
        return () => {
          rememberCopy(false);
          attachedOriginal=false;
          encryptSession=seal;
          complete(handle,sealed,id,at);
          dismiss();
          if (profile) render(); else renderHeader();
          scheduleSave();
          notify('File verified. Keep working here. Next time open '+handle.name+', unlock and select Enable AutoSave.');
        };
      } finally { entry.clear(); }
    },line('File written. Record the actual filename with your separately saved password. Enter that password to check this file before continuing.'),
      el('strong',{},handle.name),entry.node,
      line('The new file already exists. Cancel leaves it unverified and may resume AutoSave on the earlier file.'));
    modal('Check your new dashboard',verify);
    privateControls=entry;
    entry.pass.focus();
  }
  function verifyDownload(contents, name, backup) {
    // A new download has its own check, even if all the data was unchanged.
    if (verifiedCopy) {
      verifiedCopy = false;
      renderHeader();
      returnFocus = header.querySelector('.save-record');
    }
    // Verification reads the download the person actually picked. No password
    // or key is carried forward from the creation step.
    const file = encryptedPicker(backup ? 'Downloaded file (.lhv)' : 'Choose the file that you just downloaded.');
    const size = new Blob([contents]).size;
    const entry = passwordEntry();
    const filename = el('strong', {}, name);
    const status = el('p', {role:'status', class:'muted'});

    const retry = () => {
      entry.clear();
      file.reset();
      verify.querySelector('[role="alert"]').hidden = true;
      status.textContent = 'Look in Downloads or the folder you chose. If prompted, allow the download.';
      try {
        download(name, contents, backup ? 'application/octet-stream' : 'text/html;charset=utf-8');
      } catch {
        status.textContent = 'Download unavailable. Your record is open. Allow downloads and choose Retry download.';
      }
    };
    const acknowledge=input('checkbox',{required:true});
    const verify = form(backup ? 'Verify and lock' : 'Verify and view my results', async (current,submitter) => {
      const keepOpen=!backup && submitter?.classList.contains('primary');
      try {
        entry.mask();
        if (draftCount() && !acknowledge.checked) throw Error('Cancel and keep your questions in notes or confirm discarding them.');
        const mismatch = 'Choose the file you just downloaded. This copy does not match. Your record is still open.';
        // Compare the entire downloaded program and ciphertext. Reject extra
        // bytes as well as older versions encrypted with the same password.
        const actual=file.files[0]?.name || name;
        if (!backup) Saving.checkName(actual);
        if (file.files[0]?.size !== size) throw Error(mismatch);
        const text = await readFile(file,770);
        if (!current()) return;
        if (text !== contents) throw Error(mismatch);
        let record, seal;
        const sealed=Portable.extract(text);
        try {
          record=await Vault.open(sealed, entry.pass.value,fn=>{seal=fn;});
        } catch {
          throw Error('That password didn’t open this copy. Try the password you saved, including any hyphens. Your record is still open. Choose Start over to make a new copy.');
        }
        if (!current()) return;
        const id = await identifyCopy(sealed);
        let references;
        if (keepOpen && current()) {
          await Dimensions.loadLabs(record.rows);
          if (record.enrichment && current()) {
            await Enrich.loadConditions(record.enrichment);
            if(current() && typeof Clinical!=='undefined' && Clinical.prepare)
              references=await Clinical.prepare(record.enrichment,record);
          }
        }
        if (!current()) return;
        return () => {
          rememberCopy(backup);
          if (keepOpen) {
            start(record,false,null,id);
            encryptSession=seal;
            snapshot=sealed;
            verifiedCopy=true;
            verifiedName=actual;
            render();
            if (references?.unavailable) notify('Some offline references could not be read. Check Record review and the original reports.');
            Mobile.focus(dashboard);
            return;
          }
          reset();
          const receipt = byId('verified');
          welcome.before(receipt);
          welcome.hidden=true;
          receipt.append(div('stack copy-id',
            line(backup ? 'File verified. Open the viewer and load this data-only file next time.' : 'File verified. Open this file next time.'),
            el('strong',{},actual),
            line('Copy ID '+id+' · Keep this filename and ID with your password. Check which copy is newest. Keep this screen, synced copies and backups private.'),
            line('You can close this tab now. If it stays open, close it in your browser.'),
            div('row',button('Close this tab',()=>window.close(),'primary'),
              button('Return to start',()=>{reset();welcome.querySelector('button:not([hidden])')?.focus();},'quiet'))));
          receipt.hidden = false;
          receipt.focus();
        };
      } finally {
        entry.clear();
      }
    }, div('protection-step', icon('shield'), '2 of 2 · Test the saved copy'),
    line('Choose your download and enter the password from where you saved it. Your record stays open until the check succeeds.'),
    div('protect-file', el('span', {}, 'Find this file'), filename),
    line('After verification, record the copy ID and actual filename separately. Compare that ID after reopening. This viewer cannot know which copy is newest.'),
    file.node, entry.node,
    draftCount() && check('I understand my temporary visit questions will be discarded.',acknowledge),
    div('stack protect-help', status, div('row',
      button('Retry download', () => {
        name = fileName(backup);
        filename.textContent = name;
        retry();
        status.textContent += ' Same password, new filename. Update the name where you saved it.';
      }, 'small', 'download'),
      button('Start over', () => saveFile('Choose a new password for a new copy. The earlier download will not change.',false,!!destination), 'small quiet'))),
    line(backup ? 'Verification locks this record. Cancel to keep editing.' :
      'View keeps the verified record open in this tab. Lock ends your session. Both clear temporary visit questions.'));
    if (!backup) verify.lastElementChild.append(el('button',{type:'submit',class:'btn'},'Verify and lock'));

    modal('Check your download', verify);
    privateControls = {mask:entry.mask, clear:() => { entry.clear(); file.reset(); }};
    retry();
  }

  function validateSize(next) {
    if (next.notes.length > 100000) throw Error('This exceeds the clinical entry limit.');
    if (next.history.length > 500000) throw Error('This change exceeds the 500,000 prior result limit.');
    if (new TextEncoder().encode(JSON.stringify(next)).length > 512 * 1024 * 1024)
      throw Error('The combined record exceeds the saved size limit. Keep your last verified copy and use a separate dashboard for additional years.');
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
        _agent: {configurable:true, value:data.agentLabels && Agent.label(row,sourceInfo(row),data.agentLabels)},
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
    const privateLabels=new Map(book.labels.map(r=>[r[0],r[1]]));
    const byKey=new Map(book.facts.map(f=>[f[0],f]));
    if(book.labels.length||book.facts.length){
      for(const r of data.rows){
        const label=privateLabels.size&&privateLabels.get(Enrich.labKey(r,r._meta));
        const people=r._meta?.locator&&byKey.get(Enrich.resultKey(data,r))?.[6];
        Object.defineProperty(r,'_terms',{configurable:true,value:join([label,...(people||[]).flat()])});
      }
    }else for(const r of data.rows)delete r._terms;
    for(const n of data.notes){
      const f=byKey.get(Enrich.noteKey(data,n));
      const code=f&&Enrich.conceptKey(f[1],f[3],f[4]);
      Object.defineProperty(n,'_terms',{configurable:true,value:join([f?.[5],...(f?.[6]||[]).flat(),code&&privateLabels.get(code)])});
    }
    rowGroups.delete(data.rows);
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
      (!row._meta?.id || (row._meta.accession && !/^unresolved-/.test(row._meta.accession) && r._meta?.accession===row._meta.accession)) &&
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
    return div('stack',line(demo ? 'The comparison view also shows nearby dates.' :
      'In Results, choose Link to a visit under the collection date when the source confirms a connection. Compare visits also shows nearby results.'),
      Journey.view(context(),{key:'session',question:data.focus?.question || 'Care timeline',visits,stories:state.practice?.stories || Insights.stories(data,visits),
      focus:groupRows().filter(g=>state.trendKeys?.includes(g.key)).map(g=>g.test)}));
  }
  // Package validation rebuilds even unchanged objects. Rebind only exact
  // copies, including source metadata. An issuer might reuse an old revision
  // string for a corrected note or a different encounter interval.
  function refreshChoices(previous) {
    if (!state.keepVisits) delete state.episodes;
    if (!picked.size && !state.keepVisits && !state.treatment && !state.administrations) return '';
    const same = (a,b) => a === b || JSON.stringify(a) === JSON.stringify(b);
    const notes = new Map(data.notes.map(n => [n.id,n]));
    const unchanged = new Map();
    for (const n of previous.notes) {
      const copy = notes.get(n.id);
      if (copy && same(n,copy) && same(Ledger.encounter(previous,n),Ledger.encounter(data,copy)))
        unchanged.set(n.id,copy);
    }
    const before = picked.size;
    if (before) {
      const rows = new Map(data.rows.map(r => [Ledger.key(data,r),r]));
      const keep = new Set();
      for (const n of previous.notes) if (picked.has(n) && unchanged.has(n.id)) keep.add(unchanged.get(n.id));
      for (const r of previous.rows) if (picked.has(r)) {
        const copy = rows.get(Ledger.key(previous,r));
        if (copy && same(r,copy) && same(Ledger.meta(previous,r),Ledger.meta(data,copy))) keep.add(copy);
      }
      picked = keep;
    }
    const removed = before - picked.size;
    let message = removed ? ' ' + removed + ' removed from visit summary.' : '';
    const series = new Set(data.rows.map(seriesKey));
    if (state.keepVisits) {
      const s = state.episodes;
      let changed = false;
      for (const id of s.ids) if (!unchanged.has(id)) { s.ids.delete(id); changed = true; }
      for (const [id,follow] of s.pairs || []) if (!unchanged.has(id) || !unchanged.has(follow)) {
        s.pairs.delete(id);
        changed = true;
      }
      if (s.test && !series.has(s.test)) { s.test = ''; changed = true; }
      if (changed) {
        state.episodesStale = true;
        message += ' Recheck changed selections in Compare visits.';
      }
    }
    const t = state.treatment;
    if (t) {
      const start = unchanged.get(t.start.id), end = t.end && unchanged.get(t.end.id);
      if (start && (!t.end || end) && series.has(t.test) && Vault.treatmentSources(data.notes,{...t,start,end}))
        state.treatment = {...t,start,end};
      else {
        state.treatment = null;
        state.treatmentStale = true;
        message += ' Choose treatment dates again.';
      }
    }
    const a = state.administrations;
    if (a && (a.ids.some(id => !unchanged.has(id)) || a.keys.some(key => !series.has(key)))) {
      state.administrations = null;
      state.administrationsStale = true;
      message += ' Choose administrations again.';
    }
    return message;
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
    const beforeNotes = new Set(data.notes), afterNotes = new Set(next.notes);
    const changed = selected || next.notes.some(n => evidence(n) && !beforeNotes.has(n))
      || data.notes.some(n => evidence(n) && !afterNotes.has(n));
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
    const previous = data;
    data = retainLinks(next);
    applyLinks();
    active = true;
    recordChanged();
    message += refreshChoices(previous);
    if (drafts.size) {
      for (const [key,text] of drafts) pendingDrafts.set(key,text);
      drafts.clear();
      message += ' Review your temporary questions in Prepare for Visit to include them again.';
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
    return message;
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
    const linkedEpisode=Ledger.episodeNote(data, Ledger.encounter(data,n).episodeId);
    const related = sourced(n) && n.source?.startsWith('EpisodeOfCare/')
      ? data.ledger.encounters.filter(e=>Ledger.episodeNote(data,e.episodeId)===n)
        .map(e=>data.notes.find(item=>item.id===e.id)).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)) : [];
    modal(n.kind, div('stack', line(join([n.date || 'Date unclear', n.status, n.topic])),
      line(n.text,'pre'), n._terms&&line('Additional source text and navigation labels','eyebrow'), n._terms&&line(n._terms,'pre'), line(join([n.source, n.author, n.specialty]) || 'No source details recorded.'),
      data.ledger?.origins && sourced(n) && line(join([Ledger.origin(data,n.id)?.issuer, Ledger.origin(data,n.id)?.originalId])),
      n.visitId && (visit ? button('Open linked ' + visit.kind.toLowerCase(), () => noteDetail(visit)) : line('Linked visit unavailable.')),
      linkedEpisode && button('Open episode of care',()=>noteDetail(linkedEpisode),'small'),
      !!related.length && div('stack', title('Visits in this episode','h3'),
        related.map(item=>button(join([item.date,Ledger.encounter(data,item).kind,item.topic]),()=>noteDetail(item),'small'))),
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
  // A changed collection key would look like a new draw in the import review.
  // Correct only the selected row, retaining its former details in History.
  function reviewCorrection(previous, row, back) {
    const original = data;
    const next = Vault.repair(original, previous, row);
    const before = visitKey(previous);
    const link = original.links?.find(l => l.key === before);
    const visit = link && original.notes.find(n => n.id === link.visitId && isEncounter(n));
    if (link && !visit) throw Error('Recheck the missing visit link before correcting this result.');
    const decision = link && select('Documented visit link', [['', 'Choose what to do with this link'],
      ['keep', 'Keep the link and lab setting'], ['remove', 'Remove the link and lab setting']], '');
    if (decision) decision.required = true;
    const changed = {
      date:'Collection date', time:'Time', source:'Source or lab', test:'Test name',
      specimen:'Specimen', panel:'Panel', code:'Code', status:'Reported status', value:'Result',
      unit:'Unit', low:'Reference low', high:'Reference high', flag:'Reported flag', note:'Report note'
    };
    const value = text => text ? div('pre', text) : el('em', {}, 'Blank');
    const changes = Object.entries(changed).filter(([key]) => previous[key] !== row[key])
      .map(([key,label]) => el('tr', {}, el('th', {scope:'row'}, label),
        cell(value(previous[key])), cell(value(row[key]))));
    const entry = {kind:'new', row, index:-1};
    // An earlier version can match at the same time as a different current draw.
    const matches = [{rows:original.rows.filter(r => r !== previous), history:[]},
      {rows:[], history:original.history}].map(set => Intake.analyze(set, [entry]).get(entry))
      .filter(Boolean).map(match => ({...match, verified:input('checkbox', {required:true})}));
    const confirm = input('checkbox', {required:true});
    const lost = original.focus && next.focus.keys.length < original.focus.keys.length;
    const outside = original.focus?.start && (row.date < original.focus.start || row.date > original.focus.end);
    modal('Review correction', form('Apply correction', () => {
      if (data !== original) throw Error('The open record changed. Reopen the result and check it again.');
      if (!confirm.checked || matches.some(m => !m.verified.checked))
        throw Error('Verify the correction against the original report.');
      if (link && !['keep','remove'].includes(decision.value)) throw Error('Review the visit link before applying.');
      const keep = decision?.value === 'keep';
      const reviewed = keep ? {...next, links:[...next.links, {...link, key:visitKey(row)}]} : next;
      validateSize(reviewed);
      Vault.record(reviewed);
      const outcome = link ? (keep ? ' Visit link kept.' : ' Visit link removed.') : '';
      return () => commit(reviewed, 'trends',
        'One result corrected. The previous version is in History.' + outcome + ' Check the save status before closing.', row);
    }, div('row between', line('Record · ' + row.patient, 'eyebrow'),
      button('Back to entry', back, 'small quiet', 'back')),
    table('Changes to this result', ['Field', 'Current', 'Proposed'], changes),
    div('panel stack', line('After correction', 'eyebrow'), summaryOf(row)),
    previous.status === 'corrected' && row.status !== 'corrected' &&
      line('The current report is marked corrected. Check that you have the latest version.', 'notice'),
    matches.map(match => div('panel stack', tag(match.from === 'history' ? 'Check an earlier version' : 'Check another current result', true),
      line(match.reason), summaryOf(match.row),
      check(match.from === 'history' ? 'I verified this correction against the latest report.'
        : 'I verified that the other result is a separate measurement.', match.verified))),
    line('This replaces one result. The previous version moves to History and stays out of charts and visit summaries.', 'notice'),
    visit && div('panel stack', title('Current visit link', 'h3'),
      line(join([visit.date, visit.through, visit.encounterKind || visit.kind, visit.topic, visit.source,
        link.lab ? 'Marked as a lab result' : 'No lab designation'])),
      el('details', {}, el('summary', {}, 'Visit note'), line(visit.text, 'pre')),
      line('Keep this link only if the report connects this measurement to this visit.'),
      field('Documented visit link', decision)),
    picked.has(previous) && line('Select the corrected result again to include it in your visit summary.'),
    lost && line('The previous test will leave My focus because no matching results remain. Check your saved tests.'),
    outside && line('The corrected date falls outside the dates saved in My focus.'),
    check('I checked the report and confirmed this is the same measurement for the same person.', confirm)), true);
  }
  function manualForm(previous, back) {
    const controls = {};
    const textField = (key, name, max, options = {}) => {
      const control = input('text', { maxlength: max, value: previous?.[key] || '', ...options,
        readonly: key === 'patient' && !!alias() });
      controls[key] = control;
      return field(name, control);
    };
    const tests = [...new Set([...Catalog.examples, ...data.rows.map(row => row.test)])];
    const required = { required: true };
    controls.status = select('Result status', [['final', 'Final'], ['corrected', 'Corrected'], ['missing', 'Missing']],
      previous?.status || 'final', toggleMissing);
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
      // A textarea normalizes line endings. Keep an untouched report note exact.
      if (previous && raw.note === previous.note.replace(/\r\n?/g, '\n')) raw.note = previous.note;
      const row = Intake.row(raw);
      checkAlias(row.patient);
      if (previous && (!data.rows.includes(previous) || sourceInfo(previous).id))
        throw Error('Reopen an editable result before making a correction.');
      if (previous && visitKey(previous) !== visitKey(row))
        return () => reviewCorrection(previous, row, back);
      const stage = data.ledger ? Ledger.stage(data,[row]) : Intake.stage(data.rows, [row]);
      return () => review(stage, back);
    }, line(previous ? 'Check the collection details and status against the original report. For a separate draw, cancel and choose Add data.'
        : 'Copy one reported result exactly. Use a note for an estimate or a value you remember.'),
    div('grid two',
      textField('patient', 'Record alias *', 80, { ...required, value: alias(), placeholder: 'One alias per person' }),
      textField('source', 'Source or lab *', 160, required)),
    div('grid two', textField('date', 'Collection date *', 10, { ...required, type: 'date' }),
      textField('time', 'Time (24-hour clock)', 24, { placeholder: 'HH:MM' })),
    div('grid two', textField('test', 'Test name *', 160, { ...required, list: 'test-names' }),
      field('Result status *', controls.status)),
    el('datalist', { id: 'test-names' }, tests.map(value => el('option', { value }))),
    div('grid three', textField('value', 'Result *', 32, { placeholder: 'Include < or > if shown' }),
      textField('unit', 'Unit *', 48), textField('flag', 'Reported flag', 80)),
    div('grid two', textField('low', 'Reference low', 32), textField('high', 'Reference high', 32)),
    el('details', { open: !!previous }, el('summary', {}, 'Specimen, panel, code and report note'),
      div('stack', div('grid three', textField('specimen', 'Specimen', 160),
        textField('panel', 'Panel', 160), textField('code', 'Code', 160)),
      field('Report note (private)', controls.note))),
    line('Use the same alias and source spelling each time. Include the time to distinguish separate draws. Missing results need no value or unit.'));
    toggleMissing();
    return f;
  }
  function editResult(row) {
    if (demo || !data.rows.includes(row)) return;
    if (sourceInfo(row).id) return notify(protectedMessage);
    const show = () => modal('Correct result', draft, true);
    const draft = manualForm(row, show);
    show();
  }
  function importForm(fhir, packageContext) {
    const system = fhir && input('text', {maxlength:256,autocapitalize:'off',placeholder:'Usually detected from the export'});
    const label = fhir && input('text', {maxlength:512,placeholder:'FHIR export'});
    const source = fhir && el('details', {}, el('summary', {}, 'Source details if needed'),
      div('stack',line('The viewer reads the issuing system from the file when possible. If the file only uses local identifiers, verify the system with the provider and use the same label for every update.'),
        field('Issuing system',system),field('Document label',label),
        line('You can usually leave the document label blank. Reuse a custom label when repeating the same export. Leave out names and sign-in links.')));
    const hint = fhir && line('Import supported results, visits, reports, episodes and medication records together. Nothing is added until you check the source and confirm.');
    const mode = fhir && select('FHIR import type', [['full','Full record · FHIR R4'],['basic','Basic results only']], 'full',()=>{
      const basic=mode.value==='basic';
      source.hidden=basic;
      hint.textContent=basic ? 'Use a single Observation or a collection of simple results up to 4 MiB. Visit links, panels and medication records require Full record.'
        : 'Review supported entries from one FHIR R4 export up to 512 MiB. Confirm the person and source before applying.';
    });
    const file = input('file', { accept: fhir ? '.json,application/json' : '.csv,text/csv', required: true });
    // A custom source and document label describe only the chosen export.
    let pickedFile = false;
    if (fhir) file.addEventListener('change',()=>{
      if (pickedFile) system.value = label.value = '';
      pickedFile = !!file.files.length;
    });
    return form('Review file', async current => {
      if (Ledger.labeled(data)) throw Error('Use a matching fictional package for updates to this practice record.');
      // The analysis export can exceed the intake limit. Inspect only its
      // header in that case, without raising the limit or parsing a partial file.
      const selected = file.files[0];
      if (fhir && mode.value==='full') {
        const raw = await readFile(file,512);
        if (!current()) return;
        if (!globalThis.crypto?.subtle) throw Error('Use a full browser with Web Crypto to check and save this record.');
        if (/^[\s\uFEFF]*\{\s*"format"\s*:\s*"lhv-intake-1"/.test(raw))
          throw Error('This is a prepared package. Choose EHR files and select this file again.');
        const issuer=system.value.trim();
        if (issuer && (/[?#@]/.test(issuer) || /^(?!https:)[a-z][a-z0-9.+-]*:\/\//i.test(issuer))) {
          source.open=true;
          throw Error('Use a verified system label or an HTTPS service base without sign-in details, parameters or fragments.');
        }
        let pkg;
        try {
          pkg=await Fhir.parse(raw,{issuer,profile,enrich:true,document:label.value.trim()||'FHIR export'});
        } catch (err) {
          if (!current()) return;
          if (/issuer|system label|server base|namespace/i.test(err.message)) source.open=true;
          throw Error(err.message+' No changes were made. Check Source details if needed. For a single simple Observation, choose Basic results only.');
        }
        if (!current()) return;
        return PackageReview.stage(packageContext,pkg);
      }
      if (!fhir && selected?.size > 4 * 1024 * 1024) {
        const prefix = await selected.slice(0, 4096).text().catch(() => '');
        if (!current()) return;
        Insights.checkCsvHeader(prefix);
      }
      const text = fhir ? await readFile(file, 4) : selected;
      if (!current()) return;
      return stageFlatFile(text, fhir);
    }, title(fhir ? 'FHIR JSON' : 'CSV results', 'h3'),
    fhir ? div('stack',
      field('Import type',mode),hint,source)
         : div('stack', line('Choose a completed template or the CSV from Changes → Export for re-import. Export all results creates a separate analysis file. To reopen your dashboard, choose Open encrypted file.'),
           line('Use the template headers. Include patient, date (YYYY-MM-DD), test, value and source. Numeric results need a unit. For a missing result, leave value blank and use status missing.'),
           div('row', button('Download CSV template', () => download('results-template.csv', Intake.template, 'text/csv;charset=utf-8'), 'small', 'download'))),
    fhir && line('Different providers may use the same patient ID for different people. Check the source and person before importing.', 'notice'),
    alias() && line('The ' + (fhir ? 'subject reference' : 'patient column') + ' must match ' + alias() + '.', 'notice'),
    field(fhir ? 'FHIR file (.json)' : 'Results file (.csv)', file),
    line(fhir ? 'One person per file. Full records can be up to 512 MiB, with at most 1,000,000 current results and 100,000 clinical entries per FHIR file. For ZIP files, choose EHR files.'
      : 'One person per record. UTF-8 files up to 256 MiB and 1,000,000 results, subject to memory and saved record size. The viewer skips uncertain matches.'));
  }
  async function stageFlatFile(text, fhir, guide) {
    if (!text) throw Error('Choose a nonempty local file.');
    if (Ledger.labeled(data)) throw Error('Use a matching fictional package for updates to this practice record.');
    if (!fhir) Insights.checkCsvHeader(typeof text === 'string' ? text :
      new TextDecoder().decode(await text.slice(0,4096).arrayBuffer()));
    let rows;
    if (fhir) {
      try { rows = Intake.fhir(text); }
      catch (err) {
        throw Error(err.message + ' Keep the original intact. Ask for a complete FHIR R4 JSON export with source identifiers.');
      }
    } else rows = typeof text === 'string' ? Intake.csv(text) : await Intake.csvFile(text);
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
    return () => confirmFlatFile(stage, fhir, guide);
  }
  // Flat files cannot prove revision order. Admit only unambiguous new
  // rows. Keep the source record unchanged when a file repeats a result.
  function confirmFlatFile(entries, fhir, guide) {
    const alerts = Intake.analyze(data,entries);
    const additions = entries.filter(e => e.kind==='new' && !alerts.has(e)).map(e=>e.row);
    const same = entries.filter(e => e.kind==='duplicate').length;
    const skipped = entries.length - additions.length - same;
    const patient = entries[0].row.patient;
    const confirm = input('checkbox',{required:true});
    const totals = join([additions.length+' new',same+' unchanged',skipped+' skipped']);
    const sources = [...new Set(entries.map(e => e.row.source))];
    const dates = entries.map(e => e.row.date).sort();
    const period = dates[0] === dates.at(-1) ? dates[0] : dates[0] + ' to ' + dates.at(-1);
    const summary = div('stack intake-summary',
      guide && guide.header(4),
      guide && line('This file provides results only. Check the chart, dates and skipped entries before importing. Notes and visit details need separate records.'),
      div('intake-charts stack',line(fhir ? 'Basic FHIR results' : 'CSV results','eyebrow'),
        title(patient,'h3'),line(join([count(entries.length,'result'), period])),
        line(join(sources.slice(0,3))),sources.length > 3 && el('details',{},
          el('summary',{},count(sources.length-3,'more source')),line(join(sources.slice(3))))),
      profile && line('Check the person against this dashboard · '+join([profile.name,profile.birthDate]),'notice'),
      line(totals),
      line('These results lack stable source IDs for tracking corrections. Check the person and source against the original report.'),
      skipped>0 && line('Uncertain or conflicting entries were skipped. Saved values stay unchanged. Use the full EHR export to check revisions.','notice'));
    const content = additions.length ? form('Import results',async ()=>{
      if (!confirm.checked) throw Error('Confirm these results belong to the same person.');
      const next = {...data,rows:[...data.rows,...additions],patient};
      await Dimensions.loadLabs(next.rows);
      validateSize(next);
      Vault.record(next);
      const batch=[new Date().toISOString()+' · '+(fhir?'Basic FHIR':'CSV'),totals,period||'Check the source dates.','Results only. No separate notes or visits.'];
      const updated=Enrich.validate({...book,batches:Enrich.prependReceipt(book,batch)});
      validateSize({...next,enrichment:updated});
      return () => {book=updated;saveFile(commit(next,'trends',totals+'. Open Record review to check coverage.',additions[0]),!!guide);};
    },summary,check('I checked that the results and any open record belong to the same person.',confirm))
      : div('stack',summary,line('The current record is unchanged.'),button('Done',dismiss,'primary'));
    modal('Confirm results file',content,true);
  }

  function setupProfile(helping,skip) {
    const name=input('text',{required:true,maxlength:100}), birthDate=input('date'), aliasOnly=input('checkbox');
    const setup=form('Continue to records',(_,submitter)=>{
      if (!name.value.trim()) throw Error('Enter a name or alias.');
      if (birthDate.validity.badInput || (birthDate.value && (!Intake.calendar(birthDate.value) || new Date(birthDate.value)>new Date())))
        throw Error('Check the birth date or leave it blank.');
      const identity={name:name.value.trim(),birthDate:birthDate.value,helping,aliasOnly:aliasOnly.checked};
      const record=Vault.record({...blank(),patient:'Local-profile',profile:identity});
      const empty=submitter?.classList.contains('save-empty');
      return ()=>{start(record,false);markDirty();if (empty) saveFile(); else skip();};
    },line('These details stay in this tab until you save. Stop screen sharing now.'),
    field('Name or alias',name),check('I’m using an alias. Skip name comparisons.',aliasOnly),
    field('Birth date (optional)',birthDate),
    line('When available, the MyChart XML and FHIR readers compare names and full birth dates. Always check the person yourself.'),
    button('Continue without a profile',skip,'quiet'));
    setup.lastElementChild.append(el('button',{type:'submit',class:'btn save-empty'},'Save an empty dashboard'));
    modal('Create your dashboard',setup);
  }
  function guidedImport() {
    if (demo || galleryOnly || remoteCopy || (!active && savedPage) || !encryptionAvailable()) return;
    const empty=profile && !data.rows.length && !data.notes.length && !data.ledger;
    Onboarding.start(context(),active && !empty,openFile,actions.rehearsal,setupProfile,empty ? profile.helping : undefined);
  }
  // These totals describe this selection before comparison with the open dashboard.
  // Keep the longer receipt and conflict evidence available in small pages.
  function cdaPreview(doc,receipt,omitted,references) {
    const {categories,totals,issues,conflicts,identity,summary}=doc.review;
    const number=n=>n.toLocaleString('en-US');
    const fields=[['found','Found'],['repeated','Repeats'],['ready','Ready'],['held','Held'],['skipped','Skipped']];
    const counts=r=>join(fields.filter(([key])=>r[key]).map(([key,label])=>number(r[key])+' '+(key==='repeated'&&r[key]===1?'repeat':label.toLowerCase())));
    const pages=(label,rows,renderRow)=>{
      if(!rows.length)return null;
      const list=el('ul',{class:'cda-review-list',tabindex:'-1','aria-label':label});
      const box=div('cda-pages');
      function draw(page){
        const start=page*12;
        list.replaceChildren(...rows.slice(start,start+12).map((item,i)=>el('li',{},renderRow(item,start+i))));
        box.replaceChildren(list);
        if(rows.length>12)box.append(pager(page,rows.length,12,n=>{draw(n);list.focus();}));
      }
      draw(0);
      return box;
    };
    const section=(label,...body)=>el('details',{},el('summary',{},label),div('stack',body));
    const date=summary.first&&summary.last&&summary.first!==summary.last
      ?summary.first+' to '+summary.last:summary.first||summary.last;
    const unverified=doc.documents-identity.matched;
    const exclusions=issues.filter(i=>i.skipped);
    const notices=issues.filter(i=>!i.skipped);
    const issue=i=>[el('strong',{},i.domain+' · '+number(i.count)),line(i.reason),
      i.examples?.length?el('details',{},el('summary',{},'Source examples'),pages('Source examples',i.examples,v=>v)):null];
    return div('cda-review stack',
      title('What the viewer found','h3'),
      date && line('Dated entries ready for comparison · '+date),
      doc.checkNames && line('The names differ across these documents or from the dashboard. Stop and confirm the correct person. A matching birth date alone is insufficient.','notice'),
      line(count(doc.documents,'clinical document')+' in this selection. Repeats count each extra copy.'),
      el('dl',{class:'cda-figures'},fields.map(([key,label])=>div(key,
        el('dt',{},label),el('dd',{},number(totals[key]))))),
      line('Ready entries have no conflicting versions within these files. Compare them with your dashboard below.'),
      summary.components>0&&line('Result details stay with their observations. They count here without adding separate chart points.'),
      unverified>0 && line('Check the person on every original. The index could not confirm the patient identifier for '+
        count(unverified,'document')+'. Only continue if all belong to this person.','notice'),
      totals.held>0 && line('Held entries need review. They cannot supply a current result. Check earlier copies in your dashboard against the originals.','notice'),
      (totals.skipped>0||omitted.length>0||notices.length>0) && line('Some information needs review. Check exclusions and keep the original files.','notice'),
      references?.unavailable>0 && line('Some offline references could not be read. Check the original reports.','notice'),
      section('Review imported information',
        line('Ready for comparison · '+join([number(summary.observations)+(summary.observations===1?' observation':' observations'),number(summary.clinical)+(summary.clinical===1?' clinical entry':' clinical entries'),
          number(summary.components)+(summary.components===1?' result detail':' result details'),!date&&'No dated entries'])),
        summary.observations>0 && line('Measurements · '+number(summary.numeric)+' numeric ('+number(summary.withRange)+' with a reference range), '+
          number(summary.textOnly)+' text only ('+number(summary.unitless)+' quantities without units), '+number(summary.missing)+' missing.'),
        pages('Entries by category',categories,r=>[el('strong',{},r.domain),line(counts(r))])),
      section('View excluded information',
        line('A skipped entry stays out of the structured record. Its wording may still appear in searchable section text.'),
        !omitted.length&&!issues.length&&!totals.held&&!totals.skipped && line('No exclusions were reported. Check for missing records against the original export.'),
        pages('File coverage',omitted,v=>v),
        exclusions.length>0&&title('Skipped entries','h4'),pages('Reasons for skipping entries',exclusions,issue),
        notices.length>0&&title('Other coverage notices','h4'),
        notices.length>0&&line('These counts can overlap other categories. Do not add them to the skipped total.'),
        pages('Other coverage notices',notices,issue),
        conflicts.length>0&&title('Held for review','h4'),
        pages('Conflicting entries',conflicts,(parts,i)=>el('details',{},el('summary',{},'Conflicting entry '+(i+1)),pages('Conflicting versions',parts,v=>v)))),
      section('Show technical details',
        line('Patient identifiers compared between the XDM index and the clinical document headers.'),
        line(join(Object.entries(identity).map(([name,n])=>name+' · '+number(n)))),
        line(receipt[0]),line(receipt[1]),pages('Import and enrichment report',Enrich.receiptLines(receipt),v=>v)));
  }
  function addData(initial = 'package', guide = null) {
    if (demo) return;
    const drafts = new Map();
    function show(mode) {
      const back = () => show(mode);
      const packageContext={...context(),profile,backgroundDecode,checkAlias,validateSize,guide,helping:!!guide?.helping,
          stageFlatFile:(raw,basic)=>stageFlatFile(raw,basic,guide),
          enrich: (next,wrappers) => {
            const prior = next.agentLabels || [];
            const retained=Agent.prune(next,[...wrappers.flatMap(w=>Agent.verify(w)),...prior]);
            const labels = Agent.prune(next,[...retained,...Agent.suggest(next,retained)]);
            if (!labels.length || JSON.stringify(labels) === JSON.stringify(prior)) return next;
            return Vault.record({...next,agentLabels:labels});
          },
          report:async (plan,evidence)=>{
            await Dimensions.loadLabs(plan.next.rows);
            const updated=await Enrich.automatic(Enrich.merge(book,plan,evidence));
            const references=typeof Clinical!=='undefined' && Clinical.prepare
              ? await Clinical.prepare(updated,plan.next) : null;
            const b=updated.batches[0];
            // Keep the accepted coverage receipt, never rejected filenames or reference indexes.
            const notice=evidence.some(doc=>doc.format==='CDA')?'Coverage notice · ':'File skipped · ';
            const omitted=(plan.omissions||[]).map(item=>notice+item);
            const lookups=[];
            if(references?.checked)lookups.push('Whole dashboard · '+count(references.checked,'distinct offline lookup')+' attempted. A lookup can return no match.');
            if(references?.unavailable)lookups.push('Offline lookups unavailable · '+references.unavailable+'. Check original reports.');
            b.splice(2,0,...omitted,...lookups);
            Enrich.validate(updated);
            validateSize({...plan.next,enrichment:updated,...(profile?{profile}:{})});
            if(plan.next===data && (plan.retainReview||JSON.stringify(book.facts)!==JSON.stringify(updated.facts)||
              JSON.stringify(book.conflicts)!==JSON.stringify(updated.conflicts)))plan.next={...data};
            const cda=evidence.find(doc=>doc.format==='CDA'&&doc.review);
            if(cda)return {book:updated,preview:cdaPreview(cda,b,omitted,references)};
            const coverage=new Map();
            for(const doc of evidence)for(const [key,n] of doc.counts){
              if(doc.format==='CDA'||/^(Document bodies |Report attachments |Report conclusions |Observation panels |References )/.test(key))
                coverage.set(key,(coverage.get(key)||0)+n);
            }
            return {book:updated,preview:div('stack',
              (coverage.size || references?.unavailable) ? div('stack intake-charts',
                title('Check import coverage','h3'),
                ...[...coverage].map(([key,n])=>line(key+' · '+n,/skipped|missing|outside|excluded|unsupported|without|absent|lacking/i.test(key)&&n?'notice':'muted')),
                references?.unavailable ? line(lookups.at(-1),'notice') : null,
                line('These counts describe the incoming files, including repeats. Keep the originals.')) : null,
              el('details',{},el('summary',{},'Import and enrichment report'),
                line(b[0]),line(b[1]),line('Check each source and date range. After saving, open Record review for vocabulary, medication histories and omissions.'),
                ...b.slice(2).map(s=>line(s))))};
          },
          accept: (next,stats,updated,newProfile) => {
            if (next === data) {dismiss(); notify('The current record is unchanged.'); return;}
            if (!profile && newProfile) profile=newProfile;
            if(updated)book=updated;
            const lost = (data.focus?.keys.length||0) - (next.focus?.keys.length||0);
            resetViews(); dayRange = null;
            const message = commit(next,next.rows.length ? (data.rows.length ? 'changes' : 'trends') : 'notes',
              'Added to this tab. Save to keep these changes. Open Record review to check coverage. ' + join([count(stats.files,'file'),stats.added+' new',stats.updated+' updated',
                stats.unchanged+' unchanged',stats.older+' older or blocked',stats.held+' held',
                count(stats.withdrawn,'withdrawal'),count(stats.warnings,'source notice')]) +
              '. Counts describe import activity across files. Check the original reports for omissions.' +
              (lost ? ' Recheck your saved tests.' : ''));
            if (data.focus) restoreFocus();
            saveFile(message,!!guide);
          }};
      if (!drafts.has(mode)) drafts.set(mode, mode === 'manual' ? manualForm(null, back)
        : mode === 'package' ? PackageReview.inputForm(packageContext)
        : mode === 'note' ? noteForm() : importForm(mode === 'fhir', packageContext));
      const tabs = div('tabs', [['package', 'EHR files'], ['fhir', 'FHIR'], ['csv', 'CSV'], ['manual', 'Manual'], ['note', 'Note']]
        .filter(([id]) => !Ledger.labeled(data) || !['csv','fhir'].includes(id)).map(([id, name]) =>
        el('button', { type: 'button', 'aria-current': String(mode === id), 'aria-pressed': String(mode === id),
          onclick: () => show(id) }, name)));
      const main = mode === 'package';
      const methods = el('details', {class:'intake-methods',open:!main},
        el('summary',{},'Advanced options'),tabs);
      const available = globalThis.crypto?.subtle && globalThis.crypto.getRandomValues;
      const draft = drafts.get(mode);
      if (main && !draft.querySelector('.intake-methods')) draft.querySelector('.actions').prepend(methods);
      const heading = mode === 'note' ? 'Add a note' : mode === 'manual' ? 'Add a result' : 'Import medical records';
      modal(active ? 'Add data' : heading,
        div('stack intake-flow',
          !available && line('This browser cannot save encrypted files here. Open the app in a browser with Web Crypto before entering private records.', 'notice'),
          main && snapshot && div('row',button('Create Backup',backupCopy,'small'),
            line('Before importing, keep a dated backup of the last save. Unsaved edits are excluded. Check Downloads.')),
          main && guide && guide.header(3),

          !main && methods,
          !active && !main && available && line('Keep a separate dashboard for each person. Save an encrypted copy before leaving. Check the AutoSave status before closing.', 'notice'),
          draft,
          main && !Ledger.labeled(data) && div('row',
            !active && guide?.profileSetup && button('Enter a name or alias',guide.profileSetup,'small'),
            button('Help me get my records',guide?.portal || (()=>Onboarding.start(context(),active,openFile,actions.rehearsal,setupProfile,!!profile?.helping)),'small quiet'))), true);
    }
    show(initial);
  }

  function reviewIssue(row) {
    const issue = Dimensions.coding(row).issue;
    return issue && line(issue,'notice');
  }
  const displaySources = new WeakMap();
  function friendlySource(row) {
    let label=displaySources.get(data.rows);
    if(!label){label=Dimensions.sourceLabels(data.rows);displaySources.set(data.rows,label);}
    const reported=Ledger.displaySource(row), friendly=label(row.source);
    return friendly!==row.source && reported.startsWith(row.source) ? friendly+reported.slice(row.source.length) : reported;
  }
  function friendlyIssuer(row) {
    const issuer=row._meta?.issuer;
    if(!issuer || issuer===row.source)return '';
    return displaySources.get(data.rows)?.(issuer) || Dimensions.sourceLabels([row])(issuer);
  }
  function summaryOf(row) {
    return div('stack', title(row.test, 'h3'), line(join([when(row), friendlySource(row), Dimensions.specimenLabel(row.specimen), row.panel, row.code])),
      el('details',{},el('summary',{},'Original source and specimen'),line(join([row.source,row._meta?.issuer!==row.source&&row._meta?.issuer])),line('Reported specimen · '+(row.specimen||'Not reported'))),
      Dimensions.unitlessQuantity(row)&&line('Numeric source value retained without a reported unit. Not plotted or calculated.','notice'),
      div('row', el('strong', {}, valueOf(row)), tag(row._meta?.qualitative?'Qualitative':row.status), row.flag && tag(row.flag, true)),
      reviewIssue(row),
      line('Reference interval · ' + interval(row) + (row.unit ? ' ' + row.unit : '')),
      row._meta?.bodySite && line('Body site · '+row._meta.bodySite),
      row._meta?.interpretation && line('Source interpretation (system | code) · '+row._meta.interpretation),
      row._meta?.collected && line('Specimen collected · '+row._meta.collected),
      row._meta?.effective && line('Observation effective time · '+row._meta.effective),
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
    const original = data;
    const alerts = Intake.analyze(data, entries);
    const conflicts = entries.filter(e => e.kind === 'conflict');
    const possible = entries.filter(e => e.kind === 'new' && alerts.has(e));
    const fresh = entries.filter(e => e.kind === 'new' && !alerts.has(e));
    const duplicates = entries.filter(e => e.kind === 'duplicate');
    const decisions = [...conflicts, ...possible];
    const ordered = [...decisions, ...fresh, ...duplicates];
    const numbers = new Map(entries.map((e, i) => [e, i + 1]));
    const links = new Map((data.links || []).map(l => [l.key, l]));
    const visits = new Map(data.notes.filter(isEncounter).map(n => [n.id, n]));
    // On a replay after a corrected collection time or label, compare against
    // the current result using only the stored repair or source identity.
    const successors = new Map();
    if (possible.some(e => alerts.get(e).kind === 'replay')) {
      const byKey = new Map(data.rows.map(r => [visitKey(r), r]));
      for (const r of data.repairs || []) successors.set(r.index, byKey.get(r.key));
      const byId = new Map((data.ledger?.results || []).map(r => [r.meta.id, data.rows[r.index]]));
      for (const r of data.ledger?.archives || []) successors.set(r.index, byId.get(r.meta.id));
    }
    // Keep choices across pages. Nothing in the record changes during preview.
    const choices = new Map(decisions.map(e => {
      const current = e.kind === 'conflict' && data.rows[e.index];
      const link = current && links.get(visitKey(current));
      const alert = alerts.get(e);
      return [e, { current, link, alert, protectedRow: current && !!sourceInfo(current).id,
        older: alert?.kind === 'replay' || alert?.kind === 'reverse',
        action: '', visit: '', verified: false }];
    }));
    const pageSize = 10;
    const listing = div('stack');
    const progress = el('p', { class: 'notice', role: 'status' });
    const confirm = input('checkbox', { required: true });
    function resolved(e) {
      const c = choices.get(e);
      if (c.action === (c.current ? 'keep' : 'skip')) return true;
      if (c.older && !c.verified) return false;
      if (!c.current) return c.action === 'add';
      return c.action === 'replace' && !c.protectedRow && (!c.link || ['keep','remove'].includes(c.visit));
    }
    function update() {
      const done = decisions.filter(resolved);
      const added = fresh.length + done.filter(e => choices.get(e).action === 'add').length;
      const replaced = done.filter(e => choices.get(e).action === 'replace').length;
      const skipped = duplicates.length + fresh.length + done.length - added - replaced;
      progress.textContent = join([decisions.length - done.length + ' to resolve', added + ' to add',
        replaced + ' to replace', skipped + ' to skip across all pages']);
    }
    function decide(e) {
      const {row} = e, c = choices.get(e);
      const {current, alert, link, protectedRow, older} = c;
      const corrected = alert?.kind === 'replay' && !current && successors.get(alert.index);
      const other = current || corrected || alert.row;
      const label = corrected ? 'Current result after correction' : current ? 'Current result' : alert.from === 'batch' ? 'Incoming #' + (alert.index + 1)
        : alert.from === 'history' ? 'Earlier result in History' : 'Current result';
      const caption = alert?.kind === 'replay' ? 'Previously replaced result' : older ? 'Could undo a correction'
        : current ? 'Same collection details' : 'Possible duplicate';
      const changes = Object.keys(row).filter(k => row[k] !== other[k]).map(k => {
        // Optional collection fields otherwise appear without labels in the summary.
        if (['time', 'code', 'specimen', 'panel'].includes(k)) return k + ' (' + (other[k] || 'blank') + ' → ' + (row[k] || 'blank') + ')';
        return k;
      });
      const name = row.test + ' ' + when(row) + ' · #' + numbers.get(e);
      const options = current ? [['keep', 'Keep existing result']] :
        [['skip', 'Skip this entry'], ['add', 'Add as a separate result']];
      if (current && !protectedRow) options.push(['replace', 'Replace and retain prior result']);
      const followup = div('stack');
      function showChecks() {
        const replacing = c.action === 'replace';
        const checks = [];
        if (older && (replacing || c.action === 'add')) {
          checks.push(check(replacing
            ? 'I checked the original report and intend to replace the current result with this version.'
            : 'I checked the original report and confirmed a separate draw despite the match in History.',
          input('checkbox', {checked: c.verified, onchange: event => { c.verified = event.target.checked; update(); }})));
        }
        if (replacing && link) {
          checks.push(field('Documented visit link', select('Visit link for ' + name,
            [['', 'Choose what to do with this link'], ['keep', 'Keep the link and lab setting'],
              ['remove', 'Remove the link and lab setting']], c.visit, event => { c.visit = event.target.value; update(); })));
        }
        followup.replaceChildren(...checks);
        followup.hidden = !checks.length;
      }
      const action = select('Decision for ' + name, [['', 'Choose how to resolve'], ...options], c.action, event => {
        c.action = event.target.value;
        c.visit = '';
        c.verified = false;
        showChecks();
        update();
      });
      showChecks();
      const visit = link && visits.get(link.visitId);
      return div('panel stack', tag(caption, true),
        alert && line(alert.reason, 'notice'),
        div('grid two', div('stack', line(label, 'eyebrow'), summaryOf(other)),
          div('stack', line('Incoming #' + numbers.get(e), 'eyebrow'), summaryOf(row))),
        !!changes.length && line('Different fields · ' + changes.join(', ')),
        visit && div('stack', line('Current visit link', 'eyebrow'),
          line(join([visit.date, visit.through, visit.encounterKind || visit.kind, visit.topic, visit.source,
            link.lab ? 'Marked as a lab result' : 'No lab designation'])),
          el('details', {}, el('summary', {}, 'Visit note'), line(visit.text, 'pre')),
          !protectedRow && line('Keep this link only if the report connects this measurement to this visit.')),
        protectedRow && line(protectedMessage, 'notice'),
        field(current ? 'Which version should stay current?' : 'Only add a separately documented result', action), followup);
    }
    function draw(page) {
      const cards = ordered.slice(page * pageSize, (page + 1) * pageSize).map(e => {
        if (choices.has(e)) return decide(e);
        const row = e.row;
        return el('details', { class: 'list-item', open: ordered.length === 1 },
          el('summary', {}, join([e.kind === 'duplicate' ? 'Exact repeat · skip' : 'New', when(row), row.test, valueOf(row)])),
          summaryOf(row));
      });
      listing.replaceChildren(...cards);
      const nav = pager(page, ordered.length, pageSize, changePage);
      if (nav) listing.append(nav);
    }
    function changePage(page) {
      draw(page);
      listing.querySelector('select, summary')?.focus({ preventScroll: true });
      listing.scrollIntoView({ block: 'start' });
    }
    draw(0);
    update();
    const preface = div('stack', div('row between', line('Record · ' + ordered[0].row.patient, 'eyebrow'),
      button('Back to entry', back, 'small quiet', 'back')),
      line(join([fresh.length + ' new', decisions.length + ' for review', count(duplicates.length, 'exact repeat') + ' skipped'])),
      fhir && line('The same ID can refer to different people at different providers. Confirm the original source and person for every entry.', 'notice'),
      !!possible.length && line('Skip repeats and uncertain matches. To fix collection details, skip this copy and choose Correct result on the saved entry. For a package result, use a revised package.', 'notice'),
      !!conflicts.length && line('For separate draws, go back and check the collection details. A replacement moves the prior result to History and removes it from your visit summary. Select the replacement again if needed.', 'notice'),
      listing);
    const content = fresh.length || decisions.length ? form('Apply reviewed results', () => {
      if (data !== original) throw Error('The open record changed. Review the entries again.');
      if (!confirm.checked) throw Error('Check the entries and confirm the person before applying.');
      const unfinished = decisions.findIndex(e => !resolved(e));
      if (unfinished !== -1) {
        draw(Math.floor(unfinished / pageSize));
        throw Error('Complete the decision and any extra checks for incoming #' + numbers.get(decisions[unfinished]) + ' on this page.');
      }
      const rows = [...data.rows], history = [...data.history];
      const removed = new Set();
      let replacements = 0, kept = 0, chosen;
      for (const e of conflicts) {
        const c = choices.get(e);
        if (c.action !== 'replace') continue;
        const prior = rows[e.index];
        if (sourceInfo(prior).id) throw Error(protectedMessage);
        if (c.link) {
          if (c.link.key !== visitKey(e.row)) throw Error('Collection details changed. Review the visit link again.');
          if (c.visit === 'keep') kept++;
          else removed.add(c.link.key);
        }
        history.push(prior);
        rows[e.index] = e.row;
        chosen ||= e.row;
        replacements++;
      }
      const additions = entries.filter(e => e.kind === 'new' && (!choices.has(e) || choices.get(e).action === 'add'));
      const skipped = entries.length - additions.length - replacements;
      if (!additions.length && !replacements) return () => { dismiss(); notify('No changes applied. ' + skipped + ' skipped.'); };
      for (const e of additions) rows.push(e.row);
      const next = { ...data, rows, history, patient: rows[0].patient };
      if (data.links) next.links = data.links.filter(l => !removed.has(l.key));
      let lost = 0;
      if (data.focus) {
        const series = new Set(rows.map(r => Ledger.series(next, r)));
        const keys = data.focus.keys.filter(k => series.has(k));
        lost = data.focus.keys.length - keys.length;
        next.focus = {...data.focus, keys};
      }
      validateSize(next);
      Vault.record(next);
      const summary = join([additions.length + ' added', replacements + ' replaced', skipped + ' skipped',
        kept && count(kept, 'visit link') + ' kept', removed.size && count(removed.size, 'visit link') + ' removed']);
      return () => saveFile(commit(next, 'trends', summary + '.' + (lost ? ' A saved test changed. Check My focus.' : ''),
        chosen || additions[0].row));
    }, preface, decisions.length > 0 && progress,
      check('I checked the entries and confirmed they belong to the same person as this record.', confirm))
      : div('stack', preface, line('No new results. For a distinct draw, check its collection details.', 'notice'),
        div('actions', button('Done', dismiss, 'primary')));
    modal('Review results', content, true);
  }

  // Use object identity while a record is open. refreshChoices checks exact
  // copies after imports. A changed entry requires a fresh decision.
  const selections = new WeakMap();
  function updateCount() {
    const n = byId('visit-count');
    if (n) n.textContent = String(picked.size + drafts.size);
    const pending = byId('temporary-questions');
    if (pending) {
      pending.hidden = !draftCount();
      pending.textContent = draftNotice();
    }
  }
  function draftNotice() {
    return draftCount() ? count(draftCount(),'temporary question')+' · Not saved. Locking or closing clears them. ' +
      (pendingDrafts.size ? pendingDrafts.size+' set aside after edits. Review in Prepare for Visit. ' : '')+
      'Use Clinical Notes to keep them.' : '';
  }
  function setDraft(key, text) {
    pendingDrafts.delete(key);
    if (text) drafts.set(key, text);
    else drafts.delete(key);
    updateCount();
  }
  function include(item, label) {
    const checkbox = input('checkbox', { checked: picked.has(item), class: 'visit-check',
      'aria-label': 'Include in visit summary · ' + label,
      onchange: () => {
        if (!data.notes.includes(item) && !data.rows.includes(item)) return;
        if (checkbox.checked) picked.add(item);
        else picked.delete(item);
        markDirty();
        for (const twin of document.querySelectorAll('.visit-check')) {
          if (selections.get(twin) === item) twin.checked = checkbox.checked;
        }
        updateCount();
      } });
    selections.set(checkbox, item);
    return checkbox;
  }
  const pickRow = row => include(row, join([row.test, when(row), valueOf(row), row.panel, friendlySource(row)]));
  function visitLinkButton(row, hasVisits) {
    return !demo && !row._meta?.visitId && hasVisits &&
      button(row._visit ? 'Change visit link' : 'Link to a visit', () => visitLink(row), 'small');
  }
  function detail(row, previous = false) {
    modal(previous ? 'Prior result' : 'Result details', div('stack',
      summaryOf(row),
      !demo&&Dimensions.labCard(context(),Dimensions.laboratory(row)),
      Insights.details(context(),row,previous),
      !previous && visitLinkButton(row, data.notes.some(isEncounter)),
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
    Mobile.table(region);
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
    const hasVisits = data.notes.some(isEncounter);
    function link(row) {
      const edit = visitLinkButton(row, hasVisits);
      if (edit) return div('', edit);
      if (row._visit) return div('', button('View linked visit',
        () => noteDetail(data.notes.find(n => n.id === row._visit)), 'small'));
    }
    function draw(page) {
      const batch = rows.slice(page * pageSize, (page + 1) * pageSize);
      const nav = pager(page, rows.length, pageSize, draw);
      box.replaceChildren(div('panel-head', title('Results'), line(count(rows.length,'result'))),
        div('row', line('Check Summary to include a result in Prepare for Visit.' +
          (demo ? '' : hasVisits ? ' Link a result to a visit only when the source confirms it.' :
            ' To link a result, first add a Visit or Episode note with an exact date.')),
          !demo && !hasVisits && button('Add note', () => addData('note'), 'small')),
        table('Result details and visit summary selection', ['Summary', 'Observed / collected', 'Test', 'Result', 'Reference', 'Report'],
          batch.map(row => el('tr', {},
            cell(pickRow(row)),
            cell(button(row.date, () => detail(row), 'quiet small'), row.time && div('muted', row.time), link(row)),
            cell(button(join([row.test,row._meta?.bodySite]), () => { dismiss(); focusTest({key:seriesKey(row)}); }, 'quiet small'), div('muted', row.specimen)),
            cell(el('strong', {}, valueOf(row)), row.flag && div('row', tag(row.flag, Trends.flag(row) === 'flagged')), reviewIssue(row)),
            cell(interval(row)), cell(friendlySource(row), div('muted', join([row.panel,row._meta?.qualitative?'Qualitative':row.status])))))),
        line('Select a date for details or a test to see the trend. Flags and reference limits come from the report.'));
      if (nav) box.append(nav);
    }
    draw(0);
    return box;
  }
  function seriesKey(row) {
    return row._gapKey || Dimensions.key(row);
  }
  function describeRow(row) {return Dimensions.describe(row,row._meta,state.rules);}
  const rowGroups = new WeakMap();
  function groupRows() {
    const cached = rowGroups.get(data.rows);
    if (cached && cached.rules === state.rules) return cached.groups.slice();
    const map = new Map();
    for (const row of data.rows) {
      const key = seriesKey(row);
      if (!map.has(key)) map.set(key, { key, test: row.test, group: describeRow(row).group, rows: [] });
      map.get(key).rows.push(row);
    }
    const all = [...map.values()];
    for (const group of all) {
      const classification=describeRow(group.rows.find(r=>!r._gapKey)||group.rows[0]);
      group.group=classification.group;
      const lab=Dimensions.laboratory(group.rows.find(r=>!r._gapKey)||group.rows[0]);
      const extra=lab&&!lab.issue?lab.ref:null;
      group.specialties=[...new Set([classification.specialty,...classification.secondary,...(extra?.browse?.split(' · ')||[])].filter(Boolean))];
      group.referenceLab=extra;
      group.labTerms=extra?.terms.toLowerCase()||'';
      group.rows.sort((a, b) => when(a).localeCompare(when(b)));
      const rules=state.rules;
      let keywords;
      Object.defineProperty(group,'keywords',{get(){
        return keywords ??= group.rows.map(r => (Catalog.search(r)+' '+(r._terms||'')+' '+Dimensions.describe(r,r._meta,rules).terms).toLowerCase());
      }});
    }
    all.sort((a,b)=>a.test.localeCompare(b.test));
    rowGroups.set(data.rows,{rules:state.rules,groups:all});
    return all.slice();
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
      !demo && button('Add a result', () => addData('manual'), 'primary'));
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
      line('Replaced, withdrawn and unresolved lab versions appear here.'));
    const box = div('panel stack');
    const rows = [...data.history].reverse();
    const held = new Set(data.ledger?.held);
    const live = new Set(data.ledger?.results.map(item=>item.meta.id));
    const repairs = new Map();
    if (data.repairs) {
      const current = new Map(data.rows.map(r => [visitKey(r), r]));
      for (const item of data.repairs) repairs.set(data.history[item.index], current.get(item.key));
    }
    function draw(page) {
      const cards = rows.slice(page * 20, (page + 1) * 20).map(row =>
        div('list-item row between', div('', title(join([row.test, valueOf(row)]), 'h3'),
          line(join([when(row), friendlySource(row), Dimensions.specimenLabel(row.specimen), row._meta?.bodySite, friendlyIssuer(row)])),
          row._meta?.locator?.startsWith('CDA/') && line('CDA source · '+row._meta.document,'muted'),
          row._meta?.id && !live.has(row._meta.id) && tag(held.has(row._meta.id) ? 'Conflicting versions' : 'Withdrawn', true),
          repairs.has(row) && button('View corrected collection · ' + when(repairs.get(row)), () => detail(repairs.get(row)), 'small')),
        button('View prior result', () => detail(row, true), 'small', 'clock')));
      box.replaceChildren(summary,title('Earlier results'),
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
    const brief = Brief.view(context(),rows,selectedNotes);
    function newQuestion() {
      if (demo) return;
      const q = el('textarea', {required:true, rows:4, maxlength:600, placeholder:'Type one question for this visit.'});
      modal('Question for this visit', form('Include question', () => {
        const question = Vault.note({date:'',kind:'Question',text:q.value.trim()});
        return () => {setDraft('visit:' + Vault.newId(), question.text); dismiss(); render();};
      }, line('Included in your print selection only. After edits, include it again from Prepare for Visit. Locking or closing clears it.'), field('Question', q)));
    }
    function reviewDraft(key, text, index) {
      setDraft(key,text);
      render();
      const controls = dashboard.querySelectorAll('.review-draft');
      const next = controls[Math.min(index,controls.length-1)] || dashboard.querySelector('.remove-selection') || dashboard.querySelector('h2');
      if (next) {
        if (next.tagName === 'H2') next.tabIndex = -1;
        next.focus();
      }
      notify(text ? 'Question included.' : 'Question discarded.');
    }
    const pending = !!pendingDrafts.size && div('panel stack',
      title('Review questions after changes','h3'),
      line('These questions are outside the print selection. Check them against the updated record before including them again. Locking or closing clears them.','notice'),
      [...pendingDrafts].map(([key,text],i) => div('list-item stack',
        title('Temporary question '+(i+1),'h3'),line(text,'pre'),
        div('actions',button('Include question '+(i+1),()=>reviewDraft(key,text,i),'small review-draft'),
          button('Discard question '+(i+1),()=>reviewDraft(key,'',i),'quiet small')))));
    if (!picked.size && !drafts.size) return div('panel empty', pending, title('Choose what to bring'),
      line('Check Summary next to a result in Results, or include a note in Clinical Notes. You can prepare a summary with questions and missing reports alone.'),
      brief,
      div('row', !demo && button('Add a visit question', newQuestion, 'primary'), data.rows.length > 0 && button('Choose results', () => go('results'), '', 'flask'),
        data.notes.length > 0 ? button('Choose notes', () => go('notes'), '', 'note')
          : !demo && button('Add a question', () => addData('note'), '', 'plus')));
    function removal(item, label) {
      const b = iconButton(label, () => remove(item, b), 'close');
      b.classList.add('remove-selection');
      return b;
    }
    function remove(item, control) {
      const index = [...dashboard.querySelectorAll('.remove-selection')].indexOf(control);
      if (item.key) setDraft(item.key, '');
      else if (picked.delete(item)) markDirty();
      render();
      const remaining = dashboard.querySelectorAll('.remove-selection');
      const target = remaining[Math.min(index, remaining.length-1)] || dashboard.querySelector('h2');
      if (target) {
        if (!remaining.length) target.tabIndex = -1;
        target.focus();
      }
      notify('Removed from summary. '+count(picked.size + drafts.size,'item')+' remaining.');
    }
    function confirmExport() {
      if (selectedNotes.length > 1000) { notify('Select no more than 1,000 notes and questions.'); return; }
      const practice = Ledger.labeled(data);
      const prefix = demo ? 'fictional-demo-' : practice ? 'fictional-practice-' : '';
      const filename = prefix + 'visit-summary-' + Vault.newId().slice(0,12) + '.html';
      // Generate the inert report once. The reviewed document and download
      // always use the same bytes, even if the underlying selection changes.
      const documentText = Vault.report(rows, selectedNotes.map(({date,kind,text}) => ({date,kind,text})), demo, practice);
      const doc = new DOMParser().parseFromString(documentText,'text/html');
      const preview = el('div', {role:'region', 'aria-label':'Visit summary print preview', tabindex:'0',
        style:'overflow:auto;max-width:100%;background:white;border:1px solid var(--line)'});
      preview.attachShadow({mode:'open'}).append(document.importNode(doc.querySelector('style'),true),
        document.importNode(doc.body,true));
      modal('Download visit summary?', div('stack',
        line(join([count(rows.length, 'result'), count(selectedNotes.length, 'note'), demo ? 'Fictional demo' : practice && 'Fictional practice'])),
        line('This HTML file is unencrypted. Review notes and source details for names or identifying information. Keep the download private.', 'notice'),
        line('Check the entire preview. On a narrow screen, scroll across to review every column.'), preview,
        line('To print, open ' + filename + ' in your browser. Turn off print headers and footers to omit local file paths.'),
        line('Before sharing a PDF, check its properties. Your computer may include your account name as the author.'),
        div('actions', button('Back', dismiss, 'quiet'), approvedDownload('Download summary', () => {
          download(filename, documentText, 'text/html;charset=utf-8');
          dismiss();
          notify('Open ' + filename + ' to view or print your summary.');
        }))),true);
    }
    return div('panel stack', div('panel-head', title(demo ? 'Fictional visit summary' : Ledger.labeled(data) ? 'Fictional practice · Visit summary' : 'Visit summary'),
      div('actions', !demo && button('Add a visit question', newQuestion, 'small'), button('Clear selection', () => {
        if (picked.size) markDirty();
        picked.clear(); drafts.clear(); render();
      }, 'quiet small'),
        button('Print brief', confirmExport, 'primary', 'download'))),
      pending, brief,
      line('Print brief shows a complete preview before download. The record alias field, private result comments and history are omitted. Check selected text for identifying details.', 'notice'),
      !!rows.length && title(count(rows.length, 'result'), 'h3'),
      !!rows.length && table('Selected results', ['Observed / collected', 'Test', 'Result', 'Reference', 'Source', 'Selection'],
        rows.map((row,i) => el('tr', {}, cell(when(row),
          row._meta?.collected && row._meta.effective && row._meta.collected !== row._meta.effective &&
            div('muted','Specimen collected '+row._meta.collected)),
          cell(row.test, div('muted', join([row.code, row.specimen, row.panel, row._meta?.bodySite]))),
          cell(valueOf(row), row.status === 'missing' && !row._meta?.qualitative && row.unit && ' ' + row.unit, row.flag && div('muted', row.flag), reviewIssue(row)),
          cell(interval(row)), cell(friendlySource(row), div('muted', row._meta?.qualitative?'Qualitative':row.status)),
          cell(removal(row, join(['Remove result '+(i+1)+' from summary',row.test,when(row),friendlySource(row)])))))),
      !!selectedNotes.length && title(count(selectedNotes.length, 'note'), 'h3'),
      !!selectedNotes.length && div('compact-list', selectedNotes.map((n,i) => div('list-item stack',
        div('row between', title(join([n.kind, n.date || 'Undated']), 'h3'),
          removal(n,join(['Remove note '+(i+1)+' from summary',n.kind,n.date || 'Undated']))), line(n.text, 'pre')))),
      line(demo ? 'Selections clear when you leave the demo.' :
        'Save an encrypted file to keep selected results and notes. After edits, review visit-only questions to include them again. Locking or closing clears them. Save lasting questions in Clinical Notes.'));
  }
  function renderHeader() {
    header.hidden = false;
    if (demo) header.replaceChildren(tag('Fictional demo'), button(state.practice?'Back to gallery':'Exit demo', lock, 'small', 'close'));
    else header.replaceChildren(...(Ledger.labeled(data) ? [tag('Fictional practice',true)] : []),
      el('p',{role:'status'},join([warning,writing ? 'Saving or connecting…' : destination ? 'AutoSave on · '+destination.name : 'AutoSave off · Manual save',
        savedAt && 'Last saved '+savedAt,dirty ? 'Unsaved changes' : verifiedCopy ? 'File verified · No new changes' : 'No new changes',
        copyId && (dirty ? 'Based on copy ID ' : 'Copy ID ')+copyId])),
      el('p',{id:'temporary-questions',role:'status',hidden:!draftCount()},draftNotice()),
      button('Save', () => saveFile(), dirty ? 'small primary save-record' : 'small save-record', 'save'),
      ...(snapshot ? [button('Save As',saveAs,'small'),button('Create Backup',backupCopy,'small'),
        ...(destination ? [button('Pause AutoSave',()=>{if (!writing) {destination=null;clearTimeout(saveTimer);renderHeader();}},'small')]
        : Saving.supported() ? [button('Enable AutoSave',connect,'small')] : [])] : []),
      button('Lock', lock, 'small', 'lock'),
      verifiedName && div('row notice',line('Your dashboard is saved. Open '+verifiedName+' next time. '+
        (destination ? 'Check AutoSave before closing.' : 'Further changes require a new save. Keep synced copies and backups private.')),
        button('Dismiss',()=>{verifiedName='';renderHeader();},'small quiet')));
  }
  function go(next) {
    view = next;
    render();
    Mobile.focus(dashboard);
  }
  function render() {
    welcome.hidden = true;
    dashboard.hidden = false;
    renderHeader();
    const heading = el('h1', { tabindex: '-1' }, demo ? (state.practice?.title || 'Fictional record') : profile?.name || alias() || 'My notes');
    const head = div('record-head', div('', line(demo ? 'Read-only demo' : Ledger.labeled(data) ? 'Fictional practice · Invented details only' : 'Open record', 'eyebrow'),
      heading, line(join([count(data.rows.length, 'result'), count(data.notes.filter(n => !n.review).length, 'note'), data.notes.some(n => n.review) && count(data.notes.filter(n => n.review).length, 'review')]))),
      div('actions', !demo && button('My focus', focusForm, 'small'),
        !demo && view === 'notes' && data.notes.some(n => !n.review) && button('Add note', () => addData('note'), 'small', 'note'),
        !demo && button('Add data', () => addData(), 'primary', 'plus'),
        view === 'trends' && data.rows.length > 0 && button('Review flags by test', () => tour(0), '', 'chart')));
    if (profile && !data.rows.length && !data.notes.length && !data.ledger) {
      dashboard.replaceChildren(div('stack panel',heading,
        button('Add data',()=>addData(),'primary'),
        line(snapshot ? 'Choose records for this person. Save again after adding data.' : 'Choose records for this person. Save before closing this tab.')));
      return;
    }
    const sections = [
      ['trends', 'Trends', () => Trends.view(context())], ['changes','Changes',()=>Insights.view(context())],
      ['journey','Care timeline',timeline], ['episodes','Compare visits',()=>Episodes.view(context())], ['visit','Prepare for Visit',summary],
      ['notes','Clinical Notes',() => Notebook.view(context())], ['meds','Medications',() => div('stack', Treatments.view(context()), Care.view(context()))],
      ...(!demo ? [['review','Record review',()=>Enrich.view(context(),book,updated=>{
        validateSize({...data,enrichment:updated});
        dismiss();book=updated;applyLinks();markDirty();render();
        notify('Search labels updated. Check the save status before closing.');
      })]]:[]),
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
    if (data.ledger?.held?.length) body.prepend(line(count(data.ledger.held.length,'result') +
      ' with conflicting versions set aside. Both versions stay in History and are excluded from trends and summaries.', 'notice'));
    Mobile.attach(tabs, body, el, icon);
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
    const questions = data.notes.filter(n => !n.review && n.kind === 'Question').reverse();
    let reuse;
    if (questions.length) {
      const picker = select('Saved question', questions.map((n, i) => [String(i),
        join([n.date, n.text.length > 100 ? n.text.slice(0, 100) + '…' : n.text])]), '0');
      const copy = button('Copy to focus', () => {
        q.value = questions[Number(picker.value)].text;
        q.focus();
      }, 'small');
      reuse = div('stack', field('Saved question', picker), div('row', copy,
        line('This replaces the text below. The original note and your visit summary stay the same.')));
    }
    const groups = groupRows();
    const keys = (state.trendKeys || []).filter(key => groups.some(g => g.key === key));
    const pin = input('checkbox', {checked: !!keys.length, disabled: !keys.length});
    const window = input('checkbox', {checked: !!(dayRange && f?.start === dayRange[0] && f.end === dayRange[1]), disabled: !dayRange});
    modal('My focus', form('Use this view', () => {
      const question = q.value.trim();
      if (question.length > 600) throw Error('Shorten the focus question to 600 characters or fewer. Your original note stays intact.');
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
        recordChanged();
        if (next.focus) restoreFocus();
        else { state.trendKeys = []; state.trends = null; dayRange = null; }
        go(data.rows.length ? 'trends' : 'notes');
        notify('Check the save status before closing.');
      };
    }, reuse, field('What do you want to understand? (up to 600 characters)', q),
    check('Open with the tests currently selected in Trends', pin),
    keys.length ? el('ul', {}, keys.map(key => {
      const row = groups.find(g => g.key === key).rows[0];
      return el('li',{},join([row.test,row.unit,friendlySource(row),Dimensions.specimenLabel(row.specimen),row._meta?.bodySite,row.code]));
    })) : line('Select up to eight tests in Trends to keep them here.'),
    check(dayRange ? 'Keep the dates ' + dayRange.join(' – ') : 'All dates are visible', window),
    line('Leave dates unchecked to include new results. Clear the question and both boxes to remove your saved view.'),
    line('Your question stays in the encrypted record. Visit-only drafts, searches and Advanced mode stay out of the file.')));
  }
  function context() {
    return { get data(){return data;}, demo, state, el, div, line, title, tag, button, input, select, field, check,
      count, join, when, valueOf, interval, notify, modal, dismiss, form, detail, include, go, render, addData, editNote, sourced, table, scrollTable, cell, pager, download, approvedDownload, destinationWarning, focusTest, readFile,
      removeNote, noteDetail, groupRows, resultsTable, chart, saveNote, rememberVisits, rememberTreatment, rememberAdministrations,
      get dayRange(){return dayRange;},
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
      line('No latest result has a recognized high, low or abnormal flag in this date range. Check Results for conflicting or unclassified flags. A missing flag tells us nothing about the result.'),
      button('See results', () => { dismiss(); go('results'); })));
    const g = items[index], row = g.row;
    const anchor=data.notes.reduce((last,n)=>Intake.calendar(n.date)&&n.date>last?n.date:last,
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
        button(join(['See later report',later.date,friendlySource(later),Dimensions.specimenLabel(later.specimen),later._meta?.bodySite,friendlyIssuer(later)]),()=>detail(later),'small')),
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
      line('Standard shows the main results. Advanced adds event groups and date controls. Notes with approximate dates stay in Clinical Notes.'),
      line('Each result keeps its own reference limits and report flag. A blank flag or a missing value is not a normal result.'),
      line('The flag review checks every draw on the latest date for each series in this window. Only recognized source flags count. For ties, check each draw in Results.'),
      line('EHR imports prepare the analysis table automatically. Local label suggestions help organize tests. Values, ranges and visit links come from the record. The viewer calculates trends from compatible readings and leaves unsupported details blank.'),
      line('Check original records for corrections. A date or correlation cannot show why a result changed. A review can only reflect the sources someone selected.'),
      line('Care timeline shows documented connections. Explicit visit links stay in your encrypted record. Recheck links after replacing a result.'),
      line('An encrypted file keeps notes, review wording, My focus, visit and treatment comparison choices, and the results and notes selected for your visit brief. Lock clears this page. Visit-only questions and search filters stay out of the file.'),
      button('About the offline viewer', about, 'small')),
      div('panel stack', title('Test groups in this file'),
        line('Groups and search terms help you find entries. Similar names may represent different measurements.'),
        !groups.length && line('Groups appear as you add results.'),
        Catalog.groups.filter(n=>groups.some(g=>g.group===n)).map(name => el('details', {}, el('summary',{},name),
          groups.filter(g => g.group === name).map(g => button(join([g.test, g.rows[0].unit, g.rows[0].source, g.rows[0].specimen, g.rows[0]._meta?.bodySite, g.rows[0].code]),
            () => focusTest(g), 'quiet small'))))));
  }
  function attribution() {
    return el('details', {class:'muted'}, el('summary', {}, 'Terms and attribution'),
      !galleryOnly&&line('Medication data include RxNorm and ATCPROD from the U.S. National Library of Medicine (NLM), NIH, HHS. RxNorm Current Prescribable Content, December 7, 2026 and selected earlier names. MED-RT November 2026 and openFDA NDC December 18, 2026. Do not rely on openFDA to make medical decisions. This copy may be out of date. NLM does not endorse this viewer.'),
      line('US ICD-10-CM FY 2027 from CDC and CMS. Selected names and links from NCBI MedGen, Orphanet © 2026 and Mondo. Orphanet and Mondo selections are compressed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).'),
      line('This product is using the Human Phenotype Ontology (2026-12-09). Find out more at http://www.human-phenotype-ontology.org. HPO Consortium · Köhler et al. 2014 · doi.org/10.1093/nar/gkt1026'),
      line('This material contains content from LOINC (http://loinc.org). LOINC is copyright © Regenstrief Institute, Inc. and the Logical Observation Identifiers Names and Codes (LOINC) Committee and is available at no cost under the license at http://loinc.org/license. LOINC® is a registered United States trademark of Regenstrief Institute, Inc.'),
      galleryOnly || (!savedPage && !active)
        ? el('a',{href:'https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC',rel:'noreferrer',target:'_blank'},
          'Terms of use · LOINC copyright notice and license · section 10.1 (opens in a new tab)')
        : line('Official notice and license · https://loinc.org/kb/license/ · section 10.1'));
  }
  function about() {
    if (galleryOnly || demo) {
      modal('Exploring the examples',div('stack',
        line('Every history is fictional. The size of a record and the course of a condition here cannot predict another person’s experience.'),
        line('Care timeline starts at a highlighted visit. Use Changes to examine earlier readings or Compare visits to explore a different period.'),
        line('Avoid entering personal information. Use the separate offline viewer for real records.'),
        attribution(),
        button('Done',dismiss,'primary')));
      return;
    }
    modal('About this tool', div('stack',
      line('Longitudinal Health Visualizer · v1.0.0-rc.4', 'eyebrow'),
      title('One offline dashboard per person', 'h3'),
      line('No account or portal connection is needed. Only open records on a trusted device. Check the AutoSave status after changes. In manual mode use Save and verify the new file. Lock closes the record and clears this page.'),
      title('Reading the charts', 'h3'),
      line('Select a point or collection date to inspect the source. Series separate test names, units, sources, specimen labels and codes. Multiple draws on the same day may overlap.'),
      line('A break can mark a missing value, a long interval or a recorded intervention. Open the break details for dates. The line between measurements does not show what happened between them.'),
      line('Compare exact readings only. Check the details for missing values or reported limits. Group labels help you find tests. They do not establish that tests are equivalent.'),
      title('Preparing for a visit', 'h3'),
      line('Choose individual results and notes, then open Prepare for Visit. Downloaded summaries are unencrypted. Print only from the separate summary file.'),
      line('Check entries against original reports. Ask your care team about results, medication changes and treatment decisions.', 'notice'),
      attribution(),
      div('actions', button('Done', dismiss, 'primary'))));
  }
  const actions = {
    guide: guidedImport,
    new: () => { if (!active && !galleryOnly && !savedPage && encryptionAvailable()) addData(); },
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
    rehearsal: () => {
      if (active || galleryOnly || savedPage) return;
      if (!encryptionAvailable()) return;
      // A reserved fictional subject and test-only issuer keep this one-note
      // exercise separate from actual charts, even after a later reopen.
      const sample = Ledger.apply(blank(), {
        format:'lhv-intake-1', patient:'Patient/Fiction-Password',
        issuer:'https://password.example.invalid/fhir/R4',
        results:[], warnings:[], encounters:[],
        notes:[{kind:'Question', date:'', id:'practice-note', revision:'1',
          text:'Practice only. Can I reopen my encrypted record?'}]
      });
      start(sample,false);
      markDirty();
      saveFile('This is a practice run with one fictional note. Use a practice password you won’t reuse.');
    },
    open: openFile,
    unlock: openFile,
    about,
    theme: () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      byId('theme').setAttribute('aria-pressed', String(dark));
    }
  };
  if (typeof Practice !== 'undefined') {
    if (galleryOnly) byId('main').append(Gallery.privacy({el}));
    (galleryOnly ? byId('main') : welcome).append(attribution());
    const privateActions = galleryOnly || remoteCopy ? undefined : {
      guide: document.querySelector('[data-action="guide"]'),
      import: document.querySelector('[data-action="new"]'),
      open: document.querySelector('[data-action="open"]'),
      protect: document.querySelector('[data-action="rehearsal"]')
    };
    const mount = galleryOnly ? welcome : byId('entry');
    mount.replaceChildren(Practice.home({el,div,button,modal,dismiss,notify},profile=>{
      if (active) return;
      try {
        const record=Practice.open(profile);
        start(record,true,profile);
        window.scrollTo(0,0);
      } catch {
        reset(); notify('Could not open the example. Check the matching offline build.');
      }
    }, {prompt:SamplePage.prompt,privateActions}));
  }
  for (const node of document.querySelectorAll('[data-action]')) {
    if (Object.hasOwn(actions,node.dataset.action))
      node.addEventListener('click', actions[node.dataset.action]);
  }
  if (remoteCopy && !galleryOnly) {
    const warning = line('For privacy, open a trusted copy from your device in a full browser. File import and password entry are unavailable on this web page.', 'notice');
    if (savedPage || typeof Practice === 'undefined') welcome.replaceChildren(warning);
    else welcome.prepend(warning);
  } else if (savedPage) openFile();
})();
