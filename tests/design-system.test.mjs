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


test('startup scripts load without parser blocking and the app shell reveals after DOM readiness', () => {
  const scriptTags = htmlSource.split('<script ').slice(1).map(part => '<script ' + part.split('</script>')[0] + '</script>');
  const externalStartupScripts = scriptTags.filter(tag => tag.includes('src="js/') || tag.includes('src="https://cdnjs.cloudflare.com/'));
  assert.ok(externalStartupScripts.length > 0, 'expected external startup scripts');
  for (const tag of externalStartupScripts) assert.ok(tag.includes(' defer '), 'external scripts should defer');
  assert.ok(htmlSource.includes('finance:app-ready'));
  assert.ok(htmlSource.includes('window.setTimeout(reveal,12000)'));
  assert.ok(!htmlSource.includes('document.fonts?.ready'), 'font loading must not delay app visibility');
});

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

test('investment module contains one authoritative implementation of each global function', () => {
  const declarations = [...investmentsSource().matchAll(/^function\s+([\w$]+)\s*\(/gm)].map(match => match[1]);
  assert.equal(new Set(declarations).size, declarations.length, 'duplicate function declarations can silently override newer implementations');
  assert.match(investmentsSource(), /function renderOtherHoldings\(\) \{[\s\S]*?ensureInvestmentHoldingIds\(\)/);
});

test('Overview introduction and forecast cards use the refreshed visual hierarchy', () => {
  assert.doesNotMatch(htmlSource, /class="overview-intro">Your financial picture at a glance/);
  assert.doesNotMatch(htmlSource, /Personalise your dashboard/);
  assert.match(qualityCss, /#page-overview \.overview-intro/);
  assert.doesNotMatch(qualityCss, /#page-overview \.overview-forecast-panel\s*\{[^}]*border-left\s*:/);
  assert.match(qualityCss, /#page-overview \.forecast-metrics > div/);
});
test('Overview forecast panel and assumptions summary use the refined disclosure styling', () => {
  assert.doesNotMatch(qualityCss, /#page-overview \.overview-forecast-panel\s*\{[^}]*border-left\s*:/);
  assert.match(qualityCss, /\.forecast-assumptions-disclosure\s*>\s*summary\s*\{/);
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
      properties: [{ mortgageMonthly: 500, mortgageEndDate: '2000-01-01' }]
    },
    UK_TAX: {
      personalAllowance: 12570,
      bands: [{ from: 0, to: 12570, rate: 0 }, { from: 12570, to: 50270, rate: 20 }, { from: 50270, to: 125140, rate: 40 }, { from: 125140, to: Infinity, rate: 45 }],
      ni: { ptWeekly: 242, uelWeekly: 967, mainRate: 8, upperRate: 2 }
    }
  });
  const result = compute({ netWorth: 100000, bankBal: 20000, pbBal: 1000 });
  assert.ok(result.monthlyIncome > 0);
  assert.equal(result.monthlyBills, 120);
  assert.equal(result.monthlyDebtPayments, 500, 'property and debt mortgage sources are deduplicated using the larger recorded total');
  assert.equal(result.monthlySurplus, result.monthlyIncome - 620);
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
  const renderKeys = [...navSource.matchAll(/^\s*'([^']+)'\s*:/gm)].map(match => match[1]);
  assert.deepEqual([...new Set(destinations)].sort(), [...new Set(pageIds)].sort());
  for (const page of destinations) assert.ok(renderKeys.includes(page), `Missing renderer for ${page}`);
});


test('salary add action opens the shared popup without legacy close-form toggle', () => {
  assert.match(htmlSource, /openFinanceFormModal\('salaryAddForm','Add salary'\)/);
  assert.doesNotMatch(htmlSource, /onclick="toggleSalaryAddForm\(\)">＋ Add salary/);
  assert.doesNotMatch(formModalSource, /wrapToggle\('toggleSalaryAddForm'/);
});

test('shared modal close-button injection respects existing modal header controls', () => {
  assert.match(formModalSource, /\.modal-header button/);
  assert.match(formModalSource, /overlay\.id === 'salaryAddForm'/);
});

test('money field currency markers use the final shared alignment override', () => {
  assert.match(qualityCss, /\.ff\.money-field \.currency\s*\{[^}]*top:calc\(100% - 20px\)!important;[^}]*bottom:auto!important;[^}]*transform:translateY\(-50%\)!important/s);
  assert.match(qualityCss, /\.ff\.money-field input\s*\{\s*padding-left:30px!important;/);
  assert.doesNotMatch(qualityCss, /top:auto;\s*bottom:10px;\s*transform:none/);
});

test('account and ISA form saves preserve the entered values', () => {
  const accountSource = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const start = accountSource.indexOf('function addAccount() {');
  const end = accountSource.indexOf('\n}\n\nfunction deleteAccount', start);
  assert.ok(start >= 0 && end > start);
  const context = {
    S: { accounts: [] },
    ISA_INFO: { 'stocks-isa': { name: 'Stocks & Shares ISA', limit: 20000 } },
    isIsaType: type => type === 'stocks-isa',
    isValidAccountBalance: () => true,
    isValidAccountInterestRate: () => true,
    exceedsIsaContributionLimits: () => false,
    parseMoney: value => value === '' ? NaN : Number(String(value).replace(/,/g, '')),
    toast: () => {},
    save: () => {},
    renderAccounts: () => {},
    updateAccountsFormVisibility: () => {},
    currentAccountTaxYear: () => '2026-2027',
    document: { getElementById: id => ({ value: ({
      accName: 'Test ISA', accType: 'stocks-isa', accProvider: 'Provider',
      accBalance: '12,500', accContrib: '4,000', accOverdraft: '',
      accCreditLimit: '', accInterestRate: '4.5', accOwner: '0'
    })[id] ?? '', focus: () => {} }) },
    Date
  };
  vm.runInNewContext(accountSource.slice(start, end + 2), context);
  context.addAccount();
  assert.equal(context.S.accounts.length, 1);
  assert.equal(context.S.accounts[0].type, 'stocks-isa');
  assert.equal(context.S.accounts[0].balance, 0, 'Stocks & Shares ISA opening cash is managed in Investments');
  assert.equal(context.S.accounts[0].contrib, 0, 'ISA contributions are recorded from the Investments deposit ledger');
});


test('remaining UI fixes parse and expose the requested popup and validation behaviours', () => {
  const changedScripts = [
    'js/overview.js', 'js/investments.js', 'js/accounts.js', 'js/settings.js',
    'js/premium-bonds.js', 'js/salary.js', 'js/debts.js', 'js/transactions.js', 'js/form-modals.js', 'js/properties.js', 'js/bills.js'
  ];
  for (const path of changedScripts) {
    const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    assert.doesNotThrow(() => new Function(source), path + ' should parse');
  }
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const settings = readFileSync(new URL('../js/settings.js', import.meta.url), 'utf8');
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  const modal = readFileSync(new URL('../js/form-modals.js', import.meta.url), 'utf8');
  const bonds = readFileSync(new URL('../js/premium-bonds.js', import.meta.url), 'utf8');
  assert.match(settings, /personDob/);
  assert.match(settings, /personUkResident/);
  assert.match(accounts, /age < 16/);
  assert.match(accounts, /age < 18/);
  assert.match(accounts, /age <= 39/);
  assert.match(htmlSource, /Save &amp; add another role \/ salary change/);
  assert.match(salary, /salary-employer-group[\s\S]*?salary-event-caption[\s\S]*?s\.jobTitle/);
  assert.match(investments, /function quickAddHoldingFromModal/);
  assert.match(modal, /window\.validateRequiredFields/);
  assert.match(bonds, /_buildPBHistoryList\(\)/);
  assert.match(htmlSource, /quickAddHoldingFromModal\(\)/);
  assert.doesNotMatch(htmlSource, /onclick="closeVaultAuth\(\)">Close/);
  assert.doesNotMatch(htmlSource, /<details class="mobile-section-dropdown" open aria-label="Winnings history">/);
});


test('standard modal open helper exposes the add holding overlay', () => {
  const stateSource = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
  assert.match(stateSource, /function openModal\(id\)/);
  assert.match(stateSource, /modal\.classList\.remove\('hidden'\)/);
  assert.match(htmlSource, /onclick="openAddHoldingModal\(\)"/);
  assert.match(investmentsSource(), /function quickAddHoldingFromModal\(\)/);
});

function investmentsSource() {
  return readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
}


test('property views avoid duplicate rental summaries and edit action rows', () => {
  const properties = readFileSync(new URL('../js/properties.js', import.meta.url), 'utf8');
  const settings = readFileSync(new URL('../js/settings.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  const editStart = properties.indexOf('function openEditProperty(globalIdx)');
  const editEnd = properties.indexOf('function saveEditProperty(globalIdx)', editStart);
  const edit = properties.slice(editStart, editEnd);
  assert.equal(edit.split('onclick="cancelEditProperty(${globalIdx})"').length - 1, 1);
  assert.equal(edit.split('onclick="saveEditProperty(${globalIdx})"').length - 1, 1);
  assert.doesNotMatch(properties, /property-rent-overview|totalRental > 0|property-content-actions/);
  assert.doesNotMatch(settings, /cardGradientsEnabled|previewCardGradientStyle/);
  assert.doesNotMatch(htmlSource, /setCardGradientsEnabled|Use gradient card backgrounds/);
  assert.doesNotMatch(css, /card-gradients-enabled/);
});


test('Overview preserves its pastel summary gradients and exposes the cash projection graph', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(css, /#summarycards \.stat-card:first-child[\s\S]*?linear-gradient\(135deg,#153c2b 0%,#1b6041 100%\)!important/);
  assert.match(css, /#summarycards \.stat-card:nth-child\(2\)[\s\S]*?linear-gradient\(145deg,#fff,rgba\(226,245,235,.96\)\)!important/);
  assert.match(css, /#summarycards \.stat-card:nth-child\(3\)[\s\S]*?linear-gradient\(145deg,#fff,rgba\(229,240,250,.97\)\)!important/);
  assert.match(css, /#summarycards \.stat-card:nth-child\(4\)[\s\S]*?linear-gradient\(145deg,#fff,rgba\(250,232,232,.95\)\)!important/);
  assert.match(htmlSource, /Use dashboard gradient/);
  assert.doesNotMatch(htmlSource, /Use gradient card backgrounds/);
  assert.match(overviewSource, /function toggleCashForecastChart\(\)/);
  assert.match(overviewSource, /function _buildCashForecastChart\(forecast, startingCash, startingAssets/);
  assert.match(overviewSource, /View prediction graph/);
  assert.match(overviewSource, /cash-forecast-svg/);
});

test('Student loan form estimates payroll deductions from selected plan and salary', () => {
  const debts = readFileSync(new URL('../js/debts.js', import.meta.url), 'utf8');
  assert.match(debts, /function updateStudentLoanEstimate/);
  assert.match(debts, /UK_STUDENT_LOAN_RULES\[plan\]/);
  assert.match(htmlSource, /id="studentLoanPlanHelp"/);
  assert.match(htmlSource, /onchange="updateStudentLoanEstimate\(\)"/);
});

test('Goals support multiple editable per-account funding allocations in add and edit flows', () => {
  const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
  assert.match(htmlSource, /id="gFundingAllocations"/);
  assert.match(goals, /function addGoalFundingAllocation/);
  assert.match(goals, /function readGoalFundingAllocations/);
  assert.match(goals, /fundingAllocations/);
  assert.match(goals, /id="_egFundingAllocations"/);
});

test('Bills record paid and reopened events and render a payment history table', () => {
  const bills = readFileSync(new URL('../js/bills.js', import.meta.url), 'utf8');
  assert.match(bills, /bill\.paymentHistory\.push\(\{ date:/);
  assert.match(bills, /id="billsHistoryBody"/);
  assert.match(bills, /function renderBillsHistory/);
});

test('Forecast deducts plan-based student loan repayments from salary and avoids duplicate debt payment totals', () => {
  assert.match(overviewSource, /const studentLoanRepayments =/);
  assert.match(overviewSource, /loanRules\?\.\[plan\]/);
  assert.match(overviewSource, /activeDebts\.filter\(debt =>\s*debt\.type !== 'Student'/);
});

test('Freelance invoice dates have explicit labels and goal edit modal has close and cancel controls', () => {
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
  assert.match(htmlSource, /Invoice issue date/);
  assert.match(htmlSource, /Payment due date/);
  assert.match(htmlSource, /Date paid/);
  assert.match(goals, /aria-label="Close edit goal"/);
  assert.match(goals, /class="btn btn-secondary">Cancel/);
});

test('Investment value inputs and table headings identify GBP amounts', () => {
  assert.match(htmlSource, /inline-ingest-money-label">Amount invested/);
  assert.match(htmlSource, /id="stockInlineInvested"[^>]*placeholder="0.00"/);
  assert.doesNotMatch(htmlSource, /id="stockInlineCurrent"/);
  assert.match(htmlSource, /inline-ingest-money-control"><span class="currency" aria-hidden="true">£/);
  assert.match(htmlSource, /Avg. buy price \(£\)/);
  assert.match(htmlSource, /Invested \(£\)/);
  assert.match(htmlSource, /Value \(£\)/);
});

test('Freelance income panel explains how it sits alongside employment salary', () => {
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  assert.match(salary, /Track invoices independently or alongside employment salary/);
});

test('Account cards use full edit forms and annual contribution rollover', () => { const a=readFileSync(new URL('../js/accounts.js',import.meta.url),'utf8'); assert.match(a,/function openEditAccount/); assert.match(a,/function saveEditAccount/); assert.match(a,/function ensureAccountTaxYear/); assert.match(a,/contribTaxYear: currentAccountTaxYear\(\)/); assert.doesNotMatch(a,/acc-card-color-control/); assert.doesNotMatch(a,/onclick="toggleEditBalance/); });
test('Investment quick-add supports multiple linked accounts and persists holdings', () => { const inv=readFileSync(new URL('../js/investments.js',import.meta.url),'utf8'); assert.match(htmlSource,/id="qhAccountOptions"/); assert.match(inv,/function openAddHoldingModal/); assert.match(inv,/linkedAccountIds/); assert.match(inv,/S\.holdings\.push\(holding\)/); });

test('Account form discourages password-manager credential injection and account cards use a premium colour control', () => {
  assert.match(htmlSource, /id="accName" autocomplete="off"/);
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  assert.match(accounts, /function openEditAccount/);
  assert.doesNotMatch(accounts, /ACC_ICONS\[a\.type\]/);
  assert.doesNotMatch(accounts, /acc-card-color-control/);
});

test('Goals Quick Add and Add Goal are popup modals, not inline page forms', () => {
  const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(htmlSource, /id="goalQuickAddModal"/);
  assert.match(htmlSource, /class="modal-overlay hidden" id="goalAddFormBox"/);
  assert.match(htmlSource, /onclick="openModal\('goalQuickAddModal'\)"/);
  assert.doesNotMatch(htmlSource, /<details class="goals-quick-add-dropdown">/);
  assert.match(goals, /openModal\('goalAddFormBox'\)/);
  assert.match(goals, /closeModal\('goalQuickAddModal'\)/);
  assert.match(css, /#goalAddFormBox \.ff\.money-field \.currency[\s\S]*?bottom:18px!important/);
  assert.match(css, /#goalAddFormBox \.ff\.money-field input[\s\S]*?padding-left:36px!important/);
});

test('Accounts retain user colour choices with premium layered card backgrounds', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(css, /#page-accounts \.acc-card\s*\{/);
  assert.match(css, /#page-accounts \.acc-card::before/);
  assert.match(css, /var\(--account-card-color/);
  assert.match(css, /var\(--account-card-color-2/);
  assert.match(css, /premium-account-card::before \{ display:none/);
});


test('cash projection graph renders a month-by-month line from the forecast values', () => {
  const start = overviewSource.indexOf('function _buildCashForecastChart(forecast, startingCash, startingAssets = forecast.startingAssets) {');
  const end = overviewSource.indexOf('\n}\n', start);
  assert.ok(start >= 0 && end > start);
  const helper = overviewSource.slice(start, end + 2);
  const render = vm.runInNewContext(helper + '; _buildCashForecastChart;', {
    fmt: value => '£' + Math.round(value).toLocaleString('en-GB')
  });
  const html = render({ remainingMonths: 3, monthlySurplus: 100, startingAssets: 5000, monthlyPensionContributions: 0 }, 1000, 5000);
  assert.match(html, /cash-forecast-svg/);
  assert.match(html, /£1,300/);
  assert.match(html, /12-month outlook/);
  assert.match(html, /Liquid cash/);
  assert.match(html, /Assets/);
});

test('Goals popup markup keeps modal layers separate from the Goals page wrapper', () => {
  const goalsPageStart = htmlSource.indexOf('id="page-goals"');
  const quickModalStart = htmlSource.indexOf('id="goalQuickAddModal"');
  const transactionsPageStart = htmlSource.indexOf('id="page-transactions"');
  assert.ok(goalsPageStart >= 0 && quickModalStart > goalsPageStart && transactionsPageStart > quickModalStart);
  const beforeQuickModal = htmlSource.slice(goalsPageStart, quickModalStart);
  assert.match(beforeQuickModal, /id="goalAddFormBox"/);
  assert.match(beforeQuickModal, /<div class="form-actions">/);
  assert.match(htmlSource.slice(quickModalStart, transactionsPageStart), /id="goalTemplates"/);
});


test('Overview cash available card keeps its deep-green background after semantic palette rules', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  const cashCardRule = css.match(/#summarycards > \.stat-card\.sc-accent:first-child\s*\{[^}]+\}/g);
  assert.ok(cashCardRule?.length, 'a specific rule must target the first semantic accent card');
  assert.match(cashCardRule.at(-1), /linear-gradient\(135deg,#153c2b 0%,#1b6041 100%\)!important/);
  assert.match(css, /#summarycards > \.stat-card\.sc-accent:first-child \.stat-val[\s\S]*?color:#fff!important/);
});


test('existing Help to Buy ISA accounts remain in the allowance tracker for every age profile', () => {
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  assert.match(accounts, /if \(existingTypes\.includes\('help-to-buy-isa'\)\) types\.push\('help-to-buy-isa'\)/);
  assert.match(accounts, /Lifetime contributions recorded:.*helpToBuyLifetimeUsed/);
  assert.match(accounts, /qualifying savings cap reached/i);
  assert.match(accounts, /annual contribution allowance remaining/i);
});

test('Premium Bonds uses month-only prize dates, four date filters and newest-first rows', () => {
  const bonds = readFileSync(new URL('../js/premium-bonds.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(bonds));
  assert.ok(bonds.includes('const match = /^(\\d{4})-(\\d{2})$/'));
  assert.match(htmlSource, /id="pbWinDate"[^>]*type="month"|type="month" id="pbWinDate"/);
  for (const filter of ['All time', 'This year', 'Last year', 'Last 6 months']) assert.ok(bonds.includes(filter));
  assert.match(bonds, /\.sort\(\(a, b\) => _getPBWinMonth\(b\.w\) - _getPBWinMonth\(a\.w\)/);
  assert.match(bonds, /month: 'short', year: 'numeric'/);
  assert.doesNotMatch(bonds, /day: 'numeric', month: 'short', year: 'numeric'/);
  assert.match(htmlSource, /id="pbUndoBtn"[\s\S]*?id="pbHoldingFormBox"/);
  assert.doesNotMatch(htmlSource.slice(htmlSource.indexOf('aria-label="Winnings history"'), htmlSource.indexOf('id="page-premium-bonds"') + 12000), /id="pbUndoBtn"/);
  assert.match(bonds, /\? 'Added' : 'Withdrawn'/);
});

test('ISA balances are included consistently in Overview net worth and cash available totals', () => {
  assert.ok(overviewSource.includes('const totalAssets = totCur + bankBal + otherAccountBal + pbBal + isaBal + pensionBal + investmentAccountBal + propertyEquity + personalAssetEquity'));
});

test('Overview cash totals include ISA balances and debt modal reconciles credit cards and property-linked mortgages', () => {
  assert.match(overviewSource, /const isaBal = accounts\.filter\(account => String\(account\.type \|\| ''\)\.includes\('isa'\)\)/);
  assert.match(overviewSource, /totals\.cashAvailable/);
  assert.match(overviewSource, /mortgageCoveredByProperty/);
  assert.match(overviewSource, /Debt counted in net worth.*totals\.netWorthDebtTot \?\? totals\.debtTot/s);
});

test('Premium Bonds winnings history paginates to twenty results per page', () => {
  const bonds = readFileSync(new URL('../js/premium-bonds.js', import.meta.url), 'utf8');
  assert.match(bonds, /const PB_WINS_PAGE_SIZE = 20/);
  assert.match(bonds, /rowData\.slice\(\(_pbWinsPage - 1\) \* PB_WINS_PAGE_SIZE, _pbWinsPage \* PB_WINS_PAGE_SIZE\)/);
  assert.match(bonds, /function setPBWinsPage\(page\)/);
});

test('Premium Bonds summary cards follow the Overview green, green and blue palette', () => {
  assert.match(qualityCss, /#page-premium-bonds #pbSummary > \.stat-card\.sc-accent \{ background:linear-gradient\(135deg,#153c2b 0%,#1b6041 100%\)/);
  assert.match(qualityCss, /#page-premium-bonds #pbSummary > \.stat-card:nth-child\(2\).*rgba\(226,245,235,\.96\)/);
  assert.match(qualityCss, /#page-premium-bonds #pbSummary > \.stat-card:nth-child\(3\).*rgba\(229,240,250,\.97\)/);
});

test('Premium Bonds winnings pagination is rendered below the table', () => { const pb=readFileSync(new URL('../js/premium-bonds.js',import.meta.url),'utf8'); assert.match(htmlSource,/id="pbWinsPagination"/); assert.match(pb,/getElementById\('pbWinsPagination'\)/); assert.doesNotMatch(pb,/filterBar\.insertAdjacentHTML\('beforeend',[\s\S]*?pb-pagination/); });

test('Premium Bonds summary, history spacing and investment table corners use consistent styling', () => {
  assert.match(qualityCss, /#page-premium-bonds #pbSummary \.stat-card\.sc-amber[\s\S]*?linear-gradient\(135deg,#0a1711 0%,#b9843c 100%\)!important/);
  assert.match(qualityCss, /#page-premium-bonds #pbHistorySection \{ padding-top:0!important/);
  assert.match(qualityCss, /#page-premium-bonds \.page-header \.flex-row-between > \.flex-row \{ margin-right:0!important/);
  assert.match(qualityCss, /#page-investments \.table-toolbar/);
});

test('goal quick-add switches modals without dropping the shared backdrop lock', () => {
  const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
  assert.match(goals, /openModal\('goalAddFormBox'\);\s*closeModal\('goalQuickAddModal'\)/);
});

test('Overview cash card cache key is invalidated when the green background rule changes', () => {
  assert.ok(htmlSource.includes('quality-pass.css?v=20270102-debts-header-desktop-actions-12'));
  assert.match(qualityCss, /background-image:linear-gradient\(135deg,#153c2b 0%,#1b6041 100%\)!important/);
});


test('investment quick-add accepts one supplied value, defaults the other, and saves linked accounts', () => {
  const source = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  const start = source.indexOf('function nextHoldingId() {');
  const end = source.indexOf('function addHolding() {', start);
  assert.ok(start >= 0 && end > start);
  const fields = {
    qhName: { value: 'Global Equity Fund', focus() {} },
    qhTicker: { value: 'geq' },
    qhType: { value: 'isa' },
    qhInvested: { value: '1,250' },
    qhCurrent: { value: '' },
    qhBuyDate: { value: '2026-12-30' }
  };
  const accountInputs = [{ value: 'account-1', checked: true }];
  const context = {
    S: { holdings: [], transactions: [], accounts: [{ id: 'account-1', name: 'Stocks ISA' }], closedHoldings: [], dividends: [] },
    Date, Math, Number, Array, String,
    document: {
      getElementById: id => fields[id] || null,
      querySelectorAll: selector => selector.includes('qhAccountOptions') ? accountInputs : []
    },
    parseMoney: value => Number(String(value).replace(/,/g, '')),
    save: () => {},
    ensureInvestmentAccountCashBalances: () => {},
    defaultInvestmentAccountIdsForHolding: (type, selectedIds) => (selectedIds || []).slice(0, 1),
    applyInvestmentCashMovement: () => {},
    closeModal: () => {},
    _addTx: () => {},
    renderHoldingsWithLive: () => {}, renderInvestmentStats: () => {}, renderStocksStats: () => {}, renderCryptoStats: () => {}, renderOtherStats: () => {}, renderPortfolioSnapshot: () => {}, renderInvestmentCharts: () => {}, renderOverview: () => {}, renderOverviewCharts: () => {}, renderClosed: () => {}, renderDividends: () => {},
    refreshInvestmentViews: () => {},
    toast: () => {},
    window: { setFormFieldError: () => {} }
  };
  vm.runInNewContext(source.slice(start, end) + '; quickAddHoldingFromModal;', context);
  assert.equal(context.quickAddHoldingFromModal(), true);
  assert.equal(context.S.holdings.length, 1);
  assert.equal(context.S.holdings[0].invested, 1250);
  assert.equal(context.S.holdings[0].current, 1250);
  assert.equal(context.S.holdings[0].type, 'isa');
  assert.deepEqual(Array.from(context.S.holdings[0].linkedAccountIds), ['account-1']);
});

test('investment add flows refresh every holding view and expose all supported types', () => {
  const source = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  assert.match(source, /function refreshInvestmentViews\(\)/);
  assert.match(source, /renderHoldingsWithLive\(\)/);
  assert.match(source, /function addInlineHolding\(kind\)/);
  assert.match(source, /!\['stock', 'stocks', 'isa', 'etf', 'crypto'\]\.includes\(String\(h\.type \|\| ''\)\.toLowerCase\(\)\)/);
  assert.match(source, /\['cash','Cash investment'\]/ );
  assert.match(source, /\['property','Property'\]/);
  assert.match(source, /\['other','Other'\]/);
  assert.match(source, /function nextHoldingId\(\)/);
});


test('investments All tab includes every P&L holding and navigation cannot override its filter state', () => {
  const investmentSource = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  const navigationSource = readFileSync(new URL('../js/nav.js', import.meta.url), 'utf8');
  assert.match(investmentSource, /const source = Array\.isArray\(S\.holdings\) \? S\.holdings : \[\]/);
  assert.match(investmentSource, /let H = source/);
  assert.match(investmentSource, /name: String\(h\.name \|\| h\.ticker \|\| 'Unnamed holding'\)/);
  assert.doesNotMatch(navigationSource, /function invTab\s*\(/);
  assert.match(investmentSource, /function invTab\(tab, el\)/);
});


test('Accounts & ISAs expose drag handles, two-colour gradients, form removal and a managed Premium Bonds account', () => {
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const bonds = readFileSync(new URL('../js/premium-bonds.js', import.meta.url), 'utf8');
  const baseCss = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
  const qualityCss = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(accounts, /account-drag-handle/);
  assert.match(accounts, /cardColor2/);
  assert.match(accounts, /isSyncedPremiumBonds/);
  assert.match(accounts, /premium-bonds-linked-account/);
  assert.doesNotMatch(accounts, /account-remove-link/);
  assert.match(bonds, /syncPremiumBondsToAccount\(\)/);
  assert.match(htmlSource, /id="accCardColor2"/);
  assert.match(htmlSource, /id="editAccountRemove"/);
  assert.match(htmlSource, /id="editAccountSave"/);
  assert.match(baseCss, /backdrop-filter: blur\(6px\)/);
  assert.match(qualityCss, /linear-gradient\(135deg,var\(--account-card-color-1/);
  assert.match(qualityCss, /premium-account-card::before \{ display:none/);
});


test('Help to Buy ISA tracker separates linked balances from lifetime contributions paid in', () => {
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(accounts, /Combined account balance:/);
  assert.match(accounts, /Lifetime contributions recorded:/);
  assert.match(accounts, /Interest and growth can contribute to this balance/);
  assert.match(accounts, /Lifetime contributions paid in before this tax year/);
  assert.match(css, /\.isa-linked-accounts/);
  assert.match(accounts, /Lifetime contributions paid in before this tax year/);
});

test('All investments table cannot inherit a stale category filter and its header aligns with rendered columns', () => {
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(investments, /let H = source/);
  const allPane = html.slice(html.indexOf('id="invtab-all"'), html.indexOf('id="invtab-stocks"'));
  assert.match(allPane, /<th>Avg. buy price \(£\)<\/th>/);
  assert.match(investments, /invested: Number\.isFinite\(Number\(h\.invested\)\)/);
});


test('Premium Bonds prize dates use the first England and Wales working day', () => {
  const premium = readFileSync(new URL('../js/premium-bonds.js', import.meta.url), 'utf8');
  const start = premium.indexOf('// NS&I monthly draws take place on the first working day.');
  const end = premium.indexOf('function updatePBPrizeDrawHint()', start);
  assert.ok(start >= 0 && end > start);
  const getDrawDate = new Function(premium.slice(start, end) + String.fromCharCode(10) + 'return getPBPrizeDrawDate;')();
  assert.equal(getDrawDate(2027, 1), '2027-01-04'); // New Year's Day bank holiday
  assert.equal(getDrawDate(2027, 5), '2027-05-04'); // Early May bank holiday
  assert.match(premium, /const date = getPBPrizeDrawDate\(year, month\)/);
});

test('All investments rows define invested value before rendering it', () => {
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  const start = investments.indexOf('function renderInvestments()');
  const end = investments.indexOf('// ─── Holdings rendering — Stocks tab', start);
  const renderer = investments.slice(start, end);
  assert.match(renderer, /const invested = h\.invested/);
  assert.match(renderer, /fmt2\(toDisplayCcy\(invested\)\)/);
  assert.doesNotMatch(renderer, /fmt2\(toDisplayCcy\(h\.invested\)\)/);
});

test('Account gradients update inline and drag reordering shows an insertion position', () => {
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(accounts, /background:linear-gradient\(135deg,\$\{colour1\} 0%,\$\{colour2\} 100%\)/);
  assert.match(accounts, /drop-before/);
  assert.match(accounts, /drop-after/);
  assert.match(css, /account-drag-handle[\s\S]*?border:0!important/);
  assert.match(css, /drop-before::after/);
  assert.match(css, /drop-after::after/);
});

test('Premium Bonds amber card and forecast toggle use consistent requested styling', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  const overview = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  assert.match(css, /#page-premium-bonds #pbSummary \.stat-card\.sc-amber[\s\S]*?linear-gradient\(135deg,#0a1711 0%,#b9843c 100%\)!important/);
  assert.match(css, /forecast-chart-toggle\[aria-expanded="true"\] \.forecast-chart-toggle-arrow/);
  assert.match(overview, /forecast-chart-toggle-arrow[\s\S]*?aria-hidden="true"/);
});

test('Investments All renderer displays valid and legacy holdings without one malformed record blanking the table', () => {
  const source = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  const elements = {
    'page-investments': { setAttribute(name, value) { this[name] = value; } },
    investmentsSearch: { value: '' },
    holdingsBody: { innerHTML: '' },
    allHoldingsBadge: { textContent: '' },
    investmentStats: { innerHTML: '', className: '' },
  };
  const context = {
    window: {},
    console: { error() {} },
    document: {
      getElementById: id => elements[id] || null,
      querySelectorAll: () => [],
    },
    S: {
      holdings: [
        { id: 101, name: 'Index fund', ticker: 'VUSA.L', type: 'etf', invested: 1000, current: 1250, linkedAccountIds: 'legacy-string', thesis: 42, notes: 7 },
        { id: 102, name: 'Crypto holding', type: 'crypto', invested: 500, current: 450, linkedAccountIds: ['cash-1'] },
        null,
      ],
      accounts: [{ id: 'cash-1', name: 'Cash account' }],
      dividends: [],
    },
    livePrices: {},
    displayCcySymbol: () => '£',
    toDisplayCcy: value => Number(value) || 0,
    fmt2: value => Number(value).toFixed(2),
    pct: (current, invested) => invested ? (current / invested - 1) * 100 : 0,
    fmtP: value => `${Number(value).toFixed(2)}%`,
    cls: value => value >= 0 ? 'pos' : 'neg',
    fmtDate: value => value || '—',
    tickerBadge: value => `<b>${value}</b>`,
    pctBadge: value => `<i>${value}</i>`,
    CUR: () => '£',
    emptyRow: (cols, message) => `<tr><td colspan="${cols}">${message}</td></tr>`,
    save() {},
  };
  vm.runInNewContext(source + '\nrenderInvestments();', context);
  assert.match(elements.holdingsBody.innerHTML, /Index fund/);
  assert.match(elements.holdingsBody.innerHTML, /Crypto holding/);
  assert.match(elements.holdingsBody.innerHTML, /Cash account/);
  assert.equal(elements.allHoldingsBadge.textContent, '2');
  assert.ok(elements.holdingsBody.innerHTML.includes('<td class="notes-cell">7</td>'));
  assert.match(elements.investmentStats.innerHTML, /Current holdings cost basis/);
});


// Runtime dependency regressions: investments must not call missing FX helpers,
// and the ES-module enhancement must explicitly import its split calculator.
test('Investments defines its currency render helpers and does not call an unavailable FX fetcher', () => {
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  assert.match(investments, /function displayCcySymbol\(\)/);
  assert.match(investments, /function toDisplayCcy\(value\)/);
  assert.match(investments, /return displayCcy === 'USD' \? amount \* fxRate : amount/);
  assert.doesNotMatch(investments, /\bfetchFxRate\s*\(/);
  assert.match(investments, /function initInvestments\(\)[\s\S]*?fetchAllLivePrices\(\)/);
});

test('Cloud enhancement imports splitShares before exposing financeTools', () => {
  const enhancement = readFileSync(new URL('../core/enhancements.js', import.meta.url), 'utf8');
  assert.match(enhancement, /import \{[^}]*\bsplitShares\b[^}]*\} from '\.\/finance-utils\.js'/);
  assert.match(enhancement, /window\.financeTools=\{[^}]*splitShares/);
});

test('Investments runtime dependency fix invalidates the cached script', () => {
  assert.ok(htmlSource.includes('js/investments.js?v=20270102-portfolio-chart-transaction-history-5'));
});


test('initialisation uses the current Premium Bonds month input safely', () => {
  const initSource = readFileSync(new URL('../js/init.js', import.meta.url), 'utf8');
  const pageSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(initSource, /getElementById\('pbWinDate'\)/);
  assert.match(initSource, /if \(pbWinDateInput && !pbWinDateInput\.value\)/);
  assert.doesNotMatch(initSource, /getElementById\('pbWinMonth'\)|getElementById\('pbWinYear'\)/);
  assert.match(pageSource, /js\/init\.js\?v=20261231-undo-editable-fields-1/);
});


test('UK student loan debt records use salary-linked repayments, current plan thresholds and a write-off date', () => {
  const debts = readFileSync(new URL('../js/debts.js', import.meta.url), 'utf8');
  const constants = readFileSync(new URL('../js/constants.js', import.meta.url), 'utf8');
  assert.match(constants, /plan1: \{ threshold: 26900, rate: 9, interestRate: 4\.1/);
  assert.match(constants, /plan2: \{ threshold: 29385, rate: 9, interestRate: 4\.1, interestRateMax: 6/);
  assert.match(constants, /postgrad: \{ threshold: 21000, rate: 6, interestRate: 6/);
  assert.match(debts, /function getStudentLoanMonthlyEstimate/);
  assert.doesNotMatch(debts, /function calculateStudentLoanBalance/);
  assert.match(debts, /studentLoanRateOverride/);
  assert.match(debts, /writeoffDate/);
  assert.match(debts, /function getEstimatedStudentLoanWriteoffDate/);
  assert.match(debts, /writeoffYears/);
  assert.match(debts, /Months to write-off/);
  assert.match(debts, /First repayment date/);
  assert.match(debts, /d\.type === 'Student'\s*\? getStudentLoanMonthlyEstimate/);
  assert.match(htmlSource, /id="dWriteoffDate"/);
  assert.match(htmlSource, /js\/constants\.js\?v=20270101-help-to-buy-isa-cap-guidance-2/);
  assert.ok(htmlSource.includes('js/overview.js?v=20270102-investments-in-cash-1'));
  assert.match(htmlSource, /id="dMonthlyWrap"/);
  assert.match(htmlSource, /id="dPaymentTypeWrap"/);
  assert.match(htmlSource, /js\/debts\.js\?v=20270101-debt-date-period-validation-17/);
  assert.match(htmlSource, /js\/salary\.js\?v=20270101-freelance-summary-dedupe-27/);
  assert.match(htmlSource, /js\/transactions\.js\?v=20270102-investment-trade-fields-1/);
});

test('forecast supports concurrent undergraduate and postgraduate loan plans without fixed monthly debt instalments', () => {
  assert.match(overviewSource, /const personLoans = \(S\.debts \|\| \[\]\)\.filter\(debt =>[\s\S]*?debt\.type === 'Student'/);
  assert.match(overviewSource, /personLoans\.map\(debt => getUKStudentLoanPlan\(debt, sal\.studentLoan\)\)/);
  assert.match(overviewSource, /plans\.filter\(plan => plan !== 'postgrad'\)/);
  assert.match(overviewSource, /plans\.includes\('postgrad'\)/);
  assert.match(debtsSourceForStudentLoanTest(), /d\.monthly = 0/);
});

function debtsSourceForStudentLoanTest() {
  return readFileSync(new URL('../js/debts.js', import.meta.url), 'utf8');
}


test('salary take-home and generated income can deduct one or multiple student loan plans', () => {
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  const transactions = readFileSync(new URL('../js/transactions.js', import.meta.url), 'utf8');
  const start = salary.indexOf('function calcUKTax(');
  const end = salary.indexOf('\n}\n', start);
  assert.ok(start >= 0 && end > start);
  const calcSource = salary.slice(start, end + 2);
  const calc = vm.runInNewContext(calcSource + '; calcUKTax;', {
    UK_TAX: { bands: [{ from: 0, to: 12570, rate: 0 }, { from: 12570, to: 50270, rate: 20 }, { from: 50270, to: Infinity, rate: 40 }], ni: { ptWeekly: 242, uelWeekly: 967, mainRate: 8, upperRate: 2 } },
    UK_STUDENT_LOAN_RULES: { plan2: { threshold: 29385, rate: 9 }, postgrad: { threshold: 21000, rate: 6 } }
  });
  const noLoan = calc(60000, 0, 0, 'none');
  const twoLoans = calc(60000, 0, 0, ['plan2', 'postgrad']);
  assert.ok(Math.abs(twoLoans.slRepayment - ((60000 - 29385) * 0.09 + (60000 - 21000) * 0.06)) < 1e-8);
  assert.ok(Math.abs((noLoan.takeHome - twoLoans.takeHome) - twoLoans.slRepayment) < 1e-8);
  assert.match(transactions, /linkedStudentPlans/);
  assert.match(salary, /const plans = \[\.\.\.new Set/);
  assert.match(salary, /function getSalaryStudentLoanPlans\(sal\)/);
});


test('legacy student loan records infer their plan from the saved name and keep payroll deductions linked', () => {
  const constants = readFileSync(new URL('../js/constants.js', import.meta.url), 'utf8');
  const debts = readFileSync(new URL('../js/debts.js', import.meta.url), 'utf8');
  const overview = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  const transactions = readFileSync(new URL('../js/transactions.js', import.meta.url), 'utf8');
  assert.match(constants, /function getUKStudentLoanPlan/);
  assert.match(constants, /fallbackPlan = null/);
  assert.match(constants, /name\.includes\('postgrad'\)/);
  const start = constants.indexOf('function getUKStudentLoanPlan');
  const end = constants.indexOf('\n}', start);
  const helper = constants.slice(start, end + 2);
  const infer = vm.runInNewContext(helper + '; getUKStudentLoanPlan;', {
    UK_STUDENT_LOAN_RULES: { plan1: {}, plan2: {}, plan4: {}, plan5: {}, postgrad: {} }
  });
  assert.equal(infer({ name: 'Student Loan (plan2)' }), 'plan2');
  assert.equal(infer({ name: 'Student Loan (Postgraduate)' }), 'postgrad');
  assert.equal(infer({ name: 'Student Loan' }, 'plan4'), 'plan4');
  assert.match(debts, /getUKStudentLoanPlan\(d/);
  assert.match(overview, /getUKStudentLoanPlan\(debt,/);
  assert.match(salary, /getUKStudentLoanPlan\(debt,/);
  assert.match(transactions, /getUKStudentLoanPlan\(debt,/);
});


test('Bills quick add templates use a full-screen goal-style modal', () => {
  const bills = readFileSync(new URL('../js/bills.js', import.meta.url), 'utf8');
  assert.match(bills, /id = 'billQuickAddModal'/);
  assert.match(bills, /openModal\('billQuickAddModal'\)/);
  assert.match(bills, /class="bill-template-grid"/);
  assert.match(qualityCss, /\.bill-template-grid \{ display:grid/);
  assert.match(qualityCss, /#billQuickAddModal\.modal-overlay/);
  assert.match(qualityCss, /#page-bills \.form-disclosure\[open\] > summary::after/);
});

test('Overview upcoming ticker includes bill and salary events and caps display at ten', () => {
  assert.match(overviewSource, /\(S\.bills \|\| \[\]\)\.forEach\(bill =>/);
  assert.match(overviewSource, /\(S\.salaries \|\| \[\]\)\.filter\(salary =>/);
  assert.match(overviewSource, /\(S\.invoices \|\| \[\]\)\.filter\(invoice => invoice\.status !== 'paid'/);
  assert.match(overviewSource, /Debt payment:/);
  assert.match(overviewSource, /bonus\.date/);
  assert.match(overviewSource, /const upcomingEvents = events\.slice\(0, 10\)/);
  assert.match(overviewSource, /const chips = upcomingEvents\.map\(event =>/);
  assert.doesNotMatch(overviewSource, /events\.slice\(0,\s*6\)/);
  assert.match(qualityCss, /#eventsTicker \.events-ticker-chips[\s\S]*?flex-wrap:wrap/);
});

test('Bills page removes the cost summary, uses compact cards, and has one manual-only paid action', () => {
  const bills = readFileSync(new URL('../js/bills.js', import.meta.url), 'utf8');
  const ux = readFileSync(new URL('../js/ux-enhancements.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(bills, /function _removeLegacyBillCostSummary\(\)/);
  assert.doesNotMatch(bills, /id="billsTotalBar"/);
  assert.match(bills, /\$\{!isAuto \? `<button type="button" class="bill-mark-paid-btn"/);
  assert.doesNotMatch(ux, /data-ux-mark-paid/);
  assert.match(ux, /const paidNote = paid/);
  assert.match(bills, /function positionBillsQuickAdd\(details\)/);
  assert.match(bills, /window\.addEventListener\('scroll', placeMenu, true\)/);
  assert.match(css, /#page-bills #billsGridV2 \.bill-card-v2[\s\S]*?padding:12px!important/);
  assert.match(css, /position:fixed!important/);
});


test('student loans remain in total debt but are excluded from net worth', () => {
  const start = overviewSource.indexOf('function computeOverviewFinancials() {');
  const end = overviewSource.indexOf('\n}\n\nfunction computeFinancialForecast', start);
  assert.ok(start >= 0 && end > start);
  const fn = overviewSource.slice(start, end + 2);
  const compute = vm.runInNewContext(fn + '; computeOverviewFinancials;', {
    S: {
      holdings: [], accounts: [], premiumBonds: { amount: 0 }, properties: [],
      debts: [
        { name: 'Student loan', type: 'Student', remaining: 25000 },
        { name: 'Car loan', type: 'car', remaining: 5000 }
      ]
    }
  });
  const totals = compute();
  assert.equal(totals.debtTot, 30000);
  assert.equal(totals.netWorthDebtTot, 5000);
  assert.equal(totals.netWorth, -5000);
});


test('Pension and account balances have quick-edit controls and record update timestamps', () => {
  const pension = readFileSync(new URL('../js/pension.js', import.meta.url), 'utf8');
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  assert.match(pension, /quickUpdatePensionBalance/);
  assert.match(pension, /Balance last updated:/);
  assert.match(pension, /lastUpdated:!previous \|\| Number\(previous\.balance \|\| 0\) !== nextBalance/);
  assert.match(accounts, /quickUpdateAccountBalance/);
  assert.match(accounts, /account-balance-edit-trigger/);
  assert.match(accounts, /class="account-settings-trigger"/);
  assert.equal(accounts.includes('>Edit account</button>'), false);
  assert.ok(accounts.includes('onblur="saveQuickAccountBalance('));
});

test('Student loans appear in debt breakdown but are excluded from net-worth breakdown', () => {
  const overview = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  const netWorthStart = overview.indexOf("if (type === 'networth')");
  const debtStart = overview.indexOf("else if (type === 'debts')", netWorthStart);
  const forecastStart = overview.indexOf("else if (type === 'forecast')", debtStart);
  const netWorthBreakdown = overview.slice(netWorthStart, debtStart);
  const debtBreakdown = overview.slice(debtStart, forecastStart);
  assert.ok(netWorthBreakdown.includes("(S.debts || []).filter(d => !/student/i.test"));
  assert.ok(debtBreakdown.includes('sorted.filter(d => includeStudentDebt || !/student/i.test'));
  assert.equal(debtBreakdown.includes('sorted.filter(d => !/student/i'), false);
  assert.match(debtBreakdown, /Debt counted in net worth/);
  assert.match(debtBreakdown, /totals\.netWorthDebtTot \?\? totals\.debtTot/);
});

test('Goal progress includes allocated account funding and schedule status uses the combined total', () => {
  const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
  assert.match(goals, /const accountFundingTotal = .*g\.fundingAllocations/);
  assert.match(goals, /const goalTotal = .*accountFundingTotal/);
  assert.match(goals, /clamp\(goalTotal \/ g\.target, 0, 1\)/);
  assert.match(goals, /_goalSchedule\(g, goalTotal\)/);
  assert.match(goals, /fmt\(goalTotal\)/);
  assert.match(goals, /background:rgba\(0,0,0,\.04\);border-radius:10px;padding:10px 12px;font-size:13px;color:var\(--muted\);margin-bottom:10px/);
});

test('Credit score checked dates include the calendar year', () => {
  const debts = readFileSync(new URL('../js/debts.js', import.meta.url), 'utf8');
  assert.match(debts, /const checkedDate = cs\.date[\s\S]*?year: 'numeric'/);
  assert.match(debts, /checked \$\{checkedDate\}/);
});


test('Quick balance editing is visible and inline on account and pension cards', () => {
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const pensions = readFileSync(new URL('../js/pension.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(accounts, /class="account-balance-edit-trigger"/);
  assert.match(accounts, /accountBalanceEdit-/);
  assert.match(accounts, /onblur="saveQuickAccountBalance/);
  assert.match(accounts, /function saveQuickAccountBalance/);
  assert.match(pensions, /class="pension-balance-edit-trigger"/);
  assert.match(pensions, /pensionBalanceEdit-/);
  assert.match(pensions, /onblur="saveQuickPensionBalance/);
  assert.match(pensions, /function saveQuickPensionBalance/);
  assert.doesNotMatch(accounts, /Save balance<\/button>|Cancel<\/button>/);
  assert.doesNotMatch(pensions, />Save<\/button>|>Cancel<\/button>/);
  assert.match(pensions, /lastUpdated: a\.lastUpdated \|\| null/);
  assert.match(css, /#page-accounts \.account-balance-edit-trigger/);
  assert.match(css, /#page-pension \.pension-balance-edit-trigger/);
  assert.match(css, /text-decoration:none/);
});

test('Goal add and edit forms share a responsive two-column layout', () => {
  const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  assert.match(goals, /class="modal goal-edit-modal"/);
  assert.match(css, /#goalAddFormBox \.goal-form-modal \.form-grid/);
  assert.match(css, /#_goalEditModal \.goal-edit-modal \.form-grid/);
  assert.match(css, /@media\(max-width:560px\)[\s\S]*?#_goalEditModal \.goal-edit-modal \.form-grid/);
});


test('Overview summary cards use requested gradients and student-debt toggle', () => {
 const overview = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
 const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
 assert.match(overview, /includeStudentDebtInOverview/);
 assert.match(overview, /toggleOverviewStudentDebt/);
 assert.match(overview, /studentDebtTot/);
 assert.match(overview, /Total debt shown/);
 assert.match(css, /#summarycards > \.stat-card\.sc-red[\s\S]*background-image:linear-gradient\(135deg,#153c2b 0%,#b44141 100%\)!important/);
 assert.match(css, /#summarycards > \.stat-card\.sc-green[\s\S]*background-image:linear-gradient\(135deg,#153c2b 0%,#278943 100%\)!important/);
 assert.match(css, /#summarycards > \.stat-card\.sc-blue[\s\S]*background-image:linear-gradient\(135deg,#153c2b 0%,#274489 100%\)!important/);
});
test('Goal modal backdrop, template spacing and mobile page layouts are responsive', () => {
 const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
 const goals = readFileSync(new URL('../js/goals.js', import.meta.url), 'utf8');
 assert.match(css, /#goalAddFormBox:not\(\.hidden\)[\s\S]*backdrop-filter:blur\(6px\)/);
 assert.match(css, /#goalTemplates \.btn[\s\S]*gap:7px/);
 assert.match(css, /#page-transactions > \.table-toolbar \.search-wrapper/);
 assert.match(css, /#page-salary \.salary-income-tabs/);
 assert.match(css, /#page-properties \.property-header-actions/);
 assert.match(goals, /goal-template-icon/);
});


test('Premium Bonds colours, goal rings and compact responsive bills UI stay in sync', () => {
 const css=readFileSync(new URL('../css/quality-pass.css',import.meta.url),'utf8'); const accounts=readFileSync(new URL('../js/accounts.js',import.meta.url),'utf8'); const overview=readFileSync(new URL('../js/overview.js',import.meta.url),'utf8'); const bills=readFileSync(new URL('../js/bills.js',import.meta.url),'utf8'); const tax=readFileSync(new URL('../js/tax.js',import.meta.url),'utf8');
 assert.match(css,/linear-gradient\(135deg,#153c2b 0%,#278943 100%\)!important/); assert.match(accounts,/Premium Bonds card colours updated/); assert.match(accounts,/class="account-settings-trigger" onclick="openEditAccount/); assert.match(overview,/const goalTotal = Math\.max\(0, Number\(g\.saved\) \|\| 0\) \+ accountFundingTotal/); assert.match(bills,/top', '50%'/); assert.match(bills,/emoji: '🚌'/); assert.match(bills,/emoji: '📺'/); assert.match(tax,/flex-wrap:wrap;align-items:center;gap:8px 14px/); assert.match(css, /#page-bills \.bills-quick-add-body\s*\{[\s\S]*?position:fixed!important/);
});


test('Goal and bill quick-add overlays escape animated pages and blur the full application', () => {
  const state = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
  assert.match(state, /_toastTimer = setTimeout\(\(\) => \{[\s\S]*?\}, 3000\)/);
  assert.match(state, /document\.body\.appendChild\(modal\)/);
  assert.match(qualityCss, /#goalAddFormBox\.modal-overlay[\s\S]*?backdrop-filter:blur\(9px\)!important/);
});

test('Investments include free annual and manual price refresh with a chart-contained empty state', () => {
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  assert.match(htmlSource, /id="marketRefreshBtn" onclick="refreshMarketPrices\(\)"/);
  assert.match(investments, /function refreshMarketPrices\(options = \{\}\)/);
  assert.match(investments, /function maybeAnnualMarketRefresh\(\)/);
  assert.match(investments, /proxy\.cors\.dev/);
  assert.match(overviewSource, /chartCanvas\?\.closest\('\.bar-wrap'\)/);
  assert.match(overviewSource, /wrap\?\.querySelector\('\.investment-empty-skeleton'\)\?\.remove\(\)/);
});

test('Global data tooltips render in the top-level body layer above navigation', () => {
  assert.match(formModalSource, /document\.body\.appendChild\(bubble\)/);
  assert.match(formModalSource, /document\.addEventListener\('pointerover'/);
  assert.match(qualityCss, /\.global-data-tooltip \{ z-index:2147483647!important; \}/);
});


test('Account, property and debt cards use the selected colour palette without accent strips', () => {
  assert.match(qualityCss, /#page-accounts \.accounts-grid \.acc-card[\s\S]*?var\(--account-card-color-2,var\(--gradient-end/);
  assert.match(qualityCss, /#page-properties \.rented-property-grid \.card[\s\S]*?var\(--gradient-end/);
  assert.match(qualityCss, /#page-debts #debtSummaryCards\.summary-grid[\s\S]*?background:transparent!important/);
  assert.match(qualityCss, /#page-debts #debtSummaryCards > \.stat-card\.sc-red[\s\S]*?linear-gradient\(135deg,#153c2b 0%,#b44141 100%\)!important/);
  assert.match(qualityCss, /#page-debts #debtSummaryCards > \.stat-card\.sc-blue[\s\S]*?linear-gradient\(135deg,#153c2b 0%,#274489 100%\)!important/);
});

test('Stock holdings show saved one-year Yahoo history as a trend graph', () => {
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  assert.match(htmlSource, /<th>1Y trend<\/th>/);
  assert.match(investments, /range=1y&interval=1wk/);
  assert.match(investments, /S\.marketHistory\[result\.value\.sym\]/);
  assert.match(investments, /function renderStockTrend\(ticker\)/);
  assert.match(investments, /renderStockTrend\(h\.ticker\)/);
});

test('Freelance invoices save and edit allowable costs and refresh the tax estimate', () => {
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  assert.match(salary, /amount, allowableCosts/);
  assert.match(salary, /function editInvoice\(idx\)/);
  assert.match(salary, /function refreshFreelanceIncomePanel\(\)/);
  assert.match(salary, /<details class="freelance-tax-details">/);
  assert.match(salary, /class="freelance-kpi-grid"/);
  assert.match(salary, /business-only expenses/);
});

test('Toast notifications auto-dismiss after three seconds and investment All tab hides its summary row', () => {
  const state = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
  assert.match(state, /_toastTimer = setTimeout\(\(\) => \{/);
  assert.match(state, /el\.classList\.add\('is-fading'\)/);
  assert.match(state, /_toastFadeTimer = setTimeout\(\(\) => \{/);
  assert.match(state, /el\.classList\.remove\('show', 'is-fading'\)/);
  assert.match(qualityCss, /#page-investments\[data-inv-tab="all"\] #investmentStats \{ display:none!important; \}/);
  assert.match(qualityCss, /#page-premium-bonds \.page-header > \.flex-row-between[\s\S]*?padding-right:64px!important/);
  assert.match(qualityCss, /#page-salary \.sal-breakdown-grid > \.take-home-primary[\s\S]*?background-color:#153c2b!important/);
  assert.doesNotMatch(htmlSource, /id="billCostSummary"/);
});


test('Bills end dates retain historical transactions and the edit modal uses clear split controls', () => {
 const bills=readFileSync(new URL('../js/bills.js',import.meta.url),'utf8');
 const transactions=readFileSync(new URL('../js/transactions.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(bills,/id="eb-end-date"/);
 assert.match(bills,/endDate: document\.getElementById\('eb-end-date'\)\?\.value \|\| ''/);
 assert.match(bills,/Ended \$\{fmtDate\(b\.endDate\)\}/);
 assert.match(transactions,/bill\.occurrence \|\| 'monthly'/);
 assert.match(transactions,/const billEndDate = _parseLocalDate\(item\.endDate\)/);
 assert.doesNotMatch(transactions,/billOccurrenceOf\(/);
 assert.match(bills,/Amounts per person/);
 assert.match(bills,/Split payment between people/);
 assert.doesNotMatch(html,/id="editBillModal"/);
 assert.doesNotMatch(html,/id="billCostSummary"/);
});

test('Investment snapshot current and lifetime P&L use semantic positive and negative treatments', () => {
 const investments=readFileSync(new URL('../js/investments.js',import.meta.url),'utf8');
 assert.match(investments,/const currentPL = performance\.unrealised/);
 assert.match(investments,/const lifetimePL = performance\.lifetimeProfit/);
 assert.match(investments,/currentPL >= 0 \? 'snap-green' : 'snap-red'/);
 assert.match(investments,/lifetimePL >= 0 \? 'snap-green' : 'snap-red'/);
 assert.match(qualityCss,/#page-investments #portfolioSnapshot \.snap-card\.snap-red[\s\S]*?#b44141/);
});

test('Bills monthly total uses the requested dark-green to red gradient and white text', () => {
 assert.match(qualityCss,/#page-bills \.bills-stats-grid > \.stat-card\.sc-accent[\s\S]*?linear-gradient\(135deg,#153c2b 0%,#b44141 100%\)!important/);
});


test('Student debt note follows its toggle and household choices are hidden for one person', () => {
 const debts=readFileSync(new URL('../js/debts.js',import.meta.url),'utf8');
 const bills=readFileSync(new URL('../js/bills.js',import.meta.url),'utf8');
 assert.match(debts,/includeStudent \? '<div class="stat-sub">includes estimated salary-linked student loan deductions/);
 assert.match(debts,/S\.settings\.personNames\.length > 1 \? '<option value="shared"/);
 assert.match(bills,/names\.length > 1 \? '<option value="">Household/);
 assert.match(bills,/new MutationObserver\(_removeLegacyBillCostSummary\)/);
 assert.doesNotMatch(bills,/Optional\. Stops future scheduled transactions/);
});

test('Other holdings quick-add uses type-specific fields and collapsed linked accounts', () => {
 const investments=readFileSync(new URL('../js/investments.js',import.meta.url),'utf8');
 assert.match(htmlSource,/openAddHoldingModal\('other'\)/);
 assert.match(htmlSource,/id="qhType" onchange="updateQuickHoldingFields\(\)"/);
 assert.match(investments,/function updateQuickHoldingFields\(\)/);
 assert.match(investments,/qhCategory/);
 assert.match(investments,/qhWrapper/);
 assert.match(investments,/qhInterest/);
 assert.match(htmlSource,/details class="ff full-col investment-account-disclosure"/);
 assert.match(investments,/details class="ff full-col investment-account-disclosure"/);
});

test('Pension accounts are excluded from Accounts cards, rental actions are polished, and auto payments have a readable label', () => {
 const accounts=readFileSync(new URL('../js/accounts.js',import.meta.url),'utf8');
 const transactions=readFileSync(new URL('../js/transactions.js',import.meta.url),'utf8');
 assert.match(accounts,/visibleAccounts = S\.accounts\.map[\s\S]*?!\/pension\|sipp\/i/);
  assert.match(qualityCss, /#page-properties \.rented-home-settings/);
 assert.match(transactions,/"Recurring payment"/);
});


test('Current tax year configuration and salary calculations are shared across pages', () => {
  const constants = readFileSync(new URL('../js/constants.js', import.meta.url), 'utf8');
  const salary = readFileSync(new URL('../js/salary.js', import.meta.url), 'utf8');
  const overview = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  const tax = readFileSync(new URL('../js/tax.js', import.meta.url), 'utf8');
  assert.match(constants, /UK_TAX_YEAR_LABEL = '2026\/27'/);
  assert.match(constants, /UK_TAX_NEXT_YEAR_LABEL = '2027\/28'/);
  assert.match(salary, /function getSalaryStudentLoanPlans\(sal\)/);
  assert.match(salary, /getSalaryStudentLoanPlans\(sal\)/);
  assert.match(salary, /Student loan repayments/);
  assert.match(salary, /Tax Code/);
  assert.match(overview, /nextTaxYear && typeof UK_TAX_NEXT !== 'undefined' \? UK_TAX_NEXT : UK_TAX/);
  assert.match(tax, /Next Tax Year: \$\{UK_TAX_NEXT_YEAR_LABEL\}/);
});

test('Holding add and edit forms adapt to holding type and escape user-entered values', () => {
  const investments = readFileSync(new URL('../js/investments.js', import.meta.url), 'utf8');
  assert.match(htmlSource, /onchange="updateMainHoldingFields\(\)"/);
  assert.match(htmlSource, /id="hCategoryField"/);
  assert.match(htmlSource, /id="hInterestField"/);
  assert.match(investments, /function updateMainHoldingFields\(\)/);
  assert.match(investments, /function updateQuickHoldingFields\(\)/);
  assert.match(investments, /function updateEditHoldingFields\(\)/);
  assert.match(investments, /value="\$\{escHtml\(h\.name\)\}"/);
  assert.match(investments, /\$\{escHtml\(h\.notes \|\| ''\)\}/);
  assert.match(investments, /function escHtml\(s\)/);
});

test('Property and account cards escape stored user text without changing the visual theme', () => {
  const properties = readFileSync(new URL('../js/properties.js', import.meta.url), 'utf8');
  const accounts = readFileSync(new URL('../js/accounts.js', import.meta.url), 'utf8');
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  assert.match(properties, /\$\{escHtml\(prop\.nickname \|\| prop\.address \|\| 'Property'\)\}/);
  assert.match(properties, /\$\{escHtml\(p\.nickname \|\| ''\)\}/);
  assert.match(accounts, /\$\{escHtml\(a\.name\)\}/);
  assert.doesNotMatch(tokens, /--bg:|--surface:|--text:|--accent:/);
});

test('Theme tokens have a single owner in the experience stylesheet', () => {
  const main = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
  const experience = readFileSync(new URL('../css/experience.css', import.meta.url), 'utf8');
  const mainRoot = main.match(/:root\s*\{([^}]*)\}/)?.[1] || '';
  const experienceRoot = experience.match(/:root\s*\{([^}]*)\}/)?.[1] || '';
  const mainTokens = [...mainRoot.matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1]);
  const experienceTokens = new Set([...experienceRoot.matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1]));
  assert.deepEqual(mainTokens.filter(token => !experienceTokens.has(token)), []);
  assert.equal(mainTokens.length, 0);
  assert.ok(experienceTokens.size > 0);
  assert.match(experience, /\.nav-item\.active\{box-shadow:inset 0 0 0 1px rgba\(167,215,180,\.09\)\}/);
  assert.doesNotMatch(experience, /\.nav-item\.active\{box-shadow:inset 0 0 0 1px rgba\(167,215,180,\.09\)!important\}/);
});

test('Production bill and startup code contain no debug console logging', () => {
  const bills = readFileSync(new URL('../js/bills.js', import.meta.url), 'utf8');
  const init = readFileSync(new URL('../js/init.js', import.meta.url), 'utf8');
  assert.doesNotMatch(bills, /console\.log\(/);
  assert.doesNotMatch(init, /console\.log\(/);
});


test('Quality-pass CSS does not repeat superseded pension visibility or tooltip stacking declarations', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  const pensionVisibility = css.match(/#page-pension #pensionContent > \.flex-row-between:first-child\s*\{[^}]*display\s*:\s*none\s*!important/gi) || [];
  const tooltipStacking = css.match(/\.global-data-tooltip\s*\{[^}]*z-index\s*:\s*2147483647\s*!important/gi) || [];
  assert.equal(pensionVisibility.length, 1, 'the pension content visibility override should have one owner');
  assert.equal(tooltipStacking.length, 1, 'the global tooltip stacking level should have one owner');
  assert.doesNotMatch(css, /#page-properties \.page-header > \.flex-row-between > div:first-child\s*\{\s*\}/, 'do not retain an empty Properties header rule');
  assert.doesNotMatch(css, /#goalAddFormBox \.goal-form-modal\s*\{\s*\}/, 'do not retain an empty Goals modal rule');
});


test('Final Bills chooser owns its positioning and debt mobile layout has one override', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  const billsRules = [...css.matchAll(/#page-bills \.bills-quick-add-body\s*\{([^}]*)\}/g)].map(match => match[1]);
  const centredRule = billsRules.find(rule => /position:\s*fixed\s*!important/.test(rule) && /z-index:\s*200011\s*!important/.test(rule));
  assert.ok(centredRule, 'the final Bills chooser rule owns fixed positioning and stacking');
  assert.match(centredRule, /top:\s*50%\s*!important/);
  assert.match(centredRule, /left:\s*50%\s*!important/);
  assert.doesNotMatch(css, /z-index:1001!important;top:50%!important;left:50%!important/);
  const debtMobileRules = [...css.matchAll(/@media\(max-width:(?:760|680)px\)\s*\{[^}]*#page-debts #debtSummaryCards\.summary-grid\s*\{[^}]*grid-template-columns:\s*1fr\s*!important/gs)];
  assert.equal(debtMobileRules.length, 1, 'the 760px rule already covers all narrower debt layouts');
});


test('Quality-pass CSS does not duplicate superseded global declarations', () => {
  const css = readFileSync(new URL('../css/quality-pass.css', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const duplicates = [
    ['#page-bills .bills-header-actions', 'align-items:\\s*center'],
    ['#page-bills .bills-quick-add-dropdown > summary', 'min-height:\\s*40px'],
    ['#page-bills .bills-quick-add-dropdown > summary', 'line-height:\\s*1(?:;|$)'],
    ['#page-bills .bills-quick-add-body', 'position:\\s*fixed'],
    ['#page-bills .bills-quick-add-body', 'z-index:\\s*1001'],
    ['#page-bills .bills-quick-add-body', 'width:\\s*min\\(360px,calc\\(100vw - 24px\\)\\)'],
    ['#page-bills .bills-quick-add-body #billTemplates', 'gap:\\s*8px'],
    ['#page-properties .page-header > .flex-row-between > div:first-child', 'text-align:\\s*left'],
    ['#page-accounts .acc-card-color-control input[type=color]', 'cursor:\\s*pointer'],
    ['#page-properties .rented-home-identity', 'min-width:\\s*0'],
    ['#page-properties .rented-form-field', 'font-size:\\s*11px'],
    ['#page-properties .rented-home-notes', 'background:\\s*var\\(--surface2\\)'],
    ['#page-properties .rented-home-notes', 'font-size:\\s*11px'],
    ['#page-properties .rented-home-notes', 'color:\\s*var\\(--muted2\\)'],
    ['#page-properties .rented-home-notes', 'white-space:\\s*pre-wrap'],
    ['#page-accounts .acc-card .account-card-actions', 'display:\\s*flex'],
    ['#page-accounts .acc-card .account-card-actions', 'align-items:\\s*center'],
    ['#goalAddFormBox .goal-form-modal', 'margin:\\s*auto'],
    
  ];
  for (const [selector, declaration] of duplicates) {
    const count = rules.filter(rule => rule[1].trim().replace(/\s+/g, ' ') === selector && new RegExp('(?:^|;)\\s*' + declaration + '(?=;|\\s*$)').test(rule[2])).length;
    assert.equal(count, 1, `Expected one owner for ${selector} ${declaration}, found ${count}`);
  }
});


test('Forecast is graph-first with independently toggleable cash and asset projections', () => {
  assert.match(overviewSource, /View prediction graph/);
  assert.match(overviewSource, /toggleForecastSeries\('cash',this\.checked\)/);
  assert.match(overviewSource, /toggleForecastSeries\('assets',this\.checked\)/);
  assert.match(overviewSource, /fill="rgba\(82,116,168,\.13\)"/);
  assert.doesNotMatch(overviewSource, /forecast-assumptions-disclosure/);
  assert.doesNotMatch(overviewSource, /<div class="forecast-metrics">/);
  assert.match(qualityCss, /#page-pension #topM > \.stat-card:first-child/);
  assert.match(qualityCss, /linear-gradient\(135deg,#153c2b 0%,#278943 100%\)!important/);
});

test('requested layout refinements preserve the privacy-eye clearance and compact section spacing', () => {
  assert.match(qualityCss, /#page-personal-assets > \.page-header > \.btn \{align-self:flex-start/);
  assert.match(qualityCss, /#page-premium-bonds \.page-header > \.flex-row-between \{[^}]*padding-top:0/);
  assert.match(qualityCss, /#page-accounts > \.section-label \{padding-top:0/);
  assert.match(qualityCss, /#page-properties \.rented-property-heading \{padding-bottom:0/);
  assert.match(qualityCss, /goal-funding-chip \{min-width:132px/);
  assert.match(qualityCss, /investment-account-disclosure > summary::after \{\s*content:''/);
  assert.match(qualityCss, /#page-salary > \.page-header \{padding-right:50px/);
});

// Bill recurrence label rendering cache key.
test('bill script cache key reflects recurrence label safety', () => {
  assert.ok(htmlSource.includes('js/bills.js?v=20270102-bills-history-sort-2'));
});
