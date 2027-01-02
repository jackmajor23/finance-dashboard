import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const state = read('../js/state.js');
const settings = read('../js/settings.js');
const investments = read('../js/investments.js');
const personalAssets = read('../js/personal-assets.js');
const overview = read('../js/overview.js');
const nav = read('../js/nav.js');
const goals = read('../js/goals.js');
const properties = read('../js/properties.js');
const propertyCalculations = read('../js/property-calculations.js');
const salary = read('../js/salary.js');
const bills = read('../js/bills.js');
const billSchedule = read('../js/bill-schedule.js');
const pension = read('../js/pension.js');
const stocks = read('../js/stocks.js');
const debts = read('../js/debts.js');
const transactions = read('../js/transactions.js');
const tax = read('../js/tax.js');
const accounts = read('../js/accounts.js');
const enhancements = read('../core/enhancements.js');
const qualityCss = read('../css/quality-pass.css');

test('investment quick-add modal escapes transformed page stacking context', () => {
  assert.match(state, /'personalAssets'/);
  assert.match(state, /id === 'addHoldingModal'/);
  assert.match(state, /modal\.parentElement !== document\.body\) document\.body\.appendChild\(modal\)/);
  assert.match(html, /id="addHoldingModal"/);
  assert.match(html, /type="button" onclick="openAddHoldingModal\(\)"/);
});

test('investment quick-add tolerates an absent or malformed accounts collection', () => {
  assert.match(investments, /const accounts = Array\.isArray\(S\.accounts\) \? S\.accounts : \[\]/);
  assert.match(investments, /accounts\.length \? accounts\.map\(account =>/);
});

test('property header actions are ordered rent first, owned property second', () => {
  const header = html.slice(html.indexOf('class="property-header-actions"'), html.indexOf('</div>', html.indexOf('class="property-header-actions"')));
  assert.ok(header.indexOf('＋ Add rent') < header.indexOf('＋ Add property'));
});

test('rental cost cards distinguish full rent from the renter share', () => {
  const properties = read('../js/properties.js');
  assert.match(qualityCss, /\.rented-home-cost-breakdown/);
  assert.match(properties, /Full monthly rent/);
  assert.match(properties, /Your monthly share/);
  assert.match(properties, /monthlyShare\.toLocaleString/);
  assert.match(qualityCss, /\.rented-home-facts\{[^}]*margin-top:0!important/);
  assert.doesNotMatch(qualityCss, /#page-properties \.rented-property-grid \.card > div:last-child\s*\{/);
});

test('non-Bills page headers share the Bills header spacing and responsive action alignment', () => {
  assert.match(qualityCss, /\.page:not\(#page-bills\) > \.page-header\{display:flex/);
  assert.match(qualityCss, /\.page:not\(#page-bills\) > \.page-header \.btn\{min-height:40px/);
  assert.match(qualityCss, /@media\(max-width:720px\)\{\.page:not\(#page-bills\) > \.page-header/);
});

test('rental summary totals coerce legacy numeric strings and escape household names', () => {
  const properties = read('../js/properties.js');
  assert.match(properties, /const rent = Number\(r\.monthlyRent\) \|\| 0/);
  assert.match(properties, /<option value="\$\{index\}"[\s\S]*?\$\{escHtml\(name\)\}<\/option>/);
  assert.match(properties, /<td>\$\{escHtml\(ownerName\)\}<\/td>/);
});

test('rental overview totals the renter share rather than the full shared rent', () => {
  const properties = read('../js/properties.js');
  assert.match(properties, /totalRent \+= r\.splitRent && people > 1 \? rent \/ people : rent/);
  assert.match(properties, /Your monthly rent/);
});

test('property views escape stored names and free-text timeline fields', () => {
  const properties = read('../js/properties.js');
  assert.match(properties, /escHtml\(p\)/);
  assert.match(properties, /escHtml\(personName\)/);
  assert.match(properties, /escHtml\(entry\.lender \|\| '—'\)/);
  assert.match(properties, /escHtml\(row\.tenantNames \|\| 'Tenant'\)/);
  assert.match(properties, /escHtml\(prop\.movingProcess\.perspective \|\| 'buying'\)/);
  assert.match(properties, /escHtml\(n\)\}<\/option>/);
});

test('updated JavaScript and CSS assets receive fresh cache keys', () => {
  assert.match(html, /js\/state\.js\?v=20270102-property-privacy-mask-2/);
  assert.match(html, /js\/investments\.js\?v=20270102-portfolio-chart-transaction-history-5/);
  assert.ok(html.includes('js/personal-assets.js?v=20270101-linked-finance-debt-2'));
  assert.match(html, /js\/properties\.js\?v=20270101-mortgage-prefill-format-3/);
  assert.match(html, /js\/accounts\.js\?v=20270101-help-to-buy-balance-target-1/);
  assert.match(html, /css\/quality-pass\.css\?v=20270102-debts-header-desktop-actions-12/);
  assert.match(html, /js\/goals\.js\?v=20270101-goal-account-option-escaping-3/);
  assert.match(html, /js\/salary\.js\?v=20270101-freelance-summary-dedupe-27/);
  assert.ok(html.includes('js/overview.js?v=20270102-investments-in-cash-1'));
  assert.ok(html.includes('js/bills.js?v=20270102-bills-history-sort-2'));
  assert.ok(html.includes('js/pension.js?v=20270101-pension-type-html-escaping-4'));
  assert.ok(html.includes('js/stocks.js?v=20270101-stock-html-escaping-1'));
  assert.ok(html.includes('js/tax.js?v=20270101-help-to-buy-balance-target-1'));
  assert.ok(html.includes('js/salary.js?v=20270101-freelance-summary-dedupe-27'));
});


test('investment holding actions resolve numeric and string IDs consistently', () => {
  assert.match(investments, /function _holdingIdMatches\(holding, id\)[\s\S]*?String\(holding\.id\) === String\(id\)/);
  assert.match(investments, /function _findHoldingById\(id\)/);
  assert.match(investments, /const h = _findHoldingById\(editingId\)/);
  assert.doesNotMatch(investments, /S\.holdings\.find\(x => x\.id === editingId\)/);
  assert.match(investments, /openEditHolding\(\$\{escHtml\(JSON\.stringify\(String\(h\.id\)\)\)\}\)/);
  assert.match(investments, /deleteHolding\(\$\{escHtml\(JSON\.stringify\(String\(h\.id\)\)\)\}\)/);
});

test('holding editor uses the shared modal layer and allows zero-value edits', () => {
  assert.match(state, /id === 'editModal'/);
  assert.match(investments, /openModal\('editModal'\)/);
  assert.match(investments, /h\.invested = invested/);
  assert.match(investments, /if \(!Number\.isFinite\(invested\) \|\| invested < 0\)/);
});


test('goal edits validate, replace funding allocations, and persist numeric contributions safely', () => {
  const saveStart = goals.indexOf('function saveEditGoal(i)');
  const saveEnd = goals.indexOf('\n}', saveStart) + 2;
  const saveFunction = goals.slice(saveStart, saveEnd);
  assert.ok(saveStart >= 0 && saveEnd > saveStart);
  assert.match(saveFunction, /!Number\.isFinite\(target\) \|\| target <= 0/);
  assert.match(saveFunction, /g\.fundingAllocations = fundingAllocations/);
  assert.match(saveFunction, /g\.saved = Math\.max\(0, Number\(g\.saved\) \|\| 0\) \+ addAmt/);
  assert.match(saveFunction, /save\(\);[\s\S]*closeEditGoal\(\);[\s\S]*renderGoals\(\)/);
  assert.doesNotMatch(saveFunction, /\(g\.saved \|\| 0\) \+ addAmt/);
});

test('rent due dates use correct ordinal suffixes in both rental card layouts', () => {
  assert.match(properties, /function _ordinalDayLabel\(value\)/);
  assert.match(properties, /lastTwo >= 11 && lastTwo <= 13 \? 'th'/);
  assert.ok(properties.includes('${_ordinalDayLabel(r.rentDueDay)} of each month'));
  assert.match(properties, /const ordinal = _ordinalDayLabel\(r\.rentDueDay\)/);
});

test('freelance client and purchase order are distinct form fields and invoice columns', () => {
  assert.match(html, /<label for="invClient">Client<\/label>/);
  assert.match(html, /<label for="invPO">PO number<\/label>/);
  assert.match(salary, /<th[^>]*>Client<\/th>[\s\S]*?<th[^>]*>PO number<\/th>/);
  assert.match(salary, /escHtml\(inv\.client \|\| '—'\)/);
  assert.match(salary, /escHtml\(inv\.poRef \|\| '—'\)/);
  assert.match(qualityCss, /freelance-identity-field/);
  assert.match(qualityCss, /freelance-invoice-table \{ min-width:820px/);
});


test('personal assets persist separately and contribute net equity to net worth', () => {
  assert.match(html, /data-page="personal-assets"/);
  assert.match(html, /id="page-personal-assets"/);
  assert.match(personalAssets, /function savePersonalAsset\(\)/);
  assert.match(personalAssets, /S\.personalAssets\.push/);
  assert.match(personalAssets, /function editPersonalAsset\(id\)/);
  assert.match(overview, /personalAssetEquity/);
  assert.match(overview, /personalAssetValue/);
  assert.match(overview, /propertyEquity \+ personalAssetEquity/);
  assert.match(nav, /'personal-assets':\s*\(\) => renderPersonalAssets\(\)/);
  assert.match(investments, /function ensureInvestmentHoldingIds\(\)/);
});


test('Personal Assets edit and delete buttons use delegated data actions', () => {
  assert.match(personalAssets, /rows\.onclick = event =>/);
  assert.match(personalAssets, /data-pa-action="edit"/);
  assert.match(personalAssets, /data-pa-action="delete"/);
  assert.match(personalAssets, /button\.dataset\.paId/);
  assert.doesNotMatch(personalAssets, /onclick="editPersonalAsset/);
});

test('investment add controls open the correct quick-add modal and obsolete buttons are removed', () => {
  assert.match(html, /onclick="openAddHoldingModal\(\)"/);
  assert.match(html, /onclick="openAddHoldingModal\('other'\)">\+ Add<\/button>/);
  assert.equal(html.split('openAddHoldingModal(\'other\')').length - 1, 1);
  assert.equal(html.split('+ Add other holding').length - 1, 0);
  assert.equal(html.split('id="overviewDate"').length - 1, 0);
  assert.equal(html.split("invTab('add'").length - 1, 0);
  assert.equal((investments.match(/function openAddHoldingModal\(initialType = 'other'\)/g) || []).length, 1, 'the active investment module must not contain a shadowing duplicate');
  assert.ok((investments.match(/const accounts = Array\.isArray\(S\.accounts\) \? S\.accounts : \[\]/g) || []).length >= 2);
});


test('Personal Assets edit click fills the existing asset into the edit form', () => {
  const ids = ['personalAssetsBody','personalAssetsSummary','paName','paType','paPurchaseDate','paCurrentValue','paFinanceBalance','paNotes','personalAssetFormTitle','paCancelEdit','personalAssetModal'];
  const elements = Object.fromEntries(ids.map(id => [id, { value: '', textContent: '', hidden: true, innerHTML: '', focus() {}, contains() { return true; } }]));
  const context = {
    S: { personalAssets: [{ id: 'car-1', name: 'My car', type: 'Vehicle', purchaseDate: '2024-05-01', currentValue: 12000, financeBalance: 4500, notes: 'Daily car' }] },
    document: { getElementById: id => elements[id] || null },
    escHtml: value => String(value ?? ''),
    fmt: value => String(value),
    fmtDate: value => value,
    toast() {},
    save() {},
    renderOverview() {},
    renderOverviewCharts() {},
    openModal(id) { elements[id].opened = true; return true; },
    closeModal(id) { elements[id].hidden = true; }
  };
  vm.runInNewContext(personalAssets, context);
  context.renderPersonalAssets();
  const button = { dataset: { paAction: 'edit', paId: 'car-1' } };
  elements.personalAssetsBody.onclick({ target: { closest: () => button } });
  assert.equal(elements.paName.value, 'My car');
  assert.equal(elements.paType.value, 'Vehicle');
  assert.equal(elements.paCurrentValue.value, 12000);
  assert.equal(elements.paFinanceBalance.value, 4500);
  assert.equal(elements.paNotes.value, 'Daily car');
  assert.equal(elements.personalAssetFormTitle.textContent, 'Edit personal asset');
  assert.equal(elements.paCancelEdit.hidden, false);
  assert.equal(elements.personalAssetModal.opened, true);
});

test('salary total income shows gross salary plus bonus while tax uses pension-adjusted income', () => {
  const start = salary.indexOf('function calcUKTax(');
  const end = salary.indexOf('\n}', start) + 2;
  assert.ok(start >= 0 && end > start);
  const context = {
    UK_TAX: {
      personalAllowance: 12570,
      bands: [{ from: 0, to: Infinity, rate: 20 }],
      ni: { ptWeekly: 242, uelWeekly: 967, mainRate: 8, upperRate: 2 }
    },
    UK_STUDENT_LOAN_RULES: {}
  };
  const calc = vm.runInNewContext(salary.slice(start, end) + '\ncalcUKTax;', context)(30000, 5, 2010);
  assert.equal(calc.grossTotalIncome, 32010);
  assert.equal(calc.totalIncome, 30510);
  assert.match(salary, /fmt\(calc\.grossTotalIncome\)/);
  assert.match(salary, /gross salary \+ bonus · before pension/);
});

test('finance outstanding summary amount uses white text on its coloured card', () => {
  assert.match(qualityCss, /\.finance-outstanding-card \.stat-val \{color:#fff!important;\}/);
});

test('Personal Assets uses the standard modal and the requested green summary card', () => {
  const page = html.slice(html.indexOf('id="page-personal-assets"'), html.indexOf('id="page-properties"'));
  assert.match(page, /id="personalAssetModal"/);
  assert.match(page, /onclick="openPersonalAssetModal\(\)"/);
  assert.match(page, /onclick="closePersonalAssetModal\(\)"/);
  assert.doesNotMatch(page, /class="card" style="margin-bottom:16px/);
  assert.match(personalAssets, /personal-asset-value-card/);
  assert.match(qualityCss, /background-color:#153c2b!important/);
  assert.match(qualityCss, /linear-gradient\(135deg,#153c2b 0%,#1b6041 100%\)!important/);
  assert.match(qualityCss, /border-color:#1d6244!important/);
  assert.match(qualityCss, /\.premium-account-card \.account-card-title\s*\{[^}]*flex:1 1 auto/);
  assert.match(qualityCss, /\.premium-account-card \.account-card-actions\s*\{[^}]*flex:0 0 auto/);
});


test('net worth includes personal asset value less finance and shows the asset breakdown', () => {
  const start = overview.indexOf('function computeOverviewFinancials()');
  const end = overview.indexOf('function computeFinancialForecast', start);
  const source = overview.slice(start, end);
  const totals = vm.runInNewContext(source + '\ncomputeOverviewFinancials()', {
    S: {
      holdings: [], accounts: [], premiumBonds: { amount: 0 }, properties: [],
      debts: [], personalAssets: [{ name: 'Car', currentValue: 6500, financeBalance: 2500 }]
    }
  });
  assert.equal(totals.personalAssetEquity, 4000);
  assert.equal(totals.netWorth, 4000);
  assert.match(overview, /Personal-asset equity is shown net of its associated finance balance/);
  assert.match(overview, /S\.personalAssets \|\| \[\]/);
});

test('linked personal-asset finance is counted once through its existing debt record', () => {
  const start = overview.indexOf('function computeOverviewFinancials()');
  const end = overview.indexOf('function computeFinancialForecast', start);
  const source = overview.slice(start, end);
  const totals = vm.runInNewContext(source + '\ncomputeOverviewFinancials()', {
    S: {
      holdings: [], accounts: [], premiumBonds: { amount: 0 }, properties: [],
      debts: [{ id: 'car-finance', name: 'Car finance', type: 'Loan', remaining: 5000 }],
      personalAssets: [{ name: 'Car', currentValue: 10000, financeBalance: 5000, linkedDebtId: 'car-finance' }]
    }
  });
  assert.equal(totals.personalAssetEquity, 10000, 'linked balance stays on the debt side');
  assert.equal(totals.debtTot, 5000);
  assert.equal(totals.netWorth, 5000, 'the same finance balance is deducted exactly once');
});

test('bill monthly totals use full household amounts and split shares on individual tabs', () => {
  const start = bills.indexOf('function billShareForPerson');
  const end = bills.indexOf('function fmtOccurrence', start);
  const source = bills.slice(start, end);
  const helpers = vm.runInNewContext(source + '\n({ billShareForPerson, toMonthlyAmount })', {
    S: { settings: { personNames: ['Alex', 'Sam'] } },
    MONTHLY_FACTOR: { weekly: 52 / 12, fortnightly: 26 / 12, monthly: 1, quarterly: 4 / 12, annually: 1 / 12, yearly: 1 / 12, 'one-off': 0 }
  });
  const bill = { amount: 100, occurrence: 'monthly', splitCount: 2, splitParticipants: ['Alex', 'Sam'], splitAmounts: [60, 40] };
  assert.equal(helpers.toMonthlyAmount(bill, -1), 100);
  assert.equal(helpers.toMonthlyAmount(bill, 0), 60);
  assert.equal(helpers.toMonthlyAmount(bill, 1), 40);
  assert.equal(helpers.toMonthlyAmount({ amount: 100, occurrence: 'weekly', splitCount: 2 }, 0), 100 / 2 * 52 / 12);
  assert.match(bills, /billShareForPerson\(b, personIdx\)/);
});

test('freelance invoices use a modal, labelled invoice number and hash-prefixed results', () => {
  assert.match(html, /id="freelanceInvoiceModal"/);
  assert.match(html, /id="freelanceAddToggle"[^>]*onclick="openFreelanceInvoiceModal\(\)"/);
  assert.match(html, /<label for="invNumber">Invoice number<\/label>/);
  assert.match(state, /id === 'freelanceInvoiceModal'/);
  assert.match(salary, /String\(inv\.invoiceNum\)\.replace/);
  assert.match(salary, /freelance-paid-card/);
  assert.match(salary, /receipts minus costs/);
  assert.doesNotMatch(salary, /receipts less costs/);
  assert.doesNotMatch(salary, /class="freelance-form"/);
});

test('Personal Assets add action stays clear of the fixed privacy eye control', () => {
  assert.match(html, /id="page-personal-assets"[\s\S]*?onclick="openPersonalAssetModal\(\)">＋ Add asset/);
  assert.match(qualityCss, /#page-personal-assets > \.page-header \{ padding-right:64px/);
});


test('blank personal asset finance is saved as zero', () => {
  const fields = {
    paName: { value: 'Car' }, paCurrentValue: { value: '12000' },
    paFinanceBalance: { value: '' }, paType: { value: 'Vehicle' },
    paPurchaseDate: { value: '' }, paNotes: { value: '' },
    personalAssetsBody: { innerHTML: '', onclick: null }, personalAssetsSummary: { innerHTML: '' }
  };
  const context = {
    S: { personalAssets: [] }, document: { getElementById: id => fields[id] || null },
    escHtml: value => String(value ?? ''), fmt: value => String(value), fmtDate: value => value,
    toast() {}, save() {}, renderOverview() {}, renderOverviewCharts() {}, closeModal() {}, cancelPersonalAssetEdit() {}
  };
  vm.runInNewContext(personalAssets, context);
  assert.equal(context.savePersonalAsset(), true);
  assert.equal(context.S.personalAssets[0].financeBalance, 0);
});

test('cash-flow chart month buckets do not skip months at month-end', () => {
  class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [2026, 11, 31])); } }
  let chartConfig;
  const canvas = { style: {}, closest: () => ({ querySelector: () => ({ style: { display: 'none' } }) }) };
  class Chart { constructor(_canvas, config) { chartConfig = config; } destroy() {} }
  const context = {
    Date: FixedDate, Chart, cashFlowChart: null, S: { transactions: [{ date: '2026-12-01', amount: 100 }] },
    document: { getElementById: id => id === 'cashFlowChart' ? canvas : null }, fmt: value => String(value)
  };
  vm.runInNewContext(overview, context);
  context._renderMonthlyCashFlow();
  assert.deepEqual(Array.from(chartConfig.data.labels), ['Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec']);
});

test('bills versus take-home includes rent and mortgage without duplicate property entries', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  assert.ok(start >= 0 && end > start);
  const source = overview.slice(start, end);
  const context = {
    S: {
      salaries: [{ person: 0, gross: 60000, studentLoan: 'none' }],
      bills: [
        { name: 'Rent', amount: 900, occurrence: 'monthly' },
        { name: 'Utilities', amount: 150, occurrence: 'monthly' },
        { name: 'Mortgage', amount: 1200, occurrence: 'monthly' }
      ],
      rentedProperties: [{ monthlyRent: 900 }], properties: [],
      debts: [{ name: 'Home mortgage', type: 'Mortgage', monthly: 1200, remaining: 200000 }]
    },
    UK_TAX: { personalAllowance: 12570, bands: [{ from: 0, to: 100000, rate: 0 }], ni: { ptWeekly: 999999, uelWeekly: 999999, mainRate: 0, upperRate: 0 } },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ bankBal: 0, pbBal: 0, isaBal: 0, netWorth: 0 })', context);
  assert.equal(result.monthlyBills, 1050);
  assert.equal(result.monthlyMortgagePayments, 1200);
  assert.equal(result.monthlyCommittedOutgoings, 2250);
  assert.equal(result.afterBills, result.monthlyIncome - 2250);
  assert.equal(result.billsVsTakeHomePct, 2250 / result.monthlyIncome * 100);
});

test('investment history renders prior buys and sells separately from current holdings', () => {
  const body = { innerHTML: '' };
  const context = {
    S: { transactions: [
      { id: 1, txtype: 'buy', date: '2025-01-01', desc: 'Bought Fund', amount: 500, pnl: 0, notes: '' },
      { id: 2, txtype: 'sell', date: '2025-02-01', desc: 'Sold Fund', amount: 650, pnl: 150, notes: 'Full sale' }
    ] },
    document: { getElementById: id => id === 'investmentHistoryBody' ? body : null },
    fmt: value => '£' + value, fmtS: value => (value >= 0 ? '+' : '-') + '£' + Math.abs(value),
    fmtDate: value => value, escHtml: value => String(value ?? ''), cls: value => value >= 0 ? 'pos' : 'neg'
  };
  vm.runInNewContext("function renderInvestmentHistory() {\n  const body = document.getElementById('investmentHistoryBody');\n  if (!body) return;\n  const transactions = (Array.isArray(S.transactions) ? S.transactions : [])\n    .filter(tx => tx && (['buy', 'sell'].includes(String(tx.txtype || '').toLowerCase()) || tx.source === 'investment'))\n    .slice()\n    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.id || 0) - Number(a.id || 0));\n  if (!transactions.length) {\n    body.innerHTML = '<tr><td colspan=\"6\"><span class=\"text-muted\">No investment transactions yet. New holdings and sales will appear here.</span></td></tr>';\n    return;\n  }\n  body.innerHTML = transactions.map(tx => {\n    const type = String(tx.txtype || 'transaction').toLowerCase();\n    const action = type === 'buy' ? 'Buy' : type === 'sell' ? 'Sell' : type.charAt(0).toUpperCase() + type.slice(1);\n    const amount = Number(tx.amount || 0);\n    const pnl = tx.pnl == null ? null : Number(tx.pnl);\n    return `<tr>\n      <td>${tx.date ? fmtDate(tx.date) : '—'}</td>\n      <td><span class=\"pill p-${escHtml(type)}\">${escHtml(action)}</span></td>\n      <td>${escHtml(tx.desc || 'Investment transaction')}</td>\n      <td class=\"val\">${fmt(amount)}</td>\n      <td class=\"val ${pnl == null ? '' : cls(pnl)}\">${pnl == null ? '—' : fmtS(pnl)}</td>\n      <td>${escHtml(tx.notes || '—')}</td>\n    </tr>`;\n  }).join('');\n}\n", context);
  context.renderInvestmentHistory();
  assert.ok(body.innerHTML.indexOf('Sold Fund') < body.innerHTML.indexOf('Bought Fund'));
  assert.match(body.innerHTML, /Full sale/);
  assert.match(body.innerHTML, /Buy/);
  assert.match(body.innerHTML, /Sell/);
});


test('overview assets include investments, cash, ISAs, Premium Bonds, pensions, property and personal assets', () => {
  const start = overview.indexOf('function computeOverviewFinancials() {');
  const end = overview.indexOf('function computeFinancialForecast', start);
  assert.ok(start >= 0 && end > start);
  const source = overview.slice(start, end);
  const context = {
    overviewAllocationAccountValue: account => Number(account.balance) || 0,
    S: {
      holdings: [{ invested: 800, current: 1000 }],
      accounts: [
        { type: 'current', balance: 2000 },
        { type: 'cash', balance: 500 },
        { type: 'other', balance: 700 },
        { type: 'isa', balance: 3000 },
        { type: 'pension', balance: 4000 },
        { type: 'premium-bonds-acc', balance: 200 }
      ],
      premiumBonds: { amount: 500 },
      properties: [{ estValue: 200000, mortgageBalance: 100000 }],
      personalAssets: [{ name: 'Car', currentValue: 10000, financeBalance: 2000 }],
      debts: [{ name: 'Personal loan', type: 'Loan', remaining: 5000 },
        { name: 'Settled loan', type: 'Loan', remaining: 0, total: 5000 }]
    }
  };
  const totals = vm.runInNewContext(source + '\ncomputeOverviewFinancials()', context);
  assert.equal(totals.bankBal, 2500);
  assert.equal(totals.pbBal, 500);
  assert.equal(totals.otherAccountBal, 700);
  assert.equal(totals.pensionBal, 4000);
  assert.equal(totals.propertyEquity, 100000);
  assert.equal(totals.personalAssetEquity, 8000);
  assert.equal(totals.totalAssets, 119700);
  assert.equal(totals.netWorth, 114700);
  assert.equal(totals.debtTot, 7000, 'a zero remaining balance must not fall back to the original total');
});

test('forecast excludes ended and one-off bills and deduplicates rent and mortgage source records', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: {
      salaries: [],
      bills: [
        { name: 'Ended utility', amount: 1000, occurrence: 'monthly', endDate: '2020-01-01' },
        { name: 'Current utility', amount: 100, occurrence: 'monthly' },
        { name: 'One-off repair', amount: 900, occurrence: 'one-off' },
        { name: 'Rent', amount: 900, occurrence: 'monthly' },
        { name: 'Mortgage', amount: 1200, occurrence: 'monthly' }
      ],
      rentedProperties: [{ monthlyRent: 900 }],
      properties: [{ mortgageMonthly: 1000 }],
      debts: [
        { name: 'Mortgage', type: 'Mortgage', monthly: 1200 },
        { name: 'Ended loan', type: 'Loan', monthly: 700, end: '2020-01-01' },
        { name: 'Active loan', type: 'Loan', monthly: 50, remaining: 5000 }
      ]
    },
    UK_TAX: { personalAllowance: 12570, bands: [], ni: {} },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 50000, netWorth: 40000 })', context);
  assert.equal(result.monthlyBills, 1000);
  assert.equal(result.monthlyMortgagePayments, 1200);
  assert.equal(result.monthlyDebtPayments, 1250);
});

test('forecasted cash/assets value starts from all recorded asset categories, not only liquid accounts', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: { salaries: [], bills: [], debts: [], properties: [], rentedProperties: [] },
    UK_TAX: { personalAllowance: 12570, bands: [], ni: {} },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 125000, totCur: 20000, bankBal: 5000, pbBal: 1000, isaBal: 3000, pensionBal: 4000, netWorth: 110000 })', context);
  assert.equal(result.startingAssets, 125000);
  assert.equal(result.predictedCashAssets, 125000 + result.monthlySurplus * result.remainingMonths);
});


test('forecast includes recorded annual service charges and ground rent as monthly commitments', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: {
      salaries: [], debts: [], rentedProperties: [],
      properties: [{ serviceCharge: 2400, groundRent: 600 }],
      bills: [
        { name: 'Service charge', amount: 250, occurrence: 'monthly' },
        { name: 'Utilities', amount: 100, occurrence: 'monthly' }
      ]
    },
    UK_TAX: { personalAllowance: 12570, bands: [], ni: {} },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 0, netWorth: 0 })', context);
  assert.equal(result.monthlyPropertyCosts, 250);
  assert.equal(result.monthlyBills, 100);
  assert.equal(result.monthlyCommittedOutgoings, 350);
});

test('forecast adds employee and employer pension contributions to the asset projection', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: { salaries: [{ person: 0, gross: 60000, pensionPct: 5, employerPension: 3, startDate: '2020-01-01', ongoing: true }], bills: [], debts: [], properties: [], rentedProperties: [] },
    UK_TAX: { personalAllowance: 12570, bands: [{ from: 0, to: 100000, rate: 0 }], ni: { ptWeekly: 999999, uelWeekly: 999999, mainRate: 0, upperRate: 0 } },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 10000, netWorth: 10000 })', context);
  assert.equal(result.monthlyPensionContributions, 400);
  assert.equal(result.predictedCashAssets, 10000 + (result.monthlySurplus + 400) * result.remainingMonths);
});


