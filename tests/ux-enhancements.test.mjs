import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('UX enhancement layer parses as valid JavaScript', () => {
  const source = readFileSync(new URL('../js/ux-enhancements.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(source));
});
