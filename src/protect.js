/* SPDX-License-Identifier: 0BSD */
const Protect = (() => {
  // 32 symbols without I, O, 1 or 0. Each byte supplies five uniform bits.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function generate() {
    const bytes = new Uint8Array(20);
    try {
      globalThis.crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte, i) =>
        (i && i % 4 === 0 ? '-' : '') + alphabet[byte & 31]).join('');
    } finally {
      bytes.fill(0);
    }
  }

  function validate(value) {
    // Check the vault's UTF-16 limit here so a long paste is never silently clipped.
    if (value.length > 1024) throw Error('Shorten your password. The limit is 1,024 characters, and some symbols count as two.');
    if (/[\ud800-\udfff]/u.test(value)) throw Error('A character is incomplete. Enter your password again.');
    if ([...value.trim()].length < 15) {
      throw Error('Use at least 15 characters. Spaces at the beginning and end don’t count toward the minimum.');
    }
    if (/^(.{1,8})\1+$/u.test(value.replace(/\s/gu, ''))) {
      throw Error('Choose a longer mix of unrelated words instead of repeating the same character or short phrase.');
    }
  }

  function create({ el, button, div, line, input, field, check }) {
    const node = div('stack protect');
    const advice = line('Use a password manager or write it down and keep it separate from the file. There’s no password reset.');
    const make = primary => button('Create a password for me', () => start(true),
      (primary ? 'primary' : 'small quiet') + ' protect-generate', primary ? 'shield' : '');
    const own = primary => button('Use my own password', () => start(false),
      (primary ? '' : 'small quiet') + ' protect-manual');
    let active = null;

    function clear() {
      active?.clear();
      active = null;
      node.replaceChildren(advice, div('row protect-choices', make(true), own(true)));
    }
    function read() {
      if (!active) throw Error('Create a password or choose “Use my own password” first.');
      return active.read();
    }
    function start(generated) {
      clear();
      const saved = input('checkbox', { class: 'protect-saved', 'aria-required': 'true', disabled: generated });
      const entry = cls => input('password', {
        class: cls, autocapitalize: 'off', autocomplete: 'new-password', 'aria-required': 'true',
        oninput: () => { saved.checked = false; }
      });
      const password = generated
        ? input('password', { class: 'protect-generated', readonly: true, autocapitalize: 'off' })
        : entry('protect-password');
      const repeat = generated ? null : entry('protect-repeat');
      if (generated) {
        try {
          password.value = generate();
        } catch {
          const error = el('p', { class: 'error', role: 'alert', tabindex: '-1' },
            'This browser couldn’t create a secure password. Open the viewer in a browser with Web Crypto and try again.');
          node.append(error);
          error.focus();
          return;
        }
      }

      let seen = false;
      const show = button('Show password', () => reveal(password.type === 'password'), 'small protect-show');
      const select = button('Select password', () => {
        password.focus();
        password.select();
      }, 'small protect-select');
      select.hidden = true;
      function reveal(visible) {
        password.type = visible ? 'text' : 'password';
        if (repeat) repeat.type = password.type;
        show.textContent = visible ? 'Hide password' : 'Show password';
        select.hidden = !visible;
        if (generated && visible) {
          seen = true;
          saved.disabled = false;
        }
      }
      active = {
        mask: () => reveal(false),
        read() {
          reveal(false);
          if (generated && !seen) throw Error('Choose “Show password” and save the whole password, including the hyphens.');
          validate(password.value);
          if (repeat && password.value !== repeat.value) throw Error('The passwords don’t match. Enter the same password twice.');
          if (!saved.checked) throw Error('Save your password separately, then check the box to confirm.');
          return password.value;
        },
        clear() {
          reveal(false);
          password.value = '';
          if (repeat) repeat.value = '';
          saved.checked = false;
        }
      };
      node.replaceChildren(advice,
        field(generated ? 'Your password · include all four hyphens' : 'New password · at least 15 characters', password),
        ...(repeat ? [field('Repeat password', repeat)] : []),
        div('row protect-tools', show, generated && select, generated ? own(false) : make(false)),
        check('I saved this password separately.', saved));
      password.focus();
    }

    clear();
    return Object.freeze({ node, read, clear, mask: () => active?.mask() });
  }
  return Object.freeze({ create });
})();