test('Overview events ticker validates debt balances without relying on a scoped forecast helper', () => {
  const ticker = overview.slice(overview.indexOf('function _renderEventsTicker'));
  assert.match(ticker, /Number\.isFinite\(remaining\) && remaining > 0/);
  assert.match(ticker, /Number\.isFinite\(monthly\) && monthly > 0/);
  assert.doesNotMatch(ticker, /positive\(debt\.remaining/);
});


test('Overview upcoming events ticker renders no more than the next ten events', () => {
  assert.match(overview, /events\.sort\(\(a, b\) => a\.days - b\.days \|\| a\.label\.localeCompare\(b\.label\)\);[\s\S]*?const upcomingEvents = events\.slice\(0, 10\)/);
  assert.match(overview, /const chips = upcomingEvents\.map\(event =>/);
});

test('single-person forecast uses that person’s income, split bills, rent share and mortgage only', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: {
      settings: { personNames: ['Alex'] },
      salaries: [
        { person: 0, gross: 60000, bonus: 12000, pensionPct: 5, employerPension: 3, studentLoan: 'none' },
        { person: 1, gross: 90000, pensionPct: 10, employerPension: 5, studentLoan: 'none' }
      ],
      bills: [
        { person: 0, name: 'Shared utilities', amount: 100, occurrence: 'monthly', splitCount: 2, splitParticipants: ['Alex', 'Sam'], splitAmounts: [60, 40] },
        { person: 1, name: 'Sam subscription', amount: 200, occurrence: 'monthly' }
      ],
      rentedProperties: [{ monthlyRent: 1000, splitRent: true, peopleCount: 2 }],
      properties: [
        { person: 0, mortgageMonthly: 800, mortgageEndDate: null, serviceCharge: 1200, groundRent: 0, isRented: false },
        { person: 1, mortgageMonthly: 1500, serviceCharge: 2400, groundRent: 0, isRented: false }
      ],
      debts: [
        { person: 0, name: 'Alex mortgage', type: 'Mortgage', monthly: 800, remaining: 100000 },
        { person: 1, name: 'Sam loan', type: 'Loan', monthly: 300, remaining: 10000 }
      ]
    },
    UK_TAX: { personalAllowance: 12570, bands: [{ from: 0, to: 100000, rate: 0 }], ni: { ptWeekly: 999999, uelWeekly: 999999, mainRate: 0, upperRate: 0 } },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 10000, netWorth: 10000 })', context);
  assert.equal(result.annualGrossIncome, 72000);
  assert.equal(result.monthlyBills, 60 + 500);
  assert.equal(result.monthlyMortgagePayments, 800);
  assert.equal(result.monthlyPropertyCosts, 100);
  assert.equal(result.monthlyDebtPayments, 800);
  assert.equal(result.monthlyPensionContributions, 400, 'employee and employer pension percentages apply to base salary, not bonus');
  assert.equal(result.monthlyIncome, 5750, 'employee pension deduction is based on base salary, matching the Salary page');
  assert.equal(result.isPersonalForecast, true);
  assert.match(result.assumptions, /Personal estimate for Alex/);
});

test('forecast pension contributions align with the Salary page gross-salary basis', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: { settings: { personNames: ['Alex'] }, salaries: [{ person: 0, gross: 60000, bonus: 12000, pensionPct: 5, employerPension: 3 }], bills: [], debts: [], properties: [], rentedProperties: [] },
    UK_TAX: { personalAllowance: 12570, bands: [{ from: 0, to: 100000, rate: 0 }], ni: { ptWeekly: 999999, uelWeekly: 999999, mainRate: 0, upperRate: 0 } },
    UK_STUDENT_LOAN_RULES: {}, getUKStudentLoanPlan: () => null
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 10000, netWorth: 10000 })', context);
  assert.equal(result.monthlyPensionContributions, 400);
  assert.equal(result.monthlyIncome, 5750, 'annual bonus is not included in the pension deduction base');
});


test('forecast taxes use pension-adjusted taxable pay while NI and student-loan deductions use gross pay', () => {
  const start = overview.indexOf('function computeFinancialForecast(totals) {');
  const end = overview.indexOf('function _openStatModal', start);
  const source = overview.slice(start, end);
  const context = {
    S: {
      settings: { personNames: ['Alex'] },
      salaries: [{ person: 0, gross: 60000, bonus: 12000, pensionPct: 5, employerPension: 3, studentLoan: 'plan2' }],
      bills: [], properties: [], rentedProperties: [],
      debts: [{ person: 0, type: 'Student', name: 'Plan 2 loan', shared: false, remaining: 30000 }]
    },
    UK_TAX: {
      personalAllowance: 12570,
      bands: [{ from: 0, to: 12570, rate: 0 }, { from: 12570, to: 100000, rate: 20 }],
      ni: { ptWeekly: 999999, uelWeekly: 999999, mainRate: 0, upperRate: 0 }
    },
    UK_STUDENT_LOAN_RULES: { plan2: { threshold: 29385, rate: 9 } },
    getUKStudentLoanPlan: () => 'plan2'
  };
  const result = vm.runInNewContext(source + '\ncomputeFinancialForecast({ totalAssets: 10000, netWorth: 10000 })', context);
  const taxableIncome = 60000 - 3000 + 12000;
  const expectedTax = (taxableIncome - 12570) * 0.20;
  const expectedStudentLoan = (72000 - 29385) * 0.09;
  const expectedMonthlyTakeHome = (72000 - expectedTax - 3000 - expectedStudentLoan) / 12;
  assert.equal(result.annualGrossIncome, 72000);
  assert.ok(Math.abs(result.studentLoanRepayments - expectedStudentLoan) < 1e-8);
  assert.ok(Math.abs(result.monthlyIncome - expectedMonthlyTakeHome) < 1e-8);
});


test('manual bill emoji choices are retained and marked as user-selected for both forms', () => {
  const fields = {
    billEmojiTrigger: { textContent: '📋', dataset: {} },
    editBillEmojiTrigger: { textContent: '📋', dataset: {} },
    billsEmojiPickerOverlay: { classList: { add() { this.hidden = true; } } }
  };
  const source = bills.slice(bills.indexOf('function _selectEmoji('), bills.indexOf('// ══════════════════════════════════════════════════', bills.indexOf('function _selectEmoji(')));
  const context = { _emojiPickerTarget: 'add', document: { getElementById: id => fields[id] || null }, _closeEmojiPicker() {} };
  vm.runInNewContext(source, context);
  context._selectEmoji('🛒');
  assert.equal(fields.billEmojiTrigger.dataset.emoji, '🛒');
  assert.equal(fields.billEmojiTrigger.dataset.userSet, 'true');
  context._emojiPickerTarget = 'edit';
  context._selectEmoji('🏛️');
  assert.equal(fields.editBillEmojiTrigger.dataset.emoji, '🏛️');
  assert.equal(fields.editBillEmojiTrigger.dataset.userSet, 'true');
});

test('Bills quick-add combines energy and adds council tax and food templates', () => {
  const start = bills.indexOf('function _renderBillTemplates()');
  const end = bills.indexOf('function _applyBillTemplate', start);
  const source = bills.slice(start, end);
  assert.match(source, /name: 'Electricity & Gas'/);
  assert.doesNotMatch(source, /name: 'Electricity'|name: 'Gas'/);
  assert.match(source, /name: 'Council Tax'/);
  assert.match(source, /name: 'Food'/);
});

test('rolling cash forecast always shows 12 months, including on 31 December', () => {
  class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [2026, 11, 31])); } }
  const start = overview.indexOf('function _buildCashForecastChart(');
  const end = overview.indexOf('function toggleOverviewStudentDebt', start);
  const source = overview.slice(start, end);
  const context = { Date: FixedDate, fmt: value => String(value) };
  const render = vm.runInNewContext(source + '\n_buildCashForecastChart', context);
  const html = render({ remainingMonths: 12, monthlySurplus: 100 }, 1000);
  assert.equal((html.match(/<circle /g) || []).length, 26, '13 monthly points for each of the two forecast series');
  assert.match(html, /Dec 26/);
  assert.match(html, /Feb 27/);
  assert.match(html, /Dec 27/);
  assert.match(html, /next 12 months/);
  assert.doesNotMatch(overview, /Estimated total assets in 12 months/);
});

test('overview cash available includes other financial accounts, Premium Bonds and investment holdings', () => {
  const start = overview.indexOf('function computeOverviewFinancials() {');
  const end = overview.indexOf('function computeFinancialForecast', start);
  const source = overview.slice(start, end);
  const totals = vm.runInNewContext(source + '\ncomputeOverviewFinancials()', {
    S: { holdings: [{ current: 1200, invested: 1000 }], accounts: [
      { type: 'current', balance: 1000 }, { type: 'other', balance: 500 },
      { type: 'isa', balance: 2000 }, { type: 'premium-bonds-acc', balance: 300 }
    ], premiumBonds: { amount: 300 }, properties: [], personalAssets: [], debts: [] },
    overviewAllocationAccountValue: account => Number(account.balance) || 0
  });
  assert.equal(totals.cashAvailable, 5000);
});

test('personal asset currency inputs accept formatted pound values and render distinct summary cards', () => {
  const fields = {
    paName: { value: 'Car' }, paCurrentValue: { value: '12,500.00' },
    paFinanceBalance: { value: '£4,000.00' }, paType: { value: 'Vehicle' },
    paPurchaseDate: { value: '' }, paNotes: { value: '' },
    personalAssetsBody: { innerHTML: '', onclick: null, contains() { return true; } },
    personalAssetsSummary: { innerHTML: '' }
  };
  const context = {
    S: { personalAssets: [] }, document: { getElementById: id => fields[id] || null },
    parseMoney: value => Number(String(value).replace(/[£,\s]/g, '')),
    escHtml: value => String(value ?? ''), fmt: value => String(value), fmtDate: value => value,
    toast() {}, save() {}, renderOverview() {}, renderOverviewCharts() {}, closeModal() {}, cancelPersonalAssetEdit() {}
  };
  vm.runInNewContext(personalAssets, context);
  assert.equal(context.savePersonalAsset(), true);
  assert.equal(context.S.personalAssets[0].currentValue, 12500);
  assert.equal(context.S.personalAssets[0].financeBalance, 4000);
  context.renderPersonalAssets();
  assert.match(fields.personalAssetsSummary.innerHTML, /finance-outstanding-card/);
  assert.match(fields.personalAssetsSummary.innerHTML, /personal-asset-equity-card/);
});


test('Overview uses a graph-first forecast with a separate total-assets series', () => {
  assert.match(overview, /View prediction graph/);
  assert.match(overview, /_buildCashForecastChart\(forecast, cashAvailable, totals\.totalAssets\)/);
  assert.match(overview, /rgba\(82,116,168,\.13\)/);
  assert.match(overview, /toggleForecastSeries/);
  assert.doesNotMatch(overview, /Estimated total assets in 12 months/);
});

test('quarterly bills recur every three months from their creation month', () => {
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-02-02T12:00:00'])); }
  }
  const context = { Date: FixedDate, window: { addEventListener() {} } };
  vm.runInNewContext(billSchedule, context);
  const next = context.getNextPaymentDate({ occurrence: 'quarterly', paymentDay: 1, createdDate: '2026-01-15' });
  assert.equal(next.getFullYear(), 2026);
  assert.equal(next.getMonth(), 3);
  assert.equal(next.getDate(), 1);
});

test('quarterly legacy bills without a creation date use calendar quarter months', () => {
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-02-02T12:00:00'])); }
  }
  const context = { Date: FixedDate, window: { addEventListener() {} } };
  vm.runInNewContext(billSchedule, context);
  const next = context.getNextPaymentDate({ occurrence: 'quarterly', paymentDay: 1 });
  assert.equal(next.getFullYear(), 2026);
  assert.equal(next.getMonth(), 3);
  assert.equal(next.getDate(), 1);
});

test('quarterly payment dates advance to the next three-month cycle after the due day', () => {
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-04-02T12:00:00'])); }
  }
  const context = { Date: FixedDate, window: { addEventListener() {} } };
  vm.runInNewContext(billSchedule, context);
  const next = context.getNextPaymentDate({ occurrence: 'quarterly', paymentDay: 1, createdDate: '2026-01-15' });
  assert.equal(next.getFullYear(), 2026);
  assert.equal(next.getMonth(), 6);
  assert.equal(next.getDate(), 1);
});

test('CGT allowance counts only dated taxable investment disposals in the current UK tax year', () => {
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-31T12:00:00'])); }
  }
  const calculate = vm.runInNewContext(tax + String.fromCharCode(10) + 'calculateTaxYearRealisedPnl', { Date: FixedDate });
  const result = calculate([
    { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 1500, sellDate: '2026-04-05' },
    { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 3000, sellDate: '2026-04-06' },
    { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 500, sellDate: '2026-08-01' },
    { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 1900, sellDate: '2027-04-06' },
    { type: 'stocks', wrapper: 'ISA', invested: 1000, soldFor: 5000, sellDate: '2026-09-01' },
    { type: 'stocks', wrapper: 'SIPP', invested: 1000, soldFor: 4000, sellDate: '2026-09-02' },
    { type: 'stocks', wrapper: 'LISA', invested: 1000, soldFor: 3000, sellDate: '2026-09-03' },
    { type: 'pension', wrapper: 'GIA', invested: 1000, soldFor: 2500, sellDate: '2026-09-04' },
    { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 1800 },
    { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 1800, sellDate: 'not-a-date' }
  ]);
  assert.equal(result.startDate, '2026-04-06');
  assert.equal(result.nextStartDate, '2027-04-06');
  assert.equal(result.gains, 2000);
  assert.equal(result.losses, 500);
  assert.equal(result.netGain, 1500);
});

test('UK CGT tax-year boundary changes on 6 April', () => {
  class BeforeTaxYearDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2027-04-05T12:00:00'])); }
  }
  class NewTaxYearDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2027-04-06T12:00:00'])); }
  }
  const before = vm.runInNewContext(tax + String.fromCharCode(10) + 'calculateTaxYearRealisedPnl', { Date: BeforeTaxYearDate })([]);
  const after = vm.runInNewContext(tax + String.fromCharCode(10) + 'calculateTaxYearRealisedPnl', { Date: NewTaxYearDate })([]);
  assert.equal(before.startYear, 2026);
  assert.equal(after.startYear, 2027);
});

test('Tax page applies the allowance to current-year taxable disposals, not lifetime P&L', () => {
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-31T12:00:00'])); }
  }
  const elements = Object.fromEntries(['taxGrid', 'taxYearDisplay', 'taxYearCountdown', 'taxIsaDetail'].map(id => [id, { innerHTML: '', textContent: '' }]));
  const context = {
    Date: FixedDate,
    S: {
      accounts: [],
      closedHoldings: [
        { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 6000, sellDate: '2026-06-01' },
        { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 500, sellDate: '2026-08-01' },
        { type: 'stocks', wrapper: 'GIA', invested: 1000, soldFor: 11000, sellDate: '2026-04-05' },
        { type: 'stocks', wrapper: 'ISA', invested: 1000, soldFor: 11000, sellDate: '2026-09-01' }
      ],
      premiumBonds: { wins: [] }, salaries: [], holdings: []
    },
    ISA_INFO: {}, UK_TAX_YEAR_LABEL: '2026/27',
    UK_TAX: { personalAllowance: 12570 }, UK_TAX_NEXT: {},
    document: { getElementById: id => elements[id] || null },
    fmt: value => '£' + Number(value).toFixed(2),
    fmtS: value => '£' + Number(value).toFixed(2),
    cls: () => '',
    renderTaxYearChanges() {}
  };
  vm.runInNewContext(tax + String.fromCharCode(10) + 'renderTax()', context);
  assert.match(elements.taxGrid.innerHTML, /CGT allowance 2026\/27/);
  assert.match(elements.taxGrid.innerHTML, /£1500\.00 liable/);
  assert.match(elements.taxGrid.innerHTML, /Investment gains: £5000\.00 · losses: £500\.00/);
  assert.match(elements.taxGrid.innerHTML, /Realised P&amp;L \(total\)/);
});

test('tax script cache key is refreshed for the current-year CGT calculation', () => {
  assert.match(html, /js\/tax\.js\?v=20270101-help-to-buy-balance-target-1/);
});

test('selling a holding preserves zero proceeds and records the full loss', () => {
  const runSale = saleInput => {
    const holding = { id: 'holding-1', name: 'Delisted shares', invested: 1000, current: 1200, shares: '2' };
    const S = { holdings: [holding], closedHoldings: [] };
    const fields = {
      editSellPrice: { value: '0' },
      editSellDate: { value: '2026-12-31' },
      editSellTotal: { value: saleInput }
    };
    let transaction = null, saved = false, message = '';
    const context = {
      editingId: 'holding-1', S,
      document: { getElementById: id => fields[id] || null },
      _findHoldingById: id => String(id) === holding.id ? holding : null,
      _holdingIdMatches: (item, id) => String(item.id) === String(id),
      parseMoney: value => {
        const cleaned = String(value).replace(/[£$,]/g, '');
        const parsed = parseFloat(cleaned);
        return Number.isFinite(parsed) ? parsed : NaN;
      },
      _addTx: value => { transaction = value; },
      save: () => { saved = true; }, closeModal() {},
      renderHoldings() {}, renderStocksHoldings() {}, renderCryptoHoldings() {},
      renderClosed() {}, renderOverview() {}, renderOverviewCharts() {},
      renderPortfolioSnapshot() {}, renderHeatmap() {}, renderInvestmentHistory() {},
      fmt: value => String(value), fmtS: value => String(value),
      toast: value => { message = value; }
    };
    const dateStart = investments.indexOf('function isValidInvestmentDate(');
    const dateEnd = investments.indexOf('\nfunction syncInvestmentPurchaseTransaction', dateStart);
    const start = investments.indexOf('function sellHolding() {');
    const end = investments.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(dateStart >= 0 && dateEnd > dateStart && start >= 0 && end > start);
    const sell = vm.runInNewContext(investments.slice(dateStart, dateEnd) + '\n' + investments.slice(start, end) + String.fromCharCode(10) + 'sellHolding', context);
    sell();
    return { S, transaction, saved, message };
  };

  const zeroSale = runSale('0');
  assert.equal(zeroSale.S.closedHoldings[0].soldFor, 0);
  assert.equal(zeroSale.S.closedHoldings[0].sellDate, '2026-12-31');
  assert.equal(zeroSale.transaction.amount, 0);
  assert.equal(zeroSale.transaction.pnl, -1000);
  assert.equal(zeroSale.transaction.shares, 2);
  assert.equal(zeroSale.transaction.buyPrice, 500);
  assert.equal(zeroSale.S.holdings.length, 0);
  assert.equal(zeroSale.saved, true);

  const blankSale = runSale('');
  assert.equal(blankSale.S.closedHoldings[0].soldFor, 1200, 'blank proceeds retain the existing current-value fallback');

  const invalidSale = runSale('-1');
  assert.equal(invalidSale.S.closedHoldings.length, 0);
  assert.equal(invalidSale.S.holdings.length, 1);
  assert.equal(invalidSale.saved, false);
  assert.match(invalidSale.message, /£0 or more/);
});


test('tax impact preview applies the UK personal allowance taper above £100,000', () => {
  const calculate = vm.runInNewContext(tax + String.fromCharCode(10) + 'calculateIncomeTax', {});
  const config = {
    personalAllowance: 12570,
    bands: [
      { from: 0, to: 12570, rate: 0 },
      { from: 12570, to: 50270, rate: 20 },
      { from: 50270, to: 125140, rate: 40 },
      { from: 125140, to: Infinity, rate: 45 }
    ]
  };
  assert.equal(calculate(100000, config), 27432, 'no taper applies at the threshold');
  assert.equal(calculate(110000, config), 33432, '£5,000 allowance reduction adds £2,000 tax');
  assert.equal(calculate(125140, config), 42516, 'the allowance is fully tapered at £125,140');
});


test('tax impact preview includes pension-adjusted income and all recorded salary bonuses', () => {
  const config = {
    personalAllowance: 12570,
    bands: [
      { from: 0, to: 12570, rate: 0 },
      { from: 12570, to: 50270, rate: 20 },
      { from: 50270, to: 125140, rate: 40 },
      { from: 125140, to: Infinity, rate: 45 }
    ],
    ni: { ptWeekly: 242, uelWeekly: 967, mainRate: 8, upperRate: 2 }
  };
  const calculate = vm.runInNewContext(tax + String.fromCharCode(10) + 'calculateTaxImpact', {
    UK_TAX: config,
    UK_TAX_NEXT: structuredClone(config)
  });
  const result = calculate({
    gross: 80000,
    pensionPct: 5,
    bonuses: [{ amount: 3000 }, { amount: 2000 }]
  });
  assert.equal(result.current, 23542);
  assert.equal(result.next, 23542);
  assert.equal(result.difference, 0);
  assert.equal(result.details[0].current, 19832);
  assert.equal(result.details[1].current, 3710);

  const legacy = calculate({ gross: 80000, pensionPct: 5, bonus: 5000 });
  assert.equal(legacy.current, result.current, 'legacy single-bonus records retain the same tax basis');
});


test('adding transactions retains the full saved history beyond 200 entries', () => {
  const extractAddTx = source => {
    const start = source.indexOf('function _addTx(');
    const end = source.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(start >= 0 && end > start);
    return source.slice(start, end);
  };
  for (const source of [investments, transactions]) {
    const S = { transactions: [] };
    const addTx = vm.runInNewContext(extractAddTx(source) + String.fromCharCode(10) + '_addTx', { S, Date });
    for (let i = 0; i < 205; i++) {
      addTx({ txtype: 'expense', date: '2026-12-31', desc: 'transaction ' + i, amount: 1 });
    }
    assert.equal(S.transactions.length, 205);
    assert.equal(S.transactions[0].desc, 'transaction 204');
    assert.equal(S.transactions[204].desc, 'transaction 0');
  }
});


test('transaction history escapes stored descriptions, notes and types before rendering', () => {
  const extract = name => {
    const start = transactions.indexOf('function ' + name + '(');
    const end = transactions.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(start >= 0 && end > start, name + ' should be present');
    return transactions.slice(start, end);
  };
  const render = vm.runInNewContext(
    extract('_escapeTransactionHtml') + String.fromCharCode(10) +
    extract('_renderTransactionRow') + String.fromCharCode(10) + '_renderTransactionRow',
    {
      fmtDate: value => String(value),
      fmt: value => String(value),
      fmtS: value => String(value),
      cls: () => ''
    }
  );
  const html = render({
    source: 'manual',
    txtype: 'expense" onmouseover="alert(1)',
    date: '2026-12-31',
    desc: '<img src=x onerror=alert(1)>',
    amount: 12,
    pnl: 0,
    notes: '<svg onload=alert(1)>'
  }, 0);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<svg'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(1)&gt;'));
  assert.ok(html.includes('expense&quot; onmouseover=&quot;alert(1)'));
});


test('transaction CSV export neutralizes formula cells while preserving numeric amounts', () => {
  const extract = name => {
    const start = transactions.indexOf('function ' + name + '(');
    const end = transactions.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(start >= 0 && end > start, name + ' should be present');
    return transactions.slice(start, end);
  };
  let downloaded = '';
  const exportCsv = vm.runInNewContext(
    extract('_csvEsc') + String.fromCharCode(10) +
    extract('_csvNumber') + String.fromCharCode(10) +
    extract('exportTxCSV') + String.fromCharCode(10) + 'exportTxCSV',
    {
      _getFilteredTx: () => [{
        date: '2026-12-31',
        txtype: '=1+1',
        desc: '=HYPERLINK("https://example.invalid","open")',
        amount: -12.5,
        pnl: 0,
        notes: '  +SUM(1,2)',
        source: '@external'
      }],
      _isoDate: () => '2026-12-31',
      _downloadText: content => { downloaded = content; },
      toast() {}
    }
  );
  exportCsv();
  assert.ok(downloaded.includes("'=1+1"));
  assert.ok(downloaded.includes("'=HYPERLINK("));
  assert.ok(downloaded.includes("'  +SUM(1,2)"));
  assert.ok(downloaded.includes("'@external"));
  assert.ok(downloaded.includes(',-12.5,0,'));
});


test('transaction IDs stay unique when multiple entries share the same millisecond', () => {
  const extract = source => {
    const start = source.indexOf('function _addTx(');
    const end = source.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(start >= 0 && end > start);
    return source.slice(start, end);
  };
  for (const source of [investments, transactions]) {
    const S = { transactions: [{ id: 42 }, { id: '43' }] };
    const add = vm.runInNewContext(extract(source) + String.fromCharCode(10) + '_addTx', {
      S,
      Date: { now: () => 42 }
    });
    add({ txtype: 'expense', date: '2026-12-31', desc: 'first', amount: 1 });
    add({ txtype: 'expense', date: '2026-12-31', desc: 'second', amount: 1 });
    assert.notEqual(S.transactions[0].id, S.transactions[1].id);
    assert.notEqual(String(S.transactions[0].id), '42');
    assert.notEqual(String(S.transactions[0].id), '43');
  }
});

test('manual transaction source indexes distinguish records with duplicate IDs', () => {
  const start = transactions.indexOf('function _getManualTransactions(');
  const end = transactions.indexOf(String.fromCharCode(10) + '}', start) + 2;
  assert.ok(start >= 0 && end > start);
  const S = { transactions: [
    { id: 'legacy', aggregate: true },
    { id: 'duplicate', desc: 'first' },
    { id: 'duplicate', desc: 'second' }
  ] };
  const getManual = vm.runInNewContext(
    transactions.slice(start, end) + String.fromCharCode(10) + '_getManualTransactions',
    { S, _isLegacyAggregateTx: tx => !!tx.aggregate }
  );
  const result = getManual();
  assert.deepEqual(Array.from(result, tx => tx._sourceIndex), [1, 2]);
});

test('invalid transaction delete indexes cannot remove the last saved record', () => {
  const start = transactions.indexOf('function deleteTransaction(');
  const end = transactions.indexOf(String.fromCharCode(10) + '}', start) + 2;
  assert.ok(start >= 0 && end > start);
  const S = { transactions: [{ id: 1 }, { id: 2 }] };
  const window = {};
  const remove = vm.runInNewContext(
    transactions.slice(start, end) + String.fromCharCode(10) + 'deleteTransaction',
    { S, window, updateUndoButton() {}, save() {}, renderTransactions() {}, toast() {} }
  );
  remove(-1);
  remove(2);
  assert.equal(S.transactions.length, 2);
  remove(1);
  assert.deepEqual(S.transactions, [{ id: 1 }]);
  assert.equal(window._lastDeletedTx.item.id, 2);
});


