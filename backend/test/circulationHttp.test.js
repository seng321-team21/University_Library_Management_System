import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApp } from '../src/app.js';
import { BookRepository, CopyStatus } from '../src/catalog/bookRepository.js';

const CHECKOUT = '/api/v1/loans/checkout';
const RETURN = '/api/v1/loans/LN-1/return';
const DASHBOARD = '/api/v1/me/dashboard';
const INPUT = { barcode: 'CP-1042-01', borrowerId: 'STU-2023001' };
const CHECKED_OUT_AT = new Date('2026-12-02T10:00:00Z');
const DUE_DATE = new Date('2026-12-22T20:59:59Z');
const RETURNED_AT = new Date('2026-12-24T10:00:00Z');
const LIBRARIAN = { id: 'LIB-1', role: 'LIBRARIAN' };
const STUDENT = { id: INPUT.borrowerId, role: 'STUDENT' };
const ACADEMIC_STAFF = { id: 'MEMBER-2', role: 'ACADEMIC_STAFF' };
const FINE = { id: 'FINE-1', status: 'UNPAID', amountKurus: 500, chargeableDays: 1, dailyRateKurus: 500 };

async function startApi(t, circulation) {
  const server = createApp({ repository: BookRepository.fromSeedFile(), circulation });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, { token, headers, ...options } = {}) => {
    const requestHeaders = new Headers(headers);
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
    return fetch(base + path, { ...options, headers: requestHeaders });
  };
}

function fixture({ fine = null, checkEligibility = () => ({ eligible: true }), reservation = null } = {}) {
  const copy = { barcode: INPUT.barcode, bookId: 'BK-1042', status: CopyStatus.AVAILABLE };
  const state = { loan: null, transactions: 0, fineCalls: 0, audit: [], checkoutAudit: [], dashboardReads: [] };
  const transaction = {
    findCopyByBarcode: (barcode) => barcode === copy.barcode ? copy : null,
    findBorrower: (id) => id === STUDENT.id ? { id } : null,
    checkEligibility,
    createLoan(record) {
      state.loan = { id: 'LN-1', ...record };
      return state.loan;
    },
    updateCopyStatus(_barcode, status) { copy.status = status; },
    recordCheckoutAudit: (entry) => state.checkoutAudit.push(entry),
    findLoanById: (id) => state.loan?.id === id ? state.loan : null,
    assessReturnFine() {
      state.fineCalls += 1;
      return fine;
    },
    markLoanReturned(_id, returnedAt) {
      state.loan = { ...state.loan, status: 'RETURNED', returnedAt };
      return state.loan;
    },
    allocateReturnedCopy: () => reservation,
    recordReturnAudit: (entry) => state.audit.push(entry),
  };
  const withTransaction = (work) => {
    state.transactions += 1;
    return work(transaction);
  };

  const recordRead = (id, records) => {
    state.dashboardReads.push(id);
    return records;
  };
  const circulation = {
    authenticate(req) {
      if (req.headers.authorization === 'Bearer librarian-test-token') return LIBRARIAN;
      if (req.headers.authorization === 'Bearer student-test-token') return STUDENT;
      if (req.headers.authorization === 'Bearer academic-staff-test-token') return ACADEMIC_STAFF;
      if (req.headers.authorization === 'Bearer admin-test-token') return { id: 'ADMIN-1', role: 'ADMIN' };
      return null;
    },
    checkout: { withTransaction, getDueDate: () => DUE_DATE, now: () => CHECKED_OUT_AT },
    checkin: { withTransaction, now: () => RETURNED_AT },
    dashboard: {
      now: () => RETURNED_AT,
      listMemberLoans: (id) => recordRead(id, [{ id: `LOAN-${id}`, bookId: 'BK-1', borrowerId: id, status: 'ACTIVE', dueDate: DUE_DATE }]),
      listMemberReservations: (id) => recordRead(id, [
        { id: `RESERVATION-${id}`, bookId: 'BK-2', borrowerId: id, status: 'PENDING', queuePosition: 2 },
        { id: `HOLD-${id}`, bookId: 'BK-3', borrowerId: id, status: 'CONFIRMED', queuePosition: 4 },
      ]),
      listMemberFines: (id) => recordRead(id, [{ memberId: id, status: 'UNPAID', amountKurus: 300 }]),
      previewAccruedFineKurus: (id) => recordRead(id, 100),
    },
  };
  return { circulation, state, copy };
}

