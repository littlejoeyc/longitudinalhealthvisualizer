// SPDX-License-Identifier: 0BSD
const Gallery = (() => {
  function repository(el, label) {
    return el('a', {href:'https://github.com/littlejoeyc/longitudinalhealthvisualizer', rel:'noreferrer',
      target:'_blank', 'aria-label':label + ' (opens in a new tab)'}, label, el('span', {'aria-hidden':'true'}, ' ↗'));
  }

  // This notice remains visible when a fictional dashboard replaces the gallery.
  function privacy({ el }) {
    return el('aside', {class:'gallery-privacy', 'aria-label':'Demo privacy'},
      el('p', {},
        el('strong', {}, 'Fictional examples only. Keep personal information out of searches. '),
        'This gallery does not send your choices or searches. When you visit the hosted site, Cloudflare processes connection details including your IP address. Browser history, downloads and printouts may remain.'),
      repository(el, 'Project on GitHub'), el('a',{href:'https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC',rel:'noreferrer',target:'_blank'},'Terms of use · LOINC notice'));
  }

  // Only the public, build-time prompt is copied. Never read the clipboard.
  function copyButton({ button }, prompt, copied, blocked) {
    return button('Copy AI prompt', async () => {
      try { await navigator.clipboard.writeText(prompt); }
      catch { blocked(); return; }
      copied('Prompt copied. Paste it into your AI assistant.');
    }, 'primary', 'copy');
  }

  function showPrompt(x, prompt, manual = false) {
    const { el, div, modal, button, dismiss } = x;
    const message = el('pre', {class:'gallery-prompt', tabindex:'0'}, prompt);
    const status = el('p', {role:'status', class:'muted'},
      'Paste this prompt into your AI assistant. Keep personal information out of the conversation.');
    function selectPrompt() {
      if (!message.isConnected) return;
      const range = document.createRange();
      range.selectNodeContents(message);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Automatic copy is unavailable. Use Copy on your device to copy the selected text.';
    }
    modal('Prompt for your AI assistant', div('stack',
      status,
      div('row', copyButton(x, prompt, text => { status.textContent = text; }, selectPrompt),
        button('Done', dismiss)),
      message), true);
    if (manual) selectPrompt();
  }

  function intro(x, prompt, privateActions) {
    const { el, div, button, notify } = x;
    // A late clipboard permission response must not interrupt another dialog or an open record.
    const current = () => copy.isConnected && !copy.closest('[hidden]') && !document.querySelector('dialog[open]');
    const copy = copyButton(x, prompt, text => {
      if (current()) notify(text);
    }, () => {
      if (current()) showPrompt(x, prompt, true);
    });
    return el('section', {class:'gallery-intro', 'aria-labelledby':'welcome-title'},
      div('gallery-heading',
        div('gallery-source', repository(el, 'View on GitHub')),
        el('h1', {id:'welcome-title'}, 'Your medical records, ', el('em', {}, 'one offline dashboard.'))),
      div('gallery-start',
        el('p', {}, privateActions ? 'Choose Guide me step by step to import all available history from each provider. Returning? Open your encrypted file to add a date range. ' : 'Start with all available history from each provider. Choose Download raw file on GitHub, open the viewer on your laptop and select “Guide me step by step”. Later, reopen your verified dashboard to add a date range. ',
          'Create one password-protected HTML file per person. The viewer encrypts the saved record with AES-256-GCM. Check where your browser saves downloads. Synced folders and automatic backups may create extra copies. Keep every copy private and store the password separately. Original exports and visit summaries need their own protection. Check for updated guidance before making a new file.'),
        div('row', privateActions?.guide || el('a', {href:'https://github.com/littlejoeyc/longitudinalhealthvisualizer/blob/v15/offline/LongitudinalHealthVisualizer-v0.2.0-preview.13.html', rel:'noreferrer',
            class:'btn primary', target:'_blank'}, 'Download the blank viewer ↗'),
          !privateActions && el('a', {href:'https://github.com/littlejoeyc/longitudinalhealthvisualizer/blob/v15/START-HERE.md', rel:'noreferrer',
            class:'btn', target:'_blank', 'aria-label':'Read the V15 guide on GitHub (opens in a new tab)'}, 'Read the V15 guide ↗'), copy, button('View prompt', () => showPrompt(x, prompt)),
          privateActions && el('a', {class:'gallery-jump', href:'#offline-viewer'},
            'Use your files', el('span', {'aria-hidden':'true'}, ' ↓'))),
        el('p', {class:'muted'}, privateActions ? 'Use a full desktop browser. ' : 'This site shows fictional cases only. Use the offline viewer in a full desktop browser for your own files. ', 'Use online AI for directions only. Keep records and passwords out of chat.')));
  }

  function guide({el, div}, privateActions) {
    const step = (heading, text, action) => div('gallery-step',
      el('h2', {}, heading), el('p', {}, text), action);
    return el('section', {class:'gallery-guide', id:'offline-viewer', tabindex:'-1', 'aria-label':'Using the offline viewer'},
      step('Start with your EHR export',
        'Request all available dates first. For updates, check the suggested range for each provider. Already have files? Choose Import medical records in the offline viewer for a direct file check.',
        privateActions?.import),
      step('One file per person',
        'Check that the records belong to the same person before combining them. To add new records, reopen that person’s verified dashboard and choose Add data.',
        privateActions?.open),
      step('Protect your record',
        'Create a password privately. Save your dashboard and verify that the password opens it. Store the password separately. Check the AutoSave status. There is no password reset.',
        privateActions?.protect));
  }

  function view(x, profiles, open, {prompt, privateActions}) {
    const { el, div, button } = x;

    function card({ key, title: condition, question, summary, stats }) {
      const art = div('gallery-art');
      art.append(document.getElementById('art-' + key).content.cloneNode(true));
      const start = stats.first.slice(0, 4), end = stats.last.slice(0, 4);
      const years = start === end ? start : start + '–' + end;
      const metric = (label, n) => div('gallery-metric',
        el('dt', {}, label), el('dd', {}, n.toLocaleString('en-US')));

      // One native button per article, with a hit area extending across the artwork.
      const action = button('Open dashboard', () => open(key), 'quiet gallery-open', 'arrow');
      action.dataset.case = key;
      action.setAttribute('aria-label', 'Open dashboard for ' + condition);
      const id = 'gallery-' + key;
      return el('article', { class: 'gallery-case', 'aria-labelledby': id }, art,
        div('gallery-copy',
          div('gallery-meta', el('strong', {}, condition), el('span', {}, years)),
          el('h3', { id }, question),
          el('p', {}, summary)),
        el('dl', { class: 'gallery-counts' },
          metric('Lab results', stats.labs), metric('Lab days', stats.dates), metric('Visits', stats.visits)),
        action);
    }

    return div('case-gallery',
      intro(x, prompt, privateActions),
      el('section', {'aria-labelledby':'gallery-title'},
        div('gallery-lead',
          el('h2', {id:'gallery-title'}, 'Explore three fictional dashboards'),
          el('p', {}, privateActions ? 'Open a story to follow visits, compare results and read the notes.' :
            'Choose a story to explore its timeline. This read-only gallery has no uploads.')),
        div('gallery-grid', profiles.map(card)),
        el('p', {class:'gallery-caption'},
          'These children’s stories show unusually frequent care and cannot predict outcomes. One blood draw can yield many results. Each test in a panel counts separately.')),
      guide(x, privateActions));
  }
  return { view, privacy, showPrompt };
})();