test('bill cards and dropdowns escape stored names, notes, labels and history text', () => {
  const extract = name => {
    const start = bills.indexOf('function ' + name + '(');
    const end = bills.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(start >= 0 && end > start, name + ' should be present');
    return bills.slice(start, end);
  };
  const hostile = '<img src=x onerror=alert(1)>';
  const S = {
    bills: [],
    settings: { personNames: [hostile] },
    properties: [{ nickname: '<svg onload=alert(1)>' }],
    rentedProperties: []
  };
  const grid = { innerHTML: '' };
  const renderGrid = vm.runInNewContext(
    extract('_escapeBillHtml') + String.fromCharCode(10) + extract('_renderBillsGrid') + String.fromCharCode(10) + '_renderBillsGrid',
    {
      S,
      document: { getElementById: id => id === 'billsGridV2' ? grid : null },
      getNextPaymentDate: () => new Date(2027, 0, 1),
      autoEmoji: () => '📋',
      FREQ_LABEL: { monthly: '/mo' },
      fmtDate: value => String(value),
      fmtBillAmount: value => '£' + value,
      fmtOccurrence: () => 'Monthly'
    }
  );
  const bill = {
    id: 1,
    name: hostile,
    category: '<svg onload=alert(1)>',
    company: '" onmouseover="alert(1)',
    emoji: hostile,
    amount: 12,
    occurrence: 'monthly',
    paymentDay: 1,
    payMode: 'auto',
    person: 0,
    splitCount: 2,
    splitParticipants: [hostile, 'Alex'],
    splitAmounts: [6, 6],
    propertyIdx: 0,
    notes: '<script>alert(1)</script>',
    costHistory: [{ date: hostile, reason: '<svg onload=alert(1)>', amount: 1 }]
  };
  S.bills.push(bill);
  renderGrid([bill]);
  assert.ok(!grid.innerHTML.includes('<img'));
  assert.ok(!grid.innerHTML.includes('<svg'));
  assert.ok(!grid.innerHTML.includes('<script'));
  assert.ok(grid.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(grid.innerHTML.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  const options = vm.runInNewContext(
    extract('_escapeBillHtml') + String.fromCharCode(10) +
    extract('_billPersonOptions') + String.fromCharCode(10) +
    extract('_billPropertyOptions') + String.fromCharCode(10) +
    '({ _billPersonOptions, _billPropertyOptions })',
    { S }
  );
  assert.ok(!options._billPersonOptions().includes('<img'));
  assert.ok(!options._billPropertyOptions().includes('<svg'));
});


test('credit score cards and debt forms escape stored provider, person and debt text', () => {
  const extract = name => {
    const start = debts.indexOf('function ' + name + '(');
    const end = debts.indexOf(String.fromCharCode(10) + '}', start) + 2;
    assert.ok(start >= 0 && end > start, name + ' should be present');
    return debts.slice(start, end);
  };
  const hostile = '<img src=x onerror=alert(1)>';
  const S = {
    creditScores: [{ score: 700, provider: hostile, date: '2026-12-31', notes: '<svg onload=alert(1)>' }],
    settings: { personNames: [hostile, 'Alex', 'Sam'] }
  };
  const card = { innerHTML: '' };
  const renderScores = vm.runInNewContext(
    extract('_escapeDebtHtml') + String.fromCharCode(10) +
    extract('renderCreditScores') + String.fromCharCode(10) + 'renderCreditScores',
    {
      S,
      document: { getElementById: id => id === 'creditScoreCard' ? card : null },
      getCreditScoreRating: () => ({ label: 'Good (indicative)', color: '#1d6fca' })
    }
  );
  renderScores();
  assert.ok(!card.innerHTML.includes('<img'));
  assert.ok(!card.innerHTML.includes('<svg'));
  assert.ok(card.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(card.innerHTML.includes('&lt;svg onload=alert(1)&gt;'));

  const personWrap = { innerHTML: '', className: '', dataset: {}, addEventListener() {} };
  const populate = vm.runInNewContext(
    extract('_escapeDebtHtml') + String.fromCharCode(10) +
    extract('populateDebtForm') + String.fromCharCode(10) + 'populateDebtForm',
    { S, document: { getElementById: id => id === 'addDebtPersonWrap' ? personWrap : null }, updateStudentLoanEstimate() {} }
  );
  populate();
  assert.ok(!personWrap.innerHTML.includes('<img'));
  assert.ok(personWrap.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.match(debts, /class="debt-name">\$\{_escapeDebtHtml\(d\.name/);
  assert.match(debts, /value="\$\{_escapeDebtHtml\(d\.name/);
  assert.match(debts, /<textarea id="ed-notes">\$\{_escapeDebtHtml\(d\.notes/);
  assert.match(debts, /\$\{_escapeDebtHtml\(assignedTo\)\}/);
});


test('salary cards and edit fields escape stored employer, bonus, notes and person labels', () => {
  const start = salary.indexOf('function escSalaryText(');
  const end = salary.indexOf(String.fromCharCode(10) + '}', start) + 2;
  assert.ok(start >= 0 && end > start);
  const escapeText = vm.runInNewContext(salary.slice(start, end) + String.fromCharCode(10) + 'escSalaryText');
  const hostile = '<img src=x onerror=alert(1)>';
  assert.equal(escapeText(hostile), '&lt;img src=x onerror=alert(1)&gt;');
  assert.match(salary, /escSalaryText\(b\.label \|\| 'Bonus'\)/);
  assert.match(salary, /escSalaryText\(sal\.employer \|\| '—'\)/);
  assert.match(salary, /escSalaryText\(s\.employer \|\| '—'\)/);
  assert.match(salary, /escSalaryText\(sal\.notes\)/);
  assert.match(salary, /escSalaryText\(S\.settings\.personNames/);
  assert.match(salary, /<textarea id="es-notes">\$\{escSalaryText\(sal\.notes/);
});


test('overview modal and upcoming event ticker escape stored financial labels', () => {
  assert.match(overview, /_overviewEscHtml\(h\.ticker \|\| h\.name \|\| 'Holding'\)/);
  assert.match(overview, /_overviewEscHtml\(h\.type \|\| 'investment'\)/);
  assert.match(overview, /_overviewEscHtml\(d\.name \|\| 'Debt'\)/);
  assert.match(overview, /_overviewEscHtml\(d\.type \|\| 'debt'\)/);
  assert.match(overview, /_escapeOverviewText\(event\.label \|\| ''\)/);
  assert.match(overview, /_escapeOverviewText\(event\.emoji \|\| ''\)/);
});


test('overview goal rings and ISA mini cards escape stored labels', () => {
  assert.match(overview, /_overviewEscHtml\(g\.emoji \|\| ''\)/);
  assert.match(overview, /_overviewEscHtml\(g\.name \|\| 'Goal'\)/);
  assert.match(overview, /_overviewEscHtml\(a\.name \|\| 'ISA'\)/);
});


test('account and goal funding selectors escape stored account-owner labels', () => {
  const accounts = read('../js/accounts.js');
  assert.match(accounts, /personNames\.map\(\(n,i\)=>`<option value="\$\{i\}"[^>]*>\$\{escHtml\(n\)\}<\/option>`\)/);
  assert.match(accounts, /personNames\.map\(\(p, i\) => `<option value="\$\{i\}">\$\{escHtml\(p\)\}<\/option>`\)/);
  assert.match(accounts, /escHtml\(S\.settings\.personNames\[index\]\)/);
  assert.match(goals, /<option value="\$\{accountIdx\}"[^>]*>\$\{escHtml\(account\.name \|\| ''\)\}<\/option>/);
  assert.match(goals, /goal-funding-chip">\$\{escHtml\(acc\.name \|\| ''\)\}/);
  assert.match(goals, /escHtml\(g\.emoji \|\| '◐'\)/);
  assert.match(goals, /escHtml\(g\.name \|\| ''\)/);
  assert.match(goals, /escHtml\(c\.date \|\| ''\)/);
  assert.match(goals, /escHtml\(c\.note \|\| ''\)/);
});


test('debt history preserves exact source indexes for duplicate manual payments', () => {
  const start = debts.indexOf('function getDebtHistory(');
  const end = debts.indexOf(String.fromCharCode(10) + 'function renderDebts(', start);
  const source = debts.slice(start, end);
  const getHistory = vm.runInNewContext(source + String.fromCharCode(10) + 'getDebtHistory');
  const history = getHistory({
    contributions: [
      { date: '2026-12-01', amount: 50, type: 'extra', method: 'manual' },
      { date: '2026-12-01', amount: 50, type: 'extra', method: 'manual' }
    ]
  });
  assert.deepEqual(Array.from(history, item => item.contributionIndex), [0, 1]);
  assert.match(debts, /Payment cannot exceed the remaining debt/);
  assert.match(debts, /Math\.min\(total, remaining \+ Math\.max\(0, Number\(removed\.amount\)/);
});


test('annual ISA allowance excludes Junior and Help to Buy wrappers and stale tax years', () => {
  const start = tax.indexOf('function currentIsaContribution(');
  const end = tax.indexOf('\nfunction renderTax()', start);
  assert.ok(start >= 0 && end > start);
  const context = vm.runInNewContext(tax.slice(start, end) + '\ncalculateAdultIsaAllowanceUsage', {
    S: { transactions: [] }, currentAccountTaxYear: () => '2026-2027'
  });
  const used = context([
    { type: 'stocks-isa', contrib: 8000, contribTaxYear: '2026-2027' },
    { type: 'lifetime-isa', contrib: 2000, contribTaxYear: '2026-2027' },
    { type: 'junior-isa', contrib: 3000, contribTaxYear: '2026-2027' },
    { type: 'help-to-buy-isa', contrib: 1000, contribTaxYear: '2026-2027' },
    { type: 'cash-isa', contrib: 5000, contribTaxYear: '2025-2026' }
  ]);
  assert.equal(used, 10000);
});

test('salary edits validate a draft before mutating saved records', () => {
  const start = salary.indexOf('function saveEditSalary() {');
  const end = salary.indexOf('\nfunction toggleFreelancerMode', start);
  const helperStart = salary.indexOf('function parseSalaryBonusAmount(');
  const helperEnd = salary.indexOf('\nfunction readSalaryBonusRows', helperStart);
  const source = salary.slice(start, end) + '\n' + salary.slice(helperStart, helperEnd);
  assert.match(source, /const draft = \{/);
  assert.match(source, /Object\.assign\(sal, draft\)/);
  assert.ok(source.indexOf('toast(\'Enter employer') < source.indexOf('Object.assign(sal, draft)'));
  assert.match(source, /draft\.endDate < draft\.startDate/);
  assert.match(source, /draft\.pensionPct > 100/);
  assert.doesNotMatch(source, /sal\.employer =/);
});


test('new properties start mortgage history with their opening mortgage snapshot', () => {
  const addStart = properties.indexOf('function addProperty()');
  const addEnd = properties.indexOf('\nfunction togglePropMortgageFields', addStart);
  const addSource = properties.slice(addStart, addEnd);
  assert.match(addSource, /mortgageLedger: mortgageType !== 'none' \? \[\{/);
  assert.match(addSource, /balance: financials\.mortgageBalance/);
  assert.match(addSource, /rate: financials\.mortgageRate/);
});

test('salary person labels are escaped in selectors and person tabs', () => {
  assert.match(salary, /personNames\.map\(\(p, i\) => `<option value="\$\{i\}">\$\{escSalaryText\(p\)\}<\/option>`\)/);
  assert.match(salary, /isHousehold \? '📊 ' \+ escSalaryText\(p\) : escSalaryText\(p\)/);
});

test('ISA wrapper detail also ignores contributions from a previous tax year', () => {
  assert.match(tax, /function currentIsaContribution\(account, date = new Date\(\), transactions = S\.transactions\)/);
  assert.match(tax, /used = Math\.min\(currentIsaContribution\(a\), info\.limit\)/);
});


test('investment watchlist normalizes legacy entries, validates ticker symbols and escapes stored labels', () => {
  assert.match(investments, /\^\[A-Z0-9\.\^=_-\]\{1,24\}\$/);
  assert.match(investments, /typeof item === 'string' \? item : item\?\.sym/);
  assert.match(investments, /return \{ sym, name, type, currency \}/);
  assert.match(investments, /card-sym">\$\{escHtml\(w\.sym\)\}/);
  assert.match(investments, /card-name">\$\{escHtml\(w\.name\)\}/);
  assert.match(investments, /alt-asset-chip">\$\{escHtml\(category\)\}/);
  assert.match(investments, /pill p-\$\{escHtml\(h\.type\)\}/);
});


test('investment subviews skip corrupt legacy records rather than throwing', () => {
  assert.match(investments, /safeInvestmentRecords\(\)\.filter\(h => \['stock', 'stocks', 'isa', 'etf'\]\.includes\(String\(h\.type \|\| ''\)\.toLowerCase\(\)\)/);
  assert.match(investments, /safeInvestmentRecords\(\)\.filter\(h => h\.type === 'crypto'\)/);
  assert.match(investments, /safeInvestmentRecords\(\)\.filter\(h => !\['stock', 'stocks', 'isa', 'etf', 'crypto'\]\.includes\(String\(h\.type \|\| ''\)\.toLowerCase\(\)\)\)/);
  assert.match(investments, /const closedHoldings = \(Array\.isArray\(S\.closedHoldings\) \? S\.closedHoldings : \[\]\)/);
  assert.match(investments, /w\?\.sym/);
});


test('investment history deletes the exact source row when transaction IDs collide', () => {
  const start = investments.indexOf('function deleteInvestmentHistory(');
  const end = investments.indexOf('\nfunction renderStockTrend', start);
  const source = investments.slice(start, end);
  const body = { innerHTML: '' };
  const context = {
    S: { transactions: [
      { id: 'duplicate', txtype: 'buy', date: '2026-12-01', desc: 'First', amount: 10 },
      { id: 'duplicate', txtype: 'sell', date: '2026-12-02', desc: 'Second', amount: 20 }
    ] },
    document: { getElementById: id => id === 'investmentHistoryBody' ? body : null },
    confirm: () => true, save() {}, toast() {}, renderInvestmentHistoryNotes: () => '',
    fmtDate: value => value, fmt: value => String(value), fmtS: value => String(value),
    cls: () => '', escHtml: value => String(value)
  };
  vm.runInNewContext(source, context);
  context.renderInvestmentHistory();
  assert.match(body.innerHTML, /deleteInvestmentHistory\(0\)/);
  assert.match(body.innerHTML, /deleteInvestmentHistory\(1\)/);
  context.deleteInvestmentHistory(0);
  assert.equal(context.S.transactions.length, 1);
  assert.equal(context.S.transactions[0].desc, 'Second');
});


test('investment subviews normalize malformed saved holding fields before rendering', () => {
  const start = investments.indexOf('function normalizeInvestmentHoldingRecord(');
  const end = investments.indexOf('\nfunction ensureInvestmentHoldingIds', start);
  const source = investments.slice(start, end);
  const helpers = vm.runInNewContext(source + '\nsafeInvestmentRecords', {});
  const records = helpers([null, 'bad', { id: 1, ticker: 123, invested: 'bad', current: '42', notes: 7 }, { id: 2, name: 'Valid', ticker: 'ABC', invested: '10', current: 20 }]);
  assert.equal(records.length, 2);
  assert.equal(records[0].name, 'Unnamed holding');
  assert.equal(records[0].ticker, '');
  assert.equal(records[0].invested, 0);
  assert.equal(records[0].current, 42);
  assert.equal(records[0].notes, '7');
  assert.equal(records[1].name, 'Valid');
  assert.equal(records[1].ticker, 'ABC');
});


test('investment subview source-index lookups tolerate null legacy array entries', () => {
  assert.match(investments, /S\.holdings\.findIndex\(x => x && String\(x\.id\) === String\(h\.id\)\)/);
});


test('investment normalizer only uses string tickers as fallback holding names', () => {
  assert.match(investments, /name: String\(holding\.name \|\| \(typeof holding\.ticker === 'string' \? holding\.ticker : ''\) \|\| 'Unnamed holding'\)/);
});


test('legacy duplicate holding IDs are migrated to unique stable IDs', () => {
  const start = investments.indexOf('function ensureInvestmentHoldingIds()');
  const end = investments.indexOf('\nfunction renderInvestments()', start);
  const source = investments.slice(start, end);
  const context = { S: { holdings: [{ id: 7 }, { id: '7' }, null, {}] } };
  vm.runInNewContext(source, context);
  context.ensureInvestmentHoldingIds();
  assert.equal(String(context.S.holdings[0].id), '7');
  assert.notEqual(String(context.S.holdings[1].id), '7');
  assert.ok(context.S.holdings[3].id);
});

test('closed investment rows retain their original source indexes after corrupt entries are skipped', () => {
  assert.match(investments, /\.map\(\(holding, sourceIndex\) => \(\{ holding:/);
  assert.match(investments, /deleteClosedHolding\(\$\{sourceIndex\}\)/);
});


test('watchlist retains USD and EUR selectors before the first live quote', () => {
  assert.match(investments, /w\.currency === String\.fromCharCode\(36\) \|\| w\.currency === 'USD' \? 'USD' : w\.currency === 'EUR' \? 'EUR' : 'GBP'/);
});


test('property mortgage history records the payoff transition instead of omitting it', () => {
  const start = properties.indexOf('function syncPropertyTenantTimeline(');
  const end = properties.indexOf('\n// ─── Add property form', start);
  const source = properties.slice(start, end);
  const context = { Date };
  vm.runInNewContext(source, context);
  const property = { mortgageType: 'none', mortgageLender: '', mortgageBalance: 0, mortgageRate: 0, mortgageMonthly: 0, mortgageEndDate: '' };
  context.syncPropertyLedgers(property, { lender: 'Example Bank', type: 'repayment', balance: 100000, rate: 4.5, monthly: 600, endDate: '2027-01-01' });
  assert.equal(property.mortgageLedger.length, 1);
  assert.equal(property.mortgageLedger[0].type, 'none');
  assert.equal(property.mortgageLedger[0].balance, 0);
  assert.equal(property.mortgageLedger[0].lender, 'Example Bank');
});


test('Help to Buy ISA limits aggregate across all accounts for the same owner', () => {
  const start = accounts.indexOf('function exceedsHelpToBuyContributionLimits(');
  const end = accounts.indexOf('\nfunction currentAccountTaxYear', start);
  const source = accounts.slice(start, end);
  const check = vm.runInNewContext(source + '\nexceedsHelpToBuyContributionLimits', { currentAccountTaxYear: () => '2026-2027' });
  const data = [
    { type: 'help-to-buy-isa', person: 0, contrib: 1300, lifetimeContrib: 5000, contribTaxYear: '2026-2027' },
    { type: 'help-to-buy-isa', person: 0, contrib: 1000, lifetimeContrib: 4000, contribTaxYear: '2026-2027' },
    { type: 'help-to-buy-isa', person: 1, contrib: 2000, lifetimeContrib: 8000, contribTaxYear: '2026-2027' },
    { type: 'help-to-buy-isa', person: 0, contrib: 2000, lifetimeContrib: 0, contribTaxYear: '2025-2026' }
  ];
  assert.equal(check(data, { person: 0, contrib: 101 }), true);
  assert.equal(check(data, { person: 1, contrib: 400 }), false);
  assert.equal(check(data, { excludeIndex: 1, person: 0, contrib: 1100 }), false);
  assert.equal(check(data, { excludeIndex: 1, person: 0, contrib: 1101 }), true);
  assert.equal(check(data, { person: 0, contrib: 0, lifetime: 4000 }), true);
  assert.equal(check(data, { person: 0, contrib: -1 }), true);
  assert.equal(check(data, { person: 0, lifetime: -1 }), true);
  assert.match(accounts, /exceedsHelpToBuyContributionLimits\(S\.accounts, \{ excludeIndex: i, person, contrib, lifetime \}\)/);
});


test('account balance edits respect overdraft limits across quick, full and add flows', () => {
  const start = accounts.indexOf('function isValidAccountBalance(');
  const end = accounts.indexOf('\nfunction exceedsHelpToBuyContributionLimits', start);
  const source = accounts.slice(start, end);
  const valid = vm.runInNewContext(source + '\nisValidAccountBalance', {});
  assert.equal(valid('current', -1, 0), false);
  assert.equal(valid('current', -500, 500), true);
  assert.equal(valid('savings', -501, 500), false);
  assert.equal(valid('credit-card', -500, 0), true);
  assert.equal(valid('current', 100, -1), false);
  assert.equal(valid('credit-card', 500, 400, 400), false);
  assert.equal(valid('credit-card', 400, 0, 400), true);
  assert.equal(valid('credit-card', 500, 0, 0), true);
  assert.equal(valid('credit-card', 100, 0, -1), false);
  assert.match(accounts, /if \(!isValidAccountBalance\(account\.type, balance, account\.overdraft, account\.maxCreditLimit\)\)/);
  assert.match(accounts, /if \(!isValidAccountBalance\(type, balance, overdraft, maxCreditLimit\)\)/);
  assert.match(accounts, /isValidAccountBalance\(account\.type, newBalance, account\.overdraft, account\.maxCreditLimit\)/);
});


test('residential SDLT uses the current England and Northern Ireland thresholds', () => {
  const { calcSDLT } = vm.runInNewContext(propertyCalculations + '\n({ calcSDLT })', {});
  assert.equal(calcSDLT(125000), 0);
  assert.equal(calcSDLT(250000), 2500);
  assert.equal(calcSDLT(295000), 4750);
  assert.equal(calcSDLT(300000, true), 20000);
  assert.equal(calcSDLT(275000, false, true), 3250);
  assert.equal(calcSDLT(125025), 0);
  assert.equal(calcSDLT(0), 0);
  assert.equal(calcSDLT(-1000), 0);

  const { calcPropertyMetrics: calculateMetrics } = vm.runInNewContext(propertyCalculations + '\n({ calcPropertyMetrics })', {});
  assert.equal(calculateMetrics({ purchasePrice: 275000, type: 'commercial' }).sdlt, 3250);
  assert.equal(calculateMetrics({ purchasePrice: 275000, type: 'land' }).sdlt, 3250);
  assert.equal(calculateMetrics({ purchasePrice: 300000, type: 'buy-to-let' }).sdlt, 20000);
});

test('mortgage repayment estimates handle a genuine zero-interest rate', () => {
  const { calcMortgageMonthly: calculate } = vm.runInNewContext(propertyCalculations + '\n({ calcMortgageMonthly })', {});
  assert.equal(calculate(120000, 0, 20), 500);
  assert.equal(calculate(120000, 5, 20), 792);
  assert.equal(calculate(0, 0, 20), 0);
  assert.equal(calculate(120000, -1, 20), 0);
  assert.equal(calculate(120000, 5, 0), 0);

  const formStart = properties.indexOf('function calcAndFillMonthlyPayment(');
  const formEnd = properties.indexOf('\n}', formStart) + 2;
  let toastMessage = '';
  let result = null;
  const calculateForm = vm.runInNewContext(properties.slice(formStart, formEnd) + '\ncalcAndFillMonthlyPayment', {
    document: { getElementById: id => ({
      propMortgageBalance: { value: '£120,000' },
      propMortgageRate: { value: '0' },
      propMortgageEndDate: { value: '2047-01-01' },
      propMortgageMonthly: { value: '' }
    })[id] || null },
    parseMoney: () => 120000,
    calcMortgageMonthly: (_principal, rate) => { result = rate; return 500; },
    toast: message => { toastMessage = message; },
    Date
  });
  calculateForm();
  assert.equal(result, 0);
  assert.match(toastMessage, /£500\/mo/);
});

test('properties without a mortgage do not retain stale mortgage debt or payments', () => {
  const { calcPropertyMetrics: calc } = vm.runInNewContext(propertyCalculations + '\n({ calcPropertyMetrics })', {});
  const metrics = calc({ purchasePrice: 400000, estValue: 500000, mortgageType: 'none', mortgageBalance: 120000, mortgageMonthly: 800 });
  assert.equal(metrics.mortgageBalance, 0);
  assert.equal(metrics.mortgageMonthly, 0);
  assert.equal(metrics.equity, 500000);
  const editStart = properties.indexOf('function saveEditProperty(');
  const editEnd = properties.indexOf('\nfunction syncPropertyLedgers', editStart);
  const editSource = properties.slice(editStart, editEnd);
  assert.match(editSource, /if \(p\.mortgageType === 'none'\) \{[\s\S]*?p\.mortgageBalance = 0;[\s\S]*?p\.mortgageMonthly = 0;/);
  assert.match(properties, /mortgageBalance: mortgageType === 'none' \? 0 : gM\('propMortgageBalance'\)/);
});


test('rental tenancy end dates must follow a valid start date in add and edit flows', () => {
  const start = properties.indexOf('function isValidPropertyDate(');
  const end = properties.indexOf('\nfunction addRentedProperty', start);
  const valid = vm.runInNewContext(properties.slice(start, end) + '\n({ isValidPropertyDate, isValidTenancyPeriod })', {});
  assert.equal(valid.isValidTenancyPeriod('2026-01-01', '2026-12-31', true), true);
  assert.equal(valid.isValidTenancyPeriod('2026-12-31', '2026-01-01', true), false);
  assert.equal(valid.isValidTenancyPeriod('', '2026-12-31', true), false);
  assert.equal(valid.isValidTenancyPeriod('', '', false), true);
  assert.match(properties, /isValidTenancyPeriod\(tenancyStart, tenancyEnd, hasTenancyEnd\)/);
});


test('investment market entries reject unsafe tickers and non-positive prices or units', () => {
  const start = investments.indexOf('function isValidMarketEntry(');
  const end = investments.indexOf('\nfunction quickAddHoldingFromModal', start);
  const source = investments.slice(start, end);
  const valid = vm.runInNewContext(source + '\nisValidMarketEntry', { parseMoney: value => Number(String(value).replace(/,/g, '')) });
  assert.equal(valid('VUSA.L', '100', '2.5'), true);
  assert.equal(valid('BAD"TICKER', '100', '2'), false);
  assert.equal(valid('ABC', '0', '2'), false);
  assert.equal(valid('ABC', '100', '-2'), false);
  assert.equal(valid('ABC', '', ''), true);
  assert.match(investments, /marketAsset && !isValidMarketEntry\(ticker, buyPrice, shares\)/);
  assert.match(investments, /if \(marketAsset && !isValidMarketEntry\(ticker, buyPrice, shares\)\)/);
});


test('debt creation and editing reject invalid original/current balance combinations', () => {
  const start = debts.indexOf('function isValidDebtBalance(');
  const end = debts.indexOf('\nfunction _escapeDebtHtml', start);
  const valid = vm.runInNewContext(debts.slice(start, end) + '\nisValidDebtBalance', {});
  assert.equal(valid(1000, 1000), true);
  assert.equal(valid(1000, 0), true);
  assert.equal(valid(1000, -1), false);
  assert.equal(valid(1000, 1001), false);
  assert.equal(valid(0, 0), false);
  assert.equal(valid(-100, 50), false);
  assert.match(debts, /if \(!isValidDebtBalance\(total, remaining\)\)/);
  assert.match(debts, /if \(!nextName \|\| !isValidDebtBalance\(nextTotal, nextRemaining\)\) \{/);
});


test('new goals reject invalid target, saved and monthly amounts', () => {
  const start = goals.indexOf('function isValidGoalAmounts(');
  const end = goals.indexOf('\n// ── Schedule Calculator', start);
  const valid = vm.runInNewContext(goals.slice(start, end) + '\nisValidGoalAmounts', {});
  assert.equal(valid(10000, 0, 200), true);
  assert.equal(valid(10000, 1000, 0), true);
  assert.equal(valid(0, 0, 0), false);
  assert.equal(valid(-1, 0, 0), false);
  assert.equal(valid(10000, -1, 0), false);
  assert.equal(valid(10000, 0, -1), false);
  assert.equal(valid(NaN, 0, 0), false);
  assert.match(goals, /if \(!isValidGoalAmounts\(target, saved, monthly\)\)/);
  assert.match(goals, /if \(date && date < startDate\)/);
});


test('salary creation validates pension percentages, date order and bonus amounts', () => {
  const start = salary.indexOf('function isValidSalaryGross(');
  const end = salary.indexOf('\nfunction normalizeSalaryRecord', start);
  const helpers = vm.runInNewContext(salary.slice(start, end) + '\n({ isValidSalaryGross, isValidSalaryPercentages, isValidSalaryPeriod, hasValidSalaryBonuses })', {});
  assert.equal(helpers.isValidSalaryGross(50000), true);
  assert.equal(helpers.isValidSalaryGross(0), false);
  assert.equal(helpers.isValidSalaryGross(-50000), false);
  assert.equal(helpers.isValidSalaryGross(Infinity), false);
  assert.equal(helpers.isValidSalaryPercentages(5, 3), true);
  assert.equal(helpers.isValidSalaryPercentages(-1, 3), false);
  assert.equal(helpers.isValidSalaryPercentages(5, 101), false);
  assert.equal(helpers.isValidSalaryPeriod('2026-01-01', '2026-12-31', false), true);
  assert.equal(helpers.isValidSalaryPeriod('2026-12-31', '2026-01-01', false), false);
  assert.equal(helpers.isValidSalaryPeriod('2026-01-01', null, true), true);
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: 100 }, { amount: 0 }]), true);
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: -1 }]), false);
  assert.match(salary, /if \(!isValidSalaryGross\(gross\)\)/);
  assert.match(salary, /!isValidSalaryGross\(draft\.gross\)/);
  assert.match(salary, /if \(!isValidSalaryPercentages\(pensionPct, employerPension\)\)/);
  assert.match(salary, /if \(!isValidSalaryPeriod\(startDate, endDate, ongoing\)\)/);
  assert.match(salary, /if \(!hasValidSalaryBonuses\(bonusRows\)\)/);
});


test('freelance invoice entry rejects negative amounts/costs and dates before issue date', () => {
  const dateStart = salary.indexOf('function isValidSalaryDate(');
  const dateEnd = salary.indexOf('\nfunction normalizeSalaryRecord', dateStart);
  const start = salary.indexOf('function isValidInvoiceAmounts(');
  const end = salary.indexOf('\nfunction initInvoiceSystem', start);
  const helpers = vm.runInNewContext(salary.slice(dateStart, dateEnd) + '\n' + salary.slice(start, end) + '\n({ isValidInvoiceAmounts, isValidInvoiceDates })', {});
  assert.equal(helpers.isValidInvoiceAmounts(1000, 100), true);
  assert.equal(helpers.isValidInvoiceAmounts(0, 0), false);
  assert.equal(helpers.isValidInvoiceAmounts(-1, 0), false);
  assert.equal(helpers.isValidInvoiceAmounts(1000, -1), false);
  assert.equal(helpers.isValidInvoiceAmounts(1000, NaN), false);
  assert.equal(helpers.isValidInvoiceDates('2026-01-01', '2026-02-01', '2026-02-15'), true);
  assert.equal(helpers.isValidInvoiceDates('2026-01-01', '2025-12-31', ''), false);
  assert.equal(helpers.isValidInvoiceDates('2026-01-01', '', '2025-12-31'), false);
  assert.match(salary, /if \(!invoiceNum \|\| !isValidInvoiceAmounts\(amount, allowableCosts\)\)/);
  assert.match(salary, /if \(!isValidInvoiceDates\(issueDate, dueDate, paymentDate\)\)/);
});


test('generated recurring transaction IDs remain unique for legacy records without IDs', () => {
  const start = transactions.indexOf('function _generatedSourceKey(');
  const end = transactions.indexOf('\nfunction _addTx', start);
  const key = vm.runInNewContext(transactions.slice(start, end) + '\n_generatedSourceKey', {});
  assert.equal(key('bill-1', 0), 'bill-1');
  assert.equal(key(undefined, 0), 'legacy-0');
  assert.equal(key('', 1), 'legacy-1');
  assert.equal(key(null, 2), 'legacy-2');
  assert.notEqual(key(undefined, 0), key(undefined, 1));
  assert.match(transactions, /S\.bills\.forEach\(\(bill, sourceIndex\) =>/);
  assert.match(transactions, /S\.salaries\.forEach\(\(sal, sourceIndex\) =>/);
  assert.match(transactions, /S\.debts\.forEach\(\(debt, sourceIndex\) =>/);
  assert.match(transactions, /S\.properties\.forEach\(\(prop, sourceIndex\) =>/);
  assert.doesNotMatch(transactions, /Date\.now\(\)\}-\$\{p\.date\}/);
});


test('transaction generation window clamps month-end dates instead of overflowing into an extra month', () => {
  const start = transactions.indexOf('function _daysInMonth(');
  const end = transactions.indexOf('\nfunction _addGeneratedPayment', start);
  const helpers = transactions.slice(start, end);
  const windowStart = transactions.indexOf('function _transactionWindow(');
  const windowEnd = transactions.indexOf('\nfunction _addGeneratedPayment', windowStart);
  const windowSource = transactions.slice(windowStart, windowEnd);
  const result = vm.runInNewContext(helpers + '\n' + windowSource + '\n_transactionWindow', {});
  const jan31 = result(new Date(2027, 0, 31));
  assert.equal(jan31.from.getFullYear(), 2026);
  assert.equal(jan31.from.getMonth(), 0);
  assert.equal(jan31.from.getDate(), 31);
  assert.equal(jan31.to.getFullYear(), 2027);
  assert.equal(jan31.to.getMonth(), 1);
  assert.equal(jan31.to.getDate(), 28);
  const leapJan31 = result(new Date(2028, 0, 31));
  assert.equal(leapJan31.to.getMonth(), 1);
  assert.equal(leapJan31.to.getDate(), 29);
});


test('weekly and fortnightly recurring transactions never precede their explicit start date', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const source = transactions.slice(start, end);
  const generate = vm.runInNewContext(source + '\ngenerateRecurringPayments', {});
  const now = new Date(2027, 0, 1);
  for (const occurrence of ['weekly', 'fortnightly']) {
    const payments = generate({ paymentDayOfWeek: 5 }, occurrence, 50, '2027-01-15', now);
    assert.ok(payments.length > 0, occurrence + ' schedule should generate payments in the window');
    assert.equal(payments[0].date, '2027-01-15', occurrence + ' must not generate entries before its start date');
    assert.ok(payments.every(payment => payment.date >= '2027-01-15'));
  }
  const future = generate({}, 'weekly', 50, '2027-03-01', now);
  assert.equal(future.length, 0, 'a schedule starting after the window must not backfill earlier payments');
});


test('debt creation and editing reject negative monthly payments and invalid interest rates', () => {
  const start = debts.indexOf('function isValidDebtTerms(');
  const end = debts.indexOf('\nfunction _escapeDebtHtml', start);
  const valid = vm.runInNewContext(debts.slice(start, end) + '\nisValidDebtTerms', {});
  assert.equal(valid(250, 5, false), true);
  assert.equal(valid(0, 0, true), true);
  assert.equal(valid(-1, 5, false), false);
  assert.equal(valid(250, -0.1, false), false);
  assert.equal(valid(250, 15.1, true), false);
  assert.equal(valid(250, null, true), true);
  assert.equal(valid(NaN, 5, false), false);
  assert.match(debts, /if \(!isValidDebtTerms\(monthly, rate, type === 'Student'\)\)/);
  assert.match(debts, /if \(!isValidDebtTerms\(nextMonthly, nextRate, nextType === 'Student'\)\)/);
});


test('account interest rates must be finite and non-negative on add and edit', () => {
  const start = accounts.indexOf('function isValidAccountInterestRate(');
  const end = accounts.indexOf('\nfunction isValidAccountBalance', start);
  const valid = vm.runInNewContext(accounts.slice(start, end) + '\nisValidAccountInterestRate', {});
  assert.equal(valid(0), true);
  assert.equal(valid(4.5), true);
  assert.equal(valid(-0.01), false);
  assert.equal(valid(NaN), false);
  assert.equal(valid(Infinity), false);
  assert.match(accounts, /if \(!isValidAccountInterestRate\(interestRate\)\)/);
  assert.match(accounts, /interestRate,cardColor:/);
});


test('property financial inputs reject negative values, excessive deposits and invalid rental amounts', () => {
  const start = properties.indexOf('function isValidPropertyFinancials(');
  const end = properties.indexOf('\nfunction ', start + 10);
  const valid = vm.runInNewContext(properties.slice(start, end) + '\nisValidPropertyFinancials', {});
  const base = { purchasePrice: 300000, estValue: 320000, depositAmount: 30000, mortgageBalance: 250000, mortgageRate: 4.5, mortgageMonthly: 1200, serviceCharge: 1000, groundRent: 250, rentalMonthly: 0, leaseYears: 90, agentFeesPct: 10, agentFeesType: 'percent', isRented: false };
  assert.equal(valid(base), true);
  assert.equal(valid({ ...base, mortgageBalance: -1 }), false);
  assert.equal(valid({ ...base, mortgageRate: -0.1 }), false);
  assert.equal(valid({ ...base, depositAmount: 300001 }), false);
  assert.equal(valid({ ...base, serviceCharge: -1 }), false);
  assert.equal(valid({ ...base, isRented: true, rentalMonthly: 0 }), false);
  assert.equal(valid({ ...base, isRented: true, rentalMonthly: 1000 }), true);
  assert.equal(valid({ ...base, agentFeesPct: 101 }), false);
  assert.match(properties, /if \(!isValidPropertyFinancials\(financials\)\)/);
  const editStart = properties.indexOf('function saveEditProperty(globalIdx)');
  const editEnd = properties.indexOf('\nfunction ', editStart + 10);
  const edit = properties.slice(editStart, editEnd);
  assert.ok(edit.indexOf('isValidPropertyFinancials(financials)') < edit.indexOf('p.nickname ='));
});


test('ISA account contributions enforce shared adult, Lifetime ISA and Junior ISA limits', () => {
  const start = accounts.indexOf('function exceedsIsaContributionLimits(');
  const end = accounts.indexOf('\nfunction exceedsHelpToBuyContributionLimits', start);
  const helper = vm.runInNewContext(accounts.slice(start, end) + '\nexceedsIsaContributionLimits', {
    isIsaType: type => ['stocks-isa', 'cash-isa', 'innovative-isa', 'lifetime-isa', 'junior-isa', 'help-to-buy-isa'].includes(type),
    currentAccountTaxYear: () => '2026-2027'
  });
  const existing = [
    { type: 'stocks-isa', person: 0, contrib: 15000, contribTaxYear: '2026-2027' },
    { type: 'cash-isa', person: 0, contrib: 3000, contribTaxYear: '2026-2027' },
    { type: 'junior-isa', person: 1, contrib: 8000, contribTaxYear: '2026-2027' },
    { type: 'lifetime-isa', person: 2, contrib: 3500, contribTaxYear: '2026-2027' },
    { type: 'stocks-isa', person: 0, contrib: 20000, contribTaxYear: '2025-2026' }
  ];
  assert.equal(helper(existing, { person: 0, type: 'innovative-isa', contrib: 2001 }), true);
  assert.equal(helper(existing, { person: 0, type: 'cash-isa', contrib: 1000 }), false);
  assert.equal(helper(existing, { person: 2, type: 'lifetime-isa', contrib: 501 }), true);
  assert.equal(helper(existing, { person: 2, type: 'lifetime-isa', contrib: 500 }), false);
  assert.equal(helper(existing, { person: 1, type: 'junior-isa', contrib: 1001 }), true);
  assert.equal(helper(existing, { person: 1, type: 'junior-isa', contrib: 1000 }), false);
  assert.equal(helper(existing, { person: 0, type: 'stocks-isa', contrib: 5000, excludeIndex: 0 }), false);
  assert.equal(helper(existing, { person: 0, type: 'help-to-buy-isa', contrib: 99999 }), false);
  assert.match(accounts, /exceedsIsaContributionLimits\(S\.accounts, \{ person: owner, type, contrib \}\)/);
  assert.match(accounts, /exceedsIsaContributionLimits\(S\.accounts, \{ excludeIndex: i, person, type, contrib \}\)/);
});


test('goal account links remain attached after account reorder, delete and undo', () => {
  const start = accounts.indexOf('function snapshotGoalAccountReferences(');
  const end = accounts.indexOf('\nfunction isValidAccountInterestRate', start);
  const source = accounts.slice(start, end);
  const context = { S: { goals: [{ linkedAccountId: 2, fundingAllocations: [{ accountId: 0, amount: 10 }, { accountId: 2, amount: 20 }] }] } };
  vm.runInNewContext(source + '\n({ snapshotGoalAccountReferences, restoreGoalAccountReferences, remapGoalAccountReferences })', context);
  const snapshot = context.snapshotGoalAccountReferences();
  context.remapGoalAccountReferences('move', 0, 2);
  assert.equal(context.S.goals[0].linkedAccountId, 1);
  assert.deepEqual(Array.from(context.S.goals[0].fundingAllocations, x => x.accountId), [2, 1]);
  context.remapGoalAccountReferences('delete', 1);
  assert.equal(context.S.goals[0].linkedAccountId, 1);
  assert.deepEqual(Array.from(context.S.goals[0].fundingAllocations, x => x.accountId), [1]);
  context.restoreGoalAccountReferences(snapshot);
  assert.equal(context.S.goals[0].linkedAccountId, 2);
  assert.deepEqual(Array.from(context.S.goals[0].fundingAllocations, x => x.accountId), [0, 2]);
  assert.match(accounts, /remapGoalAccountReferences\('move', draggedAccountIndex, insertionIndex\)/);
  assert.match(accounts, /remapGoalAccountReferences\('delete', i\)/);
  assert.match(accounts, /restoreGoalAccountReferences\(goalLinkSnapshot\)/);
});


test('weekly and monthly salary payments never predate the salary start date', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const source = transactions.slice(start, end);
  const generate = vm.runInNewContext(source + '\ngenerateSalaryPayments', {});
  const now = new Date(2027, 0, 1);
  for (const payDay of ['weekly', 'bi_weekly', 'four_weekly']) {
    const payments = generate({ startDate: '2027-01-15', ongoing: true, payDay }, 4000, now);
    assert.ok(payments.length > 0, payDay + ' salary should generate payments in the window');
    assert.equal(payments[0].date, '2027-01-15', payDay + ' salary must not generate entries before its start date');
    assert.ok(payments.every(payment => payment.date >= '2027-01-15'));
  }
  const monthly = generate({ startDate: '2027-01-15', ongoing: true, payDay: 'first_day' }, 4000, now);
  assert.equal(monthly[0].date, '2027-02-01');
  assert.ok(monthly.every(payment => payment.date >= '2027-02-01'));
});


test('custom salary pay days generate on the configured day of each month', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const source = transactions.slice(start, end);
  const generate = vm.runInNewContext(source + '\ngenerateSalaryPayments', {});
  const now = new Date(2027, 0, 1);
  const payments = generate({ startDate: '2026-12-01', ongoing: true, payDay: 'custom', payDayCustom: 15 }, 4000, now);
  assert.ok(payments.length > 0);
  assert.equal(payments[0].date, '2026-12-15');
  assert.ok(payments.every(payment => Number(payment.date.slice(8, 10)) === 15));
  const endOfMonth = generate({ startDate: '2026-12-01', ongoing: true, payDay: 'custom', payDayCustom: 31 }, 4000, now);
  assert.equal(endOfMonth[0].date, '2026-12-31');
  assert.equal(endOfMonth[1].date, '2027-01-31');
  const invalid = generate({ startDate: '2026-12-01', ongoing: true, payDay: 'custom', payDayCustom: 32 }, 4000, now);
  assert.ok(invalid.every(payment => Number(payment.date.slice(8, 10)) === 1));
});


test('ISA tax-year boundaries and rollover preserve contribution history without double counting', () => {
  const start = accounts.indexOf('function currentAccountTaxYear(');
  const end = accounts.indexOf('\nfunction openEditAccount', start);
  const source = accounts.slice(start, end);
  const helpers = vm.runInNewContext(source + '\n({ currentAccountTaxYear, ensureAccountTaxYear })', {});
  assert.equal(helpers.currentAccountTaxYear(new Date(2027, 3, 5)), '2026-2027');
  assert.equal(helpers.currentAccountTaxYear(new Date(2027, 3, 6)), '2027-2028');
  const isa = { type: 'stocks-isa', contrib: 12500, contribTaxYear: '2026-2027', contributionHistory: { '2025-2026': 9000 } };
  assert.equal(helpers.ensureAccountTaxYear(isa, new Date(2027, 3, 6)), true);
  assert.equal(isa.contrib, 0);
  assert.equal(isa.contribTaxYear, '2027-2028');
  assert.equal(isa.contributionHistory['2026-2027'], 12500);
  assert.equal(isa.contributionHistory['2025-2026'], 9000);
  assert.equal(helpers.ensureAccountTaxYear(isa, new Date(2027, 3, 7)), false);
  assert.equal(isa.contributionHistory['2026-2027'], 12500);
  const htb = { type: 'help-to-buy-isa', contrib: 1800, contribTaxYear: '2026-2027', lifetimeContrib: 6000 };
  assert.equal(helpers.ensureAccountTaxYear(htb, new Date(2027, 3, 6)), true);
  assert.equal(htb.contrib, 0);
  assert.equal(htb.lifetimeContrib, 7800);
  assert.equal(htb.contributionHistory['2026-2027'], 1800);
  assert.equal(helpers.ensureAccountTaxYear(htb, new Date(2027, 3, 7)), false);
  assert.equal(htb.lifetimeContrib, 7800);
});


test('monthly debt history clamps month-end dates without skipping months or drifting', () => {
  const start = debts.indexOf('function getDebtHistory(');
  const end = debts.indexOf('\nfunction renderDebts()', start);
  const source = debts.slice(start, end);
  const getHistory = vm.runInNewContext(source + '\ngetDebtHistory', {});
  const history = getHistory({ start: '2027-01-31', end: '2027-04-30', monthly: 250, paymentType: 'direct-debit', contributions: [] }, new Date(2027, 3, 30, 12));
  assert.deepEqual(Array.from(history, item => item.date).reverse(), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  const withManual = getHistory({ start: '2027-01-31', end: '2027-04-30', monthly: 250, paymentType: 'direct-debit', contributions: [{ date: '2027-02-10', amount: 300, type: 'regular' }] }, new Date(2027, 3, 30, 12));
  assert.equal(withManual.filter(item => item.date.slice(0, 7) === '2027-02').length, 1);
  assert.equal(withManual.find(item => item.date.slice(0, 7) === '2027-02').isManual, true);
});


test('property edit exits safely when its saved property index is stale', () => {
  const start = properties.indexOf('function saveEditProperty(globalIdx)');
  const end = properties.indexOf('\nfunction syncPropertyLedgers', start);
  const source = properties.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(source, /const p = S\.properties\[globalIdx\];\s*if \(!p\) return;\s*const previousMortgage/);
});


test('rental deposits must be non-negative on both add and edit', () => {
  const start = properties.indexOf('function isValidRentalDeposit(');
  const end = properties.indexOf('\nfunction isValidPropertyFinancials', start);
  const valid = vm.runInNewContext(properties.slice(start, end) + '\nisValidRentalDeposit', {});
  assert.equal(valid(0), true);
  assert.equal(valid(1250), true);
  assert.equal(valid(-0.01), false);
  assert.equal(valid(Infinity), false);
  const addStart = properties.indexOf('function addRentedProperty()');
  const addEnd = properties.indexOf('\nfunction deleteRentedProperty', addStart);
  const addSource = properties.slice(addStart, addEnd);
  const editStart = properties.indexOf('function saveRentedPropertyEdit(idx)');
  const editEnd = properties.indexOf('\n// ─── Inline edit form', editStart);
  const editSource = properties.slice(editStart, editEnd);
  assert.match(addSource, /if \(!isValidRentalDeposit\(deposit\)\)/);
  assert.match(editSource, /if \(!isValidRentalDeposit\(deposit\)\)/);
  assert.ok(addSource.indexOf('isValidRentalDeposit(deposit)') < addSource.indexOf('S.rentedProperties.push'));
  assert.ok(editSource.indexOf('isValidRentalDeposit(deposit)') < editSource.indexOf('rental.monthlyRent = amount'));
});


test('debt dates require valid start dates for recurring and student debts', () => {
  const start = debts.indexOf('function isValidDebtPeriod(');
  const end = debts.indexOf('\nfunction isValidDebtTerms', start);
  const valid = vm.runInNewContext(debts.slice(start, end) + '\nisValidDebtPeriod', {});
  assert.equal(valid('2027-01-31', '2027-02-28', 250, false), true);
  assert.equal(valid('2027-01-31', '2027-01-30', 250, false), false);
  assert.equal(valid('2027-02-30', '', 250, false), false);
  assert.equal(valid('', '', 250, false), false);
  assert.equal(valid('', '', 0, true), false);
  assert.equal(valid('', '', 0, false), true);
  assert.equal(valid('2027-01-01', 'invalid', 0, false), false);
  assert.match(debts, /isValidDebtPeriod\(start, end, monthly, type === 'Student'\)/);
  assert.match(debts, /isValidDebtPeriod\(nextStart, nextEnd, nextMonthly, nextType === 'Student'\)/);
});


test('property rent and mortgage transactions require valid recorded start dates', () => {
  const start = transactions.indexOf('function _hasValidTransactionStartDate(');
  const end = transactions.indexOf('\nfunction _formatLocalDate', start);
  const valid = vm.runInNewContext(transactions.slice(start, end) + '\n_hasValidTransactionStartDate', { _parseLocalDate: value => { const [y,m,d] = value.split('-').map(Number); return new Date(y,m-1,d); }, _formatLocalDate: date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-') });
  assert.equal(valid('2027-01-31'), true);
  assert.equal(valid(''), false);
  assert.equal(valid('not-a-date'), false);
  assert.equal(valid('2027-02-30'), false);
  assert.match(transactions, /prop\.isRented && prop\.rentalMonthly > 0 && _hasValidTransactionStartDate\(prop\.tenancyStart\)/);
  assert.match(transactions, /prop\.mortgageMonthly > 0 && prop\.mortgageType !== 'none' && _hasValidTransactionStartDate\(prop\.purchaseDate\)/);
  assert.match(transactions, /_hasValidTransactionStartDate\(prop\.tenancyStart\)\s*\?\s*generateMonthlyPayments/);
});


test('generated transaction source keys disambiguate duplicate saved record IDs', () => {
  const start = transactions.indexOf('function _generatedSourceKey(');
  const end = transactions.indexOf('\nfunction _addTx', start);
  const key = vm.runInNewContext(transactions.slice(start, end) + '\n_generatedSourceKey', {});
  const duplicateBills = [{ id: 'bill-1' }, { id: 'bill-1' }];
  assert.equal(key('bill-1', 0, duplicateBills), 'bill-1-duplicate-0');
  assert.equal(key('bill-1', 1, duplicateBills), 'bill-1-duplicate-1');
  assert.equal(key('bill-unique', 2, duplicateBills), 'bill-unique');
  assert.equal(key(undefined, 0, duplicateBills), 'legacy-0');
  assert.notEqual(key('bill-1', 0, duplicateBills), key('bill-1', 1, duplicateBills));
  assert.match(transactions, /_generatedSourceKey\(bill\.id, sourceIndex, S\.bills\)/);
  assert.match(transactions, /_generatedSourceKey\(sal\.id, sourceIndex, S\.salaries\)/);
  assert.match(transactions, /_generatedSourceKey\(debt\.id, sourceIndex, S\.debts\)/);
});


test('recurring bills never generate payments before their explicit or created-date anchor', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const source = transactions.slice(start, end);
  const generate = vm.runInNewContext(source + '\ngenerateRecurringPayments', {});
  const now = new Date(2028, 0, 1);
  const monthly = generate({ createdDate: '2027-01-20', paymentDay: 1 }, 'monthly', 100, null, now);
  assert.equal(monthly[0].date, '2027-02-01');
  assert.ok(monthly.every(payment => payment.date >= '2027-01-20'));
  const quarterly = generate({ createdDate: '2027-01-20', paymentDay: 1 }, 'quarterly', 100, null, now);
  assert.equal(quarterly[0].date, '2027-04-01');
  const annual = generate({ createdDate: '2027-01-20', paymentMonth: 0, paymentDay: 1 }, 'annually', 100, null, now);
  assert.deepEqual(Array.from(annual, payment => payment.date), ['2028-01-01']);
  const weekly = generate({ createdDate: '2027-01-20', paymentDayOfWeek: 0 }, 'weekly', 100, null, now);
  assert.equal(weekly[0].date, '2027-01-24');
  const fortnightly = generate({ createdDate: '2027-01-20' }, 'fortnightly', 100, null, now);
  assert.equal(fortnightly[0].date, '2027-01-20');
  const explicit = generate({ createdDate: '2027-01-01' }, 'fortnightly', 100, '2027-01-22', now);
  assert.equal(explicit[0].date, '2027-01-22');
});


test('bill first-payment overrides must be positive and finite on both add and edit', () => {
  const start = bills.indexOf('function isValidBillFirstPaymentAmount(');
  const end = bills.indexOf('\nfunction addBill', start);
  const validate = vm.runInNewContext(bills.slice(start, end) + '\nisValidBillFirstPaymentAmount', {});
  assert.equal(validate(25), true);
  assert.equal(validate(0), false);
  assert.equal(validate(-25), false);
  assert.equal(validate(Infinity), false);
  assert.equal(validate(NaN), false);
  assert.match(bills, /hasDiffFirst && !isValidBillFirstPaymentAmount\(firstPaymentAmount\)/);
  assert.match(bills, /hasDiff && !isValidBillFirstPaymentAmount\(firstPayment\)/);
});


test('recurring bill first-payment overrides affect only the first scheduled payment', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const generate = vm.runInNewContext(transactions.slice(start, end) + '\ngenerateRecurringPayments', {});
  const now = new Date(2028, 0, 1);
  const monthly = generate({ createdDate: '2027-01-20', paymentDay: 1, firstPaymentAmount: 25 }, 'monthly', 100, null, now);
  assert.deepEqual(Array.from(monthly.slice(0, 2), p => [p.date, p.amount]), [['2027-02-01', 25], ['2027-03-01', 100]]);
  const quarterly = generate({ createdDate: '2027-01-20', paymentDay: 1, firstPaymentAmount: 30 }, 'quarterly', 100, null, now);
  assert.deepEqual(Array.from(quarterly.slice(0, 2), p => [p.date, p.amount]), [['2027-04-01', 30], ['2027-07-01', 100]]);
  const annual = generate({ createdDate: '2027-01-20', paymentMonth: 0, paymentDay: 1, firstPaymentAmount: 40 }, 'annually', 100, null, now);
  assert.deepEqual(Array.from(annual, p => [p.date, p.amount]), [['2028-01-01', 40]]);
  const weekly = generate({ createdDate: '2027-01-20', paymentDayOfWeek: 0, firstPaymentAmount: 10 }, 'weekly', 100, null, now);
  assert.deepEqual(Array.from(weekly.slice(0, 2), p => [p.date, p.amount]), [['2027-01-24', 10], ['2027-01-31', 100]]);
  const fortnightly = generate({ createdDate: '2027-01-20', firstPaymentAmount: 15 }, 'fortnightly', 100, null, now);
  assert.deepEqual(Array.from(fortnightly.slice(0, 2), p => [p.date, p.amount]), [['2027-01-20', 15], ['2027-02-03', 100]]);
  const olderAnchor = generate({ createdDate: '2026-11-20', paymentDay: 1, firstPaymentAmount: 5 }, 'monthly', 100, null, now);
  assert.equal(olderAnchor[0].date, '2027-01-01');
  assert.equal(olderAnchor[0].amount, 100, 'an already elapsed first payment must not override the reporting-window payment');
});


test('bill amounts and cost-history changes reject zero, negative and non-finite values', () => {
  const start = bills.indexOf('function isValidBillAmount(');
  const end = bills.indexOf('\nfunction _escapeBillHtml', start);
  const valid = vm.runInNewContext(bills.slice(start, end) + '\nisValidBillAmount', {});
  assert.equal(valid(1), true);
  assert.equal(valid(0.01), true);
  assert.equal(valid(0), false);
  assert.equal(valid(-1), false);
  assert.equal(valid(Infinity), false);
  assert.equal(valid(NaN), false);
  const addStart = bills.indexOf('function addBill()');
  const addEnd = bills.indexOf('\nfunction ', addStart + 10);
  assert.match(bills.slice(addStart, addEnd), /!isValidBillAmount\(amount\)/);
  const editStart = bills.indexOf('function saveEditBillV2()');
  const editEnd = bills.indexOf('\nfunction _logCostChange', editStart);
  assert.match(bills.slice(editStart, editEnd), /!isValidBillAmount\(amount\)/);
  const costStart = bills.indexOf('function _logCostChange()');
  const costEnd = bills.indexOf('\nfunction ', costStart + 10);
  assert.match(bills.slice(costStart, costEnd), /!isValidBillAmount\(newAmt\)/);
});





test('new property financial validation reads mortgage fields before constructing the property', () => {
  const addStart = properties.indexOf('function addProperty()');
  const addEnd = properties.indexOf('\nfunction ', addStart + 10);
  const addSource = properties.slice(addStart, addEnd);
  const financialsStart = addSource.indexOf('const financials = {');
  const financialsEnd = addSource.indexOf('\n  };', financialsStart) + 5;
  const financials = addSource.slice(financialsStart, financialsEnd);
  assert.match(financials, /mortgageBalance: mortgageType === 'none' \? 0 : gM\('propMortgageBalance'\)/);
  assert.match(financials, /mortgageRate: mortgageType === 'none' \? 0 : gF\('propMortgageRate'\)/);
  assert.match(financials, /mortgageMonthly: mortgageType === 'none' \? 0 : gM\('propMortgageMonthly'\)/);
  assert.doesNotMatch(financials, /financials\.mortgage/);
  assert.match(addSource, /mortgageBalance: financials\.mortgageBalance/);
  assert.match(addSource, /rate: financials\.mortgageRate/);
  assert.match(addSource, /monthly: financials\.mortgageMonthly/);
});


test('property mortgage transactions continue after the deal/fix end date', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const generate = vm.runInNewContext(transactions.slice(start, end) + '\ngenerateMonthlyPayments', {});
  const payments = generate('Mortgage', 1200, '2026-01-15', null, new Date(2027, 0, 1));
  assert.ok(payments.some(payment => payment.date > '2026-06-15'), 'mortgage repayments continue after the fixed deal end date');
  assert.match(transactions, /generateMonthlyPayments\(`Mortgage: \$\{prop\.nickname \|\| prop\.address\}`, prop\.mortgageMonthly, prop\.purchaseDate\)/);
  assert.doesNotMatch(transactions, /prop\.mortgageMonthly, prop\.purchaseDate, prop\.mortgageEndDate/);
});


test('generated recurring, monthly and salary transactions reject invalid amounts in stored records', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const source = transactions.slice(start, end);
  const generators = vm.runInNewContext(source + '\n({ generateRecurringPayments, generateMonthlyPayments, generateSalaryPayments })', {});
  const now = new Date(2027, 0, 1);
  for (const amount of [0, -1, NaN, Infinity, 'not-a-number']) {
    assert.deepEqual(Array.from(generators.generateRecurringPayments({ createdDate: '2026-01-01' }, 'monthly', amount, null, now)), []);
    assert.deepEqual(Array.from(generators.generateMonthlyPayments('Rent', amount, '2026-01-01', null, now)), []);
    assert.deepEqual(Array.from(generators.generateSalaryPayments({ startDate: '2026-01-01', ongoing: true, payDay: 'first_day' }, amount, now)), []);
  }
  assert.match(transactions, /if \(!_isValidGeneratedAmount\(amount\)\) return payments/);
  assert.match(transactions, /if \(!_isValidGeneratedAmount\(monthlyAmount\)\) return payments/);
});


test('dated salary bonuses generate separate net-pay transactions without monthly double counting', () => {
  const start = transactions.indexOf('function _parseLocalDate(');
  const end = transactions.indexOf('\n// ── Type filter', start);
  const source = transactions.slice(start, end);
  const generate = vm.runInNewContext(source + '\ngenerateSalaryBonusPayments', {});
  const now = new Date(2027, 0, 1);
  const salaryRecord = { bonuses: [
    { amount: 1000, date: '2027-01-15', label: 'Quarterly bonus' },
    { amount: 2000, date: '2027-01-20', label: 'Annual bonus' },
    { amount: 500, date: '', label: 'Undated bonus' }
  ] };
  const bonuses = generate(salaryRecord, 900, now);
  assert.deepEqual(Array.from(bonuses, bonus => [bonus.date, bonus.amount, bonus.label]), [
    ['2027-01-15', 300, 'Quarterly bonus'],
    ['2027-01-20', 600, 'Annual bonus']
  ]);
  const outsideWindow = generate({ bonuses: [
    { amount: 1000, date: '2025-01-15' },
    { amount: 1000, date: '2027-01-15' }
  ] }, 400, now);
  assert.deepEqual(Array.from(outsideWindow, bonus => [bonus.date, bonus.amount]), [['2027-01-15', 200]]);
  assert.match(transactions, /const undatedBonusGross = Math\.max\(0, bonusTotal - datedBonusGross\)/);
  assert.match(transactions, /generateSalaryPayments\(sal, baseCalc\.takeHomeMonthly\)/);
  assert.match(transactions, /generateSalaryBonusPayments\(sal, fullCalc\.takeHome - baseCalc\.takeHome\)/);
  assert.match(transactions, /desc: `Bonus: \$\{sal\.employer \|\| 'Employer'\}`/);
});


test('custom salary pay days reject decimals and partially numeric strings', () => {
  const start = salary.indexOf('function readSalaryPayDayCustom(');
  const end = salary.indexOf('\nfunction initSalaryAddForm', start);
  const values = { salPayDayCustom: '1.5', esPayDayCustom: '2abc' };
  const read = vm.runInNewContext(salary.slice(start, end) + '\nreadSalaryPayDayCustom', {
    values,
    document: { getElementById: id => ({ value: values[id] }) }
  });
  assert.equal(read('add'), null);
  assert.equal(read('edit'), null);
  values.salPayDayCustom = '15';
  values.esPayDayCustom = '31';
  assert.equal(read('add'), 15);
  assert.equal(read('edit'), 31);
  assert.match(salary, /Number\.isInteger\(n\) && n >= 1 && n <= 31/);
});


test('salary editor indexes stay aligned when a different salary record is deleted or restored', () => {
  const start = salary.indexOf('function remapSalaryEditorIndices(');
  const end = salary.indexOf('\nfunction deleteSalary', start);
  const context = {
    editingSalaryIdx: 4,
    newSalaryEditorIdx: 6,
    selectedPerks: ['health'],
    document: { getElementById: () => ({ classList: { add: value => { context.modalHidden = value === 'hidden'; } } }) }
  };
  const remap = vm.runInNewContext(salary.slice(start, end) + '\nremapSalaryEditorIndices', context);
  remap('delete', 2);
  assert.equal(context.editingSalaryIdx, 3);
  assert.equal(context.newSalaryEditorIdx, 5);
  remap('restore', 2);
  assert.equal(context.editingSalaryIdx, 4);
  assert.equal(context.newSalaryEditorIdx, 6);
  remap('delete', 4);
  assert.equal(context.editingSalaryIdx, null);
  assert.equal(context.newSalaryEditorIdx, 5);
  assert.equal(context.modalHidden, true);
  assert.deepEqual(Array.from(context.selectedPerks), []);
  assert.match(salary, /remapSalaryEditorIndices\('delete', i\)/);
  assert.match(salary, /remapSalaryEditorIndices\('restore', index\)/);
});


test('deleting a property never retargets linked bills and undo restores their exact links', () => {
  const start = properties.indexOf('function snapshotBillPropertyReferences(');
  const end = properties.indexOf('\nfunction deleteRentedProperty', start);
  const source = properties.slice(start, end);
  const owned = { propertyIdx: 1, propertyLinkType: 'owned' };
  const later = { propertyIdx: 2, propertyLinkType: 'owned' };
  const rented = { propertyIdx: 2, propertyLinkType: 'rented' };
  const context = { S: { bills: [owned, later, rented] } };
  const helpers = vm.runInNewContext(source + '\n({ snapshotBillPropertyReferences, remapBillPropertyReferences })', context);
  const snapshot = helpers.snapshotBillPropertyReferences('owned');
  helpers.remapBillPropertyReferences('owned', 'delete', 1);
  assert.equal(owned.propertyIdx, null);
  assert.equal(owned.propertyLinkType, null);
  assert.equal(later.propertyIdx, 1);
  assert.equal(rented.propertyIdx, 2);
  helpers.remapBillPropertyReferences('owned', 'restore', 1, snapshot);
  assert.equal(owned.propertyIdx, 1);
  assert.equal(owned.propertyLinkType, 'owned');
  assert.equal(later.propertyIdx, 2);
  helpers.remapBillPropertyReferences('rented', 'delete', 1);
  assert.equal(rented.propertyIdx, 1);
  assert.match(properties, /remapBillPropertyReferences\('owned', 'delete', i\)/);
  assert.match(properties, /remapBillPropertyReferences\('owned', 'restore', index, billLinkSnapshot\)/);
  assert.match(properties, /remapBillPropertyReferences\('rented', 'delete', i\)/);
});


test('removing a person cleans and shifts invoices, rented properties, bills and property links', () => {
  const start = state.indexOf('function removePersonLinkedData(');
  const end = state.indexOf('\n/**', start);
  const context = {
    S: {
      salaries: [{ person: 0 }, { person: 1 }, { person: 2 }],
      invoices: [{ person: 0, id: 'a' }, { person: 1, id: 'b' }, { person: 2, id: 'c' }],
      debts: [{ person: 0 }, { person: 1 }, { person: 2 }, { shared: true, sharedPeople: [0, 1, 2] }],
      properties: [{ person: 0 }, { person: 1 }, { person: 2 }],
      rentedProperties: [{ person: 0 }, { person: 1 }, { person: 2 }],
      bills: [
        { person: 2, propertyIdx: 2, propertyLinkType: 'owned' },
        { person: 1, propertyIdx: 1, propertyLinkType: 'owned' },
        { person: 2, propertyIdx: 2, propertyLinkType: 'rented' },
        { person: 1, propertyIdx: 1, propertyLinkType: 'rented' },
        { splitCount: 3, splitParticipants: ['A', 'B', 'C'], splitAmounts: [10, 20, 30] }
      ]
    }
  };
  const remove = vm.runInNewContext(state.slice(start, end) + '\nremovePersonLinkedData', context);
  remove(1, 'B');
  assert.deepEqual(Array.from(context.S.invoices, x => [x.id, x.person]), [['a', 0], ['c', 1]]);
  assert.deepEqual(Array.from(context.S.rentedProperties, x => x.person), [0, 1]);
  assert.deepEqual(Array.from(context.S.properties, x => x.person), [0, 1]);
  assert.deepEqual(Array.from(context.S.salaries, x => x.person), [0, 1]);
  assert.deepEqual(Array.from(context.S.debts, x => x.person ?? x.sharedPeople), [0, 1, [0, 1]]);
  assert.equal(context.S.bills[0].person, 1);
  assert.equal(context.S.bills[0].propertyIdx, 1);
  assert.equal(context.S.bills[1].person, 0);
  assert.equal(context.S.bills[1].propertyIdx, null);
  assert.equal(context.S.bills[2].propertyIdx, 1);
  assert.equal(context.S.bills[3].propertyIdx, null);
  assert.deepEqual(Array.from(context.S.bills[4].splitParticipants), ['A', 'C']);
  assert.deepEqual(Array.from(context.S.bills[4].splitAmounts), [10, 30]);
  assert.equal(context.S.bills[4].splitCount, 2);
  assert.match(settings, /removePersonLinkedData\(i, removedName\)/);
});


test('removing a person reindexes retained account owners and reassigns the removed owner', () => {
  const start = state.indexOf('function removePersonLinkedData(');
  const end = state.indexOf('\n/**', start);
  const context = { S: { accounts: [{ person: 0 }, { person: 1 }, { person: 2 }] } };
  const remove = vm.runInNewContext(state.slice(start, end) + '\nremovePersonLinkedData', context);
  remove(1, 'Person 2');
  assert.deepEqual(Array.from(context.S.accounts, account => account.person), [0, 0, 1]);
});


test('deleting an account clears investment holding links and undo restores them', () => {
  const start = accounts.indexOf('function snapshotHoldingAccountReferences(');
  const end = accounts.indexOf('\nfunction snapshotGoalAccountReferences', start);
  const context = {
    S: { holdings: [
      { id: 'h1', linkedAccountIds: ['acc-1', 'acc-2'] },
      { id: 'h2', linkedAccountIds: ['acc-2'] },
      { id: 'h3', linkedAccountIds: [] }
    ] }
  };
  const helpers = vm.runInNewContext(accounts.slice(start, end) + '\n({ snapshotHoldingAccountReferences, removeHoldingAccountReferences, restoreHoldingAccountReferences })', context);
  const snapshot = helpers.snapshotHoldingAccountReferences('acc-2');
  helpers.removeHoldingAccountReferences('acc-2');
  assert.deepEqual(Array.from(context.S.holdings, holding => Array.from(holding.linkedAccountIds)), [['acc-1'], [], []]);
  helpers.restoreHoldingAccountReferences(snapshot);
  assert.deepEqual(Array.from(context.S.holdings, holding => Array.from(holding.linkedAccountIds)), [['acc-1', 'acc-2'], ['acc-2'], []]);
  assert.match(accounts, /removeHoldingAccountReferences\(account\.id\)/);
  assert.match(accounts, /restoreHoldingAccountReferences\(holdingLinkSnapshot\)/);
});


test('property deletion reindexes and restores bills waiting in the bill undo buffer', () => {
  const start = properties.indexOf('function snapshotBillPropertyReferences(');
  const end = properties.indexOf('\nfunction deleteRentedProperty', start);
  const context = {
    S: { bills: [{ propertyIdx: 2, propertyLinkType: 'owned' }] },
    window: { _lastDeletedBill: { item: { propertyIdx: 2, propertyLinkType: 'owned' } } }
  };
  const pending = context.window._lastDeletedBill.item;
  const helpers = vm.runInNewContext(properties.slice(start, end) + '\n({ snapshotBillPropertyReferences, remapBillPropertyReferences })', context);
  const snapshot = helpers.snapshotBillPropertyReferences('owned');
  helpers.remapBillPropertyReferences('owned', 'delete', 1);
  assert.equal(pending.propertyIdx, 1);
  helpers.remapBillPropertyReferences('owned', 'restore', 1, snapshot);
  assert.equal(pending.propertyIdx, 2);
  helpers.remapBillPropertyReferences('owned', 'delete', 2);
  assert.equal(pending.propertyIdx, null);
});


test('investment transaction notes use readable linked account names instead of account IDs', () => {
  const start = investments.indexOf('function getLinkedAccountNames(');
  const end = investments.indexOf('\nfunction quickAddHoldingFromModal', start);
  const context = { S: { accounts: [{ id: 'acc-1', name: 'Main current account' }, { id: 'acc-2', name: 'Savings pot' }] } };
  const names = vm.runInNewContext(investments.slice(start, end) + '\ngetLinkedAccountNames', context);
  assert.deepEqual(Array.from(names(['acc-2', 'missing', 'acc-1'])), ['Savings pot', 'Main current account']);
  assert.match(investments, /Existing holding linked to: /);
});


test('dividend history safely renders stored text and matches holding IDs consistently', () => {
  const start = investments.indexOf('function renderDividends()');
  const end = investments.indexOf('\nfunction ', start + 10);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /findDividendHolding\(d\.holdingId\)/);
  assert.match(renderer, /escHtml\(name\)/);
  assert.match(renderer, /escHtml\(d\.notes \|\| '—'\)/);
  assert.match(renderer, /escHtml\(fmtDate\(d\.date\)\)/);
  assert.match(renderer, /const sortedDividends = divs\.map\(\(dividend, sourceIndex\) => \(\{ dividend, sourceIndex \}\)\)\.sort/);
  assert.doesNotMatch(renderer, /divs\.sort\(/);
  assert.match(renderer, /deleteDividend\(\$\{sourceIndex\}\)/);
  assert.doesNotMatch(renderer, /deleteDividend\(\$\{safeId\}\)/);
});


test('price alerts validate ticker symbols and safely render stored alert values', () => {
  const addStart = investments.indexOf('function addPriceAlert()');
  const addEnd = investments.indexOf('\nfunction removeAlert', addStart);
  const add = investments.slice(addStart, addEnd);
  const renderStart = investments.indexOf('function renderAlertsList()');
  const renderEnd = investments.indexOf('\n// ─── Dividend tracker', renderStart);
  const render = investments.slice(renderStart, renderEnd);
  assert.match(add, /\^\[A-Z0-9\.\^=_-\]\{1,24\}\$/);
  assert.match(add, /\['above', 'below'\]\.includes\(dir\)/);
  assert.match(add, /Number\.isFinite\(price\)/);
  assert.match(render, /escHtml\(sym\)/);
  assert.match(render, /const dir = alert\?\.dir === 'above' \? 'above' : 'below'/);
  assert.match(render, /Number\.isFinite\(target\)/);
  assert.doesNotMatch(render, /\$\{alert\.sym\}/);
  assert.doesNotMatch(render, /\$\{alert\.dir\}/);
});


test('investment views escape legacy holding labels and safely encode identifiers', () => {
  const stockStart = investments.indexOf('function renderStocksHoldings()');
  const stockEnd = investments.indexOf('\nfunction renderCryptoHoldings', stockStart);
  const stocks = investments.slice(stockStart, stockEnd);
  assert.match(stocks, /escHtml\(h\.name\)/);
  assert.match(stocks, /tickerBadge\(escHtml\(h\.ticker\)\)/);
  assert.doesNotMatch(stocks, /(?:addSharesToHolding|logDividendForHolding)\(/);
  assert.match(stocks, /String\(x\.id\) === String\(h\.id\)/);
  const cryptoStart = investments.indexOf('function renderCryptoHoldings()');
  const cryptoEnd = investments.indexOf('\nfunction renderOtherHoldings', cryptoStart);
  assert.match(investments.slice(cryptoStart, cryptoEnd), /String\(x\.id\) === String\(h\.id\)/);
  const otherStart = investments.indexOf('function renderOtherHoldings()');
  const otherEnd = investments.indexOf('\nfunction renderPriceGrid', otherStart);
  assert.match(investments.slice(otherStart, otherEnd), /String\(x\.id\) === String\(h\.id\)/);
  const gridStart = investments.indexOf('function renderPriceGrid(filterType)');
  const gridEnd = investments.indexOf('\nfunction addWatchTicker', gridStart);
  const grid = investments.slice(gridStart, gridEnd);
  assert.match(grid, /const safeSym = escHtml\(JSON\.stringify\(String\(w\.sym\)\)\)/);
  assert.doesNotMatch(grid, /onclick="(?:removeFromWatchlist|addToWatchlist|saveManualPrice)\('\$\{w\.sym\}'\)"/);
});


test('salary bonus input distinguishes blank rows from invalid non-empty amounts', () => {
  const start = salary.indexOf('function hasValidSalaryBonuses(');
  const end = salary.indexOf('\nfunction normalizeSalaryRecord', start);
  const helperStart = salary.indexOf('function parseSalaryBonusAmount(');
  const helperEnd = salary.indexOf(String.fromCharCode(10) + 'function readSalaryBonusRows', helperStart);
  const source = salary.slice(start, end) + String.fromCharCode(10) + salary.slice(helperStart, helperEnd);
  const context = { parseMoney: value => {
    const cleaned = String(value).replace(/[^0-9.-]/g, '');
    if (!cleaned || cleaned === '-' || cleaned === '.') return NaN;
    return Number(cleaned);
  } };
  const helpers = vm.runInNewContext(source + '\n({ parseSalaryBonusAmount, hasValidSalaryBonuses })', context);
  assert.equal(helpers.parseSalaryBonusAmount(''), 0);
  assert.equal(helpers.parseSalaryBonusAmount('£1,250.50'), 1250.5);
  assert.ok(Number.isNaN(helpers.parseSalaryBonusAmount('not a number')));
  assert.ok(Number.isNaN(helpers.parseSalaryBonusAmount('£-')));
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: 100 }, { amount: 0 }]), true);
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: helpers.parseSalaryBonusAmount('invalid') }]), false);
  assert.match(salary, /amount: parseSalaryBonusAmount\(row\.querySelector\('\[data-bonus-amount\]'\)\?\.value\)/);
});


test('salary and bill views escape stored person labels, invoice statuses and bill emojis', () => {
  const emptySalaryStart = salary.indexOf('function renderPersonSalary(');
  const emptySalaryEnd = salary.indexOf('\nfunction ', emptySalaryStart + 10);
  const emptySalary = salary.slice(emptySalaryStart, emptySalaryEnd);
  assert.match(emptySalary, /escSalaryText\(personName\)/);
  const householdStart = salary.indexOf('function renderHouseholdSalary(');
  const householdEnd = salary.indexOf('\nfunction ', householdStart + 10);
  assert.match(salary.slice(householdStart, householdEnd), /escSalaryText\(bd\.person\)/);
  const invoiceStart = salary.indexOf('function renderInvoiceList()');
  const invoiceEnd = salary.indexOf('\nfunction ', invoiceStart + 10);
  const invoice = salary.slice(invoiceStart, invoiceEnd);
  assert.match(invoice, /Number\(i\.person \|\| 0\) === Number\(personIdx \|\| 0\)/);
  assert.match(invoice, /const statusLabel = isPaid \? 'Paid' : isOverdue \? 'Overdue' : 'Unpaid'/);
  assert.doesNotMatch(invoice, /\$\{inv\.status\}/);
  const tabsStart = bills.indexOf('function _renderBillsPersonTabs()');
  const tabsEnd = bills.indexOf('\nfunction ', tabsStart + 10);
  assert.match(bills.slice(tabsStart, tabsEnd), /_escapeBillHtml\(p\)/);
  const tickerStart = bills.indexOf('function _renderBillsTicker');
  const tickerEnd = bills.indexOf('\nfunction ', tickerStart + 10);
  assert.match(bills.slice(tickerStart, tickerEnd), /_escapeBillHtml\(emoji\)/);
});


test('salary pay-day fallback and bonus editor labels are escaped', () => {
  const payStart = salary.indexOf('function formatSalaryPayDayLabel(');
  const payEnd = salary.indexOf('\nfunction formatSalaryBonusSummary', payStart);
  const pay = salary.slice(payStart, payEnd);
  assert.match(pay, /escSalaryText\(PAY_DAY_OPTIONS\.find\(o => o\.value === sal\.payDay\)\?\.label \|\| sal\.payDay\)/);
  const bonusStart = salary.indexOf('function _salaryBonusRowHtml(');
  const bonusEnd = salary.indexOf('\nfunction ', bonusStart + 10);
  const bonus = salary.slice(bonusStart, bonusEnd);
  assert.match(bonus, /escSalaryAttr\(b\.label \|\| ''\)/);
  assert.match(bonus, /escSalaryAttr\(b\.date \|\| ''\)/);
  assert.doesNotMatch(bonus, /replace\(\/"\/g, '&quot;'\)/);
});


test('unknown legacy bill occurrence labels are escaped before rendering', () => {
  const start = bills.indexOf('function fmtOccurrence(bill)');
  const end = bills.indexOf('\nfunction ', start + 10);
  const source = bills.slice(start, end);
  assert.match(source, /return _escapeBillHtml\(String\(o\)\)/);
  assert.doesNotMatch(source, /return o;/);
});


test('goal creation account options escape stored account names and types', () => {
  const start = goals.indexOf('function renderGoalTemplates()');
  const end = goals.indexOf('\nfunction _goalFundingMarkup', start);
  const renderer = goals.slice(start, end);
  assert.match(renderer, /escHtml\(a\.name \|\| ''\)/);
  assert.match(renderer, /escHtml\(a\.type \|\| ''\)/);
  assert.doesNotMatch(renderer, /">\$\{a\.name\} \(\$\{a\.type\}\)/);
});


test('account cards escape legacy account type labels', () => {
  const start = accounts.indexOf('function renderAccounts()');
  const end = accounts.indexOf('\nlet draggedAccountIndex', start);
  const renderer = accounts.slice(start, end);
  assert.match(renderer, /escHtml\(String\(a\.type \|\| ''\)\.replace\(\/-\/g, ' '\)\)/);
});


test('deleting a dividend removes only the selected source entry even when IDs collide', () => {
  const start = investments.indexOf('function deleteDividend(sourceIndex)');
  const end = investments.indexOf('\nfunction renderDividends()', start);
  const source = investments.slice(start, end);
  const context = {
    findDividendHolding: holdingId => context.S.holdings.find(holding => String(holding.id) === String(holdingId)) || null,
    S: {
      dividends: [
        { id: 42, holdingId: '1', amount: 10 },
        { id: 42, holdingId: '1', amount: 20 }
      ],
      holdings: [{ id: 1, dividendsReceived: 30 }]
    },
    save() {},
    renderDividends() {},
    renderPortfolioSnapshot() {}
  };
  const remove = vm.runInNewContext(source + '\ndeleteDividend', context);
  remove(0);
  assert.equal(context.S.dividends.length, 1);
  assert.equal(context.S.dividends[0].amount, 20);
  assert.equal(context.S.holdings[0].dividendsReceived, 20);
  assert.match(investments, /while \(S\.dividends\.some\(dividend => String\(dividend\.id\) === String\(id\)\)\) id \+= 1/);
  assert.match(investments, /deleteDividend\(\$\{sourceIndex\}\)/);
  assert.doesNotMatch(investments, /deleteDividend\(\$\{safeId\}\)/);
});


test('account type changes cannot erase ISA contribution history or change its allowance class', () => {
  const start = accounts.indexOf('function accountIsaAllowanceGroup(');
  const end = accounts.indexOf('\nfunction saveEditAccount()', start);
  const source = accounts.slice(start, end);
  const check = vm.runInNewContext(source + '\ncanChangeAccountTypeWithContributionHistory', {});
  assert.equal(check({ type: 'stocks-isa', contrib: 500, contributionHistory: { '2025-2026': 1000 } }, 'cash-isa'), true);
  assert.equal(check({ type: 'stocks-isa', contrib: 500 }, 'other'), false);
  assert.equal(check({ type: 'lifetime-isa', contrib: 500 }, 'stocks-isa'), false);
  assert.equal(check({ type: 'junior-isa', contributionHistory: { '2025-2026': 9000 } }, 'cash-isa'), false);
  assert.equal(check({ type: 'help-to-buy-isa', lifetimeContrib: 3000 }, 'savings'), false);
  assert.equal(check({ type: 'current', balance: 1000 }, 'stocks-isa'), true);
  assert.equal(check({ type: 'stocks-isa', contrib: 0 }, 'cash-isa'), true);
  const saveStart = accounts.indexOf('function saveEditAccount()');
  const saveEnd = accounts.indexOf('\nfunction ', saveStart + 10);
  const save = accounts.slice(saveStart, saveEnd);
  assert.ok(save.indexOf('canChangeAccountTypeWithContributionHistory(a, type)') < save.indexOf('Object.assign(a,'));
});


test('account ownership cannot be reassigned after ISA contributions are recorded', () => {
  const start = accounts.indexOf('function hasAccountContributionHistory(');
  const end = accounts.indexOf('\nfunction saveEditAccount()', start);
  const source = accounts.slice(start, end);
  const check = vm.runInNewContext(source + '\ncanChangeAccountOwnerWithContributionHistory', {});
  assert.equal(check({ person: 0, type: 'stocks-isa', contrib: 100 }, 0), true);
  assert.equal(check({ person: 0, type: 'stocks-isa', contrib: 100 }, 1), false);
  assert.equal(check({ person: 0, type: 'help-to-buy-isa', lifetimeContrib: 2500 }, 1), false);
  assert.equal(check({ person: 0, type: 'cash-isa', contributionHistory: { '2025-2026': 1200 } }, 1), false);
  assert.equal(check({ person: 0, type: 'current', balance: 1000 }, 1), true);
  const saveStart = accounts.indexOf('function saveEditAccount()');
  const saveEnd = accounts.indexOf('\nfunction ', saveStart + 10);
  const save = accounts.slice(saveStart, saveEnd);
  assert.ok(save.indexOf('canChangeAccountOwnerWithContributionHistory(a, person)') < save.indexOf('Object.assign(a,'));
});


test('salary employment and bonus dates must be real calendar dates', () => {
  const start = salary.indexOf('function isValidSalaryDate(');
  const end = salary.indexOf('\nfunction normalizeSalaryRecord', start);
  const helpers = vm.runInNewContext(salary.slice(start, end) + '\n({ isValidSalaryDate, isValidSalaryPeriod, hasValidSalaryBonuses })', {});
  assert.equal(helpers.isValidSalaryDate('2027-01-01'), true);
  assert.equal(helpers.isValidSalaryDate('2027-02-29'), false);
  assert.equal(helpers.isValidSalaryDate('2027-13-01'), false);
  assert.equal(helpers.isValidSalaryPeriod('2027-02-31', null, true), false);
  assert.equal(helpers.isValidSalaryPeriod('2027-01-31', '2027-01-30', false), false);
  assert.equal(helpers.isValidSalaryPeriod('2027-01-31', '2027-02-01', false), true);
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: 500, date: '2027-02-29' }]), false);
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: 500, date: '2027-02-28' }]), true);
  assert.equal(helpers.hasValidSalaryBonuses([{ amount: 500, date: '' }]), true);
});


test('bill schedules reject impossible dates and out-of-range calendar values', () => {
  const helpers = vm.runInNewContext(billSchedule + '\n({ isValidBillScheduleDate, isValidBillSchedule })', {});
  assert.equal(helpers.isValidBillScheduleDate('2027-01-01'), true);
  assert.equal(helpers.isValidBillScheduleDate('2027-02-29'), false);
  assert.equal(helpers.isValidBillScheduleDate('2027-04-31'), false);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'one-off', paymentDate: '2027-02-29', paymentDay: 1, paymentMonth: 0, paymentDayOfWeek: 0 }), false);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'one-off', paymentDate: '2027-02-28', paymentDay: 1, paymentMonth: 0, paymentDayOfWeek: 0 }), true);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'fortnightly', paymentDate: '', paymentDay: 1, paymentMonth: 0, paymentDayOfWeek: 0 }), true);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'monthly', paymentDay: 29, paymentMonth: 0, paymentDate: '', paymentDayOfWeek: 0 }), false);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'monthly', paymentDay: 32, paymentMonth: 0, paymentDate: '', paymentDayOfWeek: 0 }), false);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'annually', paymentDay: 15, paymentMonth: 12, paymentDate: '', paymentDayOfWeek: 0 }), false);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'yearly', paymentDay: 32, paymentMonth: 0, paymentDate: '', paymentDayOfWeek: 0 }), false);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'yearly', paymentDay: 28, paymentMonth: 0, paymentDate: '', paymentDayOfWeek: 0 }), true);
  assert.equal(helpers.isValidBillSchedule({ occurrence: 'weekly', paymentDay: 1, paymentMonth: 0, paymentDate: '', paymentDayOfWeek: 7 }), false);
  assert.match(bills, /isValidBillSchedule\(\{ occurrence, paymentDay, paymentMonth, paymentDate, paymentDayOfWeek \}\)/);
  assert.match(bills, /isValidBillSchedule\(schedule\)/);
});


