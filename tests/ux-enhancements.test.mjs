import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('UX enhancement layer parses as valid JavaScript', () => {
  const source = readFileSync(new URL('../js/ux-enhancements.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(source));
});


test('Overview forecast code parses and avoids transaction-count savings estimates', () => {
  const source = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(source));
  assert.match(source, /monthlyDebtPayments/);
  assert.match(source, /monthlySurplus/);
  assert.doesNotMatch(source, /txSavings\s*\/\s*Math\.max/);
});

test('Overview net worth includes rented-out property equity and deduplicates linked mortgage debt', () => {
  const source = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /if\s*\(p\.isRented\)\s*return\s+sum/);
  assert.match(source, /unlinkedMortgageDebt/);
});
