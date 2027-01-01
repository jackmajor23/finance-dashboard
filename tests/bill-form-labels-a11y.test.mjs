import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/bills.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('bill drawer entry fields have explicit labels in its generated markup', () => {
  const controls = [
    'billName', 'billCategory', 'billCompany', 'billAmount', 'billPerson',
    'billSplitCount', 'billSplitNames', 'billSplitAmounts', 'billProperty',
    'billPayMode', 'billOccurrence', 'billPaymentDay', 'billPaymentMonth',
    'billPaymentWeekday', 'billPaymentDate', 'billFirstPayment', 'billNotes'
  ];
  for (const id of controls) {
    assert.match(source, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(source, new RegExp('id="' + id + '"'), id + ' control must remain present');
  }
});

test('the different-first-payment checkbox has an associated visible caption', () => {
  assert.match(source, /<label for="billDiffFirst" style="font-size:12\.5px;color:var\(--muted2\);">First payment is a different amount<\/label>/);
  assert.match(source, /<label class="toggle"><input type="checkbox" id="billDiffFirst"/);
});

test('the bill form script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/bills\.js\?v=20270101-accessible-bills-history-21/);
});

test('the bill recurrence engine loads before the Bills UI that consumes it', () => {
  const scheduleIndex = html.indexOf('js/bill-schedule.js?v=20270101-recurrence-arithmetic-1');
  const billsIndex = html.indexOf('js/bills.js?v=20270101-accessible-bills-history-21');
  assert.ok(scheduleIndex >= 0 && billsIndex > scheduleIndex);
});
