import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const constants = readFileSync(new URL('../js/constants.js', import.meta.url), 'utf8');
const overview = readFileSync(new URL('../js/overview.js', import.meta.url), 'utf8');
const start = overview.indexOf('function computeFinancialForecast(totals) {');
const end = overview.indexOf('function _openStatModal', start);
const forecastSource = overview.slice(start, end);

function forecast(salary, debts = [], date = '2027-01-01') {
  class TestDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [date + 'T12:00:00Z']));
    }
  }
  const source = constants + '\n' + forecastSource +
    '\ncomputeFinancialForecast({ totalAssets: 0, netWorth: 0 })';
  return vm.runInNewContext(source, {
    Date: TestDate,
    S: {
      settings: { personNames: ['Alex'] },
      salaries: [salary],
      debts,
      bills: [],
      properties: [],
      rentedProperties: []
    }
  });
}

test('rolling forecast applies the Plan 1 threshold change from 6 April 2027', () => {
  const result = forecast({ person: 0, gross: 32000, studentLoan: 'plan1', startDate: '2020-01-01' });
  const oldMonthly = (32000 / 12 - 26900 / 12) * 0.09;
  const nextMonthly = (32000 / 12 - 28005 / 12) * 0.09;
  assert.ok(Math.abs(result.studentLoanRepayments - (oldMonthly * 3 + nextMonthly * 9)) < 0.0001);
});

test('Plan 5 threshold change is reflected while Plan 2 remains frozen', () => {
  const result = forecast({ person: 0, gross: 32000, studentLoan: 'plan5', startDate: '2020-01-01' });
  const oldMonthly = (32000 / 12 - 25000 / 12) * 0.09;
  const nextMonthly = (32000 / 12 - 26025 / 12) * 0.09;
  assert.ok(Math.abs(result.studentLoanRepayments - (oldMonthly * 3 + nextMonthly * 9)) < 0.0001);
  const plan2 = forecast({ person: 0, gross: 32000, studentLoan: 'plan2', startDate: '2020-01-01' });
  assert.ok(Math.abs(plan2.studentLoanRepayments - (32000 - 29385) * 0.09) < 0.0001);
});

test('multiple undergraduate plans use one lowest-threshold deduction and postgraduate remains additional', () => {
  const debts = [
    { type: 'Student', person: 0, studentLoanPlan: 'plan2' },
    { type: 'Student', person: 0, studentLoanPlan: 'plan5' },
    { type: 'Student', person: 0, studentLoanPlan: 'postgrad' }
  ];
  const result = forecast({ person: 0, gross: 40000, studentLoan: 'none', startDate: '2020-01-01' }, debts);
  const oldMonth = Math.max(0, 40000 / 12 - 25000 / 12) * 0.09
    + Math.max(0, 40000 / 12 - 21000 / 12) * 0.06;
  const newMonth = Math.max(0, 40000 / 12 - 26025 / 12) * 0.09
    + Math.max(0, 40000 / 12 - 21000 / 12) * 0.06;
  assert.ok(Math.abs(result.studentLoanRepayments - (oldMonth * 3 + newMonth * 9)) < 0.0001);
});

test('unannounced 2027/28 Plan 4 threshold is explicitly marked as an estimate', () => {
  assert.match(constants, /plan4:\s*\{\s*threshold:\s*35185,\s*thresholdEstimated:\s*true/);
});


test('Plan 4 forecast explicitly labels its 2027/28 threshold as an estimate', () => {
  const result = forecast({ person: 0, gross: 40000, studentLoan: 'plan4', startDate: '2020-01-01' });
  assert.match(result.assumptions, /Plan 4 uses a £35,185 2027\/28 figure reported by payroll-industry guidance/);
});
