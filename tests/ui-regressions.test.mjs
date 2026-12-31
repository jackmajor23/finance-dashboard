import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const state = read('../js/state.js');
const investments = read('../js/investments.js');
const domHelpers = read('../js/dom-helpers.js');
const personalAssets = read('../js/personal-assets.js');
const overview = read('../js/overview.js');
const nav = read('../js/nav.js');
const goals = read('../js/goals.js');
const properties = read('../js/properties.js');
const salary = read('../js/salary.js');
const bills = read('../js/bills.js');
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
  assert.match(html, /js\/state\.js\?v=20261231-personal-assets-state-2/);
  assert.match(html, /js\/investments\.js\?v=20261231-modal-open-other-tab-3/);
  assert.ok(html.includes('js/personal-assets.js?v=20261231-personal-assets-modal-4'));
  assert.match(html, /js\/properties\.js\?v=20261231-rent-due-ordinal-1/);
  assert.match(html, /css\/quality-pass\.css\?v=20261231-personal-assets-modal-responsive-2/);
  assert.match(html, /js\/goals\.js\?v=20261231-goal-edit-persistence-1/);
  assert.match(html, /js\/salary\.js\?v=20261231-freelance-client-po-fields-1/);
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
  assert.match(investments, /h\.current = current/);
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
  assert.match(salary, /freelance-identity-field[\s\S]*?id="invClient"/);
  assert.match(salary, /freelance-identity-field[\s\S]*?id="invPO"/);
  assert.match(salary, /<th[^>]*>Client<\/th>[\s\S]*?<th[^>]*>PO number<\/th>/);
  assert.match(salary, /escHtml\(inv\.client \|\| '—'\)/);
  assert.match(salary, /escHtml\(inv\.poRef \|\| '—'\)/);
  assert.match(qualityCss, /freelance-identity-field/);
  assert.match(qualityCss, /freelance-invoice-table \{ min-width:820px/);
});


test('shared investment table renderer passes holding IDs as safe string arguments', () => {
  assert.match(domHelpers, /openEditHolding\(\$\{escHtml\(JSON\.stringify\(String\(h\.id\)\)\)\}\)/);
  assert.match(domHelpers, /deleteHolding\(\$\{escHtml\(JSON\.stringify\(String\(h\.id\)\)\)\}\)/);
});

test('personal assets persist separately and contribute net equity to net worth', () => {
  assert.match(html, /data-page="personal-assets"/);
  assert.match(html, /id="page-personal-assets"/);
  assert.match(personalAssets, /function savePersonalAsset\(\)/);
  assert.match(personalAssets, /S\.personalAssets\.push/);
  assert.match(personalAssets, /function editPersonalAsset\(id\)/);
  assert.match(overview, /personalAssetEquity/);
  assert.match(overview, /personalAssetValue/);
  assert.match(overview, /propertyEquity \+ personalAssetValue/);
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
  assert.equal((investments.match(/function openAddHoldingModal\(initialType = 'other'\)/g) || []).length, 2);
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
  assert.match(overview, /Personal assets contribute their net equity/);
  assert.match(overview, /S\.personalAssets \|\| \[\]/);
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
