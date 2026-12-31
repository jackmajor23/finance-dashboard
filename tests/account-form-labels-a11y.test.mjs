import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('account form labels are programmatically associated with every account input and selector', () => {
  const controls = [
    'accName', 'accType', 'accProvider', 'accOwner', 'accBalance',
    'accContrib', 'accLifetimeContrib', 'accCardColor', 'accCardColor2',
    'accOverdraft', 'accCreditLimit', 'accInterestRate'
  ];
  for (const id of controls) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<(?:input|select)\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});
