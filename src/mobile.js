// SPDX-License-Identifier: 0BSD
const Mobile = (() => {
  'use strict';

  function setOpen(tabs, show) {
    tabs.querySelector('.mobile-sections').setAttribute('aria-expanded', String(show));
    tabs.classList.toggle('sections-open', show);
  }

  // Change the presentation of the existing buttons. There is only one
  // selected section, one set of listeners and one live visit count.
  function attach(tabs, body, el, icon) {
    const current = tabs.querySelector('[aria-current="page"]').firstChild.textContent;
    const toggle = el('button', { type: 'button', class: 'mobile-sections',
      'aria-expanded': 'false', 'aria-label': 'Record sections, current section ' + current },
      icon('list'), el('span', {}, current), icon('chevron'));
    const expanded = () => toggle.getAttribute('aria-expanded') === 'true';
    const open = show => setOpen(tabs, show);
    toggle.addEventListener('click', () => open(!expanded()));
    tabs.addEventListener('keydown', e => {
      if (e.key === 'Escape' && expanded()) {
        e.preventDefault();
        open(false);
        toggle.focus({ preventScroll: true });
      }
    });
    tabs.addEventListener('focusout', e => {
      if (expanded() && e.relatedTarget && !tabs.contains(e.relatedTarget)) open(false);
    });

    // Trends redraws the date and chart elements on every filter change.
    // Resolve the target at activation so shortcuts never point to old data.
    function jump(text, selector) {
      return el('button', { type: 'button', class: 'mobile-jump', onclick() {
        open(false);
        const target = body.querySelector(selector) || body.querySelector('.tr-stage');
        if (!target) return;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start', inline: 'nearest' });
      } }, text);
    }
    const trends = !!body.querySelector('.tr-dates');
    const top = el('button', { type: 'button', class: 'mobile-top', onclick() {
      open(false);
      document.querySelector('#dashboard h1')?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } }, 'Top');
    tabs.prepend(el('div', { class: 'mobile-tools' }, toggle,
      trends && jump('Dates', '.tr-dates'),
      trends && jump('Charts', '.plot-view, .an-panel'),
      !trends && top));
    if (trends) tabs.append(top);
  }

  // Do not retain a removed navigation bar (or its record) after lock.
  document.addEventListener('click', e => {
    const tabs = document.querySelector('#dashboard > .sections-open');
    if (tabs && !tabs.contains(e.target)) setOpen(tabs, false);
  });

  function focus(dashboard) {
    const tabs = dashboard.querySelector('nav.tabs');
    if (window.matchMedia?.('(max-width: 48rem)').matches) {
      tabs.querySelector('.mobile-sections').focus({ preventScroll: true });
      tabs.nextElementSibling.scrollIntoView({ block: 'start', inline: 'nearest' });
    } else tabs.querySelector('[aria-current="page"]').focus();
  }

  // On phones the results table becomes labelled rows, using the existing
  // controls and header text. Keep explicit roles when CSS changes display.
  function table(region) {
    if (region.getAttribute('aria-label') !== 'Result details and visit summary selection') return;
    const grid = region.querySelector('table');
    const heads = [...grid.tHead.rows[0].cells];
    if (!heads.length || [...grid.tBodies[0].rows].some(row => row.cells.length !== heads.length)) return;
    region.classList.add('mobile-results');
    grid.setAttribute('role', 'table');
    for (const group of [grid.tHead, grid.tBodies[0]]) {
      group.setAttribute('role', 'rowgroup');
      for (const row of group.rows) {
        row.setAttribute('role', 'row');
        for (const cell of row.cells) {
          const head = cell.tagName === 'TH';
          cell.setAttribute('role', head ? 'columnheader' : 'cell');
          if (!head) {
            const label = document.createElement('span');
            label.className = 'mobile-field';
            label.setAttribute('aria-hidden', 'true');
            label.textContent = heads[cell.cellIndex].textContent;
            cell.prepend(label);
            const checkbox = cell.querySelector('input.visit-check');
            if (checkbox) {
              const target = document.createElement('label');
              target.className = 'mobile-check';
              checkbox.replaceWith(target);
              target.append(checkbox);
            }
          }
        }
      }
    }
  }
  return Object.freeze({ attach, focus, table });
})();
