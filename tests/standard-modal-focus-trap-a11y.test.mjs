import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function makeModalHarness(focusableCount = 2, activeOutside = true) {
  const document = { activeElement: null };
  const focusable = Array.from({ length: focusableCount }, (_, index) => ({
    offsetParent: {},
    focus() { document.activeElement = this; },
    index
  }));
  const dialog = {
    focused: false,
    attributes: {},
    querySelectorAll() { return focusable; },
    setAttribute(name, value) { this.attributes[name] = value; },
    focus() { this.focused = true; document.activeElement = this; }
  };
  const overlay = {
    classList: { contains(name) { return name === 'hidden' ? false : false; } },
    querySelector(selector) { return selector === '.modal' ? dialog : null; },
    contains(element) { return focusable.includes(element) || element === dialog; }
  };
  document.querySelectorAll = selector => selector === '.modal-overlay' ? [overlay] : [];
  const start = source.indexOf('function trapFocusInVisibleModal(event) {');
  const end = source.indexOf("  document.addEventListener('keydown'", start);
  assert.ok(start >= 0 && end > start);
  const trap = vm.runInNewContext(source.slice(start, end) + '; trapFocusInVisibleModal;', { document });
  if (activeOutside) document.activeElement = { outside: true };
  else if (focusable.length) document.activeElement = focusable[0];
  return { trap, document, dialog, focusable };
}

function pressTab(harness, shiftKey = false) {
  let prevented = false;
  harness.trap({ key: 'Tab', shiftKey, preventDefault() { prevented = true; } });
  return prevented;
}

test('Tab from outside a standard modal is redirected to its first control', () => {
  const h = makeModalHarness();
  assert.equal(pressTab(h), true);
  assert.equal(h.document.activeElement, h.focusable[0]);
});

test('Shift+Tab from outside a standard modal is redirected to its last control', () => {
  const h = makeModalHarness();
  assert.equal(pressTab(h, true), true);
  assert.equal(h.document.activeElement, h.focusable[1]);
});

test('Tab and Shift+Tab wrap at the ends of a standard modal focus sequence', () => {
  const h = makeModalHarness(2, false);
  h.document.activeElement = h.focusable[1];
  assert.equal(pressTab(h), true);
  assert.equal(h.document.activeElement, h.focusable[0]);
  assert.equal(pressTab(h, true), true);
  assert.equal(h.document.activeElement, h.focusable[1]);
});

test('a standard modal without focusable controls receives focus itself', () => {
  const h = makeModalHarness(0);
  assert.equal(pressTab(h), true);
  assert.equal(h.dialog.focused, true);
  assert.equal(h.dialog.attributes.tabindex, '-1');
});

test('the updated shared modal script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/form-modals\.js\?v=20261231-standard-modal-focus-trap-1/);
});
