// SPDX-License-Identifier: 0BSD
// Create the next copy from the fixed build template and the original program.
// No live DOM serialization, imported markup, password, UI or previous ciphertext.
const Portable = (() => {
  const shell = /*@@PORTABLE_SHELL@@*/ '';
  const original = document.currentScript?.textContent;
  const begin = '/*LHV-' + 'SAMPLES-BEGIN*/', end = '/*LHV-' + 'SAMPLES-END*/';
  const left = original?.indexOf(begin), right = original?.indexOf(end);
  const code = left === -1 && right === -1 ? original
    : left >= 0 && right > left ? original.slice(0,left) + original.slice(right + end.length) : '';
  const start = '<div ' + 'id="lhv-data" hidden>', stop = '</div>';
  const embedded = document.getElementById('lhv-data')?.textContent ?? null;
  const fail = () => { throw Error('This file could not be read as an encrypted dashboard. Choose the saved dashboard or a data-only .lhv copy.'); };
  function safe(text) {
    // Strictly inert characters. Vault.open independently authenticates the
    // complete canonical envelope and validates the result before any use.
    if (typeof text !== 'string' || text.length > 64 * 1024 * 1024 ||
        !text.startsWith('{"format":"lhv-1",') || /[^a-zA-Z0-9+/=,:{}"-]/.test(text)) fail();
    return text;
  }
  function extract(file) {
    if (file.startsWith('{')) return safe(file);
    // Read a saved page as text. Never parse its markup or run its code.
    const pos = file.indexOf(start);
    if (!file.startsWith('<!doctype html>') || pos < 0 || file.indexOf(start,pos+1) !== -1) fail();
    const next = file.indexOf(stop,pos+start.length);
    if (next === -1) fail();
    return safe(file.slice(pos+start.length,next));
  }
  async function wrap(sealed) {
    safe(sealed);
    if (!shell || !code || code.toLowerCase().includes('</scr' + 'ipt')) {
      throw Error('Open the original offline viewer to save a dashboard, or choose the data-only .lhv option here.');
    }
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
    const digest = btoa(String.fromCharCode(...new Uint8Array(hash)));
    return shell.replace('@@DIGEST@@', () => digest).replace('@@SEALED@@', () => sealed)
      .replace('@@CLIENT@@', () => code);
  }
  return Object.freeze({wrap,extract,embedded});
})();
