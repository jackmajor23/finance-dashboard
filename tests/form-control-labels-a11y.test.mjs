import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('search, chart-period, date-range and inline holding controls have accessible names', () => {
  const controls = ["nwPeriod","investmentsSearch","holdingsSearch","cryptoSearch","txSearch","stockInlineName","stockInlineTicker","stockInlineInvested","stockInlineCurrent","stockInlineShares","cryptoInlineName","cryptoInlineTicker","cryptoInlineInvested","cryptoInlineCurrent","cryptoInlineShares","txDateFrom","txDateTo","emojiSearch"];
  for (const id of controls) {
    const match = html.match(new RegExp('<(?:input|select)\\b[^>]*\\bid="' + id + '"[^>]*\\baria-label="([^"]+)"'));
    assert.ok(match && match[1].trim(), id + ' must expose a non-empty accessible name');
  }
});
