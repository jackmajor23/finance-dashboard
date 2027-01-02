import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const billSource = readFileSync(new URL('../js/bill-schedule.js', import.meta.url), 'utf8');
const billContext = { Date, Number, Math, String, RegExp, Array, Object };
vm.runInNewContext(`${billSource}\nglobalThis.billHistory = { getBillPaymentHistoryRows, getBillPaidThisMonthTotal, getMostRecentBillDueDate };`, billContext);
const { getBillPaymentHistoryRows, getBillPaidThisMonthTotal, getMostRecentBillDueDate } = billContext.billHistory;

const propertySource = readFileSync(new URL('../js/property-calculations.js', import.meta.url), 'utf8');
const propertyContext = { Date, Number, Math, String, Array, Object, Infinity };
vm.runInNewContext(`${propertySource}\nglobalThis.salarySelector = selectCurrentPropertySalaryRecords;`, propertyContext);
const selectCurrentPropertySalaryRecords = propertyContext.salarySelector;

test('bill ledger accepts both legacy date and canonical paidDate fields', () => {
  const bills = [{ name: 'Council tax', amount: 150, paymentHistory: [
    { date: '2027-01-01', paid: true, amount: 150 },
    { paidDate: '2026-12-01', paid: true, amount: 140 }
  ] }];
  const rows = getBillPaymentHistoryRows(bills);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].date, '2027-01-01');
  assert.equal(rows[1].date, '2026-12-01');
});

test('paid-this-month total counts paid events once and excludes reopened events', () => {
  const bills = [
    { amount: 100, paymentHistory: [
      { date: '2027-01-01', paid: true, amount: 100 },
      { date: '2027-01-02', paid: false, amount: 100 },
      { paidDate: '2026-12-31', paid: true, amount: 100 }
    ] },
    { amount: 50, paymentHistory: [{ paidDate: '2027-01-03', paid: true, amount: 50 }] }
  ];
  assert.equal(getBillPaidThisMonthTotal(bills, '2027-01'), 150);
});

test('legacy paid bill with a reliable paidAt date appears once in the history', () => {
  const bills = [{ name: 'Electricity', amount: 80, paid: true, paidAt: '2027-01-01', paymentHistory: [] }];
  const rows = getBillPaymentHistoryRows(bills);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].date, '2027-01-01');
  assert.equal(getBillPaidThisMonthTotal(bills, '2027-01'), 80);
});

test('legacy paid bill without a recorded date is visible but not falsely assigned to this month', () => {
  const rows = getBillPaymentHistoryRows([{ name: 'Water', amount: 35, paid: true }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].date, '');
  assert.equal(getBillPaidThisMonthTotal([{ amount: 35, paid: true }], '2027-01'), 0);
});

test('mortgage affordability uses only the latest active salary record per person', () => {
  const salaries = [
    { person: 0, gross: 42000, startDate: '2022-01-01', endDate: '2024-12-31', ongoing: false },
    { person: 0, gross: 55000, startDate: '2025-01-01', ongoing: true },
    { person: 0, gross: 70000, startDate: '2027-02-01', ongoing: true },
    { person: 1, gross: 30000, startDate: '2025-04-01', ongoing: true },
    { person: 1, gross: 25000, startDate: '2020-01-01', endDate: '2023-12-31', ongoing: false }
  ];
  const current = selectCurrentPropertySalaryRecords(salaries, new Date('2027-01-01T12:00:00'));
  assert.deepEqual(Array.from(current, row => row.gross).sort((a,b) => a-b), [30000, 55000]);
});


