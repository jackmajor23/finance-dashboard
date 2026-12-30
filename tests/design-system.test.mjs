import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const overviewSource = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
const htmlSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const qualityCss = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
const experienceCss = readFileSync(new URL('../css/experience.css', import.meta.url), 'utf8');
const formModalSource = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');
const navSource = readFileSync(new URL('../js/nav.js', import.meta.url), 'utf8');

test('shared popup controller parses and is loaded by the application', () => {
  assert.doesNotThrow(() => new Function(formModalSource));
  assert.match(htmlSource, /js\/form-modals\.js/);
  assert.match(htmlSource, /css\/quality-pass\.css/);
  assert.doesNotMatch(formModalSource, /observer\.observe\(content/);
  assert.match(formModalSource, /observer\.observe\(document\.body,\s*\{[^}]*childList:\s*true/s);
});

test('stale duplicate holding modal IDs and sidebar save-time label are removed', () => {
  assert.equal((htmlSource.match(/id="editModal"/g) || []).length, 1);
  assert.equal((htmlSource.match(/id="addHoldingModal"/g) || []).length, 1);
  assert.doesNotMatch(htmlSource, /id="lastUpdated"/);
});

test('the quality stylesheet suppresses decorative header and heading markers', () => {
  assert.doesNotMatch(experienceCss, /page-header::before|h3::before/);
  assert.match(qualityCss, /background-position:right 13px center/);
});

test('forecast includes net income estimates, recurring bills and debt payments', () => {
  assert.doesNotThrow(() => new Function(overviewSource));
  const start = overviewSource.indexOf('function computeFinancialForecast(totals) {');
  const end = overviewSource.indexOf('\n}\n\n// ══════════════════════════════════════════════════\n// STAT CARD MODAL', start);
  assert.ok(start >= 0 && end > start);
  const fn = overviewSource.slice(start, end + 2);
  const compute = vm.runInNewContext(fn + '; computeFinancialForecast;', {
    S: {
      salaries: [{ person: 0, gross: 60000, bonus: 0, pensionPct: 5, startDate: '2020-01-01', ongoing: true }],
      bills: [{ amount: 120, occurrence: 'monthly' }],
      debts: [{ name: 'Mortgage', type: 'mortgage', monthly: 300 }],
      properties: [{ mortgageMonthly: 500 }]
    },
    UK_TAX_NEXT: {
      personalAllowance: 12570,
      bands: [{ from: 0, to: 12570, rate: 0 }, { from: 12570, to: 50270, rate: 20 }, { from: 50270, to: 125140, rate: 40 }, { from: 125140, to: Infinity, rate: 45 }],
      ni: { ptWeekly: 242, uelWeekly: 967, mainRate: 8, upperRate: 2 }
    }
  });
  const result = compute({ netWorth: 100000, bankBal: 20000, pbBal: 1000 });
  assert.ok(result.monthlyIncome > 0);
  assert.equal(result.monthlyBills, 120);
  assert.equal(result.monthlyDebtPayments, 300);
  assert.equal(result.monthlySurplus, result.monthlyIncome - 420);
});

test('net worth includes owned rental property equity and avoids counting linked mortgage debt twice', () => {
  const start = overviewSource.indexOf('function computeOverviewFinancials() {');
  const end = overviewSource.indexOf('\n}\n\nfunction computeFinancialForecast', start);
  assert.ok(start >= 0 && end > start);
  const fn = overviewSource.slice(start, end + 2);
  const compute = vm.runInNewContext(fn + '; computeOverviewFinancials;', {
    S: {
      holdings: [], accounts: [], premiumBonds: { amount: 0 },
      properties: [{ isRented: true, estValue: 200000, mortgageBalance: 100000 }],
      debts: [
        { name: 'Rental mortgage', type: 'mortgage', remaining: 100000 },
        { name: 'Car loan', type: 'car', remaining: 10000 }
      ]
    }
  });
  assert.equal(compute().propertyEquity, 100000);
  assert.equal(compute().debtTot, 10000);
  assert.equal(compute().netWorth, 90000);
});

test('every sidebar destination has a matching page and render handler', () => {
  const destinations = [...htmlSource.matchAll(/data-page="([^"]+)"/g)].map(match => match[1]);
  const pageIds = [...htmlSource.matchAll(/id="page-([^"]+)"/g)].map(match => match[1]);
  const renderKeys = [...navSource.matchAll(/^\\s*'([^']+)'\\s*:/gm)].map(match => match[1]);
  assert.deepEqual([...new Set(destinations)].sort(), [...new Set(pageIds)].sort());
  for (const page of destinations) assert.ok(renderKeys.includes(page), `Missing renderer for ${page}`);
});
