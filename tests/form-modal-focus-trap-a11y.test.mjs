import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function makeHarness(activeOutside = true) {
  const document = { activeElement: null };
  const focusable = Array.from({ length: 2 }, (_, index) => ({
    offsetParent: {},
    focus() { document.activeElement = this; },
    index
  }));
  const dialog = {
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    focus() { this.focused = true; document.activeElement = this; }
  };
  const overlay = {
    querySelectorAll() { return focusable; },
    querySelector(selector) { return selector === '.form-modal-dialog' ? dialog : null; },
    contains(element) { return focusable.includes(element) || element === dialog; }
  };
  const active = { overlay };
  const start = source.indexOf('  function trapFocusInActiveFormModal(event) {');
  const end = source.indexOf('  document.addEventListener(\'keydown\'', start);
  assert.ok(start >= 0 && end > start);
  const trap = vm.runInNewContext(source.slice(start, end) + '; trapFocusInActiveFormModal;', { document, active });
  if (activeOutside) document.activeElement = { outside: true };
  else document.activeElement = focusable[0];
  return { trap, document, focusable };
}

function pressTab(harness, shiftKey = false) {
  let prevented = false;
  harness.trap({ key: 'Tab', shiftKey, preventDefault() { prevented = true; } });
  return prevented;
}

test('Tab from outside a shared form modal is redirected to its first control', () => {
  const h = makeHarness();
  assert.equal(pressTab(h), true);
  assert.equal(h.document.activeElement, h.focusable[0]);
});

test('Shift+Tab from outside a shared form modal is redirected to its last control', () => {
  const h = makeHarness();
  assert.equal(pressTab(h, true), true);
  assert.equal(h.document.activeElement, h.focusable[1]);
});

test('Tab and Shift+Tab wrap at both ends of a shared form modal', () => {
  const h = makeHarness(false);
  h.document.activeElement = h.focusable[1];
  assert.equal(pressTab(h), true);
  assert.equal(h.document.activeElement, h.focusable[0]);
  assert.equal(pressTab(h, true), true);
  assert.equal(h.document.activeElement, h.focusable[1]);
});

test('shared form modal focus-trap fix is cache-busted', () => {
  assert.match(html, /js\/form-modals\.js\?v=20270101-shared-inline-validation-1/);
});