function checkoutRequest(body = JSON.stringify(INPUT)) {
  return { method: 'POST', token: 'librarian-test-token', headers: { 'Content-Type': 'application/json' }, body };
}

async function assertProblem(response, status, code) {
  assert.equal(response.status, status);
  assert.match(response.headers.get('content-type'), /^application\/problem\+json/);
  const body = await response.json();
  assert.equal(body.status, status);
  assert.equal(body.code, code);
  assert.equal(typeof body.title, 'string');
  assert.equal(typeof body.detail, 'string');
  return body;
}

test('checkout uses the verified librarian and policy date, and rejects a second checkout', async (t) => {
  const { circulation, state } = fixture();
  const request = await startApi(t, circulation);

  const response = await request(CHECKOUT, checkoutRequest());
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    loan: {
      id: 'LN-1', bookId: 'BK-1042', borrowerId: STUDENT.id, barcode: INPUT.barcode, status: 'ACTIVE',
      checkoutDate: CHECKED_OUT_AT.toISOString(), dueDate: DUE_DATE.toISOString(),
    },
    copyStatus: CopyStatus.ON_LOAN,
  });
  assert.equal(state.loan.staffId, LIBRARIAN.id);
  const loan = state.loan;

  await assertProblem(await request(CHECKOUT, checkoutRequest()), 409, 'COPY_UNAVAILABLE');
  assert.equal(state.loan, loan);
  assert.equal(state.checkoutAudit.length, 1);
  assert.equal(state.checkoutAudit[0].librarianId, LIBRARIAN.id);
});

test('checkout rejects malformed, incomplete, oversized, or client-controlled policy inputs before opening a transaction', async (t) => {
  const { circulation, state } = fixture();
  const request = await startApi(t, circulation);

  const invalidInputs = [
    {},
    { barcode: INPUT.barcode },
    { borrowerId: INPUT.borrowerId },
    { ...INPUT, barcode: '' },
    { ...INPUT, borrowerId: ' \t' },
    { ...INPUT, borrowerId: 3 },
    { ...INPUT, bookId: 'BK-1042' },
    { ...INPUT, staffId: 'LIB-OTHER' },
    { ...INPUT, dueDate: DUE_DATE },
    { ...INPUT, barcode: 'x'.repeat(5000) },
  ];
  for (const body of ['{', ...invalidInputs.map((input) => JSON.stringify(input))]) {
    await assertProblem(await request(CHECKOUT, checkoutRequest(body)), 400, 'INVALID_CHECKOUT');
  }
  const nonJson = { ...checkoutRequest(), headers: { 'Content-Type': 'text/plain' } };
  await assertProblem(await request(CHECKOUT, nonJson), 400, 'INVALID_CHECKOUT');
  assert.equal(state.transactions, 0);
});

test('checkout distinguishes unknown copies and borrowers', async (t) => {
  const { circulation, state } = fixture();
  const request = await startApi(t, circulation);

  await assertProblem(await request(CHECKOUT, checkoutRequest(JSON.stringify({ ...INPUT, barcode: 'UNKNOWN' }))), 404, 'COPY_NOT_FOUND');
  await assertProblem(await request(CHECKOUT, checkoutRequest(JSON.stringify({ ...INPUT, borrowerId: 'UNKNOWN' }))), 404, 'BORROWER_NOT_FOUND');
  assert.equal(state.loan, null);
});

test('checkout exposes only distinct recognized eligibility reasons in presentation order', async (t) => {
  const limit = 'LOAN_LIMIT_REACHED';
  const fines = 'UNPAID_FINES';
  const overdue = 'OVERDUE_LOANS';
  const cases = [
    { reasons: [limit], code: limit },
    { reasons: [fines], code: fines },
    { reasons: [overdue], code: overdue },
    { reasons: [overdue, 'private member information', fines, limit, fines], code: limit, listed: [limit, fines, overdue] },
    { reasons: [overdue, fines], code: fines, listed: [fines, overdue] },
  ];

  for (const { reasons, code, listed } of cases) {
    const { circulation, state, copy } = fixture({ checkEligibility: () => ({ eligible: false, reasons }) });
    const request = await startApi(t, circulation);
    const body = await assertProblem(await request(CHECKOUT, checkoutRequest()), 403, code);
    const expected = { title: 'Forbidden', status: 403, code, detail: 'This member is ineligible for checkout.' };
    if (listed) expected.reasons = listed;
    assert.deepEqual(body, expected);
    assert.equal(state.loan, null);
    assert.equal(copy.status, CopyStatus.AVAILABLE);
    assert.deepEqual(state.checkoutAudit, []);
  }
});

