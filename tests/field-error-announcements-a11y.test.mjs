import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function makeHarness(initialDescription = '') {
  const attributes = new Map();
  if (initialDescription) attributes.set('aria-describedby', initialDescription);
  const error = { id: '', className: '', textContent: '', removed: false, remove() { this.removed = true; } };
  const classes = new Set();
  const wrap = {
    classList: { add(name) { classes.add(name); }, remove(name) { classes.delete(name); } },
    querySelector(selector) { return selector === '.field-error' && error.id ? error : null; },
    appendChild(node) { assert.equal(node, error); }
  };
  const field = {
    id: 'amount',
    parentElement: wrap,
    closest() { return wrap; },
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    removeAttribute(name) { attributes.delete(name); },
    focus() { this.focused = true; }
  };
  const window = {};
  const document = {
    getElementById(id) { return id === 'amount' ? field : null; },
    createElement(tag) { assert.equal(tag, 'span'); return error; }
  };
  const setStart = source.indexOf('window.setFormFieldError = function');
  const setEnd = source.indexOf('window.validateRequiredFields = function', setStart);
  const clearStart = source.indexOf('window.clearFormFieldError = function');
  const clearEnd = source.indexOf("['input', 'change']", clearStart);
  assert.ok(setStart >= 0 && setEnd > setStart && clearStart >= 0 && clearEnd > clearStart);
  const helpers = source.slice(setStart, setEnd) + source.slice(clearStart, clearEnd);
  vm.runInNewContext(helpers, { window, document });
  return { window, field, error, attributes, classes };
}

test('field validation errors are announced through aria-describedby without replacing existing help', () => {
  const h = makeHarness('amount-hint currency-help');
  h.window.setFormFieldError('amount', 'Enter a valid amount.');
  assert.equal(h.field.getAttribute('aria-invalid'), 'true');
  assert.equal(h.error.id, 'amount-error');
  assert.equal(h.error.textContent, 'Enter a valid amount.');
  assert.equal(h.field.getAttribute('aria-describedby'), 'amount-hint currency-help amount-error');
  assert.equal(h.classes.has('is-invalid'), true);
  assert.equal(h.field.focused, true);
});

test('clearing a field error removes only its own description reference', () => {
  const h = makeHarness('amount-hint currency-help');
  h.window.setFormFieldError('amount', 'Enter a valid amount.');
  h.window.clearFormFieldError(h.field);
  assert.equal(h.field.getAttribute('aria-invalid'), null);
  assert.equal(h.field.getAttribute('aria-describedby'), 'amount-hint currency-help');
  assert.equal(h.classes.has('is-invalid'), false);
  assert.equal(h.error.removed, true);
});

test('clearing the only field error removes the now-empty aria-describedby attribute', () => {
  const h = makeHarness();
  h.window.setFormFieldError('amount', 'Enter a valid amount.');
  h.window.clearFormFieldError(h.field);
  assert.equal(h.field.getAttribute('aria-describedby'), null);
});

test('form validation script cache key matches the updated accessibility implementation', () => {
  assert.match(html, /js\/form-modals\.js\?v=20261231-standard-modal-focus-trap-1/);
});
