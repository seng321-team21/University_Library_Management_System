import { test } from 'node:test';
import assert from 'node:assert/strict';

import { AvailabilityService } from '../src/catalog/availabilityService.js';
import { BookRepository, CopyStatus } from '../src/catalog/bookRepository.js';
import { checkoutCopy } from '../src/circulation/checkoutService.js';

const BOOK_ID = 'BK-1';
const BARCODE = 'CP-1';
const BORROWER = { id: 'MEMBER-1' };
const OTHER_BORROWER = { id: 'MEMBER-2' };
const LIBRARIAN_ID = 'LIB-1';
const CHECKOUT_DATE = new Date('2026-12-02T10:00:00Z');
const DUE_DATE = new Date('2026-12-22T20:59:59Z');
const HELD_RESERVATION = { id: 'RSV-1', borrowerId: BORROWER.id, status: 'CONFIRMED' };

function fixture({
  copyStatus = CopyStatus.AVAILABLE,
  reservation = null,
  checkEligibility = () => ({ eligible: true }),
  getDueDate = () => DUE_DATE,
  onCreateLoan,
  fulfillmentError,
  onRecordAudit,
} = {}) {
  const repository = new BookRepository({
    books: [{ id: BOOK_ID }],
    copies: [{ barcode: BARCODE, bookId: BOOK_ID, shelfLocation: 'Floor 1 - A1', status: copyStatus }],
  });
  const availability = new AvailabilityService(repository);
  let state = { loans: [], reservation, audit: [] };
  let pending = Promise.resolve();

  // Serialize the test callbacks and publish staged changes only on success.
  function withTransaction(work) {
    const result = pending.then(async () => {
      const [copy] = repository.findCopiesByBookId(BOOK_ID);
      const draft = structuredClone(state);
      const loan = await work({
        findCopyByBarcode: (barcode) => barcode === copy.barcode ? copy : null,
        findBorrower: (id) => [BORROWER, OTHER_BORROWER].find((borrower) => borrower.id === id),
        findPickupReservationForCopy: (barcode) => barcode === copy.barcode ? draft.reservation : null,
        checkEligibility,
        createLoan: (record) => {
          onCreateLoan?.();
          const created = { id: `LN-${draft.loans.length + 1}`, ...record };
          draft.loans.push(created);
          return created;
        },
        updateCopyStatus: (barcode, status) => {
          assert.equal(barcode, copy.barcode);
          copy.status = status;
        },
        fulfillReservation: async (id) => {
          assert.equal(id, draft.reservation.id);
          draft.reservation.status = 'FULFILLED';
          if (fulfillmentError) throw fulfillmentError;
        },
        recordCheckoutAudit: async (event) => {
          draft.audit.push(event);
          onRecordAudit?.(draft, copy);
        },
      });
      repository.updateCopyStatus(copy.barcode, copy.status);
      state = draft;
      return loan;
    });
    pending = result.catch(() => {});
    return result;
  }

  return {
    checkout: (input = {}) => checkoutCopy({ barcode: BARCODE, borrowerId: BORROWER.id, ...input }, LIBRARIAN_ID, {
      withTransaction,
      getDueDate,
      now: () => CHECKOUT_DATE,
    }),
    get loans() { return state.loans; },
    get reservation() { return state.reservation; },
    get audit() { return state.audit; },
    getBookDetail: () => availability.getBookDetail(BOOK_ID),
  };
}

test('checkout creates an active loan with the policy due date and updates US-06 availability', async () => {
  const desk = fixture({
    getDueDate: (borrower, checkoutDate) => {
      assert.deepEqual(borrower, BORROWER);
      assert.equal(checkoutDate, CHECKOUT_DATE);
      return DUE_DATE;
    },
  });
  assert.equal(desk.getBookDetail().availableCopies, 1);

  const loan = await desk.checkout();

  assert.deepEqual(loan, {
    id: 'LN-1',
    barcode: BARCODE,
    bookId: BOOK_ID,
    borrowerId: BORROWER.id,
    staffId: LIBRARIAN_ID,
    status: 'ACTIVE',
    checkoutDate: CHECKOUT_DATE,
    dueDate: DUE_DATE,
  });
  assert.deepEqual(desk.loans, [loan]);
  assert.deepEqual(desk.audit, [{
    librarianId: LIBRARIAN_ID,
    checkoutDate: CHECKOUT_DATE,
    loanId: loan.id,
    barcode: BARCODE,
    borrowerId: BORROWER.id,
    previousCopyStatus: CopyStatus.AVAILABLE,
    copyStatus: CopyStatus.ON_LOAN,
    loanStatus: 'ACTIVE',
  }]);
  const detail = desk.getBookDetail();
  assert.equal(detail.totalCopies, 1);
  assert.equal(detail.availableCopies, 0);
  assert.equal(detail.availabilityStatus, 'ON_LOAN');
  assert.equal(detail.copies[0].status, CopyStatus.ON_LOAN);
});

test('unknown barcode and unknown borrower each reject checkout without changes', async () => {
  const desk = fixture();

  await assert.rejects(desk.checkout({ barcode: 'UNKNOWN' }), { code: 'COPY_NOT_FOUND' });
  await assert.rejects(desk.checkout({ borrowerId: 'UNKNOWN' }), { code: 'BORROWER_NOT_FOUND' });

  assert.equal(desk.loans.length, 0);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.AVAILABLE);
});

