import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('dynamic salary editor fields have explicit labels', () => {
  const controls = [
    'es-employer', 'es-job-title', 'es-gross', 'es-pension',
    'es-employer-pension', 'es-payDay', 'esPayDayCustom',
    'es-start', 'es-end', 'es-notes'
  ];
  for (const id of controls) {
    assert.match(source, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(source, new RegExp('id="' + id + '"'), id + ' control must remain present');
  }
});

test('the ongoing salary editor checkbox keeps its wrapping label', () => {
  assert.match(source, /<label class="cb-row"><input type="checkbox" id="es-ongoing"/);
});

test('the salary script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/salary\.js\?v=20270101-salary-custom-payday-validation-15/);
});
