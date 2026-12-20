/* SPDX-License-Identifier: 0BSD */
const Saving = (() => {
  const supported = () => typeof showSaveFilePicker === 'function' &&
    typeof showOpenFilePicker === 'function' && window.location.protocol === 'file:';
  const conflict = 'File changed or unavailable. AutoSave paused. Keep this tab open. Use Save As with a new name, then compare both copies.';
  function checkName(name) {
    if (!/\.html$/i.test(name) || /^longitudinalhealthvisualizer/i.test(name))
      throw Error('Choose a new .html filename separate from the blank viewer.');
  }
  async function compare(handle, expected) {
    const file = await handle.getFile();
    if (file.size !== new Blob([expected]).size ||
        new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer()) !== expected)
      throw Error(conflict);
  }
  async function write(handle, expected, contents, current) {
    checkName(handle.name);
    if (!contents || !current()) throw Error(conflict);
    await compare(handle,expected);
    if (!current()) throw Error(conflict);
    const stream = await handle.createWritable({mode:'exclusive'});
    try {
      if (!current()) throw Error(conflict);
      await stream.write(contents);
      // Check again while holding the writer, just before committing.
      await compare(handle,expected);
      if (!current()) throw Error(conflict);
      await stream.close();
    } catch (e) {
      try { await stream.abort(); } catch {}
      throw e;
    }
    await compare(handle,contents);
  }
  return Object.freeze({supported,checkName,compare,write,conflict});
})();
