import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('dashboard chart canvases expose descriptive accessible image names', () => {
  const charts = [
    ['donutChart', 'Asset allocation by category'],
    ['nwChart', 'Net worth history over the selected time period'],
    ['barChart', 'Profit and loss by investment holding'],
    ['cashFlowChart', 'Monthly income and expenses']
  ];
  for (const [id, label] of charts) {
    assert.match(html, new RegExp('<canvas id="' + id + '" role="img" aria-label="' + label + '">'));
  }
});
