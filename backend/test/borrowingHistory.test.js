import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { BookRepository } from '../src/catalog/bookRepository.js';
import { getBorrowingHistory, MAX_HISTORY_LIMIT } from '../src/dashboard/borrowingHistoryService.js';
import { createBorrowingHistoryHandler } from '../src/http/borrowingHistoryHttp.js';

const day = (n) => new Date(Date.UTC(2026, 11, n, 9, 0, 0));

const LOANS = [
  { id: 'L-1', bookId: 'BK-1042', barcode: 'CP-1042-01', borrowerId: 'M-1', checkoutDate: day(1), dueDate: day(15), returnedAt: day(10), status: 'RETURNED' },
  { id: 'L-2', bookId: 'BK-2001', barcode: 'CP-2001-01', borrowerId: 'M-1', checkoutDate: day(2), dueDate: day(16), returnedAt: day(20), status: 'RETURNED' },
  { id: 'L-3', bookId: 'BK-3005', barcode: 'CP-3005-01', borrowerId: 'M-1', checkoutDate: day(18), dueDate: day(31), returnedAt: null, status: 'ACTIVE' },
  { id: 'L-4', bookId: 'BK-1043', barcode: 'CP-1043-01', borrowerId: 'M-2', checkoutDate: day(3), dueDate: day(17), returnedAt: day(12), status: 'RETURNED' },
];
const FINES = [
  { id: 'F-1', loanId: 'L-2', memberId: 'M-1', status: 'PAID', amountKurus: 2000 },
];

const deps = (memberId) => ({
  listMemberLoans: async (id) => LOANS.filter((loan) => loan.borrowerId === id),
  listMemberFines: async (id) => FINES.filter((fine) => fine.memberId === id),
  memberId,
});

// --- Service -------------------------------------------------------------------

test('US-18: history lists only returned loans, newest return first, with fines', async () => {
  const history = await getBorrowingHistory('M-1', deps());
  assert.equal(history.memberId, 'M-1');
  assert.equal(history.totalReturned, 2);
  assert.deepEqual(history.loans.map((loan) => loan.id), ['L-2', 'L-1']);
  assert.deepEqual(history.loans[0], {
    id: 'L-2', bookId: 'BK-2001', barcode: 'CP-2001-01',
    checkoutDate: day(2).toISOString(), dueDate: day(16).toISOString(), returnedAt: day(20).toISOString(),
    returnedLate: true,
    fine: { id: 'F-1', status: 'PAID', amountKurus: 2000 },
  });
  assert.equal(history.loans[1].returnedLate, false);
  assert.equal(history.loans[1].fine, null);
});

test('US-18: an active loan never appears in the history', async () => {
  const history = await getBorrowingHistory('M-1', deps());
  assert.ok(!history.loans.some((loan) => loan.id === 'L-3'));
});

test('US-18: limit keeps the newest returns and reports the full total', async () => {
  const history = await getBorrowingHistory('M-1', { ...deps(), limit: 1 });
  assert.equal(history.totalReturned, 2);
  assert.deepEqual(history.loans.map((loan) => loan.id), ['L-2']);
  await assert.rejects(getBorrowingHistory('M-1', { ...deps(), limit: 0 }), RangeError);
  await assert.rejects(getBorrowingHistory('M-1', { ...deps(), limit: MAX_HISTORY_LIMIT + 1 }), RangeError);
});

test('US-18: a member with no returned loans gets an empty history', async () => {
  const history = await getBorrowingHistory('M-9', deps());
  assert.deepEqual(history, { memberId: 'M-9', totalReturned: 0, loans: [] });
});

test('US-18: ISO date strings are accepted and ties sort by newest checkout, then id', async () => {
  const same = day(20).toISOString();
  const history = await getBorrowingHistory('M-5', {
    listMemberLoans: async () => [
      { id: 'B', bookId: 'BK-1', barcode: 'X-1', borrowerId: 'M-5', checkoutDate: day(1).toISOString(), dueDate: day(30).toISOString(), returnedAt: same },
      { id: 'A', bookId: 'BK-1', barcode: 'X-2', borrowerId: 'M-5', checkoutDate: day(1).toISOString(), dueDate: day(30).toISOString(), returnedAt: same },
      { id: 'C', bookId: 'BK-1', barcode: 'X-3', borrowerId: 'M-5', checkoutDate: day(5).toISOString(), dueDate: day(30).toISOString(), returnedAt: same },
    ],
    listMemberFines: async () => [],
  });
  assert.deepEqual(history.loans.map((loan) => loan.id), ['C', 'A', 'B']);
});

test('US-18: records outside the member scope or with invalid dates are rejected', async () => {
  await assert.rejects(getBorrowingHistory('M-1', {
    listMemberLoans: async () => LOANS, listMemberFines: async () => [],
  }), /outside the member scope/);
  await assert.rejects(getBorrowingHistory('M-1', {
    listMemberLoans: async () => [], listMemberFines: async () => [{ ...FINES[0], memberId: 'M-2' }],
  }), /outside the member scope/);
  await assert.rejects(getBorrowingHistory('M-1', {
    listMemberLoans: async () => [{ ...LOANS[0], returnedAt: 'not a date' }], listMemberFines: async () => [],
  }), /invalid returnedAt/);
  await assert.rejects(getBorrowingHistory('', deps()), TypeError);
});

