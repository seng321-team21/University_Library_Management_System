import { DEFAULT_FINE_THRESHOLD_KURUS, DEFAULT_LOAN_LIMITS } from '../circulation/loanEligibility.js';
import { DEFAULT_DAILY_RATES_KURUS, LIBRARY_TIME_ZONE, toLibraryDate } from '../fines/fineCalculator.js';
import { MAX_ACTIVE_RESERVATIONS, PICKUP_WINDOW_DAYS } from '../reservations/reservationService.js';

const offsetFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: LIBRARY_TIME_ZONE,
  timeZoneName: 'longOffset',
});

export function createLoanPolicy({ loanPeriodDays = 14, closedDays = [] } = {}) {
  if (!Number.isSafeInteger(loanPeriodDays) || loanPeriodDays < 1) {
    throw new RangeError('Loan period must be a positive integer number of calendar days.');
  }
  for (const day of closedDays) {
    const parsed = new Date(`${day}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
      throw new RangeError('Closed days must be valid calendar dates in YYYY-MM-DD format.');
    }
  }

  return Object.freeze({
    loanPeriodDays,
    loanLimits: DEFAULT_LOAN_LIMITS,
    fineThresholdKurus: DEFAULT_FINE_THRESHOLD_KURUS,
    dailyRatesKurus: DEFAULT_DAILY_RATES_KURUS,
    closedDays: Object.freeze([...closedDays]),
    maxActiveReservations: MAX_ACTIVE_RESERVATIONS,
    pickupWindowDays: PICKUP_WINDOW_DAYS,
    getDueDate(_borrower, checkoutDate) {
      const calendarDay = new Date(`${toLibraryDate(checkoutDate)}T00:00:00Z`);
      calendarDay.setUTCDate(calendarDay.getUTCDate() + loanPeriodDays);
      calendarDay.setUTCHours(23, 59, 59);
      const offset = offsetFormatter.formatToParts(calendarDay).find(({ type }) => type === 'timeZoneName').value;
      return new Date(`${calendarDay.toISOString().slice(0, 19)}${offset.slice(3) || 'Z'}`);
    },
  });
}
