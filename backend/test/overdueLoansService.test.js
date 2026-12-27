import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listOverdueLoans, OverdueLoansError } from '../src/reports/overdueLoansService.js';

const AS_OF = new Date('2026-12-13T12:00:00Z'); // 15:00 Europe/Istanbul on 2026-12-13

function sampleDeps() {
  const loans = [
    {
      id: 'LN-101',
      bookId: 'BK-1042',
      barcode: 'CP-1042-01',
      borrowerId: 'STU-1',
      status: 'ACTIVE',
      checkoutDate: new Date('2026-11-20T10:00:00Z'),
      dueDate: new Date('2026-12-08T20:59:59Z'), // 23:59:59 Istanbul on Dec 8 -> 5 days overdue on Dec 13
      returnedAt: null,
    },
    {
      id: 'LN-102',
      bookId: 'BK-2001',
      barcode: 'CP-2001-01',
      borrowerId: 'STF-2',
      status: 'OVERDUE',
      checkoutDate: new Date('2026-11-10T10:00:00Z'),
      dueDate: new Date('2026-12-01T20:59:59Z'), // Dec 1 -> 12 days overdue on Dec 13
      returnedAt: null,
    },
    {
      id: 'LN-103',
      bookId: 'BK-1042',
      barcode: 'CP-1042-02',
      borrowerId: 'STU-3',
      status: 'ACTIVE',
      checkoutDate: new Date('2026-12-01T10:00:00Z'),
      dueDate: new Date('2026-12-13T20:59:59Z'), // Not due yet
      returnedAt: null,
    },
    {
      id: 'LN-104',
      bookId: 'BK-2001',
      barcode: 'CP-2001-02',
      borrowerId: 'STU-3',
      status: 'RETURNED',
      checkoutDate: new Date('2026-11-01T10:00:00Z'),
      dueDate: new Date('2026-11-15T20:59:59Z'),
      returnedAt: new Date('2026-11-20T10:00:00Z'), // Returned late, must NOT appear
    },
  ];
  const members = new Map([
    ['STU-1', { id: 'STU-1', name: 'Ayse Yilmaz', memberType: 'STUDENT' }],
    ['STF-2', { id: 'STF-2', name: 'Dr. Mehmet Demir', memberType: 'ACADEMIC_STAFF' }],
  ]);
  const books = new Map([
    ['BK-1042', { id: 'BK-1042', title: 'Clean Code' }],
    ['BK-2001', { id: 'BK-2001', title: 'Designing Data-Intensive Applications' }],
  ]);

  return {
    listLoans: async () => loans,
    findMember: async (id) => members.get(id) ?? null,
    findBook: async (id) => books.get(id) ?? null,
    now: () => AS_OF,
  };
}

test('US-20: lists only unreturned overdue loans sorted by daysOverdue descending by default', async () => {
  const report = await listOverdueLoans({}, sampleDeps());

  assert.equal(report.asOf, AS_OF.toISOString());
  assert.equal(report.totalOverdue, 2);
  assert.deepEqual(
    report.items.map((item) => ({
      loanId: item.loanId,
      memberName: item.memberName,
      bookTitle: item.bookTitle,
      daysOverdue: item.daysOverdue,
    })),
    [
      {
        loanId: 'LN-102',
        memberName: 'Dr. Mehmet Demir',
        bookTitle: 'Designing Data-Intensive Applications',
        daysOverdue: 12,
      },
      {
        loanId: 'LN-101',
        memberName: 'Ayse Yilmaz',
        bookTitle: 'Clean Code',
        daysOverdue: 5,
      },
    ],
  );
});

test('US-20: supports sorting by daysOverdue asc and dueDate asc/desc', async () => {
  const ascDays = await listOverdueLoans({ sort: 'daysOverdue', order: 'asc' }, sampleDeps());
  assert.deepEqual(ascDays.items.map((i) => i.loanId), ['LN-101', 'LN-102']);

  const ascDue = await listOverdueLoans({ sort: 'dueDate', order: 'asc' }, sampleDeps());
  assert.deepEqual(ascDue.items.map((i) => i.loanId), ['LN-102', 'LN-101']);

  const descDue = await listOverdueLoans({ sort: 'dueDate', order: 'desc' }, sampleDeps());
  assert.deepEqual(descDue.items.map((i) => i.loanId), ['LN-101', 'LN-102']);
});

test('US-20: loan at exact dueDate is not overdue, and 1ms past same-day deadline reports at least 1 day overdue', async () => {
  const exact = new Date('2026-12-13T12:00:00Z');
  const reportExact = await listOverdueLoans({}, {
    listLoans: async () => [
      { id: 'LN-EXACT', bookId: 'BK-1', borrowerId: 'STU-1', status: 'ACTIVE', dueDate: exact, returnedAt: null },
    ],
    now: () => exact,
  });
  assert.equal(reportExact.totalOverdue, 0);

  const reportOneMsPast = await listOverdueLoans({}, {
    listLoans: async () => [
      { id: 'LN-PAST', bookId: 'BK-1', borrowerId: 'STU-1', status: 'ACTIVE', dueDate: exact, returnedAt: null },
    ],
    now: () => new Date(exact.getTime() + 1),
  });
  assert.equal(reportOneMsPast.totalOverdue, 1);
  assert.equal(reportOneMsPast.items[0].daysOverdue, 1);
});

test('US-20: validates dependencies and sort/order options', async () => {
  await assert.rejects(() => listOverdueLoans({}, {}), TypeError);
  await assert.rejects(
    () => listOverdueLoans({ sort: 'bookTitle' }, sampleDeps()),
    (err) => err instanceof OverdueLoansError && err.code === 'INVALID_SORT_PARAM',
  );
  await assert.rejects(
    () => listOverdueLoans({ order: 'random' }, sampleDeps()),
    (err) => err instanceof OverdueLoansError && err.code === 'INVALID_SORT_PARAM',
  );
});