test('Overview uses stored holding value when units are not recorded, matching Investments', () => {
  const overviewSource = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
  const start = overviewSource.indexOf('function overviewHoldingCurrentValue(');
  const end = overviewSource.indexOf('\n}', start) + 2;
  assert.ok(start >= 0 && end > start, 'overview holding valuation helper must exist');
  const context = {
    Number,
    getLivePrice: () => ({ price: 100 }),
    marketPriceInGBP: quote => quote.price
  };
  vm.runInNewContext(overviewSource.slice(start, end) + '\nglobalThis.value = overviewHoldingCurrentValue;', context);
  assert.equal(context.value({ ticker: 'ABC', current: 1250, shares: 0 }), 1250);
  assert.equal(context.value({ ticker: 'ABC', current: 1250, shares: 4 }), 400);
});

test('automatic monthly bill due on the first is eligible on 1 January and only from its start date', () => {
  const bill = { occurrence: 'monthly', paymentDay: 1, payMode: 'auto', createdDate: '2026-12-01' };
  assert.equal(getMostRecentBillDueDate(bill, new Date('2027-01-01T12:00:00')), '2027-01-01');
  assert.equal(getMostRecentBillDueDate({ ...bill, createdDate: '2027-01-02' }, new Date('2027-01-01T12:00:00')), null);
});

test('automatic weekly and fortnightly schedules return the latest scheduled date', () => {
  assert.equal(getMostRecentBillDueDate({ occurrence: 'weekly', paymentDayOfWeek: 5, createdDate: '2026-12-01' }, new Date('2027-01-01T12:00:00')), '2027-01-01');
  assert.equal(getMostRecentBillDueDate({ occurrence: 'fortnightly', paymentDate: '2026-12-18' }, new Date('2027-01-01T12:00:00')), '2027-01-01');
});


test('bill payment history rows retain source indexes for safe edit and delete actions', () => {
  const bills = [{ name: 'Council tax', amount: 150, paymentHistory: [
    { date: '2027-01-01', paid: true, amount: 150 },
    { date: '2026-12-01', paid: true, amount: 140 }
  ] }];
  const rows = getBillPaymentHistoryRows(bills);
  assert.equal(rows[0].billIndex, 0);
  assert.equal(rows[0].entryIndex, 0);
  assert.equal(rows[1].entryIndex, 1);
});


const billUiSource = readFileSync(new URL('../js/bills.js', import.meta.url), 'utf8');

test('marking a manual bill unpaid removes its active payment instead of logging a reopened transaction', () => {
  const bill = { id: 'manual-1', amount: 90, paid: false, paymentHistory: [] };
  const context = {
    S: { bills: [bill] }, Date,
    save() {}, renderBills() {}, toast() {}
  };
  const start = billUiSource.indexOf('function toggleBillPaid(');
  const end = billUiSource.indexOf('// ── Delete bill', start);
  vm.runInNewContext(billUiSource.slice(start, end) + '\nglobalThis.toggle = toggleBillPaid;', context);
  context.toggle(0);
  assert.equal(bill.paid, true);
  assert.equal(bill.paymentHistory.length, 1);
  assert.equal(bill.paymentHistory[0].paid, true);
  context.toggle(0);
  assert.equal(bill.paid, false);
  assert.equal(bill.paymentHistory.length, 0);
  context.toggle(0);
  assert.equal(bill.paid, true);
  assert.equal(bill.paymentHistory.length, 1);
  assert.equal(bill.paymentHistory[0].amount, 90);
});

test('bill amount corrections update the active payment record without rewriting older payments', () => {
  const current = { id: 'current', date: '2027-01-02', paid: true, amount: 80 };
  const previous = { id: 'previous', date: '2026-12-02', paid: true, amount: 75 };
  const bill = { paid: true, paidAt: '2027-01-02', paymentHistoryEntryId: 'current', paymentHistory: [previous, current] };
  const start = billUiSource.indexOf('function _syncCurrentBillPaymentAmount(');
  const end = billUiSource.indexOf('\nfunction ', start + 10);
  const context = { Number, Array };
  vm.runInNewContext(billUiSource.slice(start, end) + '\nglobalThis.sync = _syncCurrentBillPaymentAmount;', context);
  context.sync(bill, 95);
  assert.equal(current.amount, 95);
  assert.equal(previous.amount, 75);
});
