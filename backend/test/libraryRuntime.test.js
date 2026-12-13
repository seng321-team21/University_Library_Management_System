import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { BookRepository } from '../src/catalog/bookRepository.js';
import { checkoutCopy } from '../src/circulation/checkoutService.js';
import { checkinCopy } from '../src/circulation/checkinService.js';
import { getMemberDashboard } from '../src/dashboard/dashboardService.js';
import { settleFine } from '../src/fines/fineSettlementService.js';
import { ReservationRepository, ReservationStatus } from '../src/reservations/reservationService.js';
import { createLibraryRuntime } from '../src/runtime/libraryRuntime.js';
import { createLoanPolicy } from '../src/runtime/loanPolicy.js';

const FIRST_DAY = '2026-12-01T20:59:59.000Z';
const DEADLINE = '2026-12-15T20:59:59.000Z';
const BOOK = 'BK-RUNTIME';
const STAFF = 'LIBRARIAN';
const MEMBER = 'STUDENT-1';
const SECOND = 'STUDENT-2';
const THIRD = 'STUDENT-3';

function fixture({ copyCount = 7, closedDays, beforeAudit } = {}) {
  const books = new BookRepository({
    books: [{ id: BOOK }],
    copies: Array.from({ length: copyCount }, (_, index) => ({
      barcode: `COPY-${index + 1}`, bookId: BOOK, status: 'AVAILABLE',
    })),
  });
  const principals = [
    { id: STAFF, name: 'Librarian', role: 'LIBRARIAN' },
    ...[MEMBER, SECOND, THIRD].map((id) => ({ id, name: id, role: 'STUDENT' })),
  ];
  let now = new Date(FIRST_DAY);
  const runtime = createLibraryRuntime({
    books, principals, now: () => now, beforeAudit, policy: createLoanPolicy({ closedDays }),
  });
  const options = runtime.appOptions(() => null);
  return {
    runtime,
    time: (value) => { now = new Date(value); },
    copy: (n) => options.repository.listCopies()[n - 1].status,
    checkout: (n, borrowerId = MEMBER) => checkoutCopy({ barcode: `COPY-${n}`, borrowerId }, STAFF, options.circulation.checkout),
    checkin: (id) => checkinCopy(id, STAFF, options.circulation.checkin),
    dashboard: (id = MEMBER) => getMemberDashboard(id, options.circulation.dashboard.snapshot()),
    dashboardSnapshot: options.circulation.dashboard.snapshot,
    reserve: (memberId) => options.reservations.placeReservation({ bookId: BOOK, memberId, memberType: 'STUDENT' }),
    fines: options.fineSettlement.listAllFines,
    settle: (fineId) => settleFine({ fineId, status: 'PAID' }, STAFF, options.fineSettlement),
  };
}

test('runtime permits only one concurrent checkout of a copy and updates the shared catalog', async () => {
  const f = fixture();
  const results = await Promise.allSettled([f.checkout(1), f.checkout(1, SECOND)]);
  assert.equal(results[0].status, 'fulfilled');
  assert.equal(results[1].reason?.code, 'COPY_UNAVAILABLE');
  assert.equal(f.copy(1), 'ON_LOAN');
  assert.equal((await f.dashboard()).currentLoans[0].id, results[0].value.id);
  assert.deepEqual((await f.dashboard(SECOND)).currentLoans, []);
  assert.deepEqual(f.runtime.getAuditRecords().map(({ action }) => action), ['CHECKOUT']);
});

test('concurrent checkouts at the loan limit serialize eligibility and keep a rejection audit only', async () => {
  const f = fixture();
  for (let n = 1; n <= 4; n++) await f.checkout(n);
  const results = await Promise.allSettled([f.checkout(5), f.checkout(6)]);
  assert.equal(results[0].status, 'fulfilled');
  assert.deepEqual(results[1].reason?.reasons, ['LOAN_LIMIT_REACHED']);
  assert.equal(f.copy(6), 'AVAILABLE');
  assert.equal((await f.dashboard()).currentLoans.length, 5);
  const blocked = f.runtime.getAuditRecords().at(-1);
  assert.equal(blocked.action, 'CHECKOUT_BLOCKED');
  assert.equal(blocked.librarianId, STAFF);
  assert.equal(blocked.borrowerId, MEMBER);
  assert.equal(blocked.barcode, 'COPY-6');
  assert.equal(f.runtime.getAuditRecords().filter(({ action }) => action === 'CHECKOUT').length, 5);
});

