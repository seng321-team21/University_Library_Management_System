import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BookRepository, CopyStatus } from '../src/catalog/bookRepository.js';
import {
  ReservationError,
  ReservationRepository,
  ReservationService,
  ReservationStatus,
} from '../src/reservations/reservationService.js';

// Test case IDs refer to docs/sprint2/US-11-reserve-a-book.md.
const NOW = new Date('2026-12-10T10:00:00+03:00');
const book = (id) => ({ id, isbn: `isbn-${id}`, title: `Title ${id}`, author: 'Author', category: 'CS' });
const copy = (barcode, bookId, status) => ({ barcode, bookId, status, shelfLocation: 'Floor 1 - A1' });

function setup({ copies, loans = {}, eligibility = {}, ...options } = {}) {
  const books = new BookRepository({
    books: [book('BK-ONLOAN'), book('BK-SHELF'), book('BK-LOST'), book('BK-2'), book('BK-3'), book('BK-4')],
    copies: copies ?? [
      copy('C-1', 'BK-ONLOAN', CopyStatus.ON_LOAN),
      copy('C-2', 'BK-ONLOAN', CopyStatus.ON_LOAN),
      copy('C-3', 'BK-SHELF', CopyStatus.AVAILABLE),
      copy('C-4', 'BK-LOST', CopyStatus.LOST),
      copy('C-5', 'BK-2', CopyStatus.ON_LOAN),
      copy('C-6', 'BK-3', CopyStatus.RESERVED),
      copy('C-7', 'BK-4', CopyStatus.ON_LOAN),
    ],
  });
  const events = [];
  const service = new ReservationService({
    books,
    listMemberLoans: async (memberId) => loans[memberId] ?? [],
    checkEligibility: async ({ id }) => eligibility[id] ?? { eligible: true, reasons: [] },
    audit: (event) => events.push(event),
    clock: () => NOW,
    ...options,
  });
  return { service, books, events };
}

const reserve = (service, memberId, bookId = 'BK-ONLOAN') => service.placeReservation({ memberId, memberType: 'STUDENT', bookId });

async function rejectsWith(promise, code, status) {
  await assert.rejects(promise, (err) => {
    assert.ok(err instanceof ReservationError);
    assert.equal(err.code, code);
    assert.equal(err.status, status);
    return true;
  });
}

test('TC-11-01 eligible member reserves a book with no available copy: PENDING, queue position 1', async () => {
  const { service } = setup();
  const r = await reserve(service, 'MB-A');
  assert.equal(r.id, 'RSV-0001');
  assert.equal(r.status, ReservationStatus.PENDING);
  assert.equal(r.borrowerId, 'MB-A');
  assert.equal(r.bookId, 'BK-ONLOAN');
  assert.equal(r.queuePosition, 1);
  assert.equal(r.reservedAt, NOW.toISOString());
  assert.equal('sequence' in r, false);
});

test('a book whose copies are reserved for others can also be reserved', async () => {
  const { service } = setup();
  assert.equal((await reserve(service, 'MB-A', 'BK-3')).status, ReservationStatus.PENDING);
});

test('TC-11-02 a copy on the shelf: 409 COPY_AVAILABLE, nothing created', async () => {
  const { service } = setup();
  await rejectsWith(reserve(service, 'MB-A', 'BK-SHELF'), 'COPY_AVAILABLE', 409);
  assert.deepEqual(service.listMemberReservations('MB-A'), []);
});

test('TC-11-03 only copy is lost: 409 NO_CIRCULATING_COPY', async () => {
  const { service } = setup();
  await rejectsWith(reserve(service, 'MB-A', 'BK-LOST'), 'NO_CIRCULATING_COPY', 409);
});

test('TC-11-04 second reservation for the same book: 409 DUPLICATE_RESERVATION', async () => {
  const { service } = setup();
  await reserve(service, 'MB-A');
  await rejectsWith(reserve(service, 'MB-A'), 'DUPLICATE_RESERVATION', 409);
  assert.equal(service.listMemberReservations('MB-A').length, 1);
});

test('TC-11-05 member has the book on loan: 409 ALREADY_ON_LOAN', async () => {
  const { service } = setup({ loans: { 'MB-A': [{ bookId: 'BK-ONLOAN', status: 'ACTIVE', returnedAt: null }] } });
  await rejectsWith(reserve(service, 'MB-A'), 'ALREADY_ON_LOAN', 409);
});

