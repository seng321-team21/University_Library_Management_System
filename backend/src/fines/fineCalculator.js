/**
 * Overdue fine calculation (US-15, FR-12).
 *
 * Rule (docs/sprint2/US-15-calculate-fines.md):
 *   fine = chargeableOverdueDays × dailyRate(memberType at check-in time)
 *
 *  - BR-15-1  A loan is due at 23:59:59 Europe/Istanbul on its due date.
 *  - BR-15-2  Overdue days = calendar days after the due date up to and
 *             including the return date.
 *  - BR-15-3  Closed days (holiday list) are not charged.
 *  - BR-15-4  The caller passes the rate table that is valid at check-in time.
 *  - BR-15-5  Default rates until US-19: Student 5.00 TRY, Academic staff 3.00 TRY.
 *  - BR-15-6  Amounts are integer kuruş (1 TRY = 100 kuruş).
 *  - BR-15-9  A fine is never negative.
 *
 * Open question Q1 (due date on a closed day) is not decided yet, so the due
 * date is NOT moved: only the days after it are counted.
 */

export const LIBRARY_TIME_ZONE = 'Europe/Istanbul';

export const MemberType = Object.freeze({
  STUDENT: 'STUDENT',
  ACADEMIC_STAFF: 'ACADEMIC_STAFF',
});

export const DEFAULT_DAILY_RATES_KURUS = Object.freeze({
  [MemberType.STUDENT]: 500,
  [MemberType.ACADEMIC_STAFF]: 300,
});

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const localDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: LIBRARY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Converts a calendar date 'YYYY-MM-DD' to a day number (days since 1970-01-01). */
function dayNumber(isoDate) {
  if (typeof isoDate !== 'string' || !ISO_DATE.test(isoDate)) {
    throw new TypeError(`Expected a date in YYYY-MM-DD format, got '${isoDate}'.`);
  }
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== isoDate) {
    throw new TypeError(`Invalid calendar date '${isoDate}'.`);
  }
  return ms / DAY_MS;
}

function isoFromDayNumber(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** Calendar date ('YYYY-MM-DD') of an instant in the library's time zone. */
export function toLibraryDate(instant) {
  const date = instant instanceof Date ? instant : new Date(instant);
  if (Number.isNaN(date.getTime())) throw new TypeError(`Invalid return time '${instant}'.`);
  return localDateFormatter.format(date);
}

/**
 * Calculates the fine for one returned loan.
 *
 * @param {object} input
 * @param {string} input.dueDate            Due date, 'YYYY-MM-DD' (library calendar date).
 * @param {Date|string} input.returnedAt    Moment of check-in.
 * @param {string} input.memberType         One of MemberType.
 * @param {string[]} [input.closedDays]     Closed days, 'YYYY-MM-DD'.
 * @param {object} [input.dailyRatesKurus]  Rate table valid at check-in time.
 * @returns {{ overdueDays: number, chargeableDays: number, dailyRateKurus: number, amountKurus: number }}
 */
export function calculateFine({
  dueDate,
  returnedAt,
  memberType,
  closedDays = [],
  dailyRatesKurus = DEFAULT_DAILY_RATES_KURUS,
}) {
  const dailyRateKurus = dailyRatesKurus[memberType];
  if (!Number.isInteger(dailyRateKurus) || dailyRateKurus < 0) {
    throw new RangeError(`No valid daily rate for member type '${memberType}'.`);
  }

  const dueDay = dayNumber(dueDate);
  const returnDay = dayNumber(toLibraryDate(returnedAt));
  const overdueDays = Math.max(0, returnDay - dueDay);

  const closed = new Set(closedDays.map((d) => isoFromDayNumber(dayNumber(d))));
  let chargeableDays = 0;
  for (let day = dueDay + 1; day <= returnDay; day += 1) {
    if (!closed.has(isoFromDayNumber(day))) chargeableDays += 1;
  }

  return {
    overdueDays,
    chargeableDays,
    dailyRateKurus,
    amountKurus: chargeableDays * dailyRateKurus,
  };
}

/** Formats kuruş as a TRY amount with two decimals, e.g. 1500 → "15.00". */
export function formatTry(kurus) {
  if (!Number.isInteger(kurus)) throw new TypeError('Amount must be an integer number of kuruş.');
  const sign = kurus < 0 ? '-' : '';
  const abs = Math.abs(kurus);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