test('normal and concurrent duplicate returns publish one return and restore availability', async () => {
  const f = fixture();
  const { id } = await f.checkout(1);
  const [result, duplicate] = await Promise.allSettled([f.checkin(id), f.checkin(id)]);
  assert.equal(result.value?.loan.status, 'RETURNED');
  assert.equal(result.value?.fine, null);
  assert.equal(duplicate.reason?.code, 'LOAN_ALREADY_RETURNED');
  await assert.rejects(f.checkin(id), { code: 'LOAN_ALREADY_RETURNED' });
  assert.equal(f.copy(1), 'AVAILABLE');
  assert.deepEqual((await f.dashboard()).currentLoans, []);
  assert.deepEqual(f.runtime.getAuditRecords().map(({ action }) => action), ['CHECKOUT', 'RETURN']);
});

test('Istanbul midnight sets the due date and holiday exclusion is shared by previews and return fines', async () => {
  const f = fixture({ closedDays: ['2026-12-16'] });
  const first = await f.checkout(1);
  assert.equal(first.dueDate.toISOString(), DEADLINE);
  f.time('2026-12-01T21:00:00.000Z');
  const second = await f.checkout(2, SECOND);
  assert.equal(second.dueDate.toISOString(), '2026-12-16T20:59:59.000Z');

  f.time(DEADLINE);
  assert.equal((await f.dashboard()).currentLoans[0].overdue, false);
  f.time('2026-12-15T21:00:00.000Z');
  const holiday = await f.dashboard();
  assert.equal(holiday.currentLoans[0].overdue, true);
  assert.equal(holiday.accruedFinePreviewKurus, 0);
  f.time('2026-12-16T21:00:00.000Z');
  for (let view = 0; view < 2; view++) {
    const dashboard = await f.dashboard();
    assert.equal(dashboard.accruedFinePreviewKurus, 500);
    assert.equal(dashboard.totalUnpaidFineKurus, 0);
  }
  assert.deepEqual(f.fines(), []);
  const [returned, duplicate] = await Promise.allSettled([f.checkin(first.id), f.checkin(first.id)]);
  assert.equal(returned.value?.fine.amountKurus, 500);
  assert.equal(returned.value?.fine.chargeableDays, 1);
  assert.equal(duplicate.reason?.code, 'LOAN_ALREADY_RETURNED');
  assert.equal(f.fines().length, 1);
  assert.equal((await f.dashboard()).totalUnpaidFineKurus, 500);
  assert.equal((await f.dashboard()).accruedFinePreviewKurus, 0);
});

test('a returned copy goes to the first queued member and fulfillment records the verified librarian', async () => {
  const f = fixture({ copyCount: 1 });
  const { id } = await f.checkout(1);
  const [first, second] = await Promise.all([f.reserve(SECOND), f.reserve(THIRD)]);
  assert.equal(first.queuePosition, 1);
  assert.equal(second.queuePosition, 2);
  assert.equal((await f.checkin(id)).copyStatus, 'RESERVED');
  assert.equal((await f.dashboard(SECOND)).activeReservations[0].status, 'CONFIRMED');
  assert.equal((await f.dashboard(THIRD)).activeReservations[0].queuePosition, 1);
  await assert.rejects(f.checkout(1, THIRD), { code: 'COPY_UNAVAILABLE' });
  const loan = await f.checkout(1, SECOND);
  assert.deepEqual((await f.dashboard(SECOND)).activeReservations, []);
  assert.equal((await f.dashboard(SECOND)).currentLoans[0].id, loan.id);
  assert.equal(f.copy(1), 'ON_LOAN');
  const fulfilled = f.runtime.getAuditRecords().find(({ to }) => to === 'FULFILLED');
  assert.equal(fulfilled.actorId, STAFF);
  assert.equal(fulfilled.reservationId, first.id);
  assert.equal((await f.checkin(loan.id)).copyStatus, 'RESERVED');
  assert.equal((await f.dashboard(THIRD)).activeReservations[0].status, 'CONFIRMED');
});

