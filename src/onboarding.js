// SPDX-License-Identifier: 0BSD
// Offline decision guide. Its navigation choices never enter the record.
const Onboarding = (() => {
  const routes = /*@@LOCAL_ROUTES@@*/ [];
  function start(x, updating, reopen, rehearse) {
    const {el,div,line,button,modal,field,select,addData} = x;
    let helping = false, route = '';
    function header(step) {
      const stages = ['Person','Portal','Files','Review','Protect'];
      return div('guide-progress',
        line('Step '+step+' of 5 · '+stages[step-1],'eyebrow'),
        el('ol',{'aria-label':'Dashboard setup'},stages.map((name,i)=>
          el('li',{'aria-current':i===step-1?'step':null,class:i<step?'reached':''},name))));
    }
    function choice(label, hint, act) {
      return el('button',{type:'button',class:'guide-choice',onclick:act},
        el('strong',{},label),el('span',{},hint),el('b',{'aria-hidden':'true'},'→'));
    }
    function person() {
      modal(updating ? 'Which record are you updating?' : 'Who is this dashboard for?',
        div('stack guide-flow',header(1),
          line('Before using private records, stop remote control and screen sharing. Keep portal sign-in and passwords private.','notice'),
          line(updating ? 'Use only records for the person in this open dashboard. To change people, save and verify your work, then start separately in the blank viewer.'
            : 'Make a separate file for each person. No need to type a name here. You’ll check the person on the original records before importing.'),
          choice(updating?'My open record':'Myself','I’ll check my chart before downloading.',()=>{helping=false;portal();}),
          choice('Someone I help','I have permission to use this person’s records.',()=>{helping=true;portal();}),
          !updating && div('row',button('Update an existing dashboard',reopen,'small'),
            button('Practice a protected save',rehearse,'quiet small')),
          !updating && line('For an update, open the latest verified file, unlock it privately and choose Add data. Practice uses a fictional note only.')),true);
    }
    function request() {
      const message = el('textarea',{readonly:true,rows:6,'aria-label':'Sample records request',spellcheck:'false'},
        'Please provide a downloadable, computer-readable copy of the records for the dates I selected. Please include lab values, units, reference ranges, collection dates, corrections, visits, notes and medications where available. If available, please provide single-person FHIR R4 JSON collection, document or searchset bundles with source identifiers and the issuing system identified, up to 16 MiB per file. Please avoid bulk NDJSON.');
      return el('details',{class:'guide-request'},el('summary',{},'What can I ask the records office for?'),
        line('Select and copy the text, then adapt it in your provider’s secure message center. Nothing is sent from this viewer.'),
        message,button('Select request text',()=>{message.focus();message.select();},'small'),
        line('If only a PDF is available, keep it for reference. You can enter a clear result by hand. Never change the file extension to make it import.'));
    }
    function portal() {
      const info=div('guide-directions stack');
      const chooser=select('Patient portal',[['','I’m not sure / another portal'],...routes.map((r,i)=>[String(i+1),(i+1)+'. '+r.name])],route,()=>{
        route=chooser.value; draw();
      });
      function draw() {
        const r=routes[Number(route)-1];
        info.replaceChildren(
          el('h3',{'aria-live':'polite','aria-atomic':'true'},r ? r.name : 'Find a download'),
          line(r ? r.prerequisite : 'Check the portal name in your appointment instructions or ask the records office.'),
          line(r ? 'Example downloads · '+r.formats.join(' · ') : 'Download options vary.'),
          line('Look for a computer-readable download. PDFs and photos need manual entry. XML and ZIP files need separate preparation. Your clinic may not offer a compatible file.','notice'),
          el('ol',{class:'guide-steps'},
            el('li',{},helping ? 'Use authorized access. Check the selected person and organization in the portal.' : 'Check that your own chart and the correct organization are selected.'),
            el('li',{},r ? r.browser : 'Look for Medical records, Document Center, Health summary or Download my data.'),
            el('li',{},r ? r.next : 'Choose the date range and download a copy for yourself. Avoid options that send records to another person.')),
          line(r ? r.expected : 'If you have several providers, repeat for the same person at each one.'),
          line(r ? r.stop : 'Stop at a recipient, payment or sharing screen. Check with the records office if unsure.','notice'),
          el('details',{},el('summary',{},'Using an app or waiting for records?'),
            line(r ? r.app : 'Try the organization’s website in a desktop browser.'),
            line(r ? r.pending : 'Ask the office when your download will be ready.'),
            line(r ? r.fallback : 'Ask the practice which portal and export options it supports.')));
      }
      draw();
      modal('Where do you get care?',div('stack guide-flow',header(2),
        button('I already have files',files,'primary'),
        line('Use the official portal separately. Stop screen sharing and remote control before signing in. This guide never connects to your account.'),
        field('Choose the portal shown by the clinic',chooser),info,
        line('These menu examples can differ by clinic. If the download is unsuitable, ask for a different format using the wording below.'),
        request(),line('Keep downloads in a private folder for one person. Check sync and backup settings. Return to this viewer offline.'),
        div('actions',button('Back',person,'quiet'),button('Check my files',files,'primary'))),true);
    }
    function files() {
      addData('package',{header,portal,request,updating,reopen});
    }
    person();
  }
  return Object.freeze({start});
})();