test('a returned loan of the same book does not block a reservation', async () => {
  const { service } = setup({ loans: { 'MB-A': [{ bookId: 'BK-ONLOAN', status: 'RETURNED', returnedAt: '2026-12-01' }] } });
  assert.equal((await reserve(service, 'MB-A')).status, ReservationStatus.PENDING);
});

test('TC-11-06 member blocked by US-08 rules: 403 MEMBER_BLOCKED with the reasons', async () => {
  const { service } = setup({ eligibility: { 'MB-A': { eligible: false, reasons: ['UNPAID_FINES'] } } });
  await assert.rejects(reserve(service, 'MB-A'), (err) => {
    assert.equal(err.code, 'MEMBER_BLOCKED');
    assert.equal(err.status, 403);
    assert.deepEqual(err.details, ['UNPAID_FINES']);
    return true;
  });
});

test('TC-11-07 fourth active reservation: 403 RESERVATION_LIMIT_REACHED', async () => {
  const { service } = setup();
  await reserve(service, 'MB-A', 'BK-ONLOAN');
  await reserve(service, 'MB-A', 'BK-2');
  await reserve(service, 'MB-A', 'BK-3');
  await rejectsWith(reserve(service, 'MB-A', 'BK-4'), 'RESERVATION_LIMIT_REACHED', 403);
});

test('TC-11-08 FIFO queue: A, B, C get positions 1, 2, 3; check-in confirms A', async () => {
  const { service } = setup();
  const a = await reserve(service, 'MB-A');
  const b = await reserve(service, 'MB-B');
  const c = await reserve(service, 'MB-C');
  assert.deepEqual([a.queuePosition, b.queuePosition, c.queuePosition], [1, 2, 3]);

  const held = service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW, 'LIB-1');
  assert.equal(held.id, a.id);
  assert.equal(held.status, ReservationStatus.CONFIRMED);
  assert.equal(held.barcode, 'C-1');
  assert.equal(held.expiresAt, '2026-12-13T07:00:00.000Z'); // +3 days

  const [bView] = service.listMemberReservations('MB-B');
  const [cView] = service.listMemberReservations('MB-C');
  assert.equal(bView.queuePosition, 1);
  assert.equal(cView.queuePosition, 2);
  assert.equal(service.listMemberReservations('MB-A')[0].queuePosition, null);
});

test('check-in with nobody waiting returns null (copy becomes AVAILABLE)', () => {
  const { service } = setup();
  assert.equal(service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW), null);
});

test('TC-11-09 identical requests at the same moment create exactly one reservation', async () => {
  const { service } = setup();
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => reserve(service, 'MB-A')));
  const created = results.filter((r) => r.status === 'fulfilled');
  const duplicates = results.filter((r) => r.status === 'rejected' && r.reason.code === 'DUPLICATE_RESERVATION');
  assert.equal(created.length, 1);
  assert.equal(duplicates.length, 19);
});

test('TC-11-11 unknown book: 404 BOOK_NOT_FOUND', async () => {
  const { service } = setup();
  await rejectsWith(reserve(service, 'MB-A', 'BK-404'), 'BOOK_NOT_FOUND', 404);
});

test('checkout hooks: held copy is found for pickup and fulfilled', async () => {
  const { service } = setup();
  const a = await reserve(service, 'MB-A');
  service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW);

  const pickup = service.findPickupReservationForCopy('C-1');
  assert.equal(pickup.id, a.id);
  assert.equal(pickup.borrowerId, 'MB-A');
  assert.equal(service.findPickupReservationForCopy('C-2'), null);

  const done = service.fulfillReservation(a.id, 'LIB-1');
  assert.equal(done.status, ReservationStatus.FULFILLED);
  assert.equal(service.findPickupReservationForCopy('C-1'), null);
});

test('only a CONFIRMED reservation can be fulfilled', async () => {
  const { service } = setup();
  const a = await reserve(service, 'MB-A');
  assert.throws(() => service.fulfillReservation(a.id), (err) => err.code === 'RESERVATION_NOT_CONFIRMED' && err.status === 409);
  assert.throws(() => service.fulfillReservation('RSV-9999'), (err) => err.code === 'RESERVATION_NOT_FOUND' && err.status === 404);
});

