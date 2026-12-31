import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');

test('shared form modal exposes its visible heading as the dialog accessible name', () => {
  assert.match(source, /role="dialog" aria-modal="true" aria-labelledby="financeFormModalTitle"/);
  assert.match(source, /<h2 id="financeFormModalTitle"><\/h2>/);
  assert.match(source, /overlay\.querySelector\('#financeFormModalTitle'\)\.textContent = title/);
  assert.doesNotMatch(source, /aria-label="Form dialog"/);
});
