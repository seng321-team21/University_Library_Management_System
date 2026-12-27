import { test } from 'node:test';
import assert from 'node:assert/strict';

import { AvailabilityBadge, AvailabilityService } from '../src/catalog/availabilityService.js';
import { BookRepository, CopyStatus } from '../src/catalog/bookRepository.js';
import { checkinCopy } from '../src/circulation/checkinService.js';

const BOOK_ID = 'BK-1';
const LOAN_ID = 'LN-1';
const BARCODE = 'CP-1';
const LIBRARIAN_ID = 'LIB-1';
const RETURNED_AT = new Date('2026-12-02T10:00:00Z');
const LOAN = {
  id: LOAN_ID,
  bookId: BOOK_ID,
  barcode: BARCODE,
  borrowerId: 'MEMBER-1',
  status: 'ACTIVE',
  dueDate: new Date('2026-12-03T20:59:59Z'),
};
const OTHER_LOAN = { ...LOAN, id: 'LN-2', barcode: 'CP-2', borrowerId: 'MEMBER-2' };
const OVERDUE_LOAN = { ...LOAN, status: 'OVERDUE', dueDate: new Date('2026-12-01T20:59:59Z') };
const FINE = { id: 'FINE-1', loanId: LOAN_ID, amountKurus: 1500, status: 'UNPAID', chargeableDays: 3, dailyRateKurus: 500 };
const RESERVATION = { id: 'RSV-1', borrowerId: 'MEMBER-3', status: 'CONFIRMED' };

function fixture({
  loan = LOAN,
  copyStatus = CopyStatus.ON_LOAN,
  fine = null,
  getFineResult = () => fine,
  reservation = null,
  auditError,
} = {}) {
  const repository = new BookRepository({
    books: [{ id: BOOK_ID }],
    copies: [
      { barcode: BARCODE, bookId: BOOK_ID, shelfLocation: 'Floor 1 - A1', status: copyStatus },
      { barcode: OTHER_LOAN.barcode, bookId: BOOK_ID, shelfLocation: 'Floor 1 - A2', status: CopyStatus.ON_LOAN },
    ],
  });
  const availability = new AvailabilityService(repository);
  let state = { loans: [OTHER_LOAN, loan], fines: [], allocations: [], audit: [] };

  // Publish staged records and copy updates together only after a successful callback.
  async function withTransaction(work) {
    const copies = repository.findCopiesByBookId(BOOK_ID);
    const draft = structuredClone(state);
    const result = await work({
      findLoanById: (id) => draft.loans.find((record) => record.id === id),
      findCopyByBarcode: (barcode) => copies.find((copy) => copy.barcode === barcode),
      assessReturnFine: (record, returnedAt, librarianId) => {
        assert.deepEqual(record, loan);
        assert.equal(returnedAt, RETURNED_AT);
        assert.equal(librarianId, LIBRARIAN_ID);
        if (fine) draft.fines.push(fine);
        return getFineResult();
      },
      markLoanReturned: (id, returnedAt) => {
        const record = draft.loans.find((entry) => entry.id === id);
        Object.assign(record, { status: 'RETURNED', returnedAt });
        return record;
      },
      allocateReturnedCopy: (copy, returnedAt, librarianId) => {
        assert.equal(copy.barcode, BARCODE);
        assert.equal(copy.bookId, BOOK_ID);
        assert.equal(returnedAt, RETURNED_AT);
        assert.equal(librarianId, LIBRARIAN_ID);
        if (reservation) draft.allocations.push({ reservationId: reservation.id, barcode: copy.barcode });
        return reservation;
      },
      updateCopyStatus: (barcode, status) => {
        const copy = copies.find((entry) => entry.barcode === barcode);
        copy.status = status;
      },
      recordReturnAudit: async (event) => {
        draft.audit.push(event);
        if (auditError) throw auditError;
      },
    });
    for (const copy of copies) repository.updateCopyStatus(copy.barcode, copy.status);
    state = draft;
    return result;
  }

  return {
    checkin: (id = LOAN_ID) => checkinCopy(id, LIBRARIAN_ID, { withTransaction, now: () => RETURNED_AT }),
    get state() { return state; },
    getBookDetail: () => availability.getBookDetail(BOOK_ID),
  };
}

test('on-time check-in closes the selected loan, makes its copy available, and records the transition', async () => {
  const desk = fixture();
  assert.equal(desk.getBookDetail().availableCopies, 0);

  const result = await desk.checkin();

  const returnedLoan = { ...LOAN, status: 'RETURNED', returnedAt: RETURNED_AT };
  assert.deepEqual(result, { loan: returnedLoan, fine: null, copyStatus: CopyStatus.AVAILABLE });
  assert.deepEqual(desk.state.loans, [OTHER_LOAN, returnedLoan]);
  assert.deepEqual(desk.state.fines, []);
  assert.deepEqual(desk.state.allocations, []);
  assert.deepEqual(desk.state.audit, [{
    librarianId: LIBRARIAN_ID,
    returnedAt: RETURNED_AT,
    loanId: LOAN_ID,
    barcode: BARCODE,
    previousLoanStatus: 'ACTIVE',
    loanStatus: 'RETURNED',
    previousCopyStatus: CopyStatus.ON_LOAN,
    copyStatus: CopyStatus.AVAILABLE,
  }]);
  const detail = desk.getBookDetail();
  assert.equal(detail.totalCopies, 2);
  assert.equal(detail.availableCopies, 1);
  assert.equal(detail.availabilityStatus, AvailabilityBadge.AVAILABLE);
  assert.deepEqual(detail.copies.map(({ status }) => status), [CopyStatus.AVAILABLE, CopyStatus.ON_LOAN]);
});