test('expired reservations move the held copy through the queue atomically', async () => {
  const f = fixture({ copyCount: 1 });
  const { id } = await f.checkout(1);
  await f.reserve(SECOND);
  await f.reserve(THIRD);
  await f.checkin(id);
  f.time('2026-12-04T21:00:00.000Z');
  await f.runtime.expireReservations();
  assert.deepEqual((await f.dashboard(SECOND)).activeReservations, []);
  assert.equal((await f.dashboard(THIRD)).activeReservations[0].status, 'CONFIRMED');
  assert.equal(f.copy(1), 'RESERVED');
  f.time('2026-12-07T21:00:01.000Z');
  await f.runtime.expireReservations();
  assert.deepEqual((await f.dashboard(THIRD)).activeReservations, []);
  assert.equal(f.copy(1), 'AVAILABLE');
});

test('an expired pickup owner is rejected before the timer and the next member can collect the same copy', async () => {
  const f = fixture({ copyCount: 1 });
  const { id } = await f.checkout(1);
  await f.reserve(SECOND);
  await f.reserve(THIRD);
  await f.checkin(id);
  f.time('2026-12-04T21:00:00.000Z');
  await assert.rejects(f.checkout(1, SECOND), { code: 'COPY_UNAVAILABLE' });
  assert.deepEqual((await f.dashboard(SECOND)).currentLoans, []);
  const loan = await f.checkout(1, THIRD);
  assert.equal(loan.borrowerId, THIRD);
  assert.equal(f.copy(1), 'ON_LOAN');
  assert.deepEqual((await f.dashboard(SECOND)).activeReservations, []);
  assert.deepEqual((await f.dashboard(THIRD)).activeReservations, []);
});

test('failed settlement rolls back before a successful settlement restores eligibility', async () => {
  let failSettlement = true;
  const f = fixture({
    beforeAudit(event) {
      if (event.action === 'FINE_SETTLED' && failSettlement) throw new Error('Injected settlement audit failure');
    },
  });
  const { id } = await f.checkout(1);
  f.time('2026-12-26T12:00:00.000Z');
  const { fine } = await f.checkin(id);
  assert.equal(fine.amountKurus, 5500);
  await assert.rejects(f.checkout(2), { code: 'MEMBER_INELIGIBLE', reasons: ['UNPAID_FINES'] });
  assert.equal(f.copy(2), 'AVAILABLE');
  assert.equal((await f.dashboard()).totalUnpaidFineKurus, 5500);
  const before = f.runtime.getAuditRecords();
  await assert.rejects(f.settle(fine.id), /Injected settlement audit failure/);
  assert.equal(f.fines()[0].status, 'UNPAID');
  assert.equal((await f.dashboard()).totalUnpaidFineKurus, 5500);
  assert.deepEqual(f.runtime.getAuditRecords(), before);
  failSettlement = false;
  assert.equal((await f.settle(fine.id)).memberUnpaidTotalKurus, 0);
  assert.equal(f.fines()[0].status, 'PAID');
  assert.equal((await f.dashboard()).totalUnpaidFineKurus, 0);
  await f.checkout(2);
});

test('exactly 5,000 kuruş of assessed unpaid fines still permits checkout', async () => {
  const f = fixture();
  const { id } = await f.checkout(1);
  f.time('2026-12-25T12:00:00.000Z');
  assert.equal((await f.checkin(id)).fine.amountKurus, 5000);
  assert.equal((await f.checkout(2)).status, 'ACTIVE');
});

test('failed audit validation discards a return, fine, reservation allocation and successful-operation audits', async () => {
  let fail = true;
  const f = fixture({
    copyCount: 1,
    beforeAudit(event) {
      if (event.action === 'RETURN' && fail) throw new Error('Injected return audit failure');
    },
  });
  const { id } = await f.checkout(1);
  await f.reserve(SECOND);
  f.time('2026-12-26T12:00:00.000Z');
  const before = f.runtime.getAuditRecords();
  await assert.rejects(f.checkin(id), /Injected return audit failure/);
  assert.deepEqual(f.fines(), []);
  assert.equal(f.copy(1), 'ON_LOAN');
  assert.equal((await f.dashboard()).currentLoans[0].id, id);
  assert.equal((await f.dashboard(SECOND)).activeReservations[0].status, 'PENDING');
  assert.deepEqual(f.runtime.getAuditRecords(), before);
  fail = false;
  assert.equal((await f.checkin(id)).fine.amountKurus, 5500);
  assert.equal(f.copy(1), 'RESERVED');
});

