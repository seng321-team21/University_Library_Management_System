import { ReservationRepository, ReservationStatus } from '../reservations/reservationService.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const DEMO_PRINCIPALS = [
  { id: 'DEMO-LIBRARIAN', name: 'Demo Librarian', role: 'LIBRARIAN' },
  { id: 'DEMO-ADMIN', name: 'Demo Administrator', role: 'ADMIN' },
  { id: 'DEMO-STUDENT', name: 'Demo Student', role: 'STUDENT' },
  { id: 'DEMO-ACADEMIC', name: 'Demo Academic', role: 'ACADEMIC_STAFF' },
  { id: 'DEMO-HOLDER', name: 'Demo Pickup Member', role: 'STUDENT' },
  { id: 'DEMO-OVERDUE', name: 'Demo Overdue Member', role: 'STUDENT' },
];

export function demoRecords(policy, startedAt) {
  const loans = [
    ['DEMO-LOAN-1', 'BK-1042', 'CP-1042-03', 'DEMO-HOLDER', 0],
    ['DEMO-LOAN-2', 'BK-1042', 'CP-1042-04', 'DEMO-HOLDER', 0],
    ['DEMO-LOAN-3', 'BK-1043', 'CP-1043-01', 'DEMO-OVERDUE', policy.loanPeriodDays + 12],
  ].map(([id, bookId, barcode, borrowerId, daysAgo]) => {
    const checkoutDate = new Date(startedAt.getTime() - daysAgo * DAY_MS);
    return {
      id, bookId, barcode, borrowerId, staffId: 'DEMO-LIBRARIAN', checkoutDate,
      dueDate: policy.getDueDate(null, checkoutDate), status: 'ACTIVE', returnedAt: null,
    };
  });
  // US-18: returned loans so the academic account has a borrowing history to show.
  const returnedLoans = [
    ['DEMO-LOAN-H1', 'BK-2001', 'CP-2001-01', 'DEMO-ACADEMIC', 60, 50],
    ['DEMO-LOAN-H2', 'BK-1042', 'CP-1042-02', 'DEMO-ACADEMIC', 30, 21],
  ].map(([id, bookId, barcode, borrowerId, daysAgo, returnedDaysAgo]) => {
    const checkoutDate = new Date(startedAt.getTime() - daysAgo * DAY_MS);
    return {
      id, bookId, barcode, borrowerId, staffId: 'DEMO-LIBRARIAN', checkoutDate,
      dueDate: policy.getDueDate(null, checkoutDate),
      status: 'RETURNED',
      returnedAt: new Date(startedAt.getTime() - returnedDaysAgo * DAY_MS),
    };
  });
  const reservations = new ReservationRepository();
  reservations.add({
    bookId: 'BK-1043',
    borrowerId: 'DEMO-HOLDER',
    barcode: 'CP-1043-02',
    status: ReservationStatus.CONFIRMED,
    reservedAt: startedAt.toISOString(),
    confirmedAt: startedAt.toISOString(),
    expiresAt: new Date(startedAt.getTime() + policy.pickupWindowDays * DAY_MS).toISOString(),
  });
  return { principals: DEMO_PRINCIPALS, loans: [...loans, ...returnedLoans], reservations };
}
