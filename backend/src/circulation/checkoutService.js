import { CopyStatus } from '../catalog/bookRepository.js';

class CheckoutError extends Error {
  constructor(code, message, reasons) {
    super(message);
    this.name = 'CheckoutError';
    this.code = code;
    this.reasons = reasons;
  }
}

/**
 * The caller supplies the verified librarian ID. The transaction must protect
 * the copy and the borrower's eligibility through commit, enforce one open
 * loan per copy, and roll back all writes on failure.
 */
export async function checkoutCopy({ barcode, borrowerId }, librarianId, {
  withTransaction,
  getDueDate,
  now = () => new Date(),
}) {
  if (librarianId == null) throw new TypeError('Checkout requires a verified librarian ID.');

  return withTransaction(async (transaction) => {
    const copy = await transaction.findCopyByBarcode(barcode);
    if (!copy) throw new CheckoutError('COPY_NOT_FOUND', 'No copy matches this barcode.');
    if (copy.status !== CopyStatus.AVAILABLE && copy.status !== CopyStatus.RESERVED) {
      throw new CheckoutError('COPY_UNAVAILABLE', 'This copy is unavailable for checkout.');
    }

    const borrower = await transaction.findBorrower(borrowerId);
    if (!borrower) throw new CheckoutError('BORROWER_NOT_FOUND', 'No member matches this identifier.');

    let reservation;
    if (copy.status === CopyStatus.RESERVED) {
      reservation = await transaction.findPickupReservationForCopy(copy.barcode);
      if (!reservation || reservation.borrowerId !== borrower.id) {
        throw new CheckoutError('COPY_UNAVAILABLE', 'This copy is not held for this borrower.');
      }
    }

    const checkoutDate = now();
    const eligibility = await transaction.checkEligibility(borrower, checkoutDate);
    if (eligibility.eligible !== true) {
      throw new CheckoutError('MEMBER_INELIGIBLE', 'This member is ineligible for checkout.', eligibility.reasons);
    }

    const dueDate = await getDueDate(borrower, checkoutDate);
    if (!(dueDate instanceof Date) || !(dueDate.getTime() > checkoutDate.getTime())) {
      throw new TypeError('The loan policy must provide a valid due date after checkout.');
    }

    const loan = await transaction.createLoan({
      barcode: copy.barcode,
      bookId: copy.bookId,
      borrowerId: borrower.id,
      staffId: librarianId,
      status: 'ACTIVE',
      checkoutDate,
      dueDate,
    });
    await transaction.updateCopyStatus(copy.barcode, CopyStatus.ON_LOAN);
    if (reservation) await transaction.fulfillReservation(reservation.id);
    return loan;
  });
}