// --- HTTP ------------------------------------------------------------------------

/** Test authenticator: "Bearer <ROLE>:<id>". Stands in for the demo session. */
const authenticate = (req) => {
  const match = /^Bearer ([A-Z_]+):(\S+)$/.exec(req.headers.authorization ?? '');
  return match ? { role: match[1], id: match[2] } : null;
};
const MEMBERS = new Set(['M-1', 'M-2', 'M-9']);

let server;
let base;

before(async () => {
  server = createApp({
    repository: BookRepository.fromSeedFile(),
    borrowingHistory: {
      authenticate,
      snapshot: () => ({ listMemberLoans: deps().listMemberLoans, listMemberFines: deps().listMemberFines }),
      findMember: (id) => (MEMBERS.has(id) ? { id } : null),
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

const get = (path, who, method = 'GET') =>
  fetch(base + path, { method, headers: who ? { authorization: `Bearer ${who}` } : {} });

async function problem(res, status, code) {
  assert.equal(res.status, status);
  assert.match(res.headers.get('content-type'), /application\/problem\+json/);
  assert.equal((await res.json()).code, code);
}

test('GET /me/loans/history returns the signed-in member\'s own history', async () => {
  const res = await get('/api/v1/me/loans/history', 'STUDENT:M-1');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.json();
  assert.equal(body.memberId, 'M-1');
  assert.deepEqual(body.loans.map((loan) => loan.id), ['L-2', 'L-1']);

  const other = await (await get('/api/v1/me/loans/history', 'ACADEMIC_STAFF:M-2')).json();
  assert.deepEqual(other.loans.map((loan) => loan.id), ['L-4']);
});

test('GET /me/loans/history supports ?limit and rejects invalid values', async () => {
  const body = await (await get('/api/v1/me/loans/history?limit=1', 'STUDENT:M-1')).json();
  assert.equal(body.loans.length, 1);
  assert.equal(body.totalReturned, 2);
  for (const bad of ['0', '201', 'abc', '-1', '1.5', '']) {
    await problem(await get(`/api/v1/me/loans/history?limit=${bad}`, 'STUDENT:M-1'), 400, 'INVALID_LIMIT');
  }
});

test('a librarian can look up any member; members and admins cannot (NFR-08)', async () => {
  const res = await get('/api/v1/members/M-1/loans/history', 'LIBRARIAN:LIB-1');
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).loans.map((loan) => loan.id), ['L-2', 'L-1']);

  await problem(await get('/api/v1/members/M-1/loans/history', 'STUDENT:M-2'), 403, 'FORBIDDEN_ROLE');
  await problem(await get('/api/v1/members/M-1/loans/history', 'STUDENT:M-1'), 403, 'FORBIDDEN_ROLE');
  await problem(await get('/api/v1/members/M-1/loans/history', 'ADMIN:A-1'), 403, 'FORBIDDEN_ROLE');
  await problem(await get('/api/v1/me/loans/history', 'LIBRARIAN:LIB-1'), 403, 'FORBIDDEN_ROLE');
  await problem(await get('/api/v1/me/loans/history', 'ADMIN:A-1'), 403, 'FORBIDDEN_ROLE');
});

test('unauthenticated requests get 401 with a Bearer challenge', async () => {
  for (const path of ['/api/v1/me/loans/history', '/api/v1/members/M-1/loans/history']) {
    const res = await get(path);
    await problem(res, 401, 'AUTHENTICATION_REQUIRED');
    assert.equal(res.headers.get('www-authenticate'), 'Bearer');
  }
});

test('unknown and malformed member ids, and wrong methods, are rejected', async () => {
  await problem(await get('/api/v1/members/NOBODY/loans/history', 'LIBRARIAN:LIB-1'), 404, 'MEMBER_NOT_FOUND');
  await problem(await get('/api/v1/members/bad%20id/loans/history', 'LIBRARIAN:LIB-1'), 400, 'INVALID_MEMBER_ID');
  await problem(await get('/api/v1/members/%E0%A4%A/loans/history', 'LIBRARIAN:LIB-1'), 400, 'INVALID_MEMBER_ID');
  const post = await get('/api/v1/me/loans/history', 'STUDENT:M-1', 'POST');
  await problem(post, 405, 'METHOD_NOT_ALLOWED');
  assert.equal(post.headers.get('allow'), 'GET');
});

test('service failures return a generic 500 without internal details', async (t) => {
  t.mock.method(console, 'error', () => {});
  const failing = createApp({
    repository: BookRepository.fromSeedFile(),
    borrowingHistory: {
      authenticate,
      snapshot: () => ({ listMemberLoans: async () => { throw new Error('db down'); }, listMemberFines: async () => [] }),
      findMember: () => ({}),
    },
  });
  await new Promise((resolve) => failing.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${failing.address().port}/api/v1/me/loans/history`, {
      headers: { authorization: 'Bearer STUDENT:M-1' },
    });
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.code, 'INTERNAL_ERROR');
    assert.doesNotMatch(JSON.stringify(body), /db down/);
  } finally {
    await new Promise((resolve) => failing.close(resolve));
  }
});

test('the handler stays off without its dependencies', () => {
  assert.equal(createBorrowingHistoryHandler({}), undefined);
  assert.equal(createBorrowingHistoryHandler({ authenticate, snapshot: () => ({}) }), undefined);
});
