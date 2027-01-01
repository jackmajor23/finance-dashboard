import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/bill-schedule.js', import.meta.url), 'utf8');
const context = { Date, Number, Math, String, RegExp, Array, Object };
vm.runInNewContext(`${source}\nglobalThis.schedule = { isValidBillScheduleDate, isValidBillSchedule, parseBillScheduleDate, getNextPaymentDate };`, context);
const { isValidBillScheduleDate, isValidBillSchedule, getNextPaymentDate } = context.schedule;
const iso = date => date.toISOString().slice(0, 10);

test('validates real calendar dates and rejects impossible dates', () => {
  assert.equal(isValidBillScheduleDate('2024-02-29'), true);
  assert.equal(isValidBillScheduleDate('2025-02-29'), false);
  assert.equal(isValidBillScheduleDate('2025-13-01'), false);
  assert.equal(isValidBillScheduleDate('2025-2-01'), false);
});

test('validates recurrence anchors and end dates', () => {
  assert.equal(isValidBillSchedule({ occurrence: 'monthly', paymentDay: 28 }), true);
  assert.equal(isValidBillSchedule({ occurrence: 'monthly', paymentDay: 29 }), false);
  assert.equal(isValidBillSchedule({ occurrence: 'weekly', paymentDayOfWeek: 7 }), false);
  assert.equal(isValidBillSchedule({ occurrence: 'annually', paymentDay: 12, paymentMonth: 12 }), false);
  assert.equal(isValidBillSchedule({ occurrence: 'one-off', paymentDate: '2025-02-30' }), false);
  assert.equal(isValidBillSchedule({ occurrence: 'monthly', paymentDay: 1, createdDate: '2025-02-10', endDate: '2025-02-09' }), false);
});

test('fortnightly recurrence calculates distant anchors in constant time', () => {
  const next = getNextPaymentDate({ occurrence: 'fortnightly', paymentDate: '2000-01-01' }, new Date(2027, 0, 1));
  assert.equal(iso(next), '2027-01-02');
});

test('quarterly recurrence handles anchors older than ten years', () => {
  const next = getNextPaymentDate({ occurrence: 'quarterly', createdDate: '2000-01-15', paymentDay: 15 }, new Date(2027, 0, 16));
  assert.equal(iso(next), '2027-04-15');
});

test('quarterly recurrence stays anchored to the creation month', () => {
  const next = getNextPaymentDate({ occurrence: 'quarterly', createdDate: '2026-02-10', paymentDay: 10 }, new Date(2026, 2, 1));
  assert.equal(iso(next), '2026-05-10');
});

test('weekly recurrence treats Sunday as a valid zero weekday', () => {
  const next = getNextPaymentDate({ occurrence: 'weekly', paymentDayOfWeek: 0 }, new Date(2027, 0, 1));
  assert.equal(iso(next), '2027-01-03');
});

test('monthly recurrence returns the next strictly future date', () => {
  const next = getNextPaymentDate({ occurrence: 'monthly', paymentDay: 5 }, new Date(2027, 0, 5));
  assert.equal(iso(next), '2027-02-05');
});
