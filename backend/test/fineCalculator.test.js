import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateFine,
  formatTry,
  MemberType,
  toLibraryDate,
} from '../src/fines/fineCalculator.js';

// Test case IDs refer to docs/sprint2/US-15-calculate-fines.md.
// Times are given in Europe/Istanbul (UTC+03:00).
const student = (dueDate, returnedAt, extra = {}) =>
  calculateFine({ dueDate, returnedAt, memberType: MemberType.STUDENT, ...extra });

test('TC-15-01 returned before the due date: no fine', () => {
  const fine = student('2026-12-01', '2026-11-30T10:00:00+03:00');
  assert.equal(fine.overdueDays, 0);
  assert.equal(fine.amountKurus, 0);
});

test('TC-15-02 returned on the due date at 23:59:59: no fine', () => {
  assert.equal(student('2026-12-01', '2026-12-01T23:59:59+03:00').amountKurus, 0);
});

test('TC-15-03 returned the next day at 00:00:00: one overdue day', () => {
  const fine = student('2026-12-01', '2026-12-02T00:00:00+03:00');
  assert.equal(fine.overdueDays, 1);
  assert.equal(fine.chargeableDays, 1);
  assert.equal(fine.amountKurus, 500);
});

test('midnight boundary uses the library time zone, not UTC', () => {
  // 21:30 UTC on 1 Dec is already 00:30 on 2 Dec in Istanbul.
  assert.equal(toLibraryDate('2026-12-01T21:30:00Z'), '2026-12-02');
  assert.equal(student('2026-12-01', '2026-12-01T21:30:00Z').chargeableDays, 1);
  // 20:59 UTC is still 23:59 on 1 Dec in Istanbul.
  assert.equal(student('2026-12-01', '2026-12-01T20:59:00Z').chargeableDays, 0);
});

test('TC-15-04 student, 3 overdue days, no closed days: 15.00 TRY', () => {
  const fine = student('2026-12-01', '2026-12-04T12:00:00+03:00');
  assert.deepEqual(fine, { overdueDays: 3, chargeableDays: 3, dailyRateKurus: 500, amountKurus: 1500 });
  assert.equal(formatTry(fine.amountKurus), '15.00');
});

test('TC-15-05 student, 3 overdue days, 1 closed day: 10.00 TRY', () => {
  const fine = student('2026-12-01', '2026-12-04T12:00:00+03:00', { closedDays: ['2026-12-03'] });
  assert.equal(fine.overdueDays, 3);
  assert.equal(fine.chargeableDays, 2);
  assert.equal(formatTry(fine.amountKurus), '10.00');
});

test('TC-15-06 all overdue days are closed days: no fine', () => {
  const fine = student('2026-12-04', '2026-12-06T12:00:00+03:00', { closedDays: ['2026-12-05', '2026-12-06'] });
  assert.equal(fine.overdueDays, 2);
  assert.equal(fine.amountKurus, 0);
});

test('TC-15-07 due date on a closed day is not moved (pending PO answer Q1)', () => {
  const fine = student('2026-12-06', '2026-12-07T10:00:00+03:00', { closedDays: ['2026-12-06'] });
  assert.equal(fine.chargeableDays, 1);
});

test('closed days before the due date or after the return date are ignored', () => {
  const fine = student('2026-12-01', '2026-12-03T10:00:00+03:00', { closedDays: ['2026-11-30', '2026-12-10'] });
  assert.equal(fine.chargeableDays, 2);
});

test('TC-15-08 academic staff, 2 chargeable days: 6.00 TRY', () => {
  const fine = calculateFine({
    dueDate: '2026-12-01',
    returnedAt: '2026-12-03T09:00:00+03:00',
    memberType: MemberType.ACADEMIC_STAFF,
  });
  assert.equal(formatTry(fine.amountKurus), '6.00');
});

test('TC-15-09 uses the rate table valid at check-in time', () => {
  const ratesAtCheckIn = { [MemberType.STUDENT]: 750, [MemberType.ACADEMIC_STAFF]: 300 };
  const fine = student('2026-12-01', '2026-12-03T09:00:00+03:00', { dailyRatesKurus: ratesAtCheckIn });
  assert.equal(fine.dailyRateKurus, 750);
  assert.equal(fine.amountKurus, 1500);
});

test('TC-15-10 long overdue period is calculated exactly', () => {
  const fine = student('2026-12-01', '2027-01-15T09:00:00+03:00');
  assert.equal(fine.overdueDays, 45);
  assert.equal(fine.amountKurus, 45 * 500);
});

test('unknown member type is rejected', () => {
  assert.throws(() => calculateFine({ dueDate: '2026-12-01', returnedAt: new Date(), memberType: 'GUEST' }), RangeError);
});

test('invalid dates are rejected', () => {
  assert.throws(() => student('01.12.2026', '2026-12-02T10:00:00+03:00'), TypeError);
  assert.throws(() => student('2026-02-30', '2026-12-02T10:00:00+03:00'), TypeError);
  assert.throws(() => student('2026-12-01', 'not-a-date'), TypeError);
  assert.throws(() => student('2026-12-01', '2026-12-02T10:00:00+03:00', { closedDays: ['2026/12/02'] }), TypeError);
});

test('formatTry formats kuruş with two decimals', () => {
  assert.equal(formatTry(0), '0.00');
  assert.equal(formatTry(5), '0.05');
  assert.equal(formatTry(123456), '1234.56');
  assert.equal(formatTry(-250), '-2.50');
  assert.throws(() => formatTry(1.5), TypeError);
});
