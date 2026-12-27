/**
 * Overdue loans report service (US-20 / FR-15).
 *
 * Produces a list of all active/unreturned loans past their due date, enriched
 * with member and book details and sorted by days overdue (or due date).
 * Calendar day math uses Europe/Istanbul to align with fine calculation (BR-15-1/2).
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const LIBRARY_TIME_ZONE = 'Europe/Istanbul';
const VALID_SORT_FIELDS = new Set(['daysOverdue', 'dueDate']);
const VALID_SORT_ORDERS = new Set(['asc', 'desc']);

const istanbulDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: LIBRARY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export class OverdueLoansError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'OverdueLoansError';
    this.code = code;
  }
}

function parseInstant(value, fieldName) {
  const date = value instanceof Date ? value : new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new TypeError(`Loan requires a valid ${fieldName}.`);
  }
  return date;
}

function toIstanbulDayNumber(instant) {
  const isoDate = istanbulDateFormatter.format(instant);
  return Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS;
}

function compareItems(a, b, sort, order) {
  const direction = order === 'asc' ? 1 : -1;
  const primary = sort === 'dueDate'
    ? (Date.parse(a.dueDate) - Date.parse(b.dueDate)) * direction
    : (a.daysOverdue - b.daysOverdue) * direction;
  if (primary !== 0) return primary;

  const dueTie = Date.parse(a.dueDate) - Date.parse(b.dueDate);
  if (dueTie !== 0) return dueTie;
  return a.loanId.localeCompare(b.loanId);
}

/**
 * Lists unreturned overdue loans with member, book, due date, and days overdue.
 */
export async function listOverdueLoans(
  { sort = 'daysOverdue', order = 'desc' } = {},
  { listLoans, findMember, findBook, now = () => new Date() } = {},
) {
  if (typeof listLoans !== 'function') {
    throw new TypeError('Overdue loans report requires a listLoans dependency.');
  }
  if (!VALID_SORT_FIELDS.has(sort)) {
    throw new OverdueLoansError('INVALID_SORT_PARAM', "Sort field must be 'daysOverdue' or 'dueDate'.");
  }
  if (!VALID_SORT_ORDERS.has(order)) {
    throw new OverdueLoansError('INVALID_SORT_PARAM', "Sort order must be 'asc' or 'desc'.");
  }

  const asOf = parseInstant(now(), 'clock date');
  const asOfDay = toIstanbulDayNumber(asOf);
  const loans = await listLoans();

  const overdueLoans = loans.filter((loan) => {
    const isUnreturned = (loan.status === 'ACTIVE' || loan.status === 'OVERDUE') && loan.returnedAt == null;
    if (!isUnreturned) return false;
    const dueDate = parseInstant(loan.dueDate, 'dueDate');
    return asOf.getTime() > dueDate.getTime();
  });

  const items = await Promise.all(
    overdueLoans.map(async (loan) => {
      const dueDate = parseInstant(loan.dueDate, 'dueDate');
      const daysOverdue = Math.max(1, asOfDay - toIstanbulDayNumber(dueDate));
      const [member, book] = await Promise.all([
        typeof findMember === 'function' ? findMember(loan.borrowerId) : null,
        typeof findBook === 'function' ? findBook(loan.bookId) : null,
      ]);

      return {
        loanId: loan.id,
        bookId: loan.bookId,
        bookTitle: book?.title ?? loan.bookTitle ?? null,
        barcode: loan.barcode ?? null,
        memberId: loan.borrowerId,
        memberName: member?.name ?? loan.borrowerName ?? null,
        memberType: member?.memberType ?? loan.memberType ?? null,
        checkoutDate: loan.checkoutDate ? parseInstant(loan.checkoutDate, 'checkoutDate').toISOString() : null,
        dueDate: dueDate.toISOString(),
        daysOverdue,
      };
    }),
  );

  items.sort((a, b) => compareItems(a, b, sort, order));

  return {
    asOf: asOf.toISOString(),
    totalOverdue: items.length,
    items,
  };
}
