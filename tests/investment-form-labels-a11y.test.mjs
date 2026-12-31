import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('quick-add investment and sell-position fields have explicit labels', () => {
  const controls = [
    'editSellPrice', 'editSellTotal', 'editSellDate',
    'qhName', 'qhTicker', 'qhType', 'qhUnits', 'qhWrapper',
    'qhCategory', 'qhInterest', 'qhInvested', 'qhCurrent', 'qhBuyDate'
  ];
  for (const id of controls) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<(?:input|select)\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});
