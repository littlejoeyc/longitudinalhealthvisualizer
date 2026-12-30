// SPDX-License-Identifier: 0BSD
// Only user-confirmed export windows travel with the encrypted chart.
// A dated observation is never evidence of when a provider ran an export.
const Onboarding = (() => {
  const routes = /*@@LOCAL_ROUTES@@*/ [];
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  };
  const dayNumber = day => Date.parse(day+'T00:00:00Z') / 86400000;
  const asDate = n => new Date(Math.max(dayNumber('0001-01-01'),n)*86400000).toISOString().slice(0,10);
  function exportFields(x, issuer) {
    const {el,div,line,input,field} = x;
    const from = input('date',{max:today(),class:'guide-from','aria-label':'From · '+issuer});
    const through = input('date',{max:today(),class:'guide-through','aria-label':'Through · '+issuer});
    const view = div('guide-window',
      el('strong',{},'Export dates for ',el('bdi',{},issuer),' (optional)'),
      line('Copy the range you requested from the portal. For all available history, enter only the end date. If unsure, leave both blank.'),
      div('guide-dates',field('From',from),field('Through',through)),
      line('Only record a range after selecting every part of that download. The encrypted dashboard uses it to suggest the next request.'));
    function read() {
      if (from.validity.badInput || through.validity.badInput) throw Error('Finish the export dates or clear both fields.');
      if (!from.value && !through.value) return null;
      if (!Intake.calendar(through.value) || through.value > today())
        throw Error('Enter an export end date no later than today.');
      if (from.value && (!Intake.calendar(from.value) || from.value > through.value))
        throw Error('Check that the export start date is on or before the end date.');
      return {issuer,from:from.value,through:through.value};
    }
    return {view,read};
  }
  function plan(x) {
    const {el,div,line,field,input,button,data} = x;
    const bySource = new Map();
    for (const source of data.ledger?.origins?.sources || (data.ledger ? [data.ledger] : []))
      if (source.issuer) bySource.set(source.issuer,[]);
    for (const item of data.exports || []) {
      if (!bySource.has(item.issuer)) bySource.set(item.issuer,[]);
      bySource.get(item.issuer).push(item);
    }
    if (!bySource.size) return line('No export dates saved yet. Request all dates from each provider, then record the requested dates at review.');
    const overlap = input('number',{min:0,max:365,step:1,value:30});
    const cards = div('guide-cards');
    const status = line('','error');
    status.setAttribute('role','alert');
    const suggestions = [];
    for (const [issuer,entries] of bySource) {
      const source = el('strong',{},el('bdi',{},issuer));
      if (!entries.length) {
        cards.append(div('guide-window',source,line('No export dates recorded. Request all available history.')));
        continue;
      }
      const sorted = entries.slice().sort((a,b)=>a.from.localeCompare(b.from));
      let last = null, gap = '';
      for (const item of sorted) {
        if (last !== null && item.from && dayNumber(item.from)>last+1 && !gap)
          gap = asDate(last+1)+' to '+asDate(dayNumber(item.from)-1);
        last = Math.max(last ?? -Infinity,dayNumber(item.through));
      }
      const advice = el('p',{class:'guide-next','aria-live':'polite'});
      suggestions.push({advice,last});
      const list = el('ol',{class:'guide-steps'});
      let current = entries.length;
      const more = button('Show earlier requests',populate,'quiet small');
      function populate() {
        const end = Math.max(0,current-10);
        while (current>end) {
          const item = entries[--current];
          list.append(el('li',{},(item.from||'All available history')+' through '+item.through));
        }
        more.hidden = !current;
      }
      const history = el('details',{},el('summary',{},'Recorded requests ('+entries.length+')'),list,more);
      history.addEventListener('toggle',()=>{ if (history.open && !list.childElementCount) populate(); });
      cards.append(div('guide-window',source,
        line('Latest requested end date · '+asDate(last)),advice,
        sorted[0].from && line('Requests start on '+sorted[0].from+'. Check for earlier care.'),
        gap && line('First gap in requested dates · '+gap+'. Request that period too.','notice'),history));
    }
    function draw() {
      const n = overlap.valueAsNumber;
      const ok = Number.isInteger(n) && n>=0 && n<=365;
      status.textContent = ok ? '' : 'Use a whole number of days from 0 to 365.';
      status.hidden = ok;
      for (const {advice,last} of suggestions)
        advice.textContent = !ok ? '' : last>dayNumber(today()) ? 'Check your device clock and the saved date. Request all dates if unsure.'
          : 'Next request · '+asDate(last-n)+' through '+today();
    }
    overlap.addEventListener('input',draw);
    draw();
    return div('guide-plan stack',
      el('strong',{},'Plan your next downloads'),
      line('Use each source’s own dates. Start 30 days before its last requested end date to catch late reports, or adjust the overlap below.'),
      line('Use the same export format. With overlapping XML summaries, check for duplicates and held changes before relying on trends.'),
      suggestions.length>0 && field('Days before the last end date',overlap),status,cards,
      line('These are requested dates only. Missing categories and older corrections can fall outside this plan. Recheck all dates periodically. For a new provider, start with all available history.'));
  }
  function reminder(x) {
    const {el,line,input,button,field,download} = x;
    const date = input('date',{min:today(),value:asDate(dayNumber(today())+30)});
    const result = el('p',{role:'status',class:'muted'});
    function save() {
      if (!Intake.calendar(date.value) || date.value < today()) {
        result.textContent = 'Choose today or a later date.';
        date.focus();
        return;
      }
      // No imported values, source names or identifiers are interpolated here.
      const uid = Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      const stamp = new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
      const event = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Personal Reminder//Calendar//EN',
        'BEGIN:VEVENT','UID:'+uid+'@local.invalid','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date.value.replace(/-/g,''),
        'SUMMARY:Review saved files','TRANSP:TRANSPARENT','CLASS:PRIVATE','END:VEVENT','END:VCALENDAR',''].join('\r\n');
      download('reminder.ics',event,'text/calendar;charset=utf-8');
      result.textContent = 'Open the downloaded file in your calendar and set an alert there. The viewer cannot send notifications.';
    }
    return el('details',{},el('summary',{},'Optional reminder'),
      line('Download a calendar event titled “Review saved files” for the date below. It contains no chart details. Check your download location and calendar sync settings.'),
      field('Reminder date',date),button('Download calendar event',save,'small'),result);
  }
  function start(x, updating, reopen, rehearse, setup, owner) {
    const {el,div,line,button,modal,field,select,addData} = x;
    let helping = false, portalOpened = false, route = '';
    function header(step) {
      return line(['Person','Get records','Choose records','Review'][step-1],'eyebrow');
    }
    function choice(label, hint, act) {
      return el('button',{type:'button',class:'guide-choice',onclick:act},
        el('strong',{},label),el('span',{},hint),el('b',{'aria-hidden':'true'},'→'));
    }
    function person() {
      modal(updating ? 'Update your medical history' : 'Whose records are you adding?',
        div('stack guide-flow',header(1),
          line(updating ? 'Use only records for the person in this dashboard. Add recent records from each organization, or request all dates from a new one.'
            : 'Choose one person. You can add records now and save your dashboard afterward.'),
          line('Stop remote control and screen sharing before using private records. Keep portal sign-in and passwords private.','notice'),
          choice(updating?'My open record':'Myself','I’m adding my own records.',()=>{helping=false;begin();}),
          choice('Someone I help','I have permission to use this person’s records.',()=>{helping=true;begin();}),
          !updating && div('row',button('Update an existing dashboard',reopen,'small'),
            button('Practice a protected save',rehearse,'quiet small')),
          !updating && line('For an update, open the latest verified file, unlock it privately and choose Add data. Practice uses a fictional note only.')),true);
    }
    function request() {
      const message = el('textarea',{readonly:true,rows:7,'aria-label':'Sample records request',spellcheck:'false'},
        'Please provide a downloadable, computer-readable copy of the selected person’s medical record for '+
        (updating ? '[start date] through [end date], including any corrections to older records' : 'all available dates, from the earliest record through today')+
        '. Please include all available categories, including laboratory results with collection times, units and ranges, diagnoses, visits, procedures, notes, imaging reports, pathology, medications, vital signs, allergies, immunizations and corrections. If available, please provide single-person FHIR R4 JSON collection, document or searchset bundles with source identifiers and issuing system, split into files under 512 MiB. If JSON is unavailable, please include the structured clinical summaries in CDA XML. Please list any excluded dates or categories.');
      return el('details',{class:'guide-request'},el('summary',{},'What can I ask the records office for?'),
        line('Select and copy this example. Adapt the dates and person in the provider’s secure message center. Nothing is sent from this viewer.'),
        message,button('Select request text',()=>{message.focus();message.select();},'small'),
        line('Save original reports for reference. Some categories, attachments and formats cannot be imported. Changing a file extension won’t convert the contents.'));
    }
    function portal() {
      portalOpened=true;
      const info=div('guide-directions stack');
      const chooser=select('Patient portal',[['','I’m not sure / another portal'],...routes.map((r,i)=>[String(i+1),(i+1)+'. '+r.name])],route,()=>{
        route=chooser.value; draw();
      });
      function draw() {
        const r=routes[Number(route)-1];
        info.replaceChildren(
          el('h3',{'aria-live':'polite','aria-atomic':'true'},r ? r.name : 'Find a download'),
          line(r ? r.prerequisite : 'Check the portal name in your appointment instructions or ask the records office.'),
          el('ol',{class:'guide-steps'},
            el('li',{},helping ? 'Use authorized access. Check the selected person and organization in the portal.' : 'Check that your own chart and the correct organization are selected.'),
            el('li',{},r ? r.browser : 'Look for Medical records, Document Center, Health summary or Download my data.'),
            el('li',{},updating ? 'Use the suggested dates for this provider. If no dates are saved or coverage is uncertain, select all dates.'
              : 'Choose all dates and all available categories. If a start date is required, use your earliest care date or ask for older records.'),
            el('li',{},updating && r?.update ? r.update : r ? r.next : 'Request a computer-readable copy for yourself. Avoid options that send records to another person.'),
            el('li',{},'Download every part. Check the date range and categories. A summary or a single test may omit years of care.')),
          line(r ? 'Example downloads · '+r.formats.join(' · ') : 'Download options vary.'),
          r && line(r.expected),
          r?.name==='Epic MyChart' && line('Choose Check my files, then Choose MyChart folder for an unpacked download or Choose ZIP or XML files. Select only one person’s export from one organization.'),
          line(r ? r.stop : 'Stop at a recipient, payment or sharing screen. Check with the records office if unsure.','notice'),
          el('details',{},el('summary',{},'Using an app or waiting for records?'),
            line(r ? r.app : 'Try the organization’s website in a desktop browser.'),
            line(r ? r.pending : 'Ask the office when your download will be ready.'),
            line(r ? r.fallback : 'Ask the practice which portal and export options it supports.')));
      }
      draw();
      modal('Where do you get care?',div('stack guide-flow',header(2),
        button('I already have files',files,'primary'),
        updating && plan(x),
        line('Use the official portal separately. Stop screen sharing and remote control before signing in. This guide never connects to your account.'),
        field('Choose the portal shown by the clinic',chooser),info,
        line('Choose FHIR R4 JSON or supported clinical summaries (CDA XML). Keep the original files. Review skipped records and check the person, provider and dates before importing. For PDFs or scans, request structured records.'),
        request(),
        el('details',{},el('summary',{},'Large download or several providers?'),
          line('Ask for smaller date ranges if needed. For JSON, select up to 5,000 files and 2 GiB total including expanded contents. JSON files can be up to 512 MiB each. Choose a compatible results CSV alone, up to 256 MiB.'),
          line('Available memory and the total saved record limit can stop an import sooner. Keep every original. Verify your saved dashboard before adding the next batch with Add data.'),
          line('Repeat for each provider. Check for missed years and categories, including tests, visits, notes, medications and reports.')),
        line('Keep downloads in a private folder for one person. Check sync and backup settings. Return to this viewer offline.'),
        updating && reminder(x),
        div('actions',button('Back',person,'quiet'),button('Check my files',files,'primary'))),true);
    }
    function files() {
      addData('package',{header,portal,request,updating,reopen,helping,portalOpened,
        profileSetup:!updating && setup ? ()=>setup(helping,files) : null});
    }
    function begin() {
      files();
    }
    if (typeof owner==='boolean') { helping=owner; portal(); }
    else person();
  }
  return Object.freeze({start,exportFields});
})();
