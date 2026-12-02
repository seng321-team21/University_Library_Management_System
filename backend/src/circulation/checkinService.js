import { CopyStatus } from '../catalog/bookRepository.js';

export class CheckinError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CheckinError';
    this.code = code;
  }
}

/**
 * The caller supplies the verified librarian ID. The transaction must protect
 * the loan and copy through commit and roll back all writes on failure.
 * The fine service and reservation service run in that same transaction and
 * return their applied record or null when there is none.
 */
export async function checkinCopy(loanId, librarianId, { withTransaction, now = () => new Date() }) {
  if (librarianId == null) throw new TypeError('Check-in requires a verified librarian ID.');

  return withTransaction(async (transaction) => {
    const loan = await transaction.findLoanById(loanId);
    if (!loan) throw new CheckinError('LOAN_NOT_FOUND', 'No loan matches this identifier.');

    const previousLoanStatus = loan.status;
    if (previousLoanStatus === 'RETURNED' || loan.returnedAt != null) {
      throw new CheckinError('LOAN_ALREADY_RETURNED', 'This loan has already been returned.');
    }
    if (previousLoanStatus !== 'ACTIVE' && previousLoanStatus !== 'OVERDUE') {
      throw new CheckinError('LOAN_NOT_OPEN', 'This loan is closed for check-in.');
    }

    const copy = await transaction.findCopyByBarcode(loan.barcode);
    if (copy?.status !== CopyStatus.ON_LOAN) {
      throw new CheckinError('LOAN_COPY_MISMATCH', 'The loan does not reference a copy currently on loan.');
    }

    const returnedAt = now();
    const fine = await transaction.assessReturnFine(loan, returnedAt, librarianId);
    if (fine !== null && (
      typeof fine !== 'object' || Array.isArray(fine)
      || typeof fine.id !== 'string' || !fine.id.trim()
      || fine.status !== 'UNPAID'
      || [fine.amountKurus, fine.chargeableDays, fine.dailyRateKurus]
        .some((value) => !Number.isSafeInteger(value) || value <= 0)
      || fine.amountKurus !== fine.chargeableDays * fine.dailyRateKurus
    )) {
      throw new TypeError('The fine must be null or an unpaid assessment with positive safe integers and amount equal to days times rate.');
    }
    const returnedLoan = await transaction.markLoanReturned(loan.id, returnedAt);
    const reservation = await transaction.allocateReturnedCopy(copy, returnedAt, librarianId);
    const copyStatus = reservation ? CopyStatus.RESERVED : CopyStatus.AVAILABLE;
    await transaction.updateCopyStatus(copy.barcode, copyStatus);
    await transaction.recordReturnAudit({
      librarianId,
      returnedAt,
      loanId: loan.id,
      barcode: copy.barcode,
      previousLoanStatus,
      loanStatus: 'RETURNED',
      previousCopyStatus: CopyStatus.ON_LOAN,
      copyStatus,
    });

    return { loan: returnedLoan, fine, copyStatus };
  });
}
