// SPDX-License-Identifier: 0BSD
const Gallery = (() => {
  // One shared notice and outbound link across the gallery and all three dashboards.
  function privacy({ el }) {
    return el('aside', {class:'gallery-privacy', 'aria-label':'Demo privacy'},
      el('p', {},
        el('strong', {}, 'Fictional examples only. Keep personal information out of searches. '),
        'This gallery does not send your choices or searches. When you visit the hosted site, Cloudflare processes connection details including your IP address. Browser history, downloads and printouts may remain.'),
      el('a', {href:'https://github.com/littlejoeyc/longitudinalhealthvisualizer', rel:'noreferrer'},
        'Project on GitHub'));
  }

  function view(x, profiles, open) {
    const { el, div, button, title } = x;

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
          el('h2', { id }, question),
          el('p', {}, summary)),
        el('dl', { class: 'gallery-counts' },
          metric('Lab results', stats.labs), metric('Lab days', stats.dates), metric('Visits', stats.visits)),
        action);
    }

    return div('case-gallery',
      div('gallery-intro',
        el('p', { class: 'eyebrow' }, 'Fictional family histories'),
        title(['What changed ', el('em', {}, 'between visits?')], 'h1'),
        el('p', {}, 'Follow three children through years of unusually frequent care. ',
          el('span', {}, 'Their stories don’t show typical outcomes or prove what caused a change.'))),
      div('gallery-grid', profiles.map(card)),
      div('gallery-guide',
        el('p', {}, el('strong', {}, 'One blood draw can yield many results. '),
          'Each test in a panel counts separately. Tests on the same date share one lab day.'),
        el('p', {}, el('strong', {}, 'You can explore offline. '),
          'The gallery works after it loads and has no file uploads.')));
  }
  return { view, privacy };
})();