test('checkout requires a librarian ID before opening a transaction', async () => {
  const request = { barcode: BARCODE, borrowerId: BORROWER.id };
  const withTransaction = () => assert.fail('Checkout opened a transaction without a librarian ID');

  await assert.rejects(checkoutCopy(request, undefined, { withTransaction }), /requires a verified librarian ID/);
});

test('already loaned, lost, and maintenance copies cannot be checked out', async () => {
  for (const status of [CopyStatus.ON_LOAN, CopyStatus.LOST, CopyStatus.MAINTENANCE]) {
    const desk = fixture({ copyStatus: status });

    await assert.rejects(desk.checkout(), { code: 'COPY_UNAVAILABLE' });

    assert.equal(desk.loans.length, 0);
    assert.equal(desk.getBookDetail().copies[0].status, status);
  }
});

test('eligibility rejection preserves the supplied reasons and leaves a held copy unchanged', async () => {
  const reasons = ['LOAN_LIMIT_REACHED', 'OVERDUE_LOANS'];
  const desk = fixture({
    copyStatus: CopyStatus.RESERVED,
    reservation: HELD_RESERVATION,
    checkEligibility: (borrower, checkoutDate) => {
      assert.deepEqual(borrower, BORROWER);
      assert.equal(checkoutDate, CHECKOUT_DATE);
      return { eligible: false, reasons };
    },
  });

  await assert.rejects(desk.checkout(), { code: 'MEMBER_INELIGIBLE', reasons });

  assert.equal(desk.loans.length, 0);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.RESERVED);
  assert.deepEqual(desk.reservation, HELD_RESERVATION);
  assert.deepEqual(desk.audit, []);
});

test('a reserved copy requires a reservation for the borrower, which checkout fulfills', async () => {
  const desk = fixture({ copyStatus: CopyStatus.RESERVED, reservation: HELD_RESERVATION });
  const missingHold = fixture({ copyStatus: CopyStatus.RESERVED });

  await assert.rejects(desk.checkout({ borrowerId: OTHER_BORROWER.id }), { code: 'COPY_UNAVAILABLE' });
  await assert.rejects(missingHold.checkout(), { code: 'COPY_UNAVAILABLE' });
  assert.equal(desk.loans.length, 0);
  assert.equal(missingHold.loans.length, 0);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.RESERVED);
  assert.equal(missingHold.getBookDetail().copies[0].status, CopyStatus.RESERVED);
  assert.deepEqual(desk.reservation, HELD_RESERVATION);

  const loan = await desk.checkout();

  assert.equal(loan.borrowerId, BORROWER.id);
  assert.deepEqual(desk.loans, [loan]);
  assert.equal(desk.reservation.status, 'FULFILLED');
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.ON_LOAN);
  assert.equal(desk.audit.length, 1);
  assert.equal(desk.audit[0].previousCopyStatus, CopyStatus.RESERVED);
});

test('overlapping checkout requests for the same barcode create only one loan with serialized transactions', async () => {
  const desk = fixture();

  const [first, second] = await Promise.allSettled([
    desk.checkout(),
    desk.checkout({ borrowerId: OTHER_BORROWER.id }),
  ]);

  assert.equal(first.status, 'fulfilled');
  assert.equal(second.status, 'rejected');
  assert.equal(second.reason.code, 'COPY_UNAVAILABLE');
  assert.deepEqual(desk.loans, [first.value]);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.ON_LOAN);
});

test('an invalid or non-future policy due date is rejected before loan creation', async () => {
  const invalidDueDates = [
    undefined,
    DUE_DATE.toISOString(),
    new Date(NaN),
    new Date(CHECKOUT_DATE.getTime()),
    new Date(CHECKOUT_DATE.getTime() - 1),
  ];

  for (const dueDate of invalidDueDates) {
    const desk = fixture({
      getDueDate: () => dueDate,
      onCreateLoan: () => assert.fail('Checkout attempted to create a loan with an invalid due date'),
    });

    await assert.rejects(desk.checkout(), /must provide a valid due date after checkout/);
    assert.equal(desk.loans.length, 0);
    assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.AVAILABLE);
  }
});

test('a reservation write failure rolls back the staged loan, copy status, and reservation', async () => {
  const fulfillmentError = new Error('Reservation write failed');
  const desk = fixture({ copyStatus: CopyStatus.RESERVED, reservation: HELD_RESERVATION, fulfillmentError });

  await assert.rejects(desk.checkout(), (error) => error === fulfillmentError);

  assert.equal(desk.loans.length, 0);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.RESERVED);
  assert.deepEqual(desk.reservation, HELD_RESERVATION);
  assert.deepEqual(desk.audit, []);
});

test('a checkout audit failure rolls back the staged loan, copy status, and hold fulfillment', async () => {
  const auditError = new Error('Audit write failed');
  const desk = fixture({
    copyStatus: CopyStatus.RESERVED,
    reservation: HELD_RESERVATION,
    onRecordAudit(draft, copy) {
      assert.equal(draft.loans.length, 1);
      assert.equal(copy.status, CopyStatus.ON_LOAN);
      assert.equal(draft.reservation.status, 'FULFILLED');
      throw auditError;
    },
  });

  await assert.rejects(desk.checkout(), (error) => error === auditError);

  assert.deepEqual(desk.loans, []);
  assert.equal(desk.getBookDetail().copies[0].status, CopyStatus.RESERVED);
  assert.deepEqual(desk.reservation, HELD_RESERVATION);
  assert.deepEqual(desk.audit, []);
});
