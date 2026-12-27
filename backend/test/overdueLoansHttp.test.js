import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApp } from '../src/app.js';
import { BookRepository } from '../src/catalog/bookRepository.js';

const LIBRARIAN = { id: 'LIB-101', role: 'LIBRARIAN' };
const ADMIN = { id: 'ADM-1', role: 'ADMIN' };
const STUDENT = { id: 'STU-1', role: 'STUDENT' };

async function startApi(t, overdueLoans) {
  const server = createApp({ repository: BookRepository.fromSeedFile(), overdueLoans });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))));

  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, { token, headers, ...options } = {}) => {
    const reqHeaders = new Headers(headers);
    if (token) reqHeaders.set('Authorization', `Bearer ${token}`);
    return fetch(base + path, { ...options, headers: reqHeaders });
  };
}

function makeDeps() {
  return {
    authenticate: (req) => {
      const auth = req.headers.authorization;
      if (auth === 'Bearer lib') return LIBRARIAN;
      if (auth === 'Bearer adm') return ADMIN;
      if (auth === 'Bearer stu') return STUDENT;
      return null;
    },
    listLoans: async () => [
      {
        id: 'LN-1',
        bookId: 'BK-1042',
        barcode: 'CP-1042-01',
        borrowerId: 'STU-1',
        status: 'ACTIVE',
        checkoutDate: '2026-11-20T10:00:00Z',
        dueDate: '2026-12-10T20:59:59Z',
        returnedAt: null,
      },
      {
        id: 'LN-2',
        bookId: 'BK-2001',
        barcode: 'CP-2001-01',
        borrowerId: 'STU-2',
        status: 'ACTIVE',
        checkoutDate: '2026-11-15T10:00:00Z',
        dueDate: '2026-12-05T20:59:59Z',
        returnedAt: null,
      },
    ],
    findMember: async (id) => ({ id, name: id === 'STU-1' ? 'Ali Kaya' : 'Zeynep Ak', memberType: 'STUDENT' }),
    findBook: async (id) => ({ id, title: id === 'BK-1042' ? 'Clean Code' : 'Refactoring' }),
    now: () => new Date('2026-12-13T12:00:00Z'),
  };
}

test('US-20 HTTP: librarian and admin can fetch overdue loans sorted by daysOverdue', async (t) => {
  const request = await startApi(t, makeDeps());

  const libRes = await request('/api/v1/reports/overdue-loans', { token: 'lib' });
  assert.equal(libRes.status, 200);
  assert.equal(libRes.headers.get('cache-control'), 'no-store');
  const libBody = await libRes.json();
  assert.equal(libBody.totalOverdue, 2);
  assert.deepEqual(libBody.items.map((i) => i.loanId), ['LN-2', 'LN-1']);
  assert.equal(libBody.items[0].daysOverdue, 8);
  assert.equal(libBody.items[1].daysOverdue, 3);

  const ascRes = await request('/api/v1/reports/overdue-loans?sort=daysOverdue&order=asc', { token: 'adm' });
  assert.equal(ascRes.status, 200);
  const ascBody = await ascRes.json();
  assert.deepEqual(ascBody.items.map((i) => i.loanId), ['LN-1', 'LN-2']);
});

test('US-20 HTTP: enforces authentication, staff roles, GET method, and sort validation', async (t) => {
  const request = await startApi(t, makeDeps());

  const unauth = await request('/api/v1/reports/overdue-loans');
  assert.equal(unauth.status, 401);
  assert.equal(unauth.headers.get('www-authenticate'), 'Bearer');

  const forbidden = await request('/api/v1/reports/overdue-loans', { token: 'stu' });
  assert.equal(forbidden.status, 403);
  assert.equal((await forbidden.json()).code, 'FORBIDDEN_ROLE');

  const wrongMethod = await request('/api/v1/reports/overdue-loans', { method: 'POST', token: 'lib' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET');

  const badSort = await request('/api/v1/reports/overdue-loans?sort=invalid', { token: 'lib' });
  assert.equal(badSort.status, 400);
  assert.equal((await badSort.json()).code, 'INVALID_SORT_PARAM');
});

test('US-20 HTTP: route stays inactive when overdueLoans dependencies are omitted', async (t) => {
  const request = await startApi(t, undefined);
  const res = await request('/api/v1/reports/overdue-loans');
  assert.equal(res.status, 404);
  assert.equal((await res.json()).code, 'ROUTE_NOT_FOUND');
});
