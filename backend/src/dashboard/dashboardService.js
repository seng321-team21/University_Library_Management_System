/**
 * The caller supplies the authenticated member ID. Reads are scoped to that member.
 * Loan due dates are Date values for the deadline resolved by the loan policy.
 * The fine preview returns a read-only total in kuruş for the supplied overdue loans.
 */
export async function getMemberDashboard(memberId, {
  listMemberLoans,
  listMemberReservations,
  listMemberFines,
  previewAccruedFineKurus,
  now = () => new Date(),
}) {
  if (typeof memberId !== 'string' || !memberId.trim()) {
    throw new TypeError('Dashboard requires an authenticated member ID.');
  }

  const asOf = now();
  const [loans, reservations, fines] = await Promise.all([
    listMemberLoans(memberId),
    listMemberReservations(memberId),
    listMemberFines(memberId),
  ]);
  if (loans.some((loan) => loan.borrowerId !== memberId)
    || reservations.some((reservation) => reservation.borrowerId !== memberId)
    || fines.some((fine) => fine.memberId !== memberId)) {
    throw new Error('Dashboard received records outside the member scope.');
  }

  const currentLoans = loans
    .filter(({ status, returnedAt }) => (status === 'ACTIVE' || status === 'OVERDUE') && returnedAt == null)
    .map(({ id, bookId, dueDate }) => {
      if (!(dueDate instanceof Date) || !Number.isFinite(dueDate.getTime())) {
        throw new TypeError('Current loans require a valid due date from the loan policy.');
      }
      return { id, bookId, dueDate, overdue: asOf > dueDate };
    });
  const activeReservations = reservations
    .filter(({ status }) => status === 'PENDING' || status === 'CONFIRMED')
    .map(({ id, bookId, status, queuePosition }) => {
      if (status === 'PENDING' && (!Number.isSafeInteger(queuePosition) || queuePosition < 1)) {
        throw new TypeError('Pending reservations require a positive safe integer queue position.');
      }
      return { id, bookId, status, queuePosition: status === 'PENDING' ? queuePosition : null };
    });
  const totalUnpaidFineKurus = fines
    .filter(({ status }) => status === 'UNPAID')
    .reduce((total, { amountKurus }) => {
      if (!Number.isSafeInteger(amountKurus) || amountKurus < 0) {
        throw new TypeError('Unpaid fine amounts must be non-negative safe integers in kuruş.');
      }
      const sum = total + amountKurus;
      if (!Number.isSafeInteger(sum)) {
        throw new RangeError('The unpaid fine total exceeds the safe integer range in kuruş.');
      }
      return sum;
    }, 0);

  const overdueLoanIds = currentLoans.filter(({ overdue }) => overdue).map(({ id }) => id);
  const accruedFinePreviewKurus = overdueLoanIds.length
    ? await previewAccruedFineKurus(memberId, overdueLoanIds, asOf)
    : 0;
  if (!Number.isSafeInteger(accruedFinePreviewKurus) || accruedFinePreviewKurus < 0) {
    throw new TypeError('The accrued fine preview must be a non-negative safe integer in kuruş.');
  }

  return { currentLoans, activeReservations, totalUnpaidFineKurus, accruedFinePreviewKurus };
}
