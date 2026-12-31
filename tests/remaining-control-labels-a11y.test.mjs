import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('remaining dashboard form controls have explicit labels', () => {
  const controls = [
    'pbWinTier', 'pbWinDate', 'watchTicker',
    'divHolding', 'divDate', 'divAmount', 'divNotes',
    'alertSym', 'alertDir', 'alertPrice',
    'hName', 'hTicker', 'hType', 'hWrapper', 'hInvested', 'hCurrent',
    'hBuyPrice', 'hShares', 'hCategory', 'hInterest', 'hBuyDate', 'hNotes', 'hThesis',
    'gEmoji', 'setName', 'setTitle', 'setCurrency', 'setCountry'
  ];
  for (const id of controls) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<(?:input|select|textarea)\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});
