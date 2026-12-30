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
        el('h1', {id:'welcome-title'}, privateActions
          ? 'Import your health data into a longitudinal health data visualizer.'
          : 'Graph your health data over time')),
      div('gallery-start',
        el('p', {}, 'See how your lab results changed over time and when visits and treatments happened.'),
        privateActions
          ? el('p', {}, 'Have a MyChart download? Choose the whole export folder, a ZIP or XML files. You can also get help finding your records.')
          : el('p', {}, 'Explore fictional examples here. To use your own records, download the blank viewer on a computer. On GitHub, select Download raw file [the down arrow near the upper right of the file panel]. Open the downloaded HTML in your browser and choose Get started.'),
        div('row', privateActions?.guide || el('a', {href:'https://github.com/littlejoeyc/longitudinalhealthvisualizer/blob/main/offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html', rel:'noreferrer',
            class:'btn primary', target:'_blank'}, 'Download the blank viewer on GitHub ↗'),
          privateActions?.open || el('a', {href:'https://github.com/littlejoeyc/longitudinalhealthvisualizer/blob/main/START-HERE.md', rel:'noreferrer',
            class:'btn', target:'_blank', 'aria-label':'Read the Version 1 guide on GitHub (opens in a new tab)'}, 'Read the Version 1 guide ↗'),
          privateActions?.import),
        !privateActions && el('p', {class:'muted'}, 'Check that both the guide and the viewer say v1.0.0-rc.4. This gallery is read-only.'),
        privateActions && el('p', {class:'muted'}, 'Each dashboard is for one person. Save it in a private folder and keep the password separately. There is no password reset.'),
        el('details',{},el('summary',{},'Optional help and practice'),
          el('p',{},'Use online AI for directions only. Keep records and passwords out of chat.'),
          div('row',copy, button('View prompt', () => showPrompt(x, prompt)), privateActions?.protect))));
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
      const action = button('Open example', () => open(key), 'quiet gallery-open', 'arrow');
      action.dataset.case = key;
      action.setAttribute('aria-label', 'Open example for ' + condition);
      const id = 'gallery-' + key;
      return el('article', { class: 'gallery-case', 'aria-labelledby': id }, art,
        div('gallery-copy',
          div('gallery-meta', el('strong', {}, condition), el('span', {}, years)),
          el('h3', { id }, question),
          el('p', {}, summary)),
        el('dl', { class: 'gallery-counts' },
          metric('Lab results', stats.labs), metric('Days with lab results', stats.dates), metric('Visits', stats.visits)),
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
          'These children’s stories show unusually frequent care and cannot predict outcomes. One blood draw can yield many results. Each test in a panel counts separately.')));
  }
  return { view, privacy };
})();
