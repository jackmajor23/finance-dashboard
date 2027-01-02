import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const properties = readFileSync(new URL('../js/properties.js', import.meta.url), 'utf8');
const qualityCss = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
const experienceCss = readFileSync(new URL('../css/experience.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const forms = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');

test('mortgage planner is collapsible and supports custom deposit percentages above ten percent', () => {
  assert.match(properties, /function toggleMortgageAffordabilityPlanner\(\)/);
  assert.match(properties, /id="mortgagePlannerBody"/);
  assert.match(properties, /id="mortgagePlannerDepositPercent"[^>]*max="100"/);
  assert.match(properties, /selectedDeposit = price \* depositPercent \/ 100/);
  assert.match(properties, /Selected deposit \(\$\{depositPercent\.toFixed/);
  assert.doesNotMatch(properties, /Indicative estimates only/);
  assert.match(properties, /value="£300,000"/);
});

test('mortgage history spans its container as a semantic table', () => {
  assert.match(properties, /class="prop-ledger-table"/);
  assert.match(properties, /<thead><tr><th>Date<\/th><th>Lender<\/th><th>Balance<\/th><th>Rate<\/th>/);
  assert.match(qualityCss, /#page-properties \.prop-ledger-table \{ width:100%/);
});

test('shared field validation gives invalid fields inline red feedback', () => {
  assert.match(forms, /document\.addEventListener\("invalid"/);
  assert.match(forms, /form-field-error/);
  assert.match(forms, /Apply consistent thousands separators/);
  assert.ok(forms.includes(String.raw`/£|\b(amount|balance|salary|price|deposit|rent|value|income|cost|payment)\b/i`));
  assert.ok(forms.includes(String.raw`/[£,\s]/g`));
  assert.match(qualityCss, /input\[aria-invalid="true"\]/);
});

test('page headers use a shared responsive grid and two mobile action columns', () => {
  assert.match(qualityCss, /#mainContent \.page-header \{[\s\S]*grid-template-columns:minmax\(0,1fr\) minmax\(0,min\(600px,55%\)\)/);
  assert.match(qualityCss, /padding-right:76px!important/);
  assert.match(qualityCss, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(qualityCss, /#mainContent \.page-header > \.flex-row-between \{ display:contents!important; \}/);
});

test('mobile table toolbars continue to wrap compactly', () => {
  assert.match(qualityCss, /#page-investments \.table-toolbar[\s\S]*flex-wrap:wrap/);
});

test('boot skeleton remains until local-first UI startup dispatches the ready signal', () => {
  assert.match(html, /finance:app-ready/);
  assert.match(html, /#appBootSkeleton/);
  assert.match(readFileSync(new URL('../js/init.js', import.meta.url), 'utf8'), /finance:app-ready/);
  assert.match(experienceCss, /skeleton-card/);
});
