import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createEligibilityCheck,
  EligibilityReason,
  evaluateEligibility,
} from '../src/circulation/loanEligibility.js';

// Test case IDs refer to docs/sprint2/US-08-block-ineligible-loans.md.
const CHECKOUT = new Date('2026-12-10T10:00:00+03:00');
const FUTURE_DUE = new Date('2026-12-20T23:59:59+03:00');
const PAST_DUE = new Date('2026-12-05T23:59:59+03:00');

const openLoans = (count, dueDate = FUTURE_DUE) =>
  Array.from({ length: count }, (_, i) => ({ id: `LN-${i + 1}`, status: 'ACTIVE', dueDate, returnedAt: null }));

const evaluate = ({ memberType = 'STUDENT', loans = [], unpaidFineKurus = 0, ...rest } = {}) =>
  evaluateEligibility({ memberType, loans, unpaidFineKurus, asOf: CHECKOUT, ...rest });

test('TC-08-01 student with 4 open loans and no fines is eligible', () => {
  const result = evaluate({ loans: openLoans(4) });
  assert.equal(result.eligible, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.activeLoanCount, 4);
  assert.equal(result.loanLimit, 5);
});

test('TC-08-02 student with 5 open loans is blocked: LOAN_LIMIT_REACHED', () => {
  const result = evaluate({ loans: openLoans(5) });
  assert.equal(result.eligible, false);
  assert.deepEqual(result.reasons, [EligibilityReason.LOAN_LIMIT_REACHED]);
});

test('TC-08-03 academic staff with 9 open loans is eligible', () => {
  assert.equal(evaluate({ memberType: 'ACADEMIC_STAFF', loans: openLoans(9) }).eligible, true);
});

test('TC-08-04 academic staff with 10 open loans is blocked', () => {
  const result = evaluate({ memberType: 'ACADEMIC_STAFF', loans: openLoans(10) });
  assert.deepEqual(result.reasons, [EligibilityReason.LOAN_LIMIT_REACHED]);
  assert.equal(result.loanLimit, 10);
});

test('returned and closed loans do not count towards the limit', () => {
  const loans = [
    ...openLoans(4),
    { id: 'LN-R1', status: 'RETURNED', dueDate: PAST_DUE, returnedAt: new Date('2026-12-06T10:00:00+03:00') },
    { id: 'LN-R2', status: 'ACTIVE', dueDate: PAST_DUE, returnedAt: new Date('2026-12-06T10:00:00+03:00') },
  ];
  const result = evaluate({ loans });
  assert.equal(result.activeLoanCount, 4);
  assert.equal(result.eligible, true);
});

test('TC-08-05 unpaid fines of 49.99 TRY are allowed', () => {
  assert.equal(evaluate({ unpaidFineKurus: 4999 }).eligible, true);
});

test('TC-08-06 unpaid fines of exactly 50.00 TRY are allowed', () => {
  assert.equal(evaluate({ unpaidFineKurus: 5000 }).eligible, true);
});

test('TC-08-07 unpaid fines of 50.01 TRY are blocked: UNPAID_FINES', () => {
  const result = evaluate({ unpaidFineKurus: 5001 });
  assert.equal(result.eligible, false);
  assert.deepEqual(result.reasons, [EligibilityReason.UNPAID_FINES]);
});

test('TC-08-08a one open loan past its due date blocks: OVERDUE_LOANS', () => {
  const result = evaluate({ loans: openLoans(1, PAST_DUE) });
  assert.deepEqual(result.reasons, [EligibilityReason.OVERDUE_LOANS]);
  assert.equal(result.overdueLoanCount, 1);
});

test('a loan due exactly at the checkout moment is not yet overdue', () => {
  assert.equal(evaluate({ loans: openLoans(1, CHECKOUT) }).eligible, true);
});

test('TC-08-08 several reasons are all listed in display order', () => {
  const result = evaluate({ loans: openLoans(5, PAST_DUE), unpaidFineKurus: 6000 });
  assert.equal(result.eligible, false);
  assert.deepEqual(result.reasons, [
    EligibilityReason.LOAN_LIMIT_REACHED,
    EligibilityReason.UNPAID_FINES,
    EligibilityReason.OVERDUE_LOANS,
  ]);
});

