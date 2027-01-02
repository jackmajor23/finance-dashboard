import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('salary entry fields have explicit labels, including conditional pay-day and end-date fields', () => {
  const controls = [
    'salPerson', 'salEmployer', 'salJobTitle', 'salGross', 'salPensionPct',
    'salEmployerPension', 'salPayDay', 'salStartDate', 'salEndDate',
    'salPayDayCustom', 'salNotes'
  ];
  for (const id of controls) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<(?:input|select|textarea)\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});

test('the ongoing salary checkbox keeps its wrapping label', () => {
  assert.match(html, /<label class="cb-row"><input type="checkbox" id="salOngoing"[^>]*checked/);
});
