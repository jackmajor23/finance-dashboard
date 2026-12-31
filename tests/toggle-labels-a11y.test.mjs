import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Premium Bonds and student debt toggle captions explicitly label their checkboxes', () => {
  for (const [id, caption] of [
    ['pbAutoAdd', 'Add winnings to bond holding automatically'],
    ['includeStudentDebts', 'Include student debts in totals']
  ]) {
    assert.ok(html.includes('<label for="' + id + '">' + caption + '</label>'));
    const start = html.indexOf('id="' + id + '"');
    const section = html.slice(html.lastIndexOf('<div class="toggle-wrap">', start), html.indexOf('</div>', start) + 6);
    assert.doesNotMatch(section, /<label class="toggle-wrap">/);
  }
});

test('property rented-out checkbox is explicitly associated with its caption', () => {
  assert.match(html, /<label for="ep-rented" style="margin:0;">Rented out\?<\/label>[\s\S]*?<input type="checkbox" id="ep-rented"/);
});
