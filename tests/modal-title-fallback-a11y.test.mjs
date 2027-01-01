import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('modal dialogs use a visible .modal-title element when no heading tag is present', () => {
  const attributes = {};
  const title = { id: '', textContent: 'Add goal' };
  const closeButton = {
    addEventListener() {},
    setAttribute(name, value) { this.attributes[name] = value; },
    attributes: {}
  };
  const dialog = {
    querySelector(selector) {
      if (selector === 'h1, h2, h3, h4, .modal-title') return title;
      if (selector.includes('.modal-close-btn')) return null;
      return null;
    },
    setAttribute(name, value) { attributes[name] = value; },
    appendChild(button) { this.closeButton = button; }
  };
  const overlay = {
    id: 'goalAddFormBox',
    querySelector(selector) { return selector === '.modal' ? dialog : null; }
  };
  const document = {
    querySelectorAll(selector) { return selector === '.modal-overlay' ? [overlay] : []; },
    createElement(tag) { assert.equal(tag, 'button'); return closeButton; }
  };
  const start = source.indexOf('function installModalCloseControls(root) {');
  const end = source.indexOf('  installModalCloseControls(document);', start);
  assert.ok(start >= 0 && end > start);
  const install = vm.runInNewContext(source.slice(start, end) + '; installModalCloseControls;', { document, window: {} });
  install(document);
  assert.equal(title.id, 'dialog-title-goalAddFormBox');
  assert.equal(attributes.role, 'dialog');
  assert.equal(attributes['aria-modal'], 'true');
  assert.equal(attributes['aria-labelledby'], 'dialog-title-goalAddFormBox');
  assert.equal(dialog.closeButton, closeButton);
  assert.equal(closeButton.attributes['aria-label'], 'Close dialog');
});

test('the goal add dialog contains a visible title element for its accessible name', () => {
  const start = html.indexOf('id="goalAddFormBox"');
  const section = html.slice(start, start + 500);
  assert.match(section, /<span class="modal-title">Add goal<\/span>/);
});

test('the updated modal script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/form-modals\.js\?v=20270101-shared-inline-validation-1/);
});