test('custom limits and threshold (US-19) are respected', () => {
  const result = evaluate({
    loans: openLoans(2),
    unpaidFineKurus: 1500,
    loanLimits: { STUDENT: 2, ACADEMIC_STAFF: 10 },
    fineThresholdKurus: 1000,
  });
  assert.deepEqual(result.reasons, [EligibilityReason.LOAN_LIMIT_REACHED, EligibilityReason.UNPAID_FINES]);
});

test('invalid input is rejected', () => {
  assert.throws(() => evaluate({ memberType: 'GUEST' }), RangeError);
  assert.throws(() => evaluate({ unpaidFineKurus: -1 }), TypeError);
  assert.throws(() => evaluate({ unpaidFineKurus: 10.5 }), TypeError);
  assert.throws(() => evaluate({ loans: null }), TypeError);
  assert.throws(() => evaluate({ asOf: 'not-a-date' }), TypeError);
  assert.throws(() => evaluate({ loans: [{ status: 'ACTIVE', dueDate: 'nope', returnedAt: null }] }), TypeError);
});

// --- checkEligibility(borrower, checkoutDate) used by the checkout service ---

function fakeStore({ loans = {}, fines = {} } = {}) {
  return {
    listMemberLoans: async (memberId) => loans[memberId] ?? [],
    totalUnpaidKurus: async (memberId) => fines[memberId] ?? 0,
  };
}

test('checkEligibility returns the shape expected by checkout (eligible member)', async () => {
  const checkEligibility = createEligibilityCheck(fakeStore({ loans: { 'MB-1': openLoans(2) } }));
  const result = await checkEligibility({ id: 'MB-1', memberType: 'STUDENT' }, CHECKOUT);
  assert.equal(result.eligible, true);
  assert.deepEqual(result.reasons, []);
});

test('checkEligibility reads loans and fines of that borrower only', async () => {
  const checkEligibility = createEligibilityCheck(fakeStore({
    loans: { 'MB-1': openLoans(5), 'MB-2': openLoans(1) },
    fines: { 'MB-1': 9000 },
  }));
  const blocked = await checkEligibility({ id: 'MB-1', memberType: 'STUDENT' }, CHECKOUT);
  assert.deepEqual(blocked.reasons, [EligibilityReason.LOAN_LIMIT_REACHED, EligibilityReason.UNPAID_FINES]);
  const other = await checkEligibility({ id: 'MB-2', memberType: 'STUDENT' }, CHECKOUT);
  assert.equal(other.eligible, true);
});

test('TC-08-09 block is lifted once the fine is paid or waived', async () => {
  const fines = { 'MB-1': 6000 };
  const checkEligibility = createEligibilityCheck(fakeStore({ fines }));
  assert.equal((await checkEligibility({ id: 'MB-1' }, CHECKOUT)).eligible, false);
  fines['MB-1'] = 0; // US-16 marks the fine PAID or WAIVED
  assert.equal((await checkEligibility({ id: 'MB-1' }, CHECKOUT)).eligible, true);
});

test('borrower without a member type gets the student limit', async () => {
  const checkEligibility = createEligibilityCheck(fakeStore({ loans: { 'MB-1': openLoans(5) } }));
  const result = await checkEligibility({ id: 'MB-1' }, CHECKOUT);
  assert.equal(result.loanLimit, 5);
  assert.equal(result.eligible, false);
});

test('academic staff borrower gets the higher limit', async () => {
  const checkEligibility = createEligibilityCheck(fakeStore({ loans: { 'AC-1': openLoans(5) } }));
  const result = await checkEligibility({ id: 'AC-1', memberType: 'ACADEMIC_STAFF' }, CHECKOUT);
  assert.equal(result.eligible, true);
});

test('createEligibilityCheck validates its dependencies and the borrower', async () => {
  assert.throws(() => createEligibilityCheck({}), TypeError);
  const checkEligibility = createEligibilityCheck(fakeStore());
  await assert.rejects(checkEligibility(null, CHECKOUT), TypeError);
  await assert.rejects(checkEligibility({ id: ' ' }, CHECKOUT), TypeError);
});
