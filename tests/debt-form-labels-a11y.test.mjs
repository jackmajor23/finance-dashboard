import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('debt entry fields have explicit labels, including conditional student-loan fields', () => {
  const controls = [
    'dName', 'dType', 'dStudentLoanPlan', 'dWriteoffDate', 'dPaymentType',
    'dTotal', 'dRemaining', 'dRate', 'dStart', 'dEnd', 'dLender', 'dNotes'
  ];
  for (const id of controls) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<(?:input|select|textarea)\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});

test('the monthly debt payment keeps its existing explicit label', () => {
  assert.match(html, /<label for="dMonthly">Monthly payment<\/label>/);
});
