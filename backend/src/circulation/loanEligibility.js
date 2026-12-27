/**
 * Loan eligibility rules (US-08, FR-06).
 *
 * Rules (docs/sprint2/US-08-block-ineligible-loans.md):
 *  - BR-08-1   A member may have at most N open loans. Default: Student 5,
 *              Academic staff 10 (configurable with US-19).
 *  - BR-08-2   Total UNPAID fines greater than 50.00 TRY block new loans.
 *              Exactly 50.00 TRY is still allowed (IMP-02).
 *  - BR-08-2a  At least one open loan past its due date blocks new loans (IMP-02).
 *  - BR-08-4   Paying or waiving fines, or returning the overdue book, lifts
 *              the block immediately, because the check is re-evaluated on
 *              every checkout.
 *
 * The result has the shape the checkout service in src/circulation expects
 * from `transaction.checkEligibility(borrower, checkoutDate)`:
 *   { eligible: true, reasons: [] } or { eligible: false, reasons: [...] }
 * Reasons are listed in the display order used by the checkout HTTP handler.
 */

export const EligibilityReason = Object.freeze({
  LOAN_LIMIT_REACHED: 'LOAN_LIMIT_REACHED',
  UNPAID_FINES: 'UNPAID_FINES',
  OVERDUE_LOANS: 'OVERDUE_LOANS',
});

export const DEFAULT_LOAN_LIMITS = Object.freeze({
  STUDENT: 5,
  ACADEMIC_STAFF: 10,
});

/** 50.00 TRY in kuruş. */
export const DEFAULT_FINE_THRESHOLD_KURUS = 5000;

const OPEN_LOAN_STATUSES = new Set(['ACTIVE', 'OVERDUE']);

export function isOpenLoan(loan) {
  return OPEN_LOAN_STATUSES.has(loan.status) && loan.returnedAt == null;
}

function toTime(value, label) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  if (!Number.isFinite(time)) throw new TypeError(`${label} must be a valid date.`);
  return time;
}

/**
 * Pure rule evaluation.
 *
 * @param {object} input
 * @param {string} input.memberType         'STUDENT' or 'ACADEMIC_STAFF'.
 * @param {object[]} input.loans            The member's loans ({ status, dueDate, returnedAt }).
 * @param {number} input.unpaidFineKurus    Sum of the member's UNPAID fines.
 * @param {Date|string} input.asOf          Checkout moment.
 * @param {object} [input.loanLimits]
 * @param {number} [input.fineThresholdKurus]
 * @returns {{ eligible: boolean, reasons: string[], activeLoanCount: number, loanLimit: number,
 *             unpaidFineKurus: number, fineThresholdKurus: number, overdueLoanCount: number }}
 */
export function evaluateEligibility({
  memberType,
  loans,
  unpaidFineKurus,
  asOf,
  loanLimits = DEFAULT_LOAN_LIMITS,
  fineThresholdKurus = DEFAULT_FINE_THRESHOLD_KURUS,
}) {
  const loanLimit = loanLimits[memberType];
  if (!Number.isSafeInteger(loanLimit) || loanLimit < 0) {
    throw new RangeError(`No valid loan limit for member type '${memberType}'.`);
  }
  if (!Number.isSafeInteger(unpaidFineKurus) || unpaidFineKurus < 0) {
    throw new TypeError('Unpaid fines must be a non-negative integer number of kuruş.');
  }
  if (!Array.isArray(loans)) throw new TypeError('Loans must be an array.');

  const now = toTime(asOf, 'Checkout time');
  const openLoans = loans.filter(isOpenLoan);
  const overdueLoanCount = openLoans.filter((loan) => toTime(loan.dueDate, 'Loan due date') < now).length;

  const reasons = [];
  if (openLoans.length >= loanLimit) reasons.push(EligibilityReason.LOAN_LIMIT_REACHED);
  if (unpaidFineKurus > fineThresholdKurus) reasons.push(EligibilityReason.UNPAID_FINES);
  if (overdueLoanCount > 0) reasons.push(EligibilityReason.OVERDUE_LOANS);

  return {
    eligible: reasons.length === 0,
    reasons,
    activeLoanCount: openLoans.length,
    loanLimit,
    unpaidFineKurus,
    fineThresholdKurus,
    overdueLoanCount,
  };
}

/**
 * Builds the `checkEligibility(borrower, checkoutDate)` function used inside
 * the checkout transaction (US-07). It must be called inside that transaction
 * so that two parallel checkouts cannot both pass the loan limit (BR-08-3).
 *
 * @param {object} deps
 * @param {(memberId: string) => object[]|Promise<object[]>} deps.listMemberLoans
 * @param {(memberId: string) => number|Promise<number>} deps.totalUnpaidKurus
 *        e.g. FineService#totalUnpaidKurus from US-15.
 * @param {object} [deps.loanLimits]
 * @param {number} [deps.fineThresholdKurus]
 */
export function createEligibilityCheck({
  listMemberLoans,
  totalUnpaidKurus,
  loanLimits = DEFAULT_LOAN_LIMITS,
  fineThresholdKurus = DEFAULT_FINE_THRESHOLD_KURUS,
}) {
  if (typeof listMemberLoans !== 'function' || typeof totalUnpaidKurus !== 'function') {
    throw new TypeError('listMemberLoans and totalUnpaidKurus are required.');
  }

  return async (borrower, checkoutDate) => {
    if (typeof borrower?.id !== 'string' || !borrower.id.trim()) {
      throw new TypeError('A borrower with an id is required.');
    }
    // Members without a type get the strictest (student) limit.
    const memberType = borrower.memberType ?? 'STUDENT';
    const [loans, unpaidFineKurus] = await Promise.all([
      listMemberLoans(borrower.id),
      totalUnpaidKurus(borrower.id),
    ]);
    return evaluateEligibility({
      memberType,
      loans,
      unpaidFineKurus,
      asOf: checkoutDate,
      loanLimits,
      fineThresholdKurus,
    });
  };
}