test('checkout fails closed on incomplete or malformed eligibility data', async (t) => {
  const cases = [
    undefined,
    null,
    { eligible: 'true' },
    { eligible: false },
    { eligible: false, reasons: [] },
    { eligible: false, reasons: 'OVERDUE_LOANS' },
    { eligible: false, reasons: ['private member information', { code: 'UNPAID_FINES' }] },
    { eligible: true, reasons: null },
    { eligible: true, reasons: ['unrecognized block'] },
  ];

  for (const eligibility of cases) {
    const { circulation, state, copy } = fixture({ checkEligibility: () => eligibility });
    const request = await startApi(t, circulation);
    const body = await assertProblem(await request(CHECKOUT, checkoutRequest()), 403, 'MEMBER_INELIGIBLE');
    assert.deepEqual(body, {
      title: 'Forbidden', status: 403, code: 'MEMBER_INELIGIBLE', detail: 'This member is ineligible for checkout.',
    });
    assert.equal(state.loan, null);
    assert.equal(copy.status, CopyStatus.AVAILABLE);
    assert.deepEqual(state.checkoutAudit, []);
  }
});

test('check-in maps missing and repeat returns and returns the assessed fine only once', async (t) => {
  const { circulation, state } = fixture({ fine: { ...FINE, loanId: 'LN-1', memberId: STUDENT.id, createdAt: RETURNED_AT } });
  const request = await startApi(t, circulation);
  const options = { method: 'PUT', token: 'librarian-test-token' };

  await assertProblem(await request('/api/v1/loans/LN%2F1/return', options), 400, 'INVALID_LOAN_ID');
  await assertProblem(await request('/api/v1/loans/%ZZ/return', options), 400, 'INVALID_LOAN_ID');
  await assertProblem(await request(RETURN, options), 404, 'LOAN_NOT_FOUND');
  const checkout = await request(CHECKOUT, checkoutRequest());
  assert.equal(checkout.status, 201);
  const { loan } = await checkout.json();

  const response = await request(RETURN, options);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    loan: { ...loan, status: 'RETURNED', returnedAt: RETURNED_AT.toISOString() },
    copyStatus: CopyStatus.AVAILABLE,
    fine: FINE,
  });

  await assertProblem(await request(RETURN, options), 409, 'LOAN_ALREADY_RETURNED');
  assert.equal(state.fineCalls, 1);
  assert.equal(state.audit.length, 1);
  assert.equal(state.audit[0].librarianId, LIBRARIAN.id);
});

test('check-in represents no fine as null and reports a copy held for pickup as reserved', async (t) => {
  const { circulation } = fixture({ reservation: { id: 'RSV-1' } });
  const returnedAt = new Date('2026-12-15T10:00:00Z');
  circulation.checkin.now = () => returnedAt;
  const request = await startApi(t, circulation);

  const checkout = await request(CHECKOUT, checkoutRequest());
  assert.equal(checkout.status, 201);
  const { loan } = await checkout.json();
  const response = await request(RETURN, { method: 'PUT', token: 'librarian-test-token' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    loan: { ...loan, status: 'RETURNED', returnedAt: returnedAt.toISOString() },
    copyStatus: CopyStatus.RESERVED,
    fine: null,
  });
});

