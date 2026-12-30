// SPDX-License-Identifier: 0BSD
// Exercise the unchanged offline viewer with one embedded fictional case. DOM
// checks cover controls and focus. They cannot measure rendered dimensions.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const {screen} = require('./workflow.cjs');

const html = execFileSync('python3', ['-B', '-c',
  'import sys; sys.path.insert(0,"scripts"); import build; sys.stdout.buffer.write(build.render())'],
  {encoding:'utf8', maxBuffer:100e6});
const {dom, d, event, errors, requests, downloads, dialog, dash, one, click, tab, closed} =
  screen(html, pathToFileURL('fictional.html').href, 320);
try {
  const w = dom.window;
  w.matchMedia = query => ({matches:query === '(max-width: 48rem)' && w.innerWidth <= 768});
  const menu = () => one('.mobile-sections', dash);
  const expanded = value => {
    assert.equal(menu().getAttribute('aria-expanded'), String(value));
    assert.equal(one('nav', dash).classList.contains('sections-open'), value);
  };
  const jump = text => click(text, one('.mobile-tools', dash));
  const trend = key => one('[data-tr="' + key + '"]', dash);

  const example = one('#welcome button[data-case="gut"]');
  example.click();
  assert.equal(one('nav [aria-current=page]', dash).textContent, 'Care timeline');
  menu().click();
  tab('Trends');
  expanded(false);
  menu().click();
  expanded(true);
  one('nav > [aria-current=page]', dash).dispatchEvent(
    new w.KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}));
  expanded(false);
  assert.equal(d.activeElement, menu());
  menu().click();
  one('#theme').click();
  expanded(false);

  const oldChart = one('.plot-view', dash);
  trend('7D').click();
  assert(!oldChart.isConnected);
  jump('Charts');
  assert.equal(d.activeElement, one('.plot-view', dash));
  jump('Dates');
  assert.equal(d.activeElement, one('.tr-dates', dash));
  trend('dates').click();
  const [from, through] = dialog.querySelectorAll('input[type=date]');
  const start = from.value;
  assert(start && through.value > start);
  from.value = through.value;
  through.value = start;
  click('Apply dates', dialog);
  assert(one('[role=alert]:not([hidden])', dialog));
  from.value = through.value = start;
  click('Apply dates', dialog);
  closed();
  assert.equal(d.activeElement, trend('dates'));
  trend('all').click();
  const mode = trend('chart');
  mode.value = 'heatmap';
  mode.dispatchEvent(event('change'));
  jump('Charts');
  assert.equal(d.activeElement, one('.an-panel', dash));
  assert(!dash.querySelector('.an-scroll.mobile-results'));

  menu().click();
  tab('Results');
  expanded(false);
  assert.equal(d.activeElement, menu());
  const table = () => one('.mobile-results table', dash);
  const heads = [...table().tHead.rows[0].cells].map(h => h.textContent);
  assert.equal(heads.length, 6);
  for (const row of table().tBodies[0].rows) {
    assert.deepEqual([...row.querySelectorAll('.mobile-field')].map(e => e.textContent), heads);
    assert.equal(row.getAttribute('role'), 'row');
  }
  const selector = one('.visit-check', table());
  assert.equal(one('.mobile-check', table()).control, selector);
  one('.mobile-check', table()).click();
  assert.equal(one('#visit-count', dash).textContent, '1');
  const date = one('tbody tr td:nth-child(2) button', table());
  date.click();
  assert(dialog.open);
  click('Close', dialog);
  assert.equal(d.activeElement, date);
  const search = one('input[type=search]', dash);
  search.value = 'fictional-find-no-match';
  search.dispatchEvent(event('input'));
  assert(!dash.querySelector('.mobile-results'));
  search.value = '';
  search.dispatchEvent(event('input'));
  assert(one('.visit-check', table()).checked);
  assert.equal(one('#visit-count', dash).textContent, '1');

  // Pick the same test on two pages. The dates must still distinguish
  // the removal controls, even without the summary's row numbers.
  click('Back to gallery');
  example.click();
  tab('Results');
  const finder=one('input[type=search]',dash);
  finder.value='Hemoglobin';
  finder.dispatchEvent(event('input'));
  const dates=[];
  for(let page=0;page<2;page++) {
    if(page) click('Next',dash);
    const row=one('.visit-check[aria-label*=" · Hemoglobin · "]',table());
    dates.push(one('td:nth-child(2) button',row.closest('tr')).textContent);
    row.click();
    assert.equal(one('#visit-count',dash).textContent,String(page+1));
  }
  assert.notEqual(...dates);
  one('#visit-count',dash).parentElement.click();
  const remove=()=>[...dash.querySelectorAll('.remove-selection')];
  assert.equal(remove().length,2);
  const labels=remove().map(b=>b.getAttribute('aria-label'));
  assert.notEqual(...labels);
  for(const day of dates) assert.equal(labels.filter(label=>label.includes('Hemoglobin · '+day)).length,1);
  remove()[0].click();
  assert.equal(d.activeElement,remove()[0]);
  remove()[0].click();
  assert.equal(d.activeElement.tagName,'H2');
  // A resized window should use desktop focus and the same original tabs.
  w.innerWidth = 1280;
  tab('History');
  assert.equal(d.activeElement, one('nav button[aria-current=page]', dash));
  click('Back to gallery');
  assert.equal(d.activeElement, example);
  assert(!dash.children.length);
  assert(!d.querySelector('.mobile-tools, .mobile-results'));
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  assert.deepEqual(downloads, []);
  console.log('Mobile menu, date validation, chart jumps, result rows, selection, desktop focus and reset passed.');
} finally {
  dom.window.close();
}
