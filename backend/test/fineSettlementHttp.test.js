import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApp } from '../src/app.js';
import { BookRepository } from '../src/catalog/bookRepository.js';
import { createInMemoryFineStore, FineRecordStatus } from '../src/fines/fineSettlementService.js';

const LIBRARIAN = { id: 'LIB-101', role: 'LIBRARIAN' };
const STUDENT = { id: 'STU-1', role: 'STUDENT' };

async function startApi(t, fineSettlement) {
  const server = createApp({ repository: BookRepository.fromSeedFile(), fineSettlement });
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

function makeDeps({ principal = LIBRARIAN } = {}) {
  const store = createInMemoryFineStore([
    { id: 'FN-1', loanId: 'LN-1', memberId: 'STU-1', amountKurus: 4500, status: FineRecordStatus.UNPAID },
    { id: 'FN-2', loanId: 'LN-2', memberId: 'STU-1', amountKurus: 2000, status: FineRecordStatus.UNPAID },
    { id: 'FN-3', loanId: 'LN-3', memberId: 'STU-2', amountKurus: 1000, status: FineRecordStatus.PAID },
  ]);
  return {
    store,
    fineSettlement: {
      authenticate: (req) => {
        const auth = req.headers.authorization;
        if (auth === 'Bearer lib') return principal;
        if (auth === 'Bearer stu') return STUDENT;
        return null;
      },
      withTransaction: store.withTransaction,
      listAllFines: store.listAllFines,
      now: () => new Date('2026-12-13T12:00:00Z'),
    },
  };
}

test('US-16 HTTP: librarian lists fines and settles an unpaid fine via POST /api/v1/fines/{id}/settle', async (t) => {
  const { store, fineSettlement } = makeDeps();
  const request = await startApi(t, fineSettlement);

  const listRes = await request('/api/v1/fines?memberId=STU-1&status=UNPAID', { token: 'lib' });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.headers.get('cache-control'), 'no-store');
  const listBody = await listRes.json();
  assert.equal(listBody.count, 2);

  const settleRes = await request('/api/v1/fines/FN-2/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'WAIVED', reason: 'First-time courtesy waiver' }),
  });
  assert.equal(settleRes.status, 200);
  const settleBody = await settleRes.json();
  assert.equal(settleBody.fine.status, 'WAIVED');
  assert.equal(settleBody.memberUnpaidTotalKurus, 4500);
  assert.equal(settleBody.borrowingEligibleByFines, true);
  assert.equal(store.getAudits().length, 1);

  const repeatRes = await request('/api/v1/fines/FN-2/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'PAID' }),
  });
  assert.equal(repeatRes.status, 409);
  assert.equal((await repeatRes.json()).code, 'FINE_ALREADY_SETTLED');
});

test('US-16 HTTP: enforces auth, roles, HTTP methods, and RFC 7807 validation errors', async (t) => {
  const { fineSettlement } = makeDeps();
  const request = await startApi(t, fineSettlement);

  const unauth = await request('/api/v1/fines');
  assert.equal(unauth.status, 401);
  assert.equal(unauth.headers.get('www-authenticate'), 'Bearer');

  const forbidden = await request('/api/v1/fines/FN-1/settle', {
    method: 'POST',
    token: 'stu',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'PAID' }),
  });
  assert.equal(forbidden.status, 403);
  assert.equal((await forbidden.json()).code, 'FORBIDDEN_ROLE');

  const wrongMethod = await request('/api/v1/fines/FN-1/settle', { method: 'GET', token: 'lib' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'POST');

  const badType = await request('/api/v1/fines/FN-1/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'text/plain' },
    body: 'status=PAID',
  });
  assert.equal(badType.status, 400);
  assert.equal((await badType.json()).code, 'INVALID_FINE_INPUT');

  const extraField = await request('/api/v1/fines/FN-1/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'PAID', amountKurus: 0 }),
  });
  assert.equal(extraField.status, 400);
  assert.equal((await extraField.json()).code, 'INVALID_FINE_INPUT');

  const missingReason = await request('/api/v1/fines/FN-1/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'WAIVED' }),
  });
  assert.equal(missingReason.status, 400);
  assert.equal((await missingReason.json()).code, 'WAIVE_REASON_REQUIRED');

  const notFound = await request('/api/v1/fines/FN-999/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'PAID' }),
  });
  assert.equal(notFound.status, 404);
  assert.equal((await notFound.json()).code, 'FINE_NOT_FOUND');

  const badSegment = await request('/api/v1/fines/%E0%A4%A/settle', {
    method: 'POST',
    token: 'lib',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'PAID' }),
  });
  assert.equal(badSegment.status, 400);
  assert.equal((await badSegment.json()).code, 'INVALID_FINE_ID');
});

test('US-16 HTTP: routes remain inactive unless fineSettlement dependencies are supplied', async (t) => {
  const request = await startApi(t, undefined);
  const res = await request('/api/v1/fines');
  assert.equal(res.status, 404);
  assert.equal((await res.json()).code, 'ROUTE_NOT_FOUND');
});