test('property and rental tenancy dates must be real calendar dates', () => {
  const start = properties.indexOf('function isValidPropertyDate(');
  const end = properties.indexOf('\nfunction addRentedProperty', start);
  const helpers = vm.runInNewContext(properties.slice(start, end) + '\n({ isValidPropertyDate, isValidTenancyPeriod })', {});
  assert.equal(helpers.isValidPropertyDate('2027-01-01'), true);
  assert.equal(helpers.isValidPropertyDate('2027-02-29'), false);
  assert.equal(helpers.isValidPropertyDate('2027-04-31'), false);
  assert.equal(helpers.isValidPropertyDate(''), true);
  assert.equal(helpers.isValidTenancyPeriod('', '', false), true);
  assert.equal(helpers.isValidTenancyPeriod('2027-02-31', '', false), false);
  assert.equal(helpers.isValidTenancyPeriod('2027-01-01', '2027-02-31', true), false);
  assert.equal(helpers.isValidTenancyPeriod('2027-02-01', '2027-01-31', true), false);
  assert.equal(helpers.isValidTenancyPeriod('2027-01-01', '2027-01-31', true), true);
  assert.match(properties, /every\(isValidPropertyDate\)/);
  assert.match(properties, /isValidTenancyPeriod\(gV\('ep-tenancystart'/);
});


test('bill edit schedule is built from form values before validation', () => {
  const start = bills.indexOf('function saveEditBillV2()');
  const editor = bills.slice(start);
  assert.ok(editor.includes("paymentDay: parseInt(document.getElementById('eb-day')"));
  assert.ok(editor.includes("paymentMonth: parseInt(document.getElementById('eb-month')"));
  assert.ok(editor.includes("paymentDate: document.getElementById('eb-date')"));
  assert.ok(editor.includes('if (!isValidBillSchedule(schedule))'));
  assert.ok(editor.includes('paymentDay: schedule.paymentDay'));
  assert.ok(editor.includes('paymentDay: schedule.paymentDay,\n    paymentMonth: schedule.paymentMonth'));
});

test('pension account and linked salary labels escape stored text before HTML rendering', () => {
  assert.ok(pension.includes("${escHtml(a.name || '')}"));
  assert.ok(pension.includes("${escHtml(a.provider || '')}"));
  assert.ok(pension.includes("${escHtml(S.settings?.personNames?.[s.person || 0] || 'Person')}"));
  assert.ok(pension.includes("${escHtml(s.employer || 'Employer')}"));
});

test('stock ticker and provider labels are escaped in rendered cards and handlers', () => {
  assert.ok(stocks.includes("${escHtml(t)}"));
  assert.ok(stocks.includes("${escHtml(p?.name || 'Manual price')}"));
  assert.ok(stocks.includes('const tickerArg = escHtml(JSON.stringify(String(t)))'));
  assert.ok(stocks.includes('removeWatch(${tickerArg})'));
  assert.ok(stocks.includes('saveStockManualPrice(${tickerArg})'));
});

test('pension account IDs and salary-link option values are escaped in HTML attributes', () => {
  assert.ok(pension.includes("pensionBalanceEdit-${escHtml(String(a.id))}"));
  assert.ok(pension.includes("openPensionEditor(${escHtml(JSON.stringify(a.id))})"));
  assert.ok(pension.includes('value="${escHtml(key)}"'));
});

test('salary take-home deducts employee pension once and keeps ordinary pension out of NI and loan thresholds', () => {
  const start = salary.indexOf('function calcUKTax(');
  const functionEnd = salary.indexOf('\n}', start) + 2;
  const functionSource = salary.slice(start, functionEnd);
  assert.ok(functionEnd > start, 'calcUKTax source should be extractable');
  const bands = [
    { from: 0, to: 12570, rate: 0 },
    { from: 12570, to: 50270, rate: 20 },
    { from: 50270, to: 125140, rate: 40 },
    { from: 125140, to: Infinity, rate: 45 }
  ];
  const context = {
    UK_TAX: { personalAllowance: 12570, bands, ni: { ptWeekly: 242, uelWeekly: 967, mainRate: 8, upperRate: 2 } },
    UK_STUDENT_LOAN_RULES: { plan1: { threshold: 26900, rate: 9 } }
  };
  const calc = vm.runInNewContext(functionSource + '\ncalcUKTax', context);
  const withPension = calc(50000, 10, 0);
  const withoutPension = calc(50000, 0, 0);
  assert.ok(Math.abs(withPension.takeHome - (50000 - withPension.incomeTax - withPension.ni - 5000)) < 1e-8);
  assert.equal(withPension.ni, withoutPension.ni);
  assert.equal(calc(50000, 10, 0, 'plan1').slRepayment, calc(50000, 0, 0, 'plan1').slRepayment);
  assert.equal(calc('50000', 10, '0').takeHome, withPension.takeHome, 'legacy numeric strings are normalised before arithmetic');
});

test('account card colors are restricted to six-digit hex values before HTML rendering', () => {
  assert.ok(accounts.includes('function _safeAccountCardColor(value, fallback)'));
  assert.ok(accounts.includes('/^#[0-9a-f]{6}$/i.test(color)'));
  assert.ok(accounts.includes("const colour1 = _safeAccountCardColor(a.cardColor, '#153c2b')"));
  assert.ok(accounts.includes("const colour2 = _safeAccountCardColor(a.cardColor2, '#1b6041')"));
  assert.ok(accounts.includes("value=\"${_safeAccountCardColor(a.cardColor, '#000000')}\""));
});

test('legacy pension type labels are escaped before rendering', () => {
  assert.ok(pension.includes('const label = escHtml(String(type || \'Other\'))'));
  assert.ok(pension.includes('${label}</span>'));
});


test('closed holding deletion ignores invalid or stale source indexes', () => {
  const start = investments.indexOf('function deleteClosedHolding(i)');
  const end = investments.indexOf('\nfunction moveHoldingUp', start);
  const source = investments.slice(start, end);
  const context = { S: { closedHoldings: [{ name: 'First' }, { name: 'Second' }] }, window: {}, save() {}, renderClosed() {}, toast() {} };
  vm.runInNewContext(source + '\ndeleteClosedHolding', context);
  context.deleteClosedHolding(-1);
  context.deleteClosedHolding(2);
  context.deleteClosedHolding(0.5);
  assert.deepEqual(Array.from(context.S.closedHoldings, h => h.name), ['First', 'Second']);
  context.deleteClosedHolding(1);
  assert.deepEqual(Array.from(context.S.closedHoldings, h => h.name), ['First']);
  assert.equal(context.window._lastDeletedClosedHolding.index, 1);
});


test('property tenant timeline closes old tenancies when tenants change or renting stops', () => {
  const start = properties.indexOf('function syncPropertyTenantTimeline(');
  const end = properties.indexOf('\nfunction syncPropertyLedgers', start);
  const helpers = vm.runInNewContext(properties.slice(start, end) + '\nsyncPropertyTenantTimeline', { Date });
  const changed = { isRented: true, tenantNames: 'New tenant', rentalMonthly: 1500, tenancyStart: '2027-03-01', tenantTimeline: [{ tenantNames: 'Old tenant', rent: 1200, start: '2026-01-01', end: '' }] };
  helpers(changed, '2027-06-01');
  assert.equal(changed.tenantTimeline.length, 2);
  assert.equal(changed.tenantTimeline[0].end, '2027-03-01');
  assert.equal(changed.tenantTimeline[1].tenantNames, 'New tenant');
  assert.equal(changed.tenantTimeline[1].end, '');
  const stopped = { isRented: false, tenantTimeline: [{ tenantNames: 'Former tenant', rent: 1000, start: '2026-06-01', end: '' }] };
  helpers(stopped, '2027-01-01');
  assert.equal(stopped.tenantTimeline[0].end, '2027-01-01');
  const same = { isRented: true, tenantNames: 'Same tenant', rentalMonthly: 1600, tenancyStart: '2026-05-01', tenantTimeline: [{ tenantNames: 'Same tenant', rent: 1500, start: '2026-05-01', end: '' }] };
  helpers(same, '2027-01-01');
  assert.equal(same.tenantTimeline.length, 1);
  assert.equal(same.tenantTimeline[0].rent, 1600);
  const ended = { isRented: true, tenantNames: 'Ended tenant', rentalMonthly: 900, tenancyStart: '2026-01-01', hasTenancyEnd: true, tenancyEnd: '2026-12-31', tenantTimeline: [{ tenantNames: 'Ended tenant', rent: 800, start: '2026-01-01', end: '' }] };
  helpers(ended, '2027-01-01');
  assert.equal(ended.tenantTimeline[0].end, '2026-12-31');
  const capped = { isRented: false, tenantTimeline: Array.from({ length: 22 }, (_, i) => ({ tenantNames: String(i), start: '2020-01-01', end: '' })) };
  helpers(capped, '2027-01-01');
  assert.equal(capped.tenantTimeline.length, 20);
  assert.equal(capped.tenantTimeline[19].end, '2027-01-01');
  assert.match(properties, /syncPropertyTenantTimeline\(prop\)/);
});


test('investment purchase edits keep the linked buy-history record in sync', () => {
  const start = investments.indexOf('function isValidInvestmentDate(');
  const end = investments.indexOf('\nfunction isValidMarketEntry', start);
  const helpers = vm.runInNewContext(investments.slice(start, end) + '\n({ isValidInvestmentDate, syncInvestmentPurchaseTransaction })', {});
  assert.equal(helpers.isValidInvestmentDate('2027-01-01'), true);
  assert.equal(helpers.isValidInvestmentDate('2027-02-29'), false);
  assert.equal(helpers.isValidInvestmentDate('', true), true);
  assert.equal(helpers.isValidInvestmentDate('', false), false);
  const linked = { id: 'holding-1', name: 'New name', ticker: 'NEW', invested: 2000, buyDate: '2027-02-01', notes: 'Updated' };
  const transactions = [{ id: 1, txtype: 'buy', date: '2027-01-01', desc: 'Bought Old name (OLD)', amount: 1000, notes: '', source: 'investment', sourceId: 'holding-1' }];
  const context = { S: { transactions } };
  const sync = vm.runInNewContext(investments.slice(start, end) + '\nsyncInvestmentPurchaseTransaction', context);
  assert.equal(sync(linked, { name: 'Old name', ticker: 'OLD', invested: 1000, buyDate: '2027-01-01' }), true);
  assert.deepEqual({ date: transactions[0].date, desc: transactions[0].desc, amount: transactions[0].amount, sourceId: transactions[0].sourceId, notes: transactions[0].notes }, { date: '2027-02-01', desc: 'Bought New name (NEW)', amount: 2000, sourceId: 'holding-1', notes: '' });
  const legacy = [{ txtype: 'buy', date: '2026-01-01', desc: 'Added Legacy', amount: 500, notes: 'linked account' }];
  context.S.transactions = legacy;
  assert.equal(sync({ id: 'legacy-1', name: 'Legacy updated', ticker: '', invested: 700, buyDate: '2026-02-01', notes: '' }, { name: 'Legacy', ticker: '', invested: 500, buyDate: '2026-01-01' }), true);
  assert.equal(legacy[0].sourceId, 'legacy-1');
  assert.equal(legacy[0].amount, 700);
  assert.equal(legacy[0].notes, 'linked account');
  const manual = [{ txtype: 'buy', source: 'manual', date: '2026-01-01', desc: 'Bought Manual', amount: 500 }];
  context.S.transactions = manual;
  assert.equal(sync({ id: 'manual-1', name: 'Manual updated', invested: 700, buyDate: '2026-02-01' }, { name: 'Manual', ticker: '', invested: 500, buyDate: '2026-01-01' }), false);
  const ambiguous = [
    { txtype: 'buy', date: '2026-01-01', desc: 'Bought Duplicate', amount: 500 },
    { txtype: 'buy', date: '2026-01-01', desc: 'Added Duplicate', amount: 500 }
  ];
  context.S.transactions = ambiguous;
  assert.equal(sync({ id: 'duplicate-1', name: 'Duplicate renamed', invested: 800, buyDate: '2026-02-01' }, { name: 'Duplicate', ticker: '', invested: 500, buyDate: '2026-01-01' }), false);
  assert.equal(ambiguous[0].desc, 'Bought Duplicate');
  assert.equal(ambiguous[1].desc, 'Added Duplicate');
  assert.match(investments, /source: 'investment', sourceId: holding\.id/);
  assert.match(investments, /syncInvestmentPurchaseTransaction\(h, previous\)/);
  assert.match(investments, /if \(!isValidInvestmentDate\(sellDate\)\)/);
});


test('dividend entries reject impossible payment dates before changing balances', () => {
  const start = investments.indexOf('function isValidDividendDate(');
  const end = investments.indexOf('\nfunction addDividend', start);
  const valid = vm.runInNewContext(investments.slice(start, end) + '\nisValidDividendDate', {});
  assert.equal(valid('2027-01-01'), true);
  assert.equal(valid('2027-02-29'), false);
  assert.equal(valid('2027-04-31'), false);
  assert.equal(valid('2027-13-01'), false);
  assert.match(investments, /if \(!isValidDividendDate\(date\)\)/);
});


test('invoice dates must be real calendar dates as well as chronological', () => {
  const start = salary.indexOf('function isValidSalaryDate(');
  const end = salary.indexOf('\nfunction initInvoiceSystem', start);
  const valid = vm.runInNewContext(salary.slice(start, end) + '\nisValidInvoiceDates', {});
  assert.equal(valid('2027-01-01', '2027-01-31', '2027-01-15'), true);
  assert.equal(valid('2027-02-31', '2027-03-01', ''), false);
  assert.equal(valid('2027-01-01', '2027-02-29', ''), false);
  assert.equal(valid('2027-01-01', '', '2027-04-31'), false);
  assert.equal(valid('2027-01-31', '2027-01-30', ''), false);
  assert.equal(valid('', '', ''), true);
});


test('fortnightly bill next dates follow the same anchor as generated transactions', () => {
  const helpers = vm.runInNewContext(billSchedule + '\n({ parseBillScheduleDate, getNextPaymentDate })', {});
  const format = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const now = new Date(2027, 0, 1);
  assert.equal(format(helpers.getNextPaymentDate({ occurrence: 'fortnightly', createdDate: '2026-12-20' }, now)), '2027-01-03');
  assert.equal(format(helpers.getNextPaymentDate({ occurrence: 'fortnightly', paymentDate: '2026-12-25' }, now)), '2027-01-08');
  assert.equal(format(helpers.getNextPaymentDate({ occurrence: 'fortnightly', nextPaymentDate: '2026-12-29' }, now)), '2027-01-12');
  assert.equal(format(helpers.getNextPaymentDate({ occurrence: 'fortnightly' }, now)), '2027-01-15');
  assert.equal(format(helpers.getNextPaymentDate({ occurrence: 'one-off', nextPaymentDate: '2027-01-05' }, now)), '2027-01-05');
});


test('recurring bill end dates must be real and cannot predate the schedule anchor', () => {
  const { isValidBillSchedule: valid } = vm.runInNewContext(billSchedule + '\n({ isValidBillSchedule })', {});
  const base = { occurrence: 'monthly', paymentDay: 1, paymentMonth: 0, paymentDate: '', paymentDayOfWeek: 0 };
  assert.equal(valid({ ...base, endDate: '2027-02-31', createdDate: '2027-01-01' }), false);
  assert.equal(valid({ ...base, endDate: '2026-12-31', createdDate: '2027-01-01' }), false);
  assert.equal(valid({ ...base, endDate: '2027-03-01', paymentDate: '2027-02-01' }), true);
  assert.equal(valid({ ...base, endDate: '', createdDate: '2027-01-01' }), true);
  assert.match(bills, /endDate: document\.getElementById\('eb-end-date'\)/);
});


test('salary editor global is declared once and cloud sign-in does not block local-first startup', () => {
  const state = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  const coreInit = readFileSync(new URL('../core/init.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(state, /editingSalaryIdx = null/);
  assert.doesNotMatch(salary, /^let editingSalaryIdx = null;/);
  assert.doesNotMatch(coreInit, /setTimeout\(\(\) => window\.openVaultAuth/);
  assert.match(html, /aria-label="Close cloud sync sign-in"/);
});


test('net worth deduplicates credit-card liabilities already represented by an account', () => {
  assert.match(overview, /const isCreditCardDebt = debt =>/);
  assert.match(overview, /const isDuplicateCardDebt = debt =>/);
  assert.match(overview, /!isDuplicateCardDebt\(debt\)/);
});

test('allocation donut includes all non-pension financial account groups', () => {
  assert.match(overview, /add\('ISAs',overviewAllocationAccountValue\(account,linkedValues\)\)/);
  assert.match(overview, /add\('Cash accounts',overviewAllocationAccountValue\(account,linkedValues\)\)/);
  assert.match(overview, /add\('Other financial accounts',overviewAllocationAccountValue\(account,linkedValues\)\)/);
  assert.match(overview, /pension\|sipp\|credit-card\|premium-bonds-acc/);
});

test('allocation excludes linked investment value already represented in account balances', () => {
  assert.match(overview, /linkedInvestmentByAccount/);
  assert.match(overview, /accountValueExcludingLinkedHoldings/);
  assert.match(overview, /allocationLinkedValues/);
  assert.match(overview, /accountAllocationValue/);
});
test('monthly planning excludes student debt and the remaining cash amount', () => {
  const enhancements = read('../core/enhancements.js');
  assert.match(enhancements, /student\/i\.test\(String\(d\.type\|\|''\)/);
  assert.doesNotMatch(enhancements, /moneyText\(after\).*remaining/);
  assert.doesNotMatch(enhancements, /studentLoanRepayments\)\|\|0\)\/12/);
});
test('forecast estimates identify their 12-month target date', () => {
  assert.match(overview, /forecastTargetLabel/);
  assert.match(overview, /12-month/);
});
test('navigation completes even if an individual page renderer throws', () => {
  assert.match(nav, /Page render failed for/);
  assert.match(nav, /try \{ applyMobileSectionDisclosure\(\); \}/);
});

test('sidebar navigation binds clicks directly and tolerates renderer errors', () => {
  assert.match(nav, /removeAttribute\('onclick'\)/);
  assert.match(nav, /item\.addEventListener\('click'/);
  assert.match(nav, /Page render failed for/);
});
test('financial allocation excludes pension and property holdings', () => {
  assert.match(overview, /pension\|sipp\|credit-card\|premium-bonds-acc/i);
  assert.match(overview, /propertyEquity/);
});


test('overview page wrapper contains every overview section and does not leak content onto other pages', () => {
  const overviewStart = html.indexOf('<div class="page active" id="page-overview">');
  const accountsStart = html.indexOf('<div class="page" id="page-accounts">');
  const overview = html.slice(overviewStart, accountsStart);
  assert.ok(overviewStart >= 0 && accountsStart > overviewStart);
  assert.match(overview, /<div class="charts-equal">[\s\S]*?<div class="isa-mini-grid"/);
  assert.equal((overview.match(/id="page-[^"]+"/g) || []).length, 1);
  assert.equal((overview.match(/<div\b/g) || []).length, (overview.match(/<\/div>/g) || []).length, 'overview divs must be balanced');
  assert.equal(overview.includes('</main>'), false);
  assert.match(overview, /<div class="charts-2col">[\s\S]*?<div class="charts-equal">/);
});

test('overview Help to Buy ISA aggregates lifetime usage and recognises the £12,000 balance cap', () => {
  assert.match(overview, /const groups = new Map\(\)/);
  assert.match(overview, /const capReached = balance >= 12000 \|\| lifetimeUsed >= 12000/);
  assert.match(overview, /£12,000 limit reached/);
  assert.doesNotMatch(overview, /£12,000 qualifying savings cap reached/);
  assert.match(overview, /qualifying room left/);
});

test('monthly planning pension estimate uses the same annual contribution and 5% compounding as pension page', () => {
  assert.match(enhancements, /proj\(pension,pensionMonthly\*12,10,5\)\.at\(-1\)/);
  assert.match(enhancements, /a\.type==='pension'/);
  assert.match(enhancements, /S\.salaries\|\|\[\]/);
  assert.match(enhancements, /linked\.pensionPct/);
  assert.match(enhancements, /linked\.employerPension/);
  assert.doesNotMatch(enhancements, /Number\(a\.contrib\)\/12/);
  assert.doesNotMatch(enhancements, /projectPensionPot\(pension,pensionMonthly,10,5\)/);
});

test('debt planning hides payoff prompt when no payoff estimate can be calculated', () => {
  assert.doesNotMatch(enhancements, /add monthly payments for a payoff estimate/);
  assert.match(enhancements, /debtMonths!==null\?' · approx\. '\+debtMonths\+' months at current payments':''/);
});


test('legacy singular stock holdings appear in Stocks and Stocks totals', () => {
  assert.match(investments, /\['stock', 'stocks', 'isa', 'etf'\]\.includes/);
  assert.match(investments, /\['stock', 'stocks', 'isa', 'etf'\]\.includes\(String\(h\?\.type/);
  assert.match(investments, /!\['stock', 'stocks', 'isa', 'etf', 'crypto'\]\.includes/);
});

test('both overview allocation charts deduct linked holdings from wrapper accounts', () => {
  assert.match(overview, /function overviewLinkedInvestmentValues\(\)/);
  assert.match(overview, /overviewAllocationAccountValue\(account,linkedValues\)/);
  assert.match(overview, /overviewAllocationAccountValue\(account, allocationLinkedValues\)/);
});

test('monthly planning insight labels use a shared alignment baseline', () => {
  assert.match(qualityCss, /#financeInsights \.insight-grid \.stat-label[^{]*\{[^}]*min-height:2\.5em/);
});

test('overview forecast date labels are compact and the lifetime reached label has room', () => {
  assert.match(overview, /Liquid cash <small class="forecast-date-label">12-month/);
  assert.match(overview, /Net worth <small class="forecast-date-label">12-month/);
  assert.match(overview, /class="lifetime-limit-label"/);
});


test('other investment totals exclude stock and ISA holdings shown in their own tabs', () => {
  assert.ok(investments.includes("S.holdings.filter(h => !['stock','stocks','isa','etf','crypto'].includes"));
});
test('State Pension NI years field links directly to the official HMRC record', () => {
  assert.ok(pension.includes('https://www.gov.uk/check-national-insurance-record'));
  assert.match(pension, /statePensionNiYears/);
});


test('monthly planning insight cards share a single surface, border, spacing and text alignment', () => {
  assert.match(qualityCss, /#financeInsights \.insight-grid>div\{[\s\S]*?background:var\(--surface\)!important/);
  assert.match(qualityCss, /#financeInsights \.insight-grid \.stat-val,[\s\S]*?\.pension-insight-value\{/);
  assert.match(qualityCss, /#financeInsights \.insight-grid \.stat-sub\{[\s\S]*?text-align:left/);
});
test('initial page reveal does not wait for window load or web fonts', () => {
  assert.match(html, /finance:app-ready/);
  assert.match(html, /window\.setTimeout\(reveal,12000\)/);
  assert.doesNotMatch(html, /document\.fonts\?\.ready/);
  assert.doesNotMatch(html, /window\.addEventListener\("load",reveal/);
});


test('Stocks and Shares ISA lifetime contributions persist on create and edit', () => {
  assert.match(accounts, /lifetimeContrib: \['help-to-buy-isa', 'stocks-isa'\]\.includes\(type\) \? lifetimeContrib : 0/);
  assert.match(accounts, /lifetimeContrib:\['help-to-buy-isa','stocks-isa'\]\.includes\(type\)\?lifetime:0/);
  assert.match(accounts, /const showLifetime = type === 'help-to-buy-isa'/);
});
test('investment deposits are recorded against linked investment accounts and reverse cleanly when deleted', () => {
  assert.match(investments, /function addInvestmentDeposit\(\)/);
  assert.match(investments, /source: 'investment-account', accountId: account\.id/);
  assert.match(investments, /applyInvestmentCashMovement\(account\.id, amount\)/);
  assert.match(investments, /tx\.source === 'investment-account'/);
  assert.match(investments, /function renderInvestmentAccountsPanel\(\)/);
  assert.match(html, /id="investmentDepositAccount"/);
});

 
test('synced Premium Bonds accounts hide the balance pencil and irrelevant contribution fields', () => {
  assert.match(accounts, /a\.type === 'premium-bonds-acc' && a\.isSynced \|\| isInvestmentAccount \? '' :/);
  assert.match(accounts, /\$\{\(isSyncedPremiumBonds \|\| a\.type === 'stocks-isa'\) \? '' : `<div class="ff money-field"><label for="ea-contrib">/);
});

test('events ticker distinguishes positive income events from outgoing bills', () => {
  assert.match(overview, /kind = 'upcoming'/);
  assert.match(overview, /'income'/);
  assert.match(overview, /event\.kind === 'income' \|\| event\.kind === 'positive'/);
});

test('properties include an individual and joint mortgage affordability planner', () => {
  assert.match(properties, /function _mortgagePlanningResources\(mode, personIndex\)/);
  assert.ok(properties.includes('value="household">Joint / household'));
  assert.match(properties, /help-to-buy-isa/);
  assert.match(properties, /function calculateMortgageAffordability\(\)/);
  assert.match(properties, /calcMortgageMonthly\(loanNeeded, rate, term\)/);
});

test('investment linked account area includes a deposit and withdrawal ledger', () => { assert.match(html, /investmentAccountLedgerBody/); assert.match(investments, /function renderInvestmentAccountLedger/); });
test('Help to Buy ISA £12,000 progress target is triggered by lifetime contributions or account balance', () => {
  assert.doesNotMatch(tax, /helpToBuyCards/);
  assert.ok(tax.includes("const lifetimeReached = lifetimeContributed >= 12000 || lifetimeBalance >= 12000"));
  assert.ok(tax.includes("if (a.type === 'help-to-buy-isa' && lifetimeReached)"));
  assert.ok(tax.includes("width:${lifetimePercent.toFixed(1)}%"));
  assert.match(tax, /const lifetimeBalance = ownerHelpToBuy\.reduce/);
});
test('liquid allocation does not include standalone investment holdings', () => { assert.doesNotMatch(overview, /add\('Investments',overviewHoldingCurrentValue/); });

test('investment accounts migrate whole-account balances into opening cash without double-counting linked holdings', () => {
  assert.match(investments, /function ensureInvestmentAccountCashBalances\(\)/);
  assert.match(investments, /account\.investmentCashBalance = \(Number\(account\.balance\) \|\| 0\) - investmentAccountLinkedValue\(account\.id\)/);
  assert.match(overview, /hasOwnProperty\.call\(account \|\| \{\}, 'investmentCashBalance'\)/);
});
test('existing holdings linked to an investment account are recorded as opening holdings, not new purchases', () => {
  assert.match(investments, /txtype: linkedAccountIds\.length \? 'opening' : 'buy'/);
  assert.match(investments, /A holding can belong to one investment account only/);
  assert.match(investments, /function selectSingleInvestmentAccount\(input\)/);
});
test('investment account purchases and sales move cash while preserving single-account attribution', () => {
  assert.match(investments, /applyInvestmentCashMovement\(linkedAccount\.id, -addedCost\)/);
  assert.match(investments, /applyInvestmentCashMovement\(accountId, proceeds\)/);
  assert.match(investments, /function addInvestmentWithdrawal\(\)/);
});


test('investment page redesign keeps the holdings area primary and uses a single linked-account disclosure', () => {
  assert.match(html, /id="investmentAccountsToggle"/);
  assert.ok(html.indexOf('id="investmentAccountsToggle"') < html.indexOf('id="portfolioSnapshot"'));
  assert.doesNotMatch(html, /Investment value then|Account value at record/);
  assert.doesNotMatch(html, /Cash and investment values are snapshots captured/);
  assert.match(html, /Log a deposit or withdrawal/);
  assert.match(html, /id="investmentAccountPicker"/);
  assert.match(html, /value="__create__">＋ Create account/);
  assert.doesNotMatch(investments, /investment-account-edit/);
  assert.match(html, /aria-controls="investmentAccountsPanel"/);
  assert.doesNotMatch(html, /investment-area-tabs salary-income-tabs/);
  assert.match(html, /id="investmentPortfolioChart"/);
  assert.match(html, /id="investmentHoldingCharts"/);
  assert.match(html, /Investment history/);
  assert.ok(html.indexOf('id="investmentHistoryBody"') > html.indexOf('id="invtab-dividends"'));
});

test('investment positions default to the added date and allow editing it after creation', () => {
  assert.match(html, /<input type="date" id="qhBuyDate"(?![^>]*readonly)/);
  assert.match(html, /<input type="date" id="hBuyDate"(?![^>]*readonly)/);
  assert.match(investments, /const buyDate = field\('hBuyDate'\)\?\.value/);
  assert.match(investments, /const buyDate = field\('qhBuyDate'\)\?\.value/);
  assert.match(investments, /id="em-buydate"/);
  assert.match(investments, /function saveEditHolding\(\)/);
});

test('investment holdings can link to one named account and automatically use a sole account', () => {
  assert.match(html, /id="qhAccountOptions"/);
  assert.match(html, /id="hAccountOptions"/);
  assert.match(html, /id="stockInlineAccount"/);
  assert.match(investments, /function defaultInvestmentAccountIdsForHolding\(type, selectedIds\)/);
  assert.match(investments, /accountLabel\.hidden = accounts\.length <= 1/);
  assert.match(investments, /stockAccounts\.length === 1 \? String\(stockAccounts\[0\]\.id\)/);
  assert.match(investments, /const linkedAccountIds = defaultInvestmentAccountIdsForHolding\(type, selectedAccountIds\)/);
});

test('deposit history shows only net external cash flows and stored account snapshots', () => {
  assert.match(html, /id="investmentNetDeposits"/);
  assert.match(html, /Cash after/);
  assert.doesNotMatch(html, /Investment value then|Account value at record/);
  assert.match(investments, /function captureInvestmentAccountSnapshot\(account, transaction\)/);
  assert.match(investments, /Deposits minus withdrawals/);
  assert.match(investments, /help-to-buy-isa/);
  assert.match(investments, /element === header \|\| element === toggleRow \|\| element === panel/);
  assert.match(investments, /accountCashAfter/);
  assert.match(investments, /accountInvestmentsAtRecord/); // snapshots remain stored for existing records
  assert.match(investments, /const netDeposits = transactions\.reduce/);
  assert.match(investments, /\['deposit', 'withdrawal'\]/);
});

test('portfolio and holding charts use recorded portfolio snapshots and saved market history', () => {
  assert.match(investments, /function recordInvestmentPortfolioSnapshot\(\)/);
  assert.match(investments, /function renderInvestmentCharts\(\)/);
  assert.match(investments, /S\.marketHistory\?\./);
  assert.match(html, /Recorded portfolio history/);
});

test('portfolio timeline reconstructs deposit steps and subsequent holding price movements', () => {
  const start = investments.indexOf('function buildInvestmentPortfolioTimeline()');
  const end = investments.indexOf('\nfunction renderInvestmentCharts()', start);
  const source = investments.slice(start, end) + '\nbuildInvestmentPortfolioTimeline';
  const S = {
    accounts: [{ id: 'isa', type: 'investment', investmentCashBalance: 270 }],
    holdings: [
      { id: 'h1', type: 'stock', ticker: 'ABC', shares: 2, invested: 200, buyDate: '2025-01-01' },
      { id: 'h2', type: 'crypto', ticker: 'BTC-USD', shares: 3, invested: 30, buyDate: '2025-01-01' }
    ],
    transactions: [
      { id: 'd1', source: 'investment-account', accountId: 'isa', txtype: 'deposit', date: '2025-01-01', amount: 500 },
      { id: 'b1', source: 'investment', sourceId: 'h1', accountId: 'isa', txtype: 'buy', date: '2025-01-01', amount: 200, shares: 2 },
      { id: 'b2', source: 'investment', sourceId: 'h2', accountId: 'isa', txtype: 'buy', date: '2025-01-01', amount: 30, shares: 3 }
    ],
    marketHistory: {
      ABC: [
        { date: '2025-01-01', price: 100 },
        { date: '2025-02-01', price: 110 }
      ],
      'BTC-USD': [
        { date: '2025-01-01', price: 10 },
        { date: '2025-02-01', price: 12 }
      ]
    },
    marketQuotes: { ABC: { currency: 'GBP' }, 'BTC-USD': { currency: 'GBP' } }
  };
  const context = {
    S,
    investmentAccountRecords: () => S.accounts,
    investmentAccountCash: account => Number(account.investmentCashBalance) || 0,
    holdingUnitsForValue: holding => holding?.shares == null || holding.shares === '' ? 1 : Math.max(0, Number(holding.shares) || 0),
    isValidInvestmentDate: () => true,
    marketPriceInGBP: quote => Number(quote.price)
  };
  const build = vm.runInNewContext(source, context);
  const points = build();
  const first = points.find(point => point.date === '2025-01-01');
  const second = points.find(point => point.date === '2025-02-01');
  assert.equal(first.totalValue, 500, 'cash, stock and crypto all reconcile on the purchase date');
  assert.equal(second.totalValue, 526, 'the crypto and stock price histories both contribute');
  assert.ok(points.length >= 3, 'timeline includes dated events, market history and today');
});

test('portfolio timeline does not import an unrelated current cash balance as historical opening cash', () => {
  const start = investments.indexOf('function buildInvestmentPortfolioTimeline()');
  const end = investments.indexOf('\nfunction renderInvestmentCharts()', start);
  const source = investments.slice(start, end) + '\nbuildInvestmentPortfolioTimeline';
  const S = {
    accounts: [{ id: 'isa', type: 'investment', investmentCashBalance: 77655 }],
    holdings: [],
    transactions: [
      { id: 'deposit-1', source: 'investment-account', accountId: 'isa', txtype: 'deposit', date: '2026-12-28', amount: 100 }
    ],
    marketHistory: {},
    marketQuotes: {}
  };
  const points = vm.runInNewContext(source, {
    S,
    investmentAccountRecords: () => S.accounts,
    investmentAccountCash: account => Number(account.investmentCashBalance) || 0,
    holdingUnitsForValue: () => 0,
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    marketPriceInGBP: quote => Number(quote.price),
    Date
  })();
  assert.equal(points.find(point => point.date === '2026-12-28').totalValue, 100);
  assert.ok(points.every(point => point.totalValue < 1000), 'current £77,655 wrapper balance must not leak into historical points');
});

test('investment summary uses lifetime performance rather than saved account cash', () => {
  const start = investments.indexOf('function renderInvestmentStats()');
  const end = investments.indexOf('\nfunction renderOtherStats()', start);
  const source = investments.slice(start, end);
  assert.match(source, /investmentLifetimePerformance\(holdings\)/);
  assert.match(source, /const pl = performance\.unrealised/);
  assert.match(source, /realised gains\/losses \+ unrealised P&amp;L \+ dividends/);
  assert.doesNotMatch(source, /investmentAccountCash|current \+ cash/);
});

test('investment history sorts all columns, paginates, styles buys red and limits displayed precision', () => {
  const body = { innerHTML: '', setAttribute() {} };
  const pagination = { innerHTML: '' };
  const headings = ['date','action','investment','amount','buyPrice','shares','pnl','notes'].map(key => ({
    dataset: { sortKey: key, sortLabel: key }, setAttribute() {}, innerHTML: ''
  }));
  const context = {
    S: { transactions: Array.from({ length: 22 }, (_, index) => ({
      id: index + 1, txtype: index % 2 ? 'sell' : 'buy', source: 'investment',
      date: '2026-01-' + String(index + 1).padStart(2, '0'), desc: 'Holding ' + index,
      amount: 100 + index, buyPrice: 10.123456, shares: 1.234567, pnl: index,
      notes: 'trade ' + index
    })) },
    document: {
      getElementById: id => id === 'investmentHistoryBody' ? body : id === 'investmentHistoryPagination' ? pagination : null,
      querySelector: () => ({ closest: () => ({ querySelectorAll: () => headings }) })
    },
    investmentHistorySort: undefined,
    isValidInvestmentDate: () => true,
    escHtml: value => String(value ?? ''), fmt: value => '£' + value,
    fmtS: value => '£' + value, cls: () => 'pos',
    renderInvestmentHistoryNotes: value => value || '—'
  };
  const start = investments.indexOf('let investmentHistorySort =');
  const end = investments.indexOf('\nfunction renderStockTrend(', start);
  vm.runInNewContext(investments.slice(start, end), context);
  context.renderInvestmentHistory();
  assert.equal((body.innerHTML.match(/<tr>/g) || []).length, 20);
  assert.match(pagination.innerHTML, /Page 1 of 2/);
  assert.match(body.innerHTML, /p-buy/);
  assert.match(body.innerHTML, /10\.12/);
  assert.match(body.innerHTML, /1\.23/);
  assert.match(body.innerHTML, /investment-history-row-actions/);
  context.sortInvestmentHistory('action');
  assert.match(body.innerHTML, /p-buy/);
  assert.match(headings.find(item => item.dataset.sortKey === 'action').innerHTML, /Sort by action/);
});

test('investment summary-card text meets readable contrast on light card surfaces', () => {
  assert.match(qualityCss, /#page-investments #investmentStats \.stat-label,[\s\S]*?#page-investments #investmentStats \.stat-sub\{color:#46534b!important\}/);
  assert.match(qualityCss, /#page-investments #investmentStats \.stat-val\.pos\{color:#1f6b45!important\}/);
});


test('investment deposits auto-select the sole account, use a currency prefix, and keep withdrawal destructive styling', () => {
  assert.match(html, /class="ff money-field"><label for="investmentDepositAmount">Amount<\/label>[\s\S]*?<span class="currency">£<\/span>/);
  const depositForm = html.slice(html.indexOf('class="investment-deposit-form"'), html.indexOf('</section>', html.indexOf('class="investment-deposit-form"')));
  assert.doesNotMatch(depositForm, /class="field-hint"/);
  assert.match(html, /class="btn btn-danger" type="button" onclick="addInvestmentWithdrawal\(\)"/);
  assert.match(investments, /if \(accounts\.length === 1\) select\.value = String\(accounts\[0\]\.id\)/);
  assert.match(investments, /accounts\.length === 1 \? String\(accounts\[0\]\.id\)/);
  assert.match(investments, /function openInvestmentAccountSetup\(\)/);
  assert.doesNotMatch(investments, /investment-account-edit/);
});

test('Stocks and Shares ISA setup leaves opening cash and contributions to the Investments ledger', () => {
  assert.match(accounts, /const balance = isStocksIsa \? 0/);
  assert.match(accounts, /const contrib = isStocksIsa \? 0/);
  assert.match(accounts, /const show = isIsaType\(type\) && !isStocksIsa/);
  assert.match(accounts, /const showLifetime = type === 'help-to-buy-isa'/);
  assert.match(accounts, /const isStocksIsa = a\.type === 'stocks-isa' \|\| type === 'stocks-isa'/);
  assert.match(html, /id="investmentAccountPicker"/);
});


test('investment accounts auto-appear and can be hidden then restored without deleting source accounts', () => {
  assert.match(investments, /function visibleInvestmentAccountRecords\(\)/);
  assert.match(investments, /function setInvestmentAccountVisibility\(accountId, visible\)/);
  assert.match(investments, /S\.hiddenInvestmentAccountIds/);
  assert.match(html, /id="investmentAccountPicker"/);
  assert.match(html, /value="__create__">＋ Create account/);
  assert.match(investments, /data-investment-account-action="hide"/);
});

test('investment account panel places deposit entry before its history table', () => {
  const panel = html.slice(html.indexOf('id="investmentAccountsPanel"'), html.indexOf('</section>', html.indexOf('id="investmentAccountsPanel"')) + 10);
  assert.ok(panel.indexOf('investment-deposit-form') < panel.indexOf('class="table-wrap"'));
  assert.match(panel, /investmentAccountPicker/);
});

test('removing investment deposit or withdrawal history reverses the cash ledger and refreshes the chart', () => {
  const start = investments.indexOf('function deleteInvestmentHistory(sourceIndex)');
  const end = investments.indexOf('\n}', start) + 2;
  const fn = investments.slice(start, end);
  assert.match(fn, /const accountId = tx\.accountId \?\? \(tx\.source === 'investment-account' \? tx\.sourceId : null\)[\s\S]*?const accountCashEntry = accountId != null/);
  assert.match(fn, /applyInvestmentCashMovement\(account\.id, reversal\)/);
  assert.match(fn, /if \(accountCashEntry\) recordInvestmentPortfolioSnapshot\(\)/);
  assert.match(fn, /renderInvestmentCharts\(\)/);
});


test('investment account visibility changes only the panel selection and can be reversed', () => {
  const recordsStart = investments.indexOf('function investmentAccountRecords()');
  const recordsEnd = investments.indexOf('\nfunction investmentHoldingValue(', recordsStart);
  const visibilityStart = investments.indexOf('function visibleInvestmentAccountRecords()');
  const visibilityEnd = investments.indexOf('\nfunction toggleInvestmentAccountsArea()', visibilityStart);
  assert.ok(recordsStart >= 0 && recordsEnd > recordsStart);
  assert.ok(visibilityStart >= 0 && visibilityEnd > visibilityStart);
  const context = {
    S: { accounts: [
      { id: 1, type: 'stocks-isa', name: 'Stocks ISA' },
      { id: 2, type: 'investment', name: 'Brokerage' },
      { id: 3, type: 'help-to-buy-isa', name: 'Help to Buy' }
    ] },
    isIsaType: type => String(type).includes('isa'),
    save() {},
    renderInvestmentAccountsPanel() {},
    toast() {}
  };
  vm.runInNewContext(investments.slice(recordsStart, recordsEnd) + investments.slice(visibilityStart, visibilityEnd), context);
  assert.deepEqual(Array.from(context.visibleInvestmentAccountRecords(), account => account.id), [1, 2]);
  context.setInvestmentAccountVisibility(1, false);
  assert.deepEqual(Array.from(context.visibleInvestmentAccountRecords(), account => account.id), [2]);
  assert.equal(context.S.accounts.length, 3, 'hiding an account must not delete the underlying account');
  context.setInvestmentAccountVisibility(1, true);
  assert.deepEqual(Array.from(context.visibleInvestmentAccountRecords(), account => account.id), [1, 2]);
  assert.deepEqual(Array.from(context.S.hiddenInvestmentAccountIds), []);
});


test('deleting investment account deposits reverses cash and the correct ISA tax-year contribution', () => {
  const helperStart = investments.indexOf('function adjustInvestmentAccountSnapshotsForDeletedCashEntry(');
  const helperEnd = investments.indexOf('\nfunction selectSingleInvestmentAccount', helperStart);
  const deleteStart = investments.indexOf('function deleteInvestmentHistory(sourceIndex)');
  const deleteEnd = investments.indexOf('\nfunction renderInvestmentHistory()', deleteStart);
  const panelStart = investments.indexOf('function renderInvestmentAccountsPanel()');
  const panelEnd = investments.indexOf('\nfunction addInvestmentWithdrawal()', panelStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart && deleteStart >= 0 && deleteEnd > deleteStart && panelStart >= 0 && panelEnd > panelStart);
  const account = {
    id: 'isa-1', type: 'stocks-isa', investmentCashBalance: 500, balance: 500,
    contrib: 0, contribTaxYear: '2025-2026', contributionHistory: { '2024-2025': 125 }
  };
  const tx = {
    txtype: 'deposit', source: 'investment-account', sourceId: 'isa-1',
    amount: 125, date: '2025-03-10', snapshotCapturedAt: '2025-03-10T12:00:00.000Z', contributionBucket: 'current'
  };
  const laterTx = { txtype: 'withdrawal', source: 'investment-account', accountId: 'isa-1', amount: 20, date: '2025-03-20', snapshotCapturedAt: '2025-03-20T12:00:00.000Z', accountCashAfter: 400, accountValueAtRecord: 800 };
  let snapshotRecorded = false;
  const list = { innerHTML: '', onclick: null };
  const select = { value: 'isa-1', innerHTML: '', closest: () => ({ hidden: false }) };
  const picker = { innerHTML: '' };
  const nodes = { investmentAccountsList: list, investmentDepositAccount: select, investmentAccountPicker: picker };
  const context = {
    S: { accounts: [account], holdings: [], transactions: [tx, laterTx] },
    document: { getElementById: id => nodes[id] || null, querySelectorAll: () => [] },
    investmentAccountRecords: () => account ? [account] : [],
    investmentAccountDisplayCash: () => Number(account.investmentCashBalance) || 0,
    visibleInvestmentAccountRecords: () => account ? [account] : [],
    ensureInvestmentAccountCashBalances() {},
    investmentAccountCash: item => Number(item.investmentCashBalance) || 0,
    investmentHoldingValue: () => 0,
    fmt: value => '£' + Number(value).toFixed(2),
    escHtml: value => String(value),
    fmtDate: value => String(value),
    renderInvestmentAccountLedger() {},
    isIsaType: type => String(type).includes('isa'),
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    currentAccountTaxYear: date => {
      const year = date.getFullYear();
      const start = date.getMonth() > 3 || (date.getMonth() === 3 && date.getDate() >= 6) ? year : year - 1;
      return start + '-' + (start + 1);
    },
    applyInvestmentCashMovement: (id, amount) => { account.investmentCashBalance += amount; account.balance += amount; },
    recordInvestmentPortfolioSnapshot: () => { snapshotRecorded = true; },
    confirm: () => true, save() {}, renderInvestmentHistory() {},
    renderPortfolioSnapshot() {}, renderInvestmentCharts() {}, renderAccounts() {}, toast() {}
  };
  vm.runInNewContext(investments.slice(helperStart, helperEnd) + '\n' + investments.slice(deleteStart, deleteEnd) + '\n' + investments.slice(panelStart, panelEnd), context);
  context.deleteInvestmentHistory(0);
  assert.equal(account.investmentCashBalance, 375, 'cash must reverse even when the transaction only has sourceId');
  assert.equal(account.contributionHistory['2024-2025'], 0, 'the historical tax-year total must be reduced');
  assert.equal(context.S.transactions.length, 1);
  assert.equal(laterTx.accountCashAfter, 275, 'later cash-after snapshots must exclude the deleted deposit');
  assert.equal(laterTx.accountValueAtRecord, 675, 'later account-value snapshots must exclude the deleted deposit');
  assert.match(list.innerHTML, /Account value<\/span><strong>£375\.00/);
  assert.match(list.innerHTML, /Cash<\/span><strong>£375\.00/);
  assert.equal(snapshotRecorded, true);

  context.S.transactions.length = 0;
  account.contrib = 200;
  account.contribTaxYear = '2024-2025';
  context.S.transactions.push({ txtype: 'deposit', source: 'investment-account', accountId: 'isa-1', amount: 50, date: '2025-02-01', contributionBucket: 'current' });
  context.deleteInvestmentHistory(0);
  assert.equal(account.contrib, 150, 'current-year contributions must be reduced too');
});

test('portfolio value reconciles net deposits, realised gains, unrealised gains and dividends without stale account cash', () => {
  const start = investments.indexOf('function investmentLifetimePerformance(');
  const end = investments.indexOf('\n// ─── Heatmap', start);
  assert.ok(start >= 0 && end > start);
  const target = { innerHTML: '' };
  const context = {
    document: { getElementById: id => id === 'portfolioSnapshot' ? target : null },
    S: {
      holdings: [], dividends: [{ amount: 100 }],
      transactions: [
        { txtype: 'deposit', source: 'investment-account', accountId: 'isa-1', amount: 40000 },
        { txtype: 'withdrawal', source: 'investment-account', accountId: 'isa-1', amount: 1000 },
        { txtype: 'sell', source: 'investment', accountId: 'isa-1', amount: 1500, pnl: 300 }
      ]
    },
    computeWithLive: () => ({ invested: 500, current: 700 }),
    investmentAccountRecords: () => [{ id: 'isa-1' }],
    investmentAccountCash: () => 43000,
    getLivePrice: () => null, displayCcySymbol: () => '£',
    fmt2: value => Number(value).toFixed(2), toDisplayCcy: value => value,
    holdingUnitsForValue: () => 0, marketPriceInGBP: () => 0
  };
  vm.runInNewContext(investments.slice(start, end), context);
  context.renderPortfolioSnapshot();
  assert.match(target.innerHTML, /39600\.00/);
  assert.match(target.innerHTML, /Cash £38900\.00/);
  assert.match(target.innerHTML, /100\.00/);
  assert.doesNotMatch(target.innerHTML, /43000\.00 account cash/);
  assert.match(investments, /section\.hidden = holdings\.length === 0/);
  assert.match(html, /id="investmentHoldingChartsSection" hidden/);
});

test('investment account card details are collapsed by default and edit action is removed', () => {
  assert.match(investments, /data-investment-account-section-toggle aria-expanded="false"/);
  assert.match(investments, /investment-account-section-content" hidden/);
  assert.match(investments, /const sectionToggle = event\.target\?\.closest\?\.\('\[data-investment-account-section-toggle\]'\)/);
  assert.doesNotMatch(investments, /investment-account-edit/);
});

test('investment disclosures share one stable chevron geometry across pages', () => {
  assert.match(qualityCss, /#page-investments \.investment-deposit-form\{margin-bottom:16px\}/);
  assert.match(qualityCss, /#page-bills \.bills-quick-add-dropdown > summary::after/);
  assert.match(qualityCss, /#page-goals \.goals-quick-add-dropdown > summary::after/);
  assert.match(qualityCss, /\.form-disclosure summary::after/);
  assert.match(bills, /shared-toggle-chevron/);
  assert.match(bills, /aria-expanded="false"/);
});


test('stock and crypto renderers default to the saved holdings collection', () => {
  const start = investments.indexOf('function normalizeInvestmentHoldingRecord(');
  const end = investments.indexOf('\nfunction ensureInvestmentHoldingIds()', start);
  assert.ok(start >= 0 && end > start, 'investment record normalizer and safe reader must exist');
  const context = { S: { holdings: [
    { id: 'stock-1', name: 'Example stock', ticker: 'EXM', type: 'stocks', invested: 100, current: 120 },
    { id: 'coin-1', name: 'Example coin', ticker: 'EXM-USD', type: 'crypto', invested: 50, current: 60 }
  ] } };
  vm.runInNewContext(investments.slice(start, end), context);
  assert.deepEqual(Array.from(context.safeInvestmentRecords(), item => item.id), ['stock-1', 'coin-1']);
  assert.deepEqual(Array.from(context.safeInvestmentRecords().map(item => item.type)), ['stocks', 'crypto']);
});

test('holding charts show average cost overlays, selectable periods and an expanded view', () => {
  assert.match(investments, /let invHoldingChartPeriods = \{\}/);
  assert.match(investments, /Average cost per share/);
  assert.match(investments, /data-chart-action="period"/);
  assert.match(investments, /data-chart-action="expand"/);
  assert.match(investments, /\['1M','3M','6M','1Y'\]/);
  assert.match(qualityCss, /investment-holding-chart-card\.is-expanded/);
});

test('ISA allowance summary applies the shared £20,000 limit across adult wrappers', () => {
  assert.match(tax, /calculateAdultIsaAllowanceUsage\(relevant\)/);
  assert.match(tax, /Adult ISA allowance \(shared\)/);
  assert.match(tax, /Lifetime ISA also has its own £4,000 sub-limit/);
  assert.match(tax, /shared allowance/);
  assert.match(tax, /Math\.max\(0, adultLimit - adultUsed\)/);
});

test('page actions and rental form leave clearance for the fixed privacy eye control', () => {
  assert.match(qualityCss, /#page-properties > \.page-header \{ padding-right:78px; \}/);
  assert.match(qualityCss, /#page-pension > \.page-header \{ padding-right:78px; \}/);
  assert.match(qualityCss, /#page-personal-assets > \.page-header \{ padding-right:78px; \}/);
  assert.match(qualityCss, /#page-tax > \.page-header \{ padding-right:78px; \}/);
  assert.match(qualityCss, /form-modal-content #addRentedPropertyCard \.rented-home-form-grid/);
  assert.match(qualityCss, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});


test('additional investment purchases record broker and FX fees in cost basis and transaction metadata', () => {
  const start = investments.indexOf('function _addTx(');
  const end = investments.indexOf('\nfunction renderInvestmentAccountOptions', start);
  assert.ok(start >= 0 && end > start);
  const context = { S: { transactions: [] }, Date: { now: () => 100 } };
  vm.runInNewContext(investments.slice(start, end), context);
  context._addTx({ txtype: 'buy', date: '2027-01-01', desc: 'Buy shares', amount: 103, feeAmount: 2, fxFeeAmount: 1, notes: 'Fees recorded' });
  assert.equal(context.S.transactions[0].feeAmount, 2);
  assert.equal(context.S.transactions[0].fxFeeAmount, 1);
  assert.match(investments, /Broker \/ dealing fee in GBP/);
  assert.match(investments, /FX conversion fee in GBP/);
  assert.match(investments, /const addedCost = purchaseValueGBP \+ dealingFee \+ fxFee/);
  assert.match(html, /Net proceeds after fees/);
});


test('holding chart cards align value, P&L and a compact collapse control', () => {
  const start = investments.indexOf('function renderInvestmentCharts()');
  const end = investments.indexOf('function renderPortfolioSnapshot()', start);
  const renderer = investments.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(renderer, /investment-chart-value-block/);
  assert.match(renderer, /investment-chart-performance/);
  assert.match(renderer, /expanded \? '−' : '⤢'/);
  assert.doesNotMatch(renderer, /data-chart-action="buy"/);
  assert.match(renderer, /usePointStyle: false, boxWidth: 18, boxHeight: 2/);
  assert.match(qualityCss, /investment-chart-expand \{ position:absolute!important;top:10px;right:10px/);
});

test('adding units to an existing stock combines quantity and updates weighted average cost', () => {
  const start = investments.indexOf('function addSharesToHolding(');
  const end = investments.indexOf('\nfunction addHolding()', start);
  assert.ok(start >= 0 && end > start);
  const holding = { id: 'stock-1', name: 'Example plc', ticker: 'EXM', type: 'stocks', shares: '2', invested: 20, current: 30, buyPrice: 10, linkedAccountIds: [] };
  const prompts = ['3', '15', 'USD', '0.8', '1', '0', '2027-01-01'];
  const transactions = [];
  const context = {
    S: { holdings: [holding] },
    window: { prompt: () => prompts.shift() },
    parseMoney: value => Number(value),
    getLivePrice: () => null,
    ensureInvestmentAccountCashBalances: () => {},
    investmentAccountRecords: () => [],
    applyInvestmentCashMovement: () => {},
    _addTx: transaction => transactions.push(transaction),
    save: () => {},
    refreshInvestmentViews: () => {},
    toast: () => {},
    fmt: value => String(value),
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value)
  };
  vm.runInNewContext(investments.slice(start, end), context);
  assert.equal(context.addSharesToHolding('stock-1'), true);
  assert.equal(holding.shares, '5');
  assert.equal(holding.invested, 57);
  assert.equal(Number(holding.buyPrice), 11.4);
  assert.equal(holding.current, 66);
  assert.equal(transactions.length, 1, 'the new purchase remains a separate transaction');
  assert.equal(transactions[0].amount, 37);
  assert.equal(transactions[0].sourceId, 'stock-1');
  assert.equal(transactions[0].originalCurrency, 'USD');
  assert.equal(transactions[0].originalAmount, 45);
  assert.equal(transactions[0].fxRateToGBP, 0.8);
  assert.equal(transactions[0].date, '2027-01-01');
});

test('stock holding row actions no longer include buy or dividend shortcuts', () => {
  const start = investments.indexOf('function renderStocksHoldings()');
  const end = investments.indexOf('function renderCryptoHoldings()', start);
  const renderer = investments.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(renderer, /addSharesToHolding\(/);
  assert.doesNotMatch(renderer, /logDividendForHolding\(/);
  assert.match(renderer, /openEditHolding\(/);
  assert.match(renderer, /deleteHolding\(/);
});


test('duplicate stock lots merge into one position while their transactions remain separate', () => {
  const start = investments.indexOf('function consolidateDuplicateMarketHoldings()');
  const end = investments.indexOf('\nfunction ensureInvestmentHoldingIds()', start);
  const ensureStart = end;
  const ensureEnd = investments.indexOf('\nfunction renderInvestments()', ensureStart);
  assert.ok(start >= 0 && end > start && ensureEnd > ensureStart);
  const context = {
    S: {
      holdings: [
        { id: 'lot-a', name: 'SpaceX', ticker: 'SPCX', type: 'stocks', shares: '10', invested: 1500, current: 1700, buyDate: '2027-01-01', linkedAccountIds: ['isa-a'] },
        { id: 'lot-b', name: 'SpaceX', ticker: 'SPCX', type: 'stocks', shares: '20', invested: 5000, current: 5200, buyDate: '2027-01-03', linkedAccountIds: ['isa-a'] },
        { id: 'lot-c', name: 'SpaceX', ticker: 'SPCX', type: 'stocks', shares: '5', invested: 1000, current: 1100, buyDate: '2027-01-02', linkedAccountIds: ['isa-b'] }
      ],
      transactions: [
        { id: 1, txtype: 'opening', source: 'investment', sourceId: 'lot-a', amount: 1500, date: '2027-01-01' },
        { id: 2, txtype: 'opening', source: 'investment', sourceId: 'lot-b', amount: 5000, date: '2027-01-03' }
      ],
      dividends: []
    },
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value)
  };
  vm.runInNewContext(investments.slice(start, end) + investments.slice(ensureStart, ensureEnd), context);
  context.ensureInvestmentHoldingIds();
  assert.equal(context.S.holdings.length, 2, 'same ticker in different accounts remains separate');
  const combined = context.S.holdings.find(item => item.id === 'lot-a');
  assert.equal(combined.shares, '30');
  assert.equal(combined.invested, 6500);
  assert.equal(combined.current, 6900);
  assert.equal(Number(combined.buyPrice), 6500 / 30);
  assert.equal(combined.buyDate, '2027-01-01');
  assert.equal(context.S.transactions.length, 2, 'both purchase records remain in the ledger');
  assert.deepEqual(Array.from(context.S.transactions, tx => tx.sourceId), ['lot-a', 'lot-a']);
});

test('investment history transaction dates can be edited without combining the rows', () => {
  const start = investments.indexOf('function updateInvestmentTransactionDate(');
  const end = investments.indexOf('\nfunction renderInvestmentHistory()', start);
  assert.ok(start >= 0 && end > start);
  const holding = { id: 'stock-a', buyDate: '2027-01-01' };
  const transactions = [
    { id: 1, txtype: 'buy', date: '2027-01-01', source: 'investment', sourceId: 'stock-a' },
    { id: 2, txtype: 'buy', date: '2027-01-05', source: 'investment', sourceId: 'stock-a' }
  ];
  const context = {
    S: { transactions, holdings: [holding] },
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    _findHoldingById: id => id === holding.id ? holding : null,
    save: () => {},
    refreshInvestmentViews: () => {},
    toast: () => {}
  };
  vm.runInNewContext(investments.slice(start, end), context);
  assert.equal(context.updateInvestmentTransactionDate(1, '2026-12-20'), true);
  assert.equal(transactions[1].date, '2026-12-20');
  assert.equal(holding.buyDate, '2026-12-20');
  assert.equal(transactions.length, 2);
});

test('new stock and crypto inline entries expose editable transaction dates', () => {
  assert.match(html, /id="stockInlineDate" type="date"/);
  assert.match(html, /id="cryptoInlineDate" type="date"/);
  assert.match(html, /<input type="date" id="hBuyDate"(?![^>]*readonly)/);
  assert.match(html, /<input type="date" id="qhBuyDate"(?![^>]*readonly)/);
  assert.match(investments, /field\('Date'\)\?\.value/);
  assert.match(investments, /updateInvestmentTransactionDate\(\$\{sourceIndex\}, this\.value\)/);
});


test('adding a second inline lot updates the existing stock position and keeps a separate ledger row', () => {
  const helperStart = investments.indexOf('function consolidateDuplicateMarketHoldings()');
  const ensureStart = investments.indexOf('function ensureInvestmentHoldingIds()', helperStart);
  const ensureEnd = investments.indexOf('\nfunction renderInvestments()', ensureStart);
  const addStart = investments.indexOf('function addInlineHolding(kind)');
  const addEnd = investments.indexOf('\nfunction _holdingIdMatches', addStart);
  assert.ok(helperStart >= 0 && ensureStart > helperStart && ensureEnd > ensureStart && addStart >= 0 && addEnd > addStart);
  const holding = { id: 'space-x', name: 'SpaceX', ticker: 'SPCX', type: 'stocks', shares: '10', invested: 1500, current: 1700, buyDate: '2027-01-01', wrapper: 'GIA', linkedAccountIds: [] };
  const transactions = [{ id: 1, txtype: 'buy', date: '2027-01-01', desc: 'Bought SpaceX (SPCX)', amount: 1500, source: 'investment', sourceId: 'space-x' }];
  const fields = {
    stockInlineName: { value: 'SpaceX' }, stockInlineTicker: { value: 'SPCX' },
    stockInlineInvested: { value: '5000' },
    stockInlineShares: { value: '20' }, stockInlineDate: { value: '2027-01-03' }
  };
  const context = {
    S: { holdings: [holding], transactions },
    document: { getElementById: id => fields[id] || null },
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    isValidMarketEntry: (ticker, price, units) => Boolean(ticker) && Number(units) > 0,
    defaultInvestmentAccountIdsForHolding: () => [],
    investmentAccountRecords: () => [],
    nextHoldingId: () => 'new-space-x-lot',
    parseMoney: value => Number(value),
    applyInvestmentCashMovement: () => {},
    _addTx: tx => transactions.unshift({ id: 2, ...tx }),
    save: () => {},
    refreshInvestmentViews: () => {},
    toast: () => {}
  };
  vm.runInNewContext(
    investments.slice(helperStart, ensureStart) +
    investments.slice(ensureStart, ensureEnd) +
    investments.slice(addStart, addEnd),
    context
  );
  assert.equal(context.addInlineHolding('stocks'), true);
  assert.equal(context.S.holdings.length, 1);
  assert.equal(holding.shares, '30');
  assert.equal(holding.invested, 6500);
  assert.equal(holding.current, 6700);
  assert.equal(Number(holding.buyPrice), 6500 / 30);
  assert.equal(transactions.length, 2);
  assert.deepEqual(Array.from(transactions, tx => tx.date).sort(), ['2027-01-01', '2027-01-03']);
  assert.ok(transactions.every(tx => tx.sourceId === 'space-x'));
});


test('bill payment history remains complete when person or category filters are active', () => {
  const renderStart = bills.indexOf('function renderBills()');
  const renderEnd = bills.indexOf('\nlet _billPersonIdx', renderStart);
  const render = bills.slice(renderStart, renderEnd);
  assert.match(render, /renderBillsHistory\(\)/);
  assert.doesNotMatch(render, /renderBillsHistory\(bills\)/);
});

test('investment share trades are excluded from bank transaction activity', () => {
  const start = transactions.indexOf('function _getManualTransactions()');
  const end = transactions.indexOf('\nfunction generateAllTransactions()', start);
  const manual = transactions.slice(start, end);
  assert.match(manual, /tx\?\.source === 'investment'/);
  assert.match(manual, /investment-ledger events/);
});

test('investment history columns are sortable and default to newest date first', () => {
  assert.match(investments, /let investmentHistorySort = \{ key: 'date', direction: 'desc' \}/);
  assert.match(investments, /function sortInvestmentHistory\(key\)/);
  assert.match(investments, /updateInvestmentHistorySortHeadings\(\)/);
  assert.match(investments, /investmentHistorySort\.direction === 'asc' \? comparison : -comparison/);
  for (const key of ['date', 'action', 'investment', 'amount', 'buyPrice', 'shares', 'pnl', 'notes']) {
    assert.match(html, new RegExp('data-sort-key="' + key + '"'));
  }
});

test('investment history contains share purchases and sales, not account cash movements', () => {
  const start = investments.indexOf('function renderInvestmentHistory()');
  const end = investments.indexOf('\nfunction renderStockTrend', start);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /\['buy', 'sell'\]\.includes/);
  assert.match(renderer, /tx\.source === 'investment'.*opening/s);
  assert.doesNotMatch(renderer, /investment-account/);
  assert.match(renderer, /type === 'sell' && pnl != null \? fmtS\(pnl\) : '—'/);
});

test('holding chart shows live profit and loss and expands in normal document flow', () => {
  assert.match(investments, /const holdingPnl = value - invested/);
  assert.match(investments, /holdingPnlPct\.toFixed\(2\)/);
  assert.match(qualityCss, /investment-holding-chart-card\.is-expanded \{ position:relative;inset:auto/);
  assert.match(qualityCss, /investment-chart-performance/);
});


test('investment transaction writer preserves share and original-currency purchase details', () => {
  const context = { S: { transactions: [] }, Date: { now: () => 123 }, Number, String, Array, Object };
  const writer = vm.runInNewContext(investments.slice(investments.indexOf('function _addTx('), investments.indexOf('\nfunction renderInvestmentAccountOptions')) + '\n_addTx', context);
  writer({ txtype: 'buy', date: '2026-12-31', desc: 'Bought test', amount: 250, shares: 2.5, buyPrice: 100, originalCurrency: 'USD', originalUnitPrice: 125, originalAmount: 312.5, fxRateToGBP: 0.8 });
  assert.deepEqual(JSON.parse(JSON.stringify(context.S.transactions[0])), {
    id: 123, txtype: 'buy', date: '2026-12-31', desc: 'Bought test', amount: 250, pnl: 0, notes: '',
    shares: 2.5, buyPrice: 100, originalCurrency: 'USD', originalUnitPrice: 125, originalAmount: 312.5, fxRateToGBP: 0.8
  });
});

test('sell all remaining shares button fills the quantity field without submitting a sale', () => {
  const holding = { id: 'holding-1', shares: '12.345' };
  const field = { value: '', focus() { this.focused = true; } };
  const context = { editingId: 'holding-1', _findHoldingById: () => holding, document: { getElementById: id => id === 'editSellQuantity' ? field : null }, toast() {} };
  const fn = vm.runInNewContext(investments.slice(investments.indexOf('function setSellAllRemainingShares()'), investments.indexOf('\nfunction markHoldingAsSold')) + '\nsetSellAllRemainingShares', context);
  assert.equal(fn(), true);
  assert.equal(field.value, '12.345');
  assert.equal(field.focused, true);
});

test('editing an aggregated holding does not overwrite one of multiple historical purchases', () => {
  const first = { source: 'investment', sourceId: 'holding-1', txtype: 'buy', amount: 2000 };
  const second = { source: 'investment', sourceId: 'holding-1', txtype: 'buy', amount: 3000 };
  const context = { S: { transactions: [first, second] }, String, Number, Array };
  const fn = vm.runInNewContext(investments.slice(investments.indexOf('function syncInvestmentPurchaseTransaction('), investments.indexOf('\nfunction isValidMarketEntry')) + '\nsyncInvestmentPurchaseTransaction', context);
  assert.equal(fn({ id: 'holding-1', name: 'Tesla', ticker: 'TSLA', invested: 4000, shares: '20', buyPrice: '200' }, { invested: 5000 }), false);
  assert.equal(first.amount, 2000);
  assert.equal(second.amount, 3000);
});

test('partial investment sales allocate invested cost proportionally and retain remaining units', () => {
  assert.match(investments, /function sellHolding\(\)[\s\S]*?const disposedCost = oldInvested \* fraction/);
  assert.match(investments, /h\.invested = Math\.max\(0, oldInvested - disposedCost\)/);
  assert.match(investments, /saleQuantity: quantity/);
  assert.match(html, /id="editSellQuantity"/);
  assert.match(investments, /function markHoldingAsSold\(id\)/);
});

test('dividend payments can be linked to an account and deletion reverses the cash movement', () => {
  assert.match(html, /id="divAccount"/);
  assert.match(investments, /accountId: account\.id/);
  assert.match(investments, /source: 'dividend'/);
  assert.match(investments, /deleted\.accountId != null/);
});

test('investment history uses an accessible in-app edit form rather than browser prompts', () => {
  assert.match(investments, /function editInvestmentHistoryEntry\(sourceIndex\)/);
  assert.match(investments, /function saveInvestmentHistoryEntry\(\)/);
  assert.match(investments, /investmentHistoryEditAmount/);
  assert.doesNotMatch(investments.slice(investments.indexOf('function editInvestmentHistoryEntry('), investments.indexOf('function renderInvestmentHistory()')), /window\.prompt/);
  assert.match(html, /id="investmentHistoryEditModal"/);
  for (const field of ['Date', 'Account', 'Amount', 'Shares', 'Price', 'Description', 'Notes']) assert.match(html, new RegExp('id="investmentHistoryEdit' + field + '"'));
  assert.match(html, /onclick="saveInvestmentHistoryEntry\(\)"/);
  assert.doesNotMatch(investments, /notes: 'Inline entry'/);
});


test('partial sale reduces the open cost pool and records the disposed basis and realised gain', () => {
  const holding = { id: 'pool-1', name: 'Index fund', ticker: 'VUSA.L', shares: '10', invested: 1000, current: 1200, linkedAccountIds: [] };
  const S = { holdings: [holding], closedHoldings: [], transactions: [] };
  const fields = { editSellQuantity: { value: '2' }, editSellPrice: { value: '' }, editSellDate: { value: '2026-12-31' }, editSellTotal: { value: '300' } };
  const context = {
    S, editingId: 'pool-1', document: { getElementById: id => fields[id] || null },
    _findHoldingById: id => String(id) === 'pool-1' ? holding : null,
    _holdingIdMatches: (item, id) => String(item.id) === String(id),
    parseMoney: value => Number(String(value).replace(/[£$,]/g, '')),
    _addTx: tx => S.transactions.unshift(tx), applyInvestmentCashMovement() {},
    save() {}, closeModal() {}, renderHoldings() {}, renderStocksHoldings() {}, renderCryptoHoldings() {},
    renderClosed() {}, renderOverview() {}, renderOverviewCharts() {}, renderPortfolioSnapshot() {}, renderHeatmap() {}, renderInvestmentHistory() {},
    fmt: value => String(value), fmtS: value => String(value), toast() {}
  };
  const dateStart = investments.indexOf('function isValidInvestmentDate(');
  const dateEnd = investments.indexOf('\nfunction syncInvestmentPurchaseTransaction', dateStart);
  const saleStart = investments.indexOf('function sellHolding() {');
  const saleEnd = investments.indexOf('\n}', saleStart) + 2;
  const run = vm.runInNewContext(investments.slice(dateStart, dateEnd) + '\n' + investments.slice(saleStart, saleEnd) + '\nsellHolding', context);
  run();
  assert.equal(holding.shares, '8');
  assert.equal(holding.invested, 800);
  assert.equal(holding.current, 960);
  assert.equal(S.closedHoldings[0].shares, '2');
  assert.equal(S.closedHoldings[0].invested, 200);
  assert.equal(S.closedHoldings[0].soldFor, 300);
  assert.equal(S.transactions[0].pnl, 100);
});


test('investment tables collapse optional columns to fit mobile viewports', () => {
  assert.match(qualityCss, /max-width:640px/);
  assert.match(qualityCss, /table-layout:fixed/);
  assert.match(qualityCss, /table-wrap:has\(#holdingsBody\)/);
  assert.match(qualityCss, /table-wrap:has\(#investmentHistoryBody\)/);
  assert.match(html, /quality-pass\.css\?v=20270102-debts-header-desktop-actions-12/);
});


test('editing a sale date keeps the closed-position record in sync', () => {
  assert.match(investments, /closed\.sellDate = nextDate/);
});


test('global boot skeleton hides uninitialized app content until DOM readiness', () => {
  assert.match(html, /id="appBootSkeleton" role="status"/);
  assert.match(html, /html:not\(\.app-ready\) #appBootSkeleton/);
  assert.match(html, /html:not\(\.app-ready\) \.app\{visibility:hidden\}/);
  assert.match(html, /finance:app-ready/);
});


test('editing a buy history amount updates the linked holding cost pool and cash ledger through the edit form', () => {
  const holding = { id: 'edit-pool', shares: '10', invested: 100, buyPrice: '10' };
  const tx = { id: 'buy-edit-1', source: 'investment', sourceId: 'edit-pool', txtype: 'buy', amount: 100, date: '2026-12-31', accountId: 'broker-1', desc: 'Bought fund', notes: '' };
  const S = { holdings: [holding], closedHoldings: [], transactions: [tx] };
  const fields = {
    investmentHistoryEditModal: { classList: { remove() {} } },
    investmentHistoryEditAmount: { value: '150', focus() {} },
    investmentHistoryEditDescription: { value: 'Bought fund adjusted' },
    investmentHistoryEditNotes: { value: 'Updated cost basis' },
    investmentHistoryEditDate: { value: '2026-12-31' },
    investmentHistoryEditShares: { value: '10' },
    investmentHistoryEditPrice: { value: '10' },
    investmentHistoryEditAccount: { value: 'broker-1', innerHTML: '', set value(v) { this._value = v; }, get value() { return this._value; } }
  };
  const cashMovements = [];
  const messages = [];
  const context = {
    S, editingInvestmentHistoryIndex: 0,
    document: { getElementById: id => fields[id] || null },
    _findHoldingById: id => String(id) === holding.id ? holding : null,
    parseMoney: value => Number(String(value).replace(/[£$,]/g, '')),
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    investmentAccountRecords: () => [{ id: 'broker-1', name: 'Broker' }],
    investmentAccountDisplayCash: () => 0,
    escHtml: value => String(value),
    applyInvestmentCashMovement: (id, amount) => cashMovements.push([id, amount]),
    closeModal() {}, save() {}, refreshInvestmentViews() {}, toast: message => messages.push(message)
  };
  const start = investments.indexOf('let editingInvestmentHistoryIndex = null;');
  const end = investments.indexOf('function renderInvestmentHistory()', start);
  const editor = vm.runInNewContext(investments.slice(start, end) + '\n({ editInvestmentHistoryEntry, saveInvestmentHistoryEntry })', context);
  editor.editInvestmentHistoryEntry(0);
  assert.equal(fields.investmentHistoryEditAmount.value, '100');
  fields.investmentHistoryEditAmount.value = '150';
  fields.investmentHistoryEditDescription.value = 'Bought fund adjusted';
  fields.investmentHistoryEditNotes.value = 'Updated cost basis';
  assert.equal(editor.saveInvestmentHistoryEntry(), true, messages.join('; ') || 'no validation message was emitted');
  assert.equal(tx.amount, 150);
  assert.equal(tx.desc, 'Bought fund adjusted');
  assert.equal(tx.notes, 'Updated cost basis');
  assert.equal(holding.invested, 150);
  assert.equal(holding.buyPrice, '15');
  assert.deepEqual(cashMovements, [['broker-1', -50]]);
});


test('investment history is limited to individual share purchases and sales', () => {
  const start = investments.indexOf('function renderInvestmentHistory()');
  const end = investments.indexOf('\nfunction renderStockTrend', start);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /\['buy', 'sell'\]\.includes/);
  assert.match(renderer, /tx\.source === 'investment'.*opening/s);
  assert.doesNotMatch(renderer, /investment-account/);
  assert.match(renderer, /type === 'sell' && pnl != null \? fmtS\(pnl\) : '—'/);
});

test('all holdings table shows average cost and reveals every merged purchase date on demand', () => {
  const start = investments.indexOf('function renderInvestments()');
  const end = investments.indexOf('function renderInvestmentHistoryNotes', start);
  const renderer = investments.slice(start, end);
  assert.match(html, /<th>Avg\. buy price \(£\)<\/th>/);
  assert.doesNotMatch(html.slice(html.indexOf('id="holdingsBody"') - 1400, html.indexOf('id="holdingsBody"')), /Buy date/);
  assert.match(renderer, /holdingPurchaseDatesMarkup\(h\)/);
  assert.match(investments, /function holdingPurchaseDatesMarkup\(holding\)/);
  assert.match(investments, /purchases\.length < 2/);
  assert.match(investments, /'buy', 'opening'/);
});

test('one connected investment account is omitted from holding rows and opening entries are purchases in account activity', () => {
  assert.match(investments, /if \(availableAccounts\.length === 1\) return ''/);
  assert.match(investments, /\['buy', 'opening'\]\.includes\(kind\) \? 'Purchase'/);
  assert.match(investments, /\['buy', 'opening'\]\.includes\(kind\)/);
});

test('holding chart uses its P&L summary, compact collapse icon and line-style legend', () => {
  const start = investments.indexOf('function renderInvestmentCharts()');
  const end = investments.indexOf('// ─── Portfolio snapshot bar', start);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /investment-chart-value-block/);
  assert.match(renderer, /investment-chart-performance/);
  assert.match(renderer, /expanded \? '−' : '⤢'/);
  assert.doesNotMatch(renderer, /data-chart-action="buy"/);
  assert.match(renderer, /usePointStyle: false, boxWidth: 18, boxHeight: 2/);
});

test('portfolio chart uses the reconstructed transaction and market-history timeline', () => {
  const start = investments.indexOf('function renderInvestmentCharts()');
  const end = investments.indexOf('// ─── Portfolio snapshot bar', start);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /buildInvestmentPortfolioTimeline\(\)/);
  assert.match(renderer, /timeline\.map\(point => String\(point\.date\)\)/);
  assert.match(renderer, /investmentPortfolioTradeEvents/);
  assert.match(renderer, /id: 'investmentTradeTimeline'/);
  assert.match(renderer, /yAlign: 'bottom'/);
});

test('portfolio valuation chart reuses its chart instance when refreshed instead of rebuilding it', () => {
  const start = investments.indexOf('function renderInvestmentCharts()');
  const end = investments.indexOf('// ─── Portfolio snapshot bar', start);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /invPortfolioChart\.update\('none'\)/);
  assert.match(renderer, /\$investmentTradeEvents = tradeEvents/);
  assert.match(renderer, /if \(invPortfolioChart && invPortfolioChart\.canvas !== canvas\)/);
  assert.doesNotMatch(renderer.slice(0, renderer.indexOf('const timeline')), /invPortfolioChart\.destroy\(\)/);
});


test('investment account cash-after values are reconstructed by transaction date, including intervening trades', () => {
  const rows = [
    { txtype: 'deposit', date: '2026-11-01', amount: 5000, source: 'investment-account', accountId: 't212' },
    { txtype: 'deposit', date: '2026-10-10', amount: 5000, source: 'investment-account', accountId: 't212' },
    { txtype: 'buy', date: '2026-08-01', amount: 10000, source: 'investment', accountId: 't212' },
    { txtype: 'deposit', date: '2026-07-20', amount: 4000, source: 'investment-account', accountId: 't212' },
    { txtype: 'withdrawal', date: '2026-06-01', amount: 1000, source: 'investment-account', accountId: 't212' },
    { txtype: 'deposit', date: '2026-06-01', amount: 2000, source: 'investment-account', accountId: 't212' }
  ];
  const context = {};
  const start = investments.indexOf('function investmentAccountLedgerCashAfter(');
  const end = investments.indexOf('\nfunction renderInvestmentAccountLedger()', start);
  const calculate = vm.runInNewContext(investments.slice(start, end) + '\ninvestmentAccountLedgerCashAfter', context);
  // This history is net contributions only; share trades do not reduce the contribution total.
  const result = calculate(rows, 't212', 5000);
  assert.equal(result.get(rows[0]), 15000);
  assert.equal(result.get(rows[1]), 10000);
  assert.equal(result.get(rows[3]), 5000);
  // Same-day deposit and withdrawal show end-of-day cash for that date.
  assert.equal(result.get(rows[4]), 1000);
  assert.equal(result.get(rows[5]), 1000);
});

test('deposit-only investment cash history ignores a stale current balance and accumulates deposits chronologically', () => {
  const rows = [
    ['2026-11-01', 5000], ['2026-10-10', 5000], ['2026-07-20', 4000],
    ['2026-03-23', 1000], ['2025-11-11', 5000], ['2025-04-07', 2000],
    ['2025-01-15', 1000], ['2025-01-12', 2000], ['2024-09-11', 5000],
    ['2024-07-11', 3000], ['2024-07-10', 2000], ['2024-02-09', 2000],
    ['2024-02-06', 2000]
  ].map(([date, amount]) => ({ date, amount, txtype: 'deposit', source: 'investment-account', accountId: 't212' }));
  const start = investments.indexOf('function investmentAccountLedgerCashAfter(');
  const end = investments.indexOf('\nfunction renderInvestmentAccountLedger()', start);
  const calculate = vm.runInNewContext(investments.slice(start, end) + '\ninvestmentAccountLedgerCashAfter');
  const result = calculate(rows, 't212', 28512);
  const chronological = rows.slice().reverse();
  let expected = 0;
  chronological.forEach(tx => {
    expected += tx.amount;
    assert.equal(result.get(tx), expected);
  });
  assert.equal(expected, 39000);
});

test('investment account cash-after reconstruction ignores transactions for other accounts and non-cash transaction types', () => {
  const rows = [
    { txtype: 'deposit', date: '2026-01-01', amount: 1000, source: 'investment-account', accountId: 'a' },
    { txtype: 'deposit', date: '2026-02-01', amount: 9000, source: 'investment-account', accountId: 'b' },
    { txtype: 'deposit', date: '2026-03-01', amount: 500, source: 'dividend', accountId: 'a' },
    { txtype: 'interest', date: '2026-04-01', amount: 100, source: 'investment-account', accountId: 'a' }
  ];
  const start = investments.indexOf('function investmentAccountLedgerCashAfter(');
  const end = investments.indexOf('\nfunction renderInvestmentAccountLedger()', start);
  const calculate = vm.runInNewContext(investments.slice(start, end) + '\ninvestmentAccountLedgerCashAfter');
  const result = calculate(rows, 'a', 1500);
  assert.equal(result.get(rows[0]), 1000);
  assert.equal(result.has(rows[1]), false);
});

test('investment cash reconciles from deposits when a stale deleted holding is no longer linked', () => {
  const start = investments.indexOf('function ensureInvestmentAccountCashBalances()');
  const end = investments.indexOf('\nfunction investmentAccountCash(', start);
  const source = investments.slice(start, end);
  assert.match(source, /const linkedHoldings = .*filter/);
  assert.match(source, /const cashTransactions = accountTransactions\.filter/);
  assert.match(source, /!linkedHoldings\.length && cashTransactions\.length && !hasTradeHistory/);
  assert.match(source, /account\.investmentCashBalance = ledgerCash/);
  assert.match(source, /account\.balance = ledgerCash/);
});


test('monthly cash-flow chart uses consolidated generated transactions and excludes investment/internal transfers', () => {
  let chartConfig = null;
  const canvas = { style: {}, closest: () => ({ querySelector: () => ({ style: { display: 'none' } }) }) };
  class Chart { constructor(_canvas, config) { chartConfig = config; } destroy() {} }
  const date = new Date();
  const currentMonth = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-10';
  const context = {
    Date, Chart, cashFlowChart: null, S: { transactions: [] },
    generateAllTransactions: () => [
      { date: currentMonth, amount: 3200, txtype: 'income', source: 'salary' },
      { date: currentMonth, amount: -900, txtype: 'payment', source: 'bill' },
      { date: currentMonth, amount: -250, txtype: 'payment', source: 'debt' },
      { date: currentMonth, amount: -500, txtype: 'buy', source: 'investment' },
      { date: currentMonth, amount: -200, txtype: 'transfer', source: 'manual' },
      { date: currentMonth, amount: 100, txtype: 'deposit', source: 'investment-account' }
    ],
    document: { getElementById: id => id === 'cashFlowChart' ? canvas : null },
    fmt: value => String(value)
  };
  vm.runInNewContext(overview, context);
  context._renderMonthlyCashFlow();
  assert.equal(chartConfig.data.datasets[0].data.at(-1), 3200);
  assert.equal(chartConfig.data.datasets[1].data.at(-1), 1150);
});

test('transaction creation preserves investment share quantity and calculated buy price', () => {
  const context = { S: { transactions: [] } };
  const start = transactions.indexOf('function _addTx(');
  const end = transactions.indexOf('function _parseLocalDate', start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(transactions.slice(start, end), context);
  context._addTx({
    txtype: 'buy', date: '2027-01-02', desc: 'Bought Tesla (TSLA)',
    amount: 1000, shares: 4, buyPrice: 250, source: 'investment', sourceId: 'holding-1'
  });
  assert.equal(context.S.transactions[0].shares, 4);
  assert.equal(context.S.transactions[0].buyPrice, 250);
});


test('investment chart trade-event key is limited to the ten latest trades and labels the selection', () => {
  assert.match(investments, /const recentTradeEvents = tradeEvents\.slice\(-10\)/);
  assert.match(investments, /investment-chart-key/);
  assert.match(investments, /Recent transactions/);
  assert.match(investments, /recentTradeEvents\.slice\(\)\.reverse\(\)/);
  assert.match(investments, /\['1M','3M','6M','1Y'\]\.map\(value =>/);
  assert.doesNotMatch(investments, /\['1M','3M','6M','1Y','ALL'\]/);
});

test('portfolio snapshot separates cash and current holdings and shows lifetime return and dividends', () => {
  const start = investments.indexOf('function renderPortfolioSnapshot()');
  const end = investments.indexOf('// ─── Heatmap', start);
  const renderer = investments.slice(start, end);
  for (const label of ['Cash', 'Current holdings value', 'Current Holdings P&amp;L', 'Lifetime P&amp;L', 'Lifetime Return %', 'Dividends received']) {
    assert.ok(renderer.includes(label), 'missing snapshot card: ' + label);
  }
  assert.match(renderer, /snap-card snap-accent snap-portfolio-value/);
  assert.match(renderer, /snap-card snap-green/);
  assert.match(renderer, /performance\.portfolioValue/);
  assert.match(renderer, /investmentAccountRecords\(\)\.reduce/);
  assert.match(qualityCss, /#b9843c/);
  assert.match(qualityCss, /grid-template-columns:minmax\(0,1fr\)/);
  assert.match(qualityCss, /margin:0!important/);
});

test('liquid assets show only Trading 212 ISA cash while retaining linked investments in total assets', () => {
  const context = {
    S: {
      accounts: [{ id: 't212', name: 'Trading 212 ISA', type: 'stocks-isa', balance: 61585, investmentCashBalance: 61585 }],
      holdings: [{ id: 'fund-1', name: 'ETF', ticker: 'VUSA.L', invested: 50000, current: 60000, shares: '100', linkedAccountIds: ['t212'] }],
      properties: [], personalAssets: [], debts: [], premiumBonds: { amount: 0 }, transactions: []
    },
    overviewHoldingCurrentValue: holding => Number(holding.current) || 0,
    isIsaType: type => String(type).includes('isa'),
    getPersonalAssetFinanceBalance: () => 0
  };
  vm.runInNewContext(overview, context);
  const result = context.computeOverviewFinancials();
  assert.equal(context.overviewAllocationAccountValue(context.S.accounts[0]), 1585);
  assert.equal(result.isaBal, 1585);
  assert.equal(result.totCur, 60000);
  assert.equal(result.totalAssets, 61585);
});


test('overview uses portfolio-ledger cash instead of stale Trading 212 wrapper balances', () => {
  const context = {
    S: {
      accounts: [{ id: 't212', name: 'Trading 212 ISA', type: 'stocks-isa', balance: 101738, investmentCashBalance: 77655 }],
      holdings: [{ id: 'fund-1', name: 'ETF', ticker: 'VUSA.L', invested: 15000, current: 16070.60, shares: '100', linkedAccountIds: ['t212'] }],
      properties: [], personalAssets: [], debts: [], premiumBonds: { amount: 0 }, transactions: []
    },
    overviewHoldingCurrentValue: holding => Number(holding.current) || 0,
    investmentAccountDisplayCash: () => 34640.26,
    isIsaType: type => String(type).includes('isa'),
    getPersonalAssetFinanceBalance: () => 0
  };
  vm.runInNewContext(overview, context);
  const result = context.computeOverviewFinancials();
  assert.equal(context.overviewAllocationAccountValue(context.S.accounts[0]), 34640.26);
  assert.equal(result.isaBal, 34640.26);
  assert.equal(result.totCur, 16070.60);
  assert.equal(result.totalAssets, 50710.86);
});


test('portfolio chart includes deposit and withdrawal markers and transaction-level tooltip details', () => {
  const start = investments.indexOf('function buildInvestmentPortfolioTimeline()');
  const end = investments.indexOf('// ─── Portfolio snapshot bar', start);
  const chartCode = investments.slice(start, end);
  assert.match(chartCode, /cashBaseline = new Map\(accounts\.map\(account => \[String\(account\.id\), 0\]\)\)/);
  assert.match(chartCode, /\['deposit', 'withdrawal', 'buy', 'opening', 'sell', 'dividend', 'interest'\]/);
  const rendererStart = investments.indexOf('function renderInvestmentCharts()');
  const rendererEnd = investments.indexOf('// ─── Portfolio snapshot bar', rendererStart);
  const renderer = investments.slice(rendererStart, rendererEnd);
  assert.match(renderer, /investment-chart-key/);
  assert.match(renderer, /recentTradeEvents\.slice\(\)\.reverse\(\)/);
  assert.match(renderer, /afterBody: items =>/);
  assert.match(renderer, /eventNames\[event\.type\]/);
  assert.match(chartCode, /deposit: 'Deposit'/);
  assert.match(renderer, /backgroundColor: '#163b2a'/);
  assert.match(renderer, /position: 'nearest', yAlign: 'bottom', clamp: true/);
  assert.match(renderer, /titleColor: '#ffffff', bodyColor: '#ffffff'/);
});

test('portfolio timeline values legacy unit-less holdings from their stored current value', () => {
  const start = investments.indexOf('function buildInvestmentPortfolioTimeline()');
  const end = investments.indexOf('\nfunction renderInvestmentCharts()', start);
  const source = investments.slice(start, end) + '\nbuildInvestmentPortfolioTimeline';
  const S = {
    accounts: [],
    holdings: [{ id: 'legacy', type: 'other', current: 150, invested: 120, buyDate: '2025-01-01' }],
    transactions: [],
    marketHistory: {},
    marketQuotes: {}
  };
  const context = {
    S,
    investmentAccountRecords: () => S.accounts,
    investmentAccountCash: () => 0,
    holdingUnitsForValue: holding => holding?.shares == null || holding.shares === '' ? 1 : Math.max(0, Number(holding.shares) || 0),
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    marketPriceInGBP: quote => Number(quote.price)
  };
  const points = vm.runInNewContext(source, context)();
  assert.equal(points.find(point => point.date === '2025-01-01').holdingsValue, 150);
});

test('portfolio history converts USD prices with the GBP/USD rate for the same date', () => {
  const start = investments.indexOf('function buildInvestmentPortfolioTimeline()');
  const end = investments.indexOf('\nfunction renderInvestmentCharts()', start);
  const source = investments.slice(start, end) + '\nbuildInvestmentPortfolioTimeline';
  const S = {
    accounts: [],
    holdings: [{ id: 'usd', type: 'stocks', ticker: 'USDSTOCK', shares: 1, current: 80, invested: 70, buyDate: '2025-01-01' }],
    transactions: [],
    marketHistory: {
      USDSTOCK: [
        { date: '2025-01-01', price: 100, currency: 'USD' },
        { date: '2025-02-01', price: 100, currency: 'USD' }
      ],
      'GBPUSD=X': [
        { date: '2025-01-01', price: 2, currency: 'USD' },
        { date: '2025-02-01', price: 1.25, currency: 'USD' }
      ]
    },
    marketQuotes: { USDSTOCK: { currency: 'USD' } }
  };
  const context = {
    S,
    investmentAccountRecords: () => [],
    investmentAccountCash: () => 0,
    holdingUnitsForValue: holding => Number(holding.shares) || 0,
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
    marketPriceInGBP: (quote, rate) => quote.currency === 'USD' ? Number(quote.price) / Number(rate) : Number(quote.price),
    fxRate: 1.25
  };
  const points = vm.runInNewContext(source, context)();
  assert.equal(points.find(point => point.date === '2025-01-01').holdingsValue, 50);
  assert.equal(points.find(point => point.date === '2025-02-01').holdingsValue, 80);
});

test('portfolio history refresh requests include crypto tickers and GBP/USD history', () => {
  const start = investments.indexOf('function _portfolioHistorySymbols()');
  const end = investments.indexOf('\nasync function refreshMarketPrices(', start);
  const source = investments.slice(start, end) + '\n_portfolioHistorySymbols';
  const build = vm.runInNewContext(source, {
    S: {
      holdings: [{ type: 'crypto', ticker: 'BTC-USD' }, { type: 'other', ticker: 'ABC' }],
      watchlist: [{ type: 'crypto', sym: 'ETH-USD' }]
    }
  });
  assert.deepEqual([...build()].sort(), ['ABC', 'BTC-USD', 'ETH-USD', 'GBPUSD=X'].sort());
});

test('startup keeps Material Symbols source ligatures hidden until the icon font is ready', () => {
  assert.match(html, /html:not\(\.material-symbols-ready\) \.material-symbols-outlined[\s\S]*?visibility:hidden!important/);
  assert.match(html, /document\.fonts\.load\('24px "Material Symbols Outlined"'\)/);
  assert.match(html, /html:not\(\.app-ready\) #eyeBtn/);
});

test('Premium Bonds mobile actions use the shared two-column header grid', () => {
  assert.match(qualityCss, /#mainContent #page-premium-bonds \.page-header > \.flex-row-between > \.flex-row\.gap-8[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
});

test('portfolio snapshot validation rejects legacy, negative and internally inconsistent records', () => {
  const start = investments.indexOf('function isTrustedInvestmentPortfolioSnapshot(');
  const end = investments.indexOf('\nfunction renderInvestmentCharts()', start);
  const source = investments.slice(start, end) + '\nisTrustedInvestmentPortfolioSnapshot';
  const validate = vm.runInNewContext(source, {
    isValidInvestmentDate: value => /^\d{4}-\d{2}-\d{2}$/.test(value)
  });
  assert.equal(validate({ date: '2025-12-28', holdingsValue: 70000, cashValue: 7669.6, totalValue: 77669.6 }), false);
  assert.equal(validate({ schemaVersion: 2, date: '2025-12-28', holdingsValue: 70000, cashValue: 7669.6, totalValue: 77669.6 }), true);
  assert.equal(validate({ schemaVersion: 2, date: '2025-12-28', holdingsValue: 70000, cashValue: -1, totalValue: 69999 }), false);
  assert.equal(validate({ schemaVersion: 2, date: '2025-12-28', holdingsValue: 70000, cashValue: 10, totalValue: 77669.6 }), false);
  assert.equal(validate({ schemaVersion: 2, date: 'not-a-date', holdingsValue: 10, cashValue: 5, totalValue: 15 }), false);
});

test('portfolio chart reconstructs dated values from the transaction ledger and market history', () => {
  const start = investments.indexOf('function renderInvestmentCharts()');
  const end = investments.indexOf('// ─── Portfolio snapshot bar', start);
  const renderer = investments.slice(start, end);
  assert.match(investments, /cashBaseline = new Map\(accounts\.map\(account => \[String\(account\.id\), 0\]\)\)/);
  assert.match(investments, /fallbackUnitCost = sharesNow > 0 \? \(ticker \? investedNow : fallbackCurrent\) \/ sharesNow : 0/);
  assert.match(renderer, /buildInvestmentPortfolioTimeline\(\)/);
  assert.match(renderer, /const chartValues = new Map\(timeline\.map/);
  assert.match(renderer, /spanGaps: false/);
  assert.match(renderer, /min: 0, beginAtZero: true/);
  assert.match(renderer, /Opening cash before the first recorded transaction is assumed to be £0/);
});

test('mobile page header action grids remove hidden actions instead of leaving empty cells', () => {
  assert.match(qualityCss, /\.salary-header-actions > \.hidden[\s\S]*?display:none!important/);
  assert.match(qualityCss, /\.salary-header-actions > \[hidden\][\s\S]*?display:none!important/);
});
