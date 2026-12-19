// SPDX-License-Identifier: 0BSD
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');

// Only the DOM helpers are simulated. Exercise the same listeners as the viewer.
const el = (tag, props, ...children) => ({
  tag, props, ...props, children, value: '', checked: false,
  focus() {}, select() { this.selected = true; },
  append(child) { this.children.push(child); },
  replaceChildren(...next) { this.children = next; }
});
const helpers = {
  el, input: (type, props) => el('input', {type, ...props}),
  button: (textContent, onclick, cls) => el('button', {textContent, onclick, class: cls}),
  div: (cls, ...nodes) => el('div', {class: cls}, ...nodes),
  line: text => el('p', {}, text),
  field: (text, control) => el('label', {}, text, control),
  check: (text, control) => el('label', {}, control, text)
};
const source = fs.readFileSync('src/protect.js', 'utf8');
const context = {crypto: webcrypto};
const Protect = vm.runInNewContext(source + '\nProtect', context, {codeGeneration: {strings:false, wasm:false}});
const {node, read, clear, mask} = Protect.create(helpers);
const elements = n => n?.tag ? [n, ...n.children.flatMap(elements)] : [];
const find = cls => elements(node).find(n => n.class?.split(' ').includes('protect-' + cls));
const click = cls => find(cls).onclick();

mask();
assert.throws(read, /Create/);
click('generate');
const generated = find('generated'), saved = find('saved');
assert.equal(generated.readonly, true);
assert.equal(generated.type, 'password');
assert.match(generated.value, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){4}$/);
assert.ok(!JSON.stringify(generated.props).includes(generated.value));
assert.equal(saved.disabled, true);
assert.throws(read, /Show password/);
click('show');
assert.equal(generated.type, 'text');
assert.equal(saved.disabled, false);
click('select');
assert.equal(generated.selected, true);
assert.throws(read, /separately/);
saved.checked = true;
click('show');
mask();
assert.equal(generated.type, 'password');
assert.equal(find('select').hidden, true);
assert.equal(read(), generated.value);

click('show');
click('manual');
assert.equal(generated.value, '');
assert.equal(generated.type, 'password');
assert.equal(saved.checked, false);
const first = find('password'), second = find('repeat'), confirmed = find('saved');
for (const field of [first, second]) {
  assert.equal(field.type, 'password');
  assert.equal(field.autocomplete, 'new-password');
}
function attempt(value, again = value) {
  first.value = value;
  second.value = again;
  confirmed.checked = true;
  return read();
}
const boundary = 'blue sky over 🌙';
assert.equal([...boundary].length, 15);
for (const bad of [' '.repeat(15), ' '.repeat(14) + 'a', 'a'.repeat(15), 'abc'.repeat(5),
  '🌙'.repeat(13) + 'z', boundary + '\ud800', 'x'.repeat(1010) + boundary]) {
  assert.throws(() => attempt(bad));
}
for (const good of [boundary, '  ' + boundary + ' ', 'x'.repeat(1008) + boundary]) {
  assert.equal(attempt(good), good);
}
assert.throws(() => attempt(boundary, boundary + ' '), /match/);
second.oninput();
assert.equal(confirmed.checked, false);
click('show');
assert.equal(second.type, 'text');
clear();
for (const field of [first, second]) {
  assert.equal(field.type, 'password');
  assert.equal(field.value, '');
}
assert.throws(read, /Create/);

// No fallback to weak randomness when secure generation is unavailable.
context.crypto = undefined;
click('generate');
assert.equal(find('generated'), undefined);
assert.ok(elements(node).some(n => n.role === 'alert'));
assert.throws(read, /Create/);