test('readers see the committed snapshot while checkout audit validation is waiting', { timeout: 3000 }, async () => {
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  const f = fixture({
    async beforeAudit(event) {
      if (event.action === 'CHECKOUT') {
        entered.resolve();
        await release.promise;
      }
    },
  });
  const checkout = f.checkout(1);
  const previousSnapshot = f.dashboardSnapshot();
  try {
    await entered.promise;
    assert.equal(f.copy(1), 'AVAILABLE');
    assert.deepEqual((await f.dashboard()).currentLoans, []);
    assert.deepEqual(f.runtime.getAuditRecords(), []);
  } finally {
    release.resolve();
  }
  await checkout;
  assert.equal(f.copy(1), 'ON_LOAN');
  assert.equal((await f.dashboard()).currentLoans.length, 1);
  assert.deepEqual((await getMemberDashboard(MEMBER, previousSnapshot)).currentLoans, []);
});

test('loan duration is configurable by calendar day without shifting a closed due date', () => {
  const policy = createLoanPolicy({ loanPeriodDays: 1, closedDays: ['2026-12-02'] });
  assert.equal(policy.getDueDate(null, new Date(FIRST_DAY)).toISOString(), '2026-12-02T20:59:59.000Z');
  assert.throws(() => createLoanPolicy({ loanPeriodDays: 0 }), RangeError);
  assert.throws(() => createLoanPolicy({ closedDays: ['2026-02-30'] }), RangeError);
});

async function startCatalogApp(t, runtime) {
  const server = createApp(runtime.appOptions(() => ({ id: STAFF, role: 'LIBRARIAN' })));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/api/v1`;
}

test('catalog HTTP audit failure rolls back book and copies and keeps pending writes invisible', { timeout: 10000 }, async (t) => {
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  let rejectAudit = true;
  const runtime = createLibraryRuntime({
    async beforeAudit(event) {
      if (event.action === 'BOOK_ADDED' && rejectAudit) {
        entered.resolve();
        await release.promise;
        throw new Error('Injected catalog audit rejection');
      }
    },
  });
  const base = await startCatalogApp(t, runtime);
  const add = () => fetch(base + '/books', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Audit Rollback Handbook', author: 'Demo Author', category: 'Integration', isbn: '0-306-40615-2',
      copies: [{ barcode: 'AUDIT-001', shelfLocation: 'A' }, { barcode: 'AUDIT-002', shelfLocation: 'B' }],
    }),
  });
  const search = async () => (await fetch(base + '/books?query=Audit%20Rollback')).json();
  const pending = add();
  try {
    const auditStarted = await Promise.race([entered.promise.then(() => true), pending.then(() => false)]);
    assert.equal(auditStarted, true, 'The catalog response completed before audit validation');
    assert.deepEqual(await search(), []);
    assert.deepEqual(runtime.getAuditRecords(), []);
  } finally {
    release.resolve();
  }
  const rejected = await pending;
  assert.equal(rejected.status, 500);
  assert.equal((await rejected.json()).code, 'INTERNAL_ERROR');
  assert.deepEqual(await search(), []);
  assert.deepEqual(runtime.getAuditRecords(), []);

  rejectAudit = false;
  const retried = await add();
  assert.equal(retried.status, 201);
  const book = await retried.json();
  assert.equal(book.totalCopies, 2);
  assert.deepEqual(runtime.getAuditRecords().map(({ action, actorId, id, details }) => ({ action, actorId, id, details })), [
    { action: 'BOOK_ADDED', actorId: STAFF, id: book.id, details: { barcodes: ['AUDIT-001', 'AUDIT-002'] } },
  ]);
});

test('catalog HTTP rejects book removal for a waiting reservation independently of copy status', { timeout: 10000 }, async (t) => {
  const reservations = new ReservationRepository();
  reservations.add({ bookId: BOOK, borrowerId: MEMBER, status: ReservationStatus.PENDING });
  const books = new BookRepository({
    books: [{ id: BOOK }],
    copies: [{ bookId: BOOK, barcode: 'COPY-1', shelfLocation: 'A', status: 'MAINTENANCE' }],
  });
  const runtime = createLibraryRuntime({ books, reservations });
  const base = await startCatalogApp(t, runtime);
  const response = await fetch(`${base}/books/${BOOK}`, { method: 'DELETE' });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, 'BOOK_HAS_ACTIVE_RESERVATIONS');
  const detail = await fetch(`${base}/books/${BOOK}`);
  assert.equal((await detail.json()).totalCopies, 1);
  assert.deepEqual(runtime.getAuditRecords(), []);
});
