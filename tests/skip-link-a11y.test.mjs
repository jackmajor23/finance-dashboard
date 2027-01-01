import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/experience.css', import.meta.url), 'utf8');

test('keyboard users can skip the sidebar and focus the main content landmark', () => {
  assert.match(html, /<a class="skip-link" href="#mainContent">Skip to main content<\/a>/);
  assert.match(html, /<main class="main" id="mainContent" tabindex="-1">/);
  assert.match(css, /\.skip-link\{[^}]*position:fixed[^}]*top:-100px/);
  assert.match(css, /\.skip-link:focus\{top:12px\}/);
  assert.match(html, /experience\.css\?v=20270101-table-header-contrast-3/);
});