test('TC-11-12 expired pickup window passes the copy to the next member', async () => {
  const { service } = setup();
  const a = await reserve(service, 'MB-A');
  const b = await reserve(service, 'MB-B');
  service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW);

  assert.deepEqual(service.expireOverdueReservations(new Date('2026-12-12T10:00:00+03:00')), []);

  const [result] = service.expireOverdueReservations(new Date('2026-12-14T10:00:00+03:00'));
  assert.equal(result.expired.id, a.id);
  assert.equal(result.expired.status, ReservationStatus.EXPIRED);
  assert.equal(result.barcode, 'C-1');
  assert.equal(result.nextReservation.id, b.id);
  assert.equal(result.nextReservation.status, ReservationStatus.CONFIRMED);
  assert.equal(result.nextReservation.barcode, 'C-1');
});

test('expired hold with an empty queue releases the copy', async () => {
  const { service } = setup();
  await reserve(service, 'MB-A');
  service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW);
  const [result] = service.expireOverdueReservations(new Date('2026-12-20T10:00:00+03:00'));
  assert.equal(result.nextReservation, null);
});

test('expired, fulfilled reservations no longer count as active', async () => {
  const { service } = setup();
  await reserve(service, 'MB-A');
  service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW);
  service.expireOverdueReservations(new Date('2026-12-20T10:00:00+03:00'));
  assert.equal((await reserve(service, 'MB-A')).status, ReservationStatus.PENDING);
});

test('TC-11-13 every state change is audited', async () => {
  const { service, events } = setup();
  const a = await reserve(service, 'MB-A');
  service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW, 'LIB-1');
  service.fulfillReservation(a.id, 'LIB-1');
  assert.deepEqual(events.map(({ from, to, actorId }) => [from, to, actorId]), [
    [null, 'PENDING', 'MB-A'],
    ['PENDING', 'CONFIRMED', 'LIB-1'],
    ['CONFIRMED', 'FULFILLED', 'LIB-1'],
  ]);
  assert.ok(events.every((e) => e.reservationId === a.id && e.bookId === 'BK-ONLOAN' && typeof e.at === 'string'));
});

test('listMemberReservations matches the dashboard shape (US-17)', async () => {
  const { service } = setup();
  await reserve(service, 'MB-A', 'BK-ONLOAN');
  await reserve(service, 'MB-A', 'BK-2');
  const list = service.listMemberReservations('MB-A');
  assert.equal(list.length, 2);
  for (const r of list) {
    assert.equal(r.borrowerId, 'MB-A');
    assert.equal(r.status, 'PENDING');
    assert.ok(Number.isSafeInteger(r.queuePosition) && r.queuePosition >= 1);
  }
});

test('custom limit and pickup window are respected', async () => {
  const { service } = setup({ maxActiveReservations: 1, pickupWindowDays: 1 });
  const a = await reserve(service, 'MB-A');
  await rejectsWith(reserve(service, 'MB-A', 'BK-2'), 'RESERVATION_LIMIT_REACHED', 403);
  const held = service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, NOW);
  assert.equal(held.id, a.id);
  assert.equal(held.expiresAt, '2026-12-11T07:00:00.000Z');
});

test('defaults: works without optional dependencies', async () => {
  const books = new BookRepository({ books: [book('BK-1')], copies: [copy('C-1', 'BK-1', CopyStatus.ON_LOAN)] });
  const service = new ReservationService({ books });
  const r = await service.placeReservation({ memberId: 'MB-A', bookId: 'BK-1' });
  assert.equal(r.status, ReservationStatus.PENDING);
  assert.ok(!Number.isNaN(Date.parse(r.reservedAt)));
  assert.deepEqual(service.expireOverdueReservations(), []);
});

test('invalid input and dependencies are rejected', async () => {
  const { service } = setup();
  assert.throws(() => new ReservationService({}), TypeError);
  await assert.rejects(service.placeReservation({ memberId: '', bookId: 'BK-ONLOAN' }), TypeError);
  await assert.rejects(service.placeReservation({ memberId: 'MB-A', bookId: ' ' }), TypeError);
  assert.throws(() => service.allocateReturnedCopy({ barcode: 'C-1', bookId: 'BK-ONLOAN' }, 'nope'), TypeError);
  assert.throws(() => new ReservationRepository().update('RSV-1', {}), (err) => err.code === 'RESERVATION_NOT_FOUND');
});
