import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/debts.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('dynamic debt editor controls use explicit labels in standard and student-loan variants', () => {
  const controls = [
    'ed-name', 'ed-type', 'ed-studentPlan', 'ed-total', 'ed-remaining',
    'ed-rate', 'ed-writeoff', 'ed-monthly', 'ed-start', 'ed-end',
    'ed-lender', 'ed-notes'
  ];
  for (const id of controls) {
    assert.match(source, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(source, new RegExp('id="' + id + '"'), id + ' control must remain present');
  }
  assert.equal((source.match(/<label for="ed-rate">/g) || []).length, 2, 'both student and standard debt rate fields need labels');
});

test('dynamic credit score editor controls use explicit labels', () => {
  for (const id of ['ecs-provider', 'ecs-score', 'ecs-date', 'ecs-notes']) {
    assert.match(source, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(source, new RegExp('id="' + id + '"'), id + ' control must remain present');
  }
});

test('the debt script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/debts\.js\?v=20270101-debt-monthly-history-date-clamping-14/);
});