test('overdue check-in returns the assessed fine and repeat attempts create no second fine', async () => {
  const desk = fixture({ loan: OVERDUE_LOAN, fine: FINE });
  const alreadyReturned = fixture({ loan: { ...OVERDUE_LOAN, returnedAt: RETURNED_AT }, fine: FINE });

  const result = await desk.checkin();
  await assert.rejects(desk.checkin(), { code: 'LOAN_ALREADY_RETURNED' });
  await assert.rejects(alreadyReturned.checkin(), { code: 'LOAN_ALREADY_RETURNED' });

  assert.equal(result.loan.status, 'RETURNED');
  assert.deepEqual(result.fine, FINE);
  assert.deepEqual(desk.state.fines, [FINE]);
  assert.deepEqual(alreadyReturned.state.fines, []);
  assert.equal(desk.state.audit.length, 1);
  assert.equal(desk.state.audit[0].previousLoanStatus, 'OVERDUE');
});

test('a copy allocated by the reservation service stays off the available shelf', async () => {
  const desk = fixture({ reservation: RESERVATION });

  const result = await desk.checkin();

  assert.equal(result.loan.status, 'RETURNED');
  assert.equal(result.copyStatus, CopyStatus.RESERVED);
  assert.deepEqual(desk.state.allocations, [{ reservationId: RESERVATION.id, barcode: BARCODE }]);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.RESERVED);
  assert.equal(desk.getBookDetail().availableCopies, 0);
});

test('an unknown loan or missing librarian ID rejects check-in before any writes', async () => {
  const desk = fixture();
  const withTransaction = () => assert.fail('Check-in opened a transaction without a librarian ID');

  await assert.rejects(desk.checkin('LN-UNKNOWN'), { code: 'LOAN_NOT_FOUND' });
  await assert.rejects(checkinCopy(LOAN_ID, undefined, { withTransaction }), /requires a verified librarian ID/);

  assert.deepEqual(desk.state, { loans: [OTHER_LOAN, LOAN], fines: [], allocations: [], audit: [] });
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.ON_LOAN);
});

test('a non-open loan or inconsistent copy status fails without updating records', async () => {
  const lostLoan = { ...LOAN, status: 'LOST' };
  const lost = fixture({ loan: lostLoan });
  const available = fixture({ copyStatus: CopyStatus.AVAILABLE });

  await assert.rejects(lost.checkin(), { code: 'LOAN_NOT_OPEN' });
  await assert.rejects(available.checkin(), { code: 'LOAN_COPY_MISMATCH' });

  assert.deepEqual(lost.state, { loans: [OTHER_LOAN, lostLoan], fines: [], allocations: [], audit: [] });
  assert.deepEqual(available.state, { loans: [OTHER_LOAN, LOAN], fines: [], allocations: [], audit: [] });
  assert.equal(available.getBookDetail().copies[0].status, CopyStatus.AVAILABLE);
});

test('an audit failure rolls back the staged return, fine, reservation allocation, and copy status', async () => {
  const auditError = new Error('Audit write failed');
  const desk = fixture({ loan: OVERDUE_LOAN, fine: FINE, reservation: RESERVATION, auditError });

  await assert.rejects(desk.checkin(), (error) => error === auditError);

  assert.deepEqual(desk.state, { loans: [OTHER_LOAN, OVERDUE_LOAN], fines: [], allocations: [], audit: [] });
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.ON_LOAN);
});

test('an invalid fine result prevents the return and discards a fine staged by the adapter', async () => {
  const invalidFines = [
    undefined,
    1500,
    Object.assign([], { amountKurus: 1500 }),
    {},
    { amountKurus: 1500 },
    { ...FINE, id: ' ' },
    { ...FINE, status: 'PAID' },
    { ...FINE, chargeableDays: undefined },
    { ...FINE, dailyRateKurus: 1.5 },
    { ...FINE, amountKurus: 0, chargeableDays: 0 },
    { ...FINE, amountKurus: 500, chargeableDays: 0 },
    { ...FINE, dailyRateKurus: 0 },
    { ...FINE, amountKurus: 1499 },
    { ...FINE, amountKurus: Number.MAX_SAFE_INTEGER, chargeableDays: 2, dailyRateKurus: Number.MAX_SAFE_INTEGER },
    ...['1500', -1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1].map((amountKurus) => ({ ...FINE, amountKurus })),
  ];
  for (const result of invalidFines) {
    const desk = fixture({
      loan: OVERDUE_LOAN,
      fine: result ?? FINE,
      getFineResult: () => result,
      reservation: RESERVATION,
    });

    await assert.rejects(desk.checkin(), /fine must be null or an unpaid assessment/);

    assert.deepEqual(desk.state, { loans: [OTHER_LOAN, OVERDUE_LOAN], fines: [], allocations: [], audit: [] });
    assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.ON_LOAN);
  }
});
