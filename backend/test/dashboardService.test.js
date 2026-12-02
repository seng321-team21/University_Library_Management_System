import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getMemberDashboard } from '../src/dashboard/dashboardService.js';

const MEMBER_ID = 'MEMBER-1';
const OTHER_MEMBER_ID = 'MEMBER-2';
const DUE_DATE = new Date('2026-12-01T23:59:59+03:00');
const AFTER_DUE_DATE = new Date('2026-12-02T00:00:00+03:00');
const LOAN = { id: 'LN-1', bookId: 'BK-1', borrowerId: MEMBER_ID, status: 'ACTIVE', dueDate: DUE_DATE };
const WAITING = { id: 'RSV-1', bookId: 'BK-2', borrowerId: MEMBER_ID, status: 'PENDING', queuePosition: 2 };
const UNPAID_FINE = { memberId: MEMBER_ID, status: 'UNPAID', amountKurus: 525 };

function fixture(records, asOf = AFTER_DUE_DATE) {
  const calls = [];
  const list = (kind) => (memberId) => {
    calls.push([kind, memberId]);
    return records[memberId]?.[kind] ?? [];
  };
  return {
    calls,
    read: (memberId) => getMemberDashboard(memberId, {
      listMemberLoans: list('loans'),
      listMemberReservations: list('reservations'),
      listMemberFines: list('fines'),
      previewAccruedFineKurus: (id, overdueLoanIds, now) => {
        calls.push(['preview', id, overdueLoanIds, now]);
        return records[id].previewKurus;
      },
      now: () => asOf,
    }),
  };
}

test('dashboard includes current loans and active reservations, and reports preview and unpaid fines separately', async () => {
  const overdue = { ...LOAN, id: 'LN-2', status: 'OVERDUE' };
  const held = { ...WAITING, id: 'RSV-2', bookId: 'BK-3', status: 'CONFIRMED' };
  const memberRecords = {
    loans: [
      LOAN,
      overdue,
      { ...LOAN, id: 'LN-3', status: 'RETURNED' },
      { ...LOAN, id: 'LN-4', status: 'LOST' },
      { ...LOAN, id: 'LN-5', returnedAt: DUE_DATE },
    ],
    reservations: [
      WAITING,
      held,
      { ...WAITING, id: 'RSV-3', status: 'CANCELLED' },
      { ...WAITING, id: 'RSV-4', status: 'EXPIRED' },
      { ...WAITING, id: 'RSV-5', status: 'FULFILLED' },
    ],
    fines: [
      UNPAID_FINE,
      { ...UNPAID_FINE, amountKurus: 75 },
      { ...UNPAID_FINE, status: 'PAID', amountKurus: 2000 },
      { ...UNPAID_FINE, status: 'WAIVED', amountKurus: 3000 },
    ],
    previewKurus: 850,
  };
  const before = structuredClone(memberRecords);
  const dashboard = fixture({ [MEMBER_ID]: memberRecords });

  assert.deepEqual(await dashboard.read(MEMBER_ID), {
    currentLoans: [
      { id: LOAN.id, bookId: LOAN.bookId, dueDate: DUE_DATE, overdue: true },
      { id: overdue.id, bookId: overdue.bookId, dueDate: DUE_DATE, overdue: true },
    ],
    activeReservations: [
      { id: WAITING.id, bookId: WAITING.bookId, status: 'PENDING', queuePosition: 2 },
      { id: held.id, bookId: held.bookId, status: 'CONFIRMED', queuePosition: null },
    ],
    totalUnpaidFineKurus: 600,
    accruedFinePreviewKurus: 850,
  });
  assert.deepEqual(dashboard.calls, [
    ['loans', MEMBER_ID], ['reservations', MEMBER_ID], ['fines', MEMBER_ID],
    ['preview', MEMBER_ID, [LOAN.id, overdue.id], AFTER_DUE_DATE],
  ]);
  assert.deepEqual(memberRecords, before);
});

test('a loan is on time at the policy deadline and overdue after it', async () => {
  const records = { [MEMBER_ID]: { loans: [LOAN], previewKurus: 25 } };
  const onTime = fixture(records, DUE_DATE);
  const late = fixture(records, AFTER_DUE_DATE);

  const atDeadline = await onTime.read(MEMBER_ID);
  const afterDeadline = await late.read(MEMBER_ID);

  assert.deepEqual(atDeadline.currentLoans, [{ id: LOAN.id, bookId: LOAN.bookId, dueDate: DUE_DATE, overdue: false }]);
  assert.equal(atDeadline.accruedFinePreviewKurus, 0);
  assert.deepEqual(onTime.calls.map(([kind]) => kind), ['loans', 'reservations', 'fines']);
  assert.equal(afterDeadline.currentLoans[0].overdue, true);
  assert.equal(afterDeadline.accruedFinePreviewKurus, 25);
});