test('student and academic staff dashboards use only the verified member ID and prevent caching private data', async (t) => {
  const { circulation, state } = fixture();
  const request = await startApi(t, circulation);

  const members = [
    { token: 'student-test-token', id: STUDENT.id, otherId: ACADEMIC_STAFF.id },
    { token: 'academic-staff-test-token', id: ACADEMIC_STAFF.id, otherId: STUDENT.id },
  ];
  for (const { token, id, otherId } of members) {
    const start = state.dashboardReads.length;
    const response = await request(`${DASHBOARD}?memberId=${otherId}`, { token, headers: { 'X-Member-Id': otherId } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {
      currentLoans: [{ id: `LOAN-${id}`, bookId: 'BK-1', dueDate: DUE_DATE.toISOString(), overdue: true }],
      activeReservations: [
        { id: `RESERVATION-${id}`, bookId: 'BK-2', status: 'PENDING', queuePosition: 2 },
        { id: `HOLD-${id}`, bookId: 'BK-3', status: 'CONFIRMED', queuePosition: null },
      ],
      totalUnpaidFineKurus: 300,
      accruedFinePreviewKurus: 100,
    });
    assert.deepEqual(state.dashboardReads.slice(start), [id, id, id, id]);
  }
});

test('missing or invalid identity and wrong roles never enter circulation or dashboard services', async (t) => {
  const { circulation, state } = fixture();
  const request = await startApi(t, circulation);

  const missing = await request(CHECKOUT, { ...checkoutRequest(), token: undefined });
  assert.equal(missing.headers.get('www-authenticate'), 'Bearer');
  await assertProblem(missing, 401, 'AUTHENTICATION_REQUIRED');
  await assertProblem(await request(RETURN, { method: 'PUT', token: 'invalid' }), 401, 'AUTHENTICATION_REQUIRED');
  await assertProblem(await request(DASHBOARD), 401, 'AUTHENTICATION_REQUIRED');

  await assertProblem(await request(CHECKOUT, { ...checkoutRequest(), token: 'student-test-token' }), 403, 'FORBIDDEN_ROLE');
  await assertProblem(await request(RETURN, {
    method: 'PUT', token: 'academic-staff-test-token', headers: { 'X-Role': 'LIBRARIAN' },
  }), 403, 'FORBIDDEN_ROLE');
  await assertProblem(await request(DASHBOARD, { token: 'librarian-test-token' }), 403, 'FORBIDDEN_ROLE');
  await assertProblem(await request(DASHBOARD, { token: 'admin-test-token' }), 403, 'FORBIDDEN_ROLE');

  for (const [path, method, allowed] of [[CHECKOUT, 'GET', 'POST'], [RETURN, 'POST', 'PUT'], [DASHBOARD, 'PUT', 'GET']]) {
    const wrongMethod = await request(path, { method });
    assert.equal(wrongMethod.headers.get('allow'), allowed);
    await assertProblem(wrongMethod, 405, 'METHOD_NOT_ALLOWED');
  }
  assert.equal(state.transactions, 0);
  assert.deepEqual(state.dashboardReads, []);
});

test('default and incomplete wiring leave the provisional routes inactive', async (t) => {
  const { circulation, state } = fixture();
  const request = await startApi(t);
  const withoutAuth = await startApi(t, { ...circulation, authenticate: undefined });
  const withoutServices = await startApi(t, {
    authenticate: circulation.authenticate,
    checkout: { withTransaction: circulation.checkout.withTransaction },
    dashboard: { ...circulation.dashboard, previewAccruedFineKurus: undefined },
  });

  for (const read of [request, withoutAuth, withoutServices]) {
    await assertProblem(await read(CHECKOUT, checkoutRequest()), 404, 'ROUTE_NOT_FOUND');
    await assertProblem(await read(RETURN, { method: 'PUT', token: 'librarian-test-token' }), 404, 'ROUTE_NOT_FOUND');
    await assertProblem(await read(DASHBOARD, { token: 'student-test-token' }), 404, 'ROUTE_NOT_FOUND');
  }
  assert.equal(state.transactions, 0);
  assert.deepEqual(state.dashboardReads, []);
});

test('an unexpected policy failure returns a generic Problem and creates no loan', async (t) => {
  const { circulation, state } = fixture();
  circulation.checkout.getDueDate = () => {
    throw Object.assign(new Error('private policy details'), { code: 'COPY_NOT_FOUND' });
  };
  const request = await startApi(t, circulation);

  const body = await assertProblem(await request(CHECKOUT, checkoutRequest()), 500, 'INTERNAL_ERROR');
  assert.deepEqual(body, { title: 'Internal Server Error', status: 500, code: 'INTERNAL_ERROR', detail: 'Unexpected internal system error.' });
  assert.equal(state.loan, null);
});

test('the circulation and dashboard pages and their resources are served without API wiring', async (t) => {
  const request = await startApi(t);

  for (const [page, script] of [['circulation', 'circulation.js'], ['dashboard', 'dashboard.js']]) {
    const response = await request(`/${page}.html`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^text\/html/);
    const html = await response.text();
    assert.ok(html.includes(`src="/${script}"`));
    assert.ok(html.includes('href="/styles.css"'));
  }

  for (const script of ['circulation.js', 'dashboard.js', 'circulationUi.js']) {
    const response = await request(`/${script}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^text\/javascript/);
    await response.text();
  }

  const styles = await request('/styles.css');
  assert.equal(styles.status, 200);
  assert.match(styles.headers.get('content-type'), /^text\/css/);
  await styles.text();
});
