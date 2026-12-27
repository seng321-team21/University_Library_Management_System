/**
 * US-18 (#39): a member's borrowing history.
 *
 * Returns the member's returned loans, newest return first, with the fine
 * assessed for each loan (if any). Reads are scoped to one member: the caller
 * passes the member ID that the HTTP layer has already authorized (the member
 * themselves, or a librarian looking up that member; NFR-08).
 */

export const DEFAULT_HISTORY_LIMIT = 50;
export const MAX_HISTORY_LIMIT = 200;

const toTime = (value) => (value instanceof Date ? value.getTime() : Date.parse(value));
const isValidDate = (value) => (value instanceof Date || typeof value === 'string') && Number.isFinite(toTime(value));
const toIso = (value) => new Date(toTime(value)).toISOString();

export async function getBorrowingHistory(memberId, {
  listMemberLoans,
  listMemberFines,
  limit = DEFAULT_HISTORY_LIMIT,
}) {
  if (typeof memberId !== 'string' || !memberId.trim()) {
    throw new TypeError('Borrowing history requires a member ID.');
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_HISTORY_LIMIT) {
    throw new RangeError(`Borrowing history limit must be between 1 and ${MAX_HISTORY_LIMIT}.`);
  }

  const [loans, fines] = await Promise.all([listMemberLoans(memberId), listMemberFines(memberId)]);
  if (loans.some((loan) => loan.borrowerId !== memberId) || fines.some((fine) => fine.memberId !== memberId)) {
    throw new Error('Borrowing history received records outside the member scope.');
  }

  const fineByLoan = new Map(fines.map((fine) => [fine.loanId, fine]));
  const returned = loans
    .filter((loan) => loan.returnedAt != null)
    .map((loan) => {
      for (const field of ['checkoutDate', 'dueDate', 'returnedAt']) {
        if (!isValidDate(loan[field])) throw new TypeError(`Returned loan ${loan.id} has an invalid ${field}.`);
      }
      const fine = fineByLoan.get(loan.id);
      return {
        id: loan.id,
        bookId: loan.bookId,
        barcode: loan.barcode,
        checkoutDate: toIso(loan.checkoutDate),
        dueDate: toIso(loan.dueDate),
        returnedAt: toIso(loan.returnedAt),
        returnedLate: toTime(loan.returnedAt) > toTime(loan.dueDate),
        fine: fine ? { id: fine.id, status: fine.status, amountKurus: fine.amountKurus } : null,
      };
    })
    // Newest return first; ties by newest checkout, then by id for a stable order.
    .sort((a, b) => toTime(b.returnedAt) - toTime(a.returnedAt)
      || toTime(b.checkoutDate) - toTime(a.checkoutDate)
      || a.id.localeCompare(b.id));

  return {
    memberId,
    totalReturned: returned.length,
    loans: returned.slice(0, limit),
  };
}