test('a member with no records receives an empty dashboard without reading another member’s data', async () => {
  const dashboard = fixture({
    [MEMBER_ID]: { loans: [LOAN], reservations: [WAITING], fines: [UNPAID_FINE], previewKurus: 25 },
  });

  assert.deepEqual(await dashboard.read(OTHER_MEMBER_ID), {
    currentLoans: [],
    activeReservations: [],
    totalUnpaidFineKurus: 0,
    accruedFinePreviewKurus: 0,
  });
  assert.deepEqual(dashboard.calls, [
    ['loans', OTHER_MEMBER_ID], ['reservations', OTHER_MEMBER_ID], ['fines', OTHER_MEMBER_ID],
  ]);
});

test('dashboard rejects missing identity and rejects any out-of-scope dependency result', async () => {
  const missingIdentity = fixture({});
  await assert.rejects(missingIdentity.read(undefined), /requires an authenticated member ID/);
  assert.deepEqual(missingIdentity.calls, []);

  for (const foreignRecords of [
    { loans: [{ ...LOAN, borrowerId: OTHER_MEMBER_ID }] },
    { reservations: [{ ...WAITING, borrowerId: OTHER_MEMBER_ID }] },
    { fines: [{ ...UNPAID_FINE, memberId: OTHER_MEMBER_ID }] },
  ]) {
    const dashboard = fixture({ [MEMBER_ID]: foreignRecords });
    await assert.rejects(dashboard.read(MEMBER_ID), /records outside the member scope/);
    assert.deepEqual(dashboard.calls, [['loans', MEMBER_ID], ['reservations', MEMBER_ID], ['fines', MEMBER_ID]]);
  }
});

test('dashboard rejects a loan that lacks a policy-resolved deadline', async () => {
  const dashboard = fixture({ [MEMBER_ID]: { loans: [{ ...LOAN, dueDate: '2026-12-01' }] } });

  await assert.rejects(dashboard.read(MEMBER_ID), /require a valid due date/);
});

test('dashboard requires a positive safe integer position for pending reservations', async () => {
  for (const queuePosition of [undefined, null, 0, -1, 1.5, '2', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    const dashboard = fixture({ [MEMBER_ID]: { reservations: [{ ...WAITING, queuePosition }] } });

    await assert.rejects(dashboard.read(MEMBER_ID), /require a positive safe integer queue position/);
  }

  const waiting = { ...WAITING, queuePosition: 1 };
  const confirmed = { ...WAITING, id: 'RSV-2', status: 'CONFIRMED', queuePosition: undefined };
  const dashboard = fixture({ [MEMBER_ID]: { reservations: [waiting, confirmed] } });

  assert.deepEqual((await dashboard.read(MEMBER_ID)).activeReservations, [
    { id: waiting.id, bookId: waiting.bookId, status: 'PENDING', queuePosition: 1 },
    { id: confirmed.id, bookId: confirmed.bookId, status: 'CONFIRMED', queuePosition: null },
  ]);
});

test('dashboard rejects invalid unpaid amounts and accrued previews', async () => {
  for (const amountKurus of ['525', -1, 0.5, NaN, Infinity, undefined, Number.MAX_SAFE_INTEGER + 1]) {
    const invalidFine = fixture({ [MEMBER_ID]: { fines: [{ ...UNPAID_FINE, amountKurus }] } });
    const invalidPreview = fixture({ [MEMBER_ID]: { loans: [LOAN], previewKurus: amountKurus } });

    await assert.rejects(invalidFine.read(MEMBER_ID), /Unpaid fine amounts must be non-negative safe integers/);
    await assert.rejects(invalidPreview.read(MEMBER_ID), /accrued fine preview must be a non-negative safe integer/);
  }
});

test('dashboard rejects an unpaid total outside the safe integer range', async () => {
  const dashboard = fixture({
    [MEMBER_ID]: { fines: [{ ...UNPAID_FINE, amountKurus: Number.MAX_SAFE_INTEGER }, UNPAID_FINE] },
  });

  await assert.rejects(dashboard.read(MEMBER_ID), /unpaid fine total exceeds the safe integer range/);
});
