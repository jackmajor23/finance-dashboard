import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('goal form labels are explicitly associated with all five entry controls', () => {
  for (const id of ['gName', 'gTarget', 'gSaved', 'gDate', 'gMonthly']) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<input\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});
