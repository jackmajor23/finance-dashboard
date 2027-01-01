import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { monthlyBillCost, annualBillCost, splitShares, projectPensionPot } from '../core/finance-utils.js';

const propertySource = readFileSync(new URL('../js/property-calculations.js', import.meta.url), 'utf8');
const propertyContext = { Date, Number, Math, String, Array, Object, Infinity };
vm.runInNewContext(propertySource + '\nglobalThis.propertyMath = { calcSDLT, calcMortgageMonthly, calcPropertyMetrics };', propertyContext);
const { calcSDLT, calcMortgageMonthly, calcPropertyMetrics } = propertyContext.propertyMath;

const taxSource = readFileSync(new URL('../js/tax.js', import.meta.url), 'utf8');
const taxStart = taxSource.indexOf('function calculateTaxYearRealisedPnl(');
const taxEnd = taxSource.indexOf('function calculateTaxImpact(', taxStart);
assert.ok(taxStart >= 0 && taxEnd > taxStart, 'tax-year calculation helpers must remain discoverable');
const taxContext = { Date, Number, Math, String, Array, RegExp };
vm.runInNewContext(taxSource.slice(taxStart, taxEnd) + '\nglobalThis.realised = calculateTaxYearRealisedPnl;', taxContext);
const calculateTaxYearRealisedPnl = taxContext.realised;

test('property equity, LTV, rental yield and capital gain reconcile', () => {
  const result = calcPropertyMetrics({
    purchasePrice: 250000, depositAmount: 50000, estValue: 300000,
    mortgageType: 'repayment', mortgageBalance: 180000,
    rentalMonthly: 1500, mortgageMonthly: 900
  });
  assert.equal(result.equity, 120000);
  assert.equal(result.ltv, 60);
  assert.equal(result.depositPct, 20);
  assert.equal(result.capitalGain, 50000);
  assert.equal(result.rentalAnnual, 18000);
  assert.equal(result.rentalYield, 6);
  assert.equal(result.netRentalMonthly, 600);
});

test('property with no mortgage has full equity and zero LTV', () => {
  const result = calcPropertyMetrics({
    purchasePrice: 180000, depositAmount: 180000, estValue: 200000,
    mortgageType: 'none', mortgageBalance: 0
  });
  assert.equal(result.equity, 200000);
  assert.equal(result.ltv, 0);
});

test('SDLT bands match the configured England residential, additional-property and non-residential bands', () => {
  assert.equal(calcSDLT(125000), 0);
  assert.equal(calcSDLT(250000), 2500);
  assert.equal(calcSDLT(250000, true), 15000);
  assert.equal(calcSDLT(250000, false, true), 2000);
  assert.equal(calcSDLT(0), 0);
});

test('mortgage repayment handles zero interest, positive interest and invalid inputs', () => {
  assert.equal(calcMortgageMonthly(120000, 0, 20), 500);
  assert.equal(calcMortgageMonthly(200000, 5, 25), 1169);
  assert.equal(calcMortgageMonthly(0, 5, 25), 0);
  assert.equal(calcMortgageMonthly(200000, -1, 25), 0);
  assert.equal(calcMortgageMonthly(200000, '', 25), 0);
});

test('recurring bill conversions reconcile monthly and annual totals', () => {
  assert.equal(monthlyBillCost({ amount: 100, occurrence: 'weekly' }), 100 * 52 / 12);
  assert.equal(monthlyBillCost({ amount: 100, occurrence: 'fortnightly' }), 100 * 26 / 12);
  assert.equal(monthlyBillCost({ amount: 300, occurrence: 'quarterly' }), 100);
  assert.equal(monthlyBillCost({ amount: 1200, occurrence: 'annually' }), 100);
  assert.equal(annualBillCost({ amount: 100, occurrence: 'monthly' }), 1200);
});

test('bill splits preserve the exact penny total and reject mismatched shares', () => {
  assert.deepEqual(splitShares(100, [33.33, 33.33, 33.34]), [33.33, 33.33, 33.34]);
  assert.throws(() => splitShares(100, [50, 49.99]), /add up/);
  assert.throws(() => splitShares(-1, [1]), /non-negative/);
});

test('pension projection compounds contributions deterministically and handles boundaries', () => {
  assert.equal(projectPensionPot(0, 100, 1, 0), 1200);
  assert.equal(projectPensionPot(1000, 0, 1, 0), 1000);
  assert.equal(projectPensionPot(-100, 100, 1, 0), 1200);
  assert.equal(projectPensionPot(0, 100, 0, 5), 0);
});

test('realised capital gains respect UK tax-year boundaries and exclude tax-sheltered wrappers', () => {
  const holdings = [
    { sellDate: '2026-04-05', invested: 100, soldFor: 160, wrapper: 'GIA' },
    { sellDate: '2026-04-06', invested: 100, soldFor: 160, wrapper: 'GIA' },
    { sellDate: '2027-04-05', invested: 200, soldFor: 150, wrapper: 'GIA' },
    { sellDate: '2027-04-06', invested: 100, soldFor: 200, wrapper: 'GIA' },
    { sellDate: '2026-08-01', invested: 100, soldFor: 300, wrapper: 'ISA' },
    { sellDate: '2026-09-01', invested: 100, soldFor: 300, wrapper: 'SIPP' },
    { sellDate: '2026-10-01', invested: 100, soldFor: 300, wrapper: 'GIA' },
    { sellDate: '2026-02-30', invested: 100, soldFor: 300, wrapper: 'GIA' }
  ];
  const result = calculateTaxYearRealisedPnl(holdings, new Date('2027-01-01T12:00:00Z'));
  assert.equal(result.startYear, 2026);
  assert.equal(result.gains, 260);
  assert.equal(result.losses, 50);
  assert.equal(result.netGain, 210);
});
