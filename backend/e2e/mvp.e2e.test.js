/**
 * End-to-end (E2E) API tests for the UniLib MVP.
 *
 * Each run starts the real entry point (`node src/server.js`) as a separate
 * process in demo mode on a free port, signs in with the generated synthetic
 * credentials and drives complete user journeys over HTTP only – no module of
 * the application is imported. Test case IDs refer to
 * docs/sprint2/acceptance-test-plan.md and the Sprint 2 story documents.
 *
 * Run: npm run test:e2e   (from backend/)
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ISTANBUL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });

let server;
let base;
let workDir;
const tokens = {};

async function startServer() {
  workDir = await mkdtemp(join(tmpdir(), 'unilib-e2e-'));
  const credentials = join(workDir, 'credentials');
  server = spawn(process.execPath, ['src/server.js'], {
    cwd: BACKEND,
    env: { ...process.env, PORT: '0', UNILIB_DEMO_AUTH: '1', UNILIB_DEMO_CREDENTIALS_DIR: credentials, UNILIB_LOAN_PERIOD_DAYS: '14' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  base = await new Promise((resolveUrl, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`Server did not start:\n${output}`)), 15_000);
    const onData = (chunk) => {
      output += chunk;
      const match = output.match(/listening on (http:\/\/127\.0\.0\.1:\d+)\/api\/v1/);
      if (match) { clearTimeout(timer); resolveUrl(match[1]); }
    };
    server.stdout.on('data', onData);
    server.stderr.on('data', onData);
    server.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Server exited with ${code}:\n${output}`)); });
  });
  for (const id of ['DEMO-LIBRARIAN', 'DEMO-ADMIN', 'DEMO-STUDENT', 'DEMO-ACADEMIC', 'DEMO-HOLDER', 'DEMO-OVERDUE']) {
    tokens[id] = (await readFile(join(credentials, `${id}.token`), 'utf8')).trim();
  }
}

async function api(method, path, { as, body, token } = {}) {
  const headers = { accept: 'application/json' };
  if (as || token) headers.authorization = `Bearer ${token ?? tokens[as]}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${base}/api/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: response.status, body: json, type: response.headers.get('content-type') ?? '' };
}

const loanOf = (body) => body?.loan ?? body;
const available = async (bookId) => (await api('GET', `/books/${bookId}`)).body.availableCopies;

before(startServer);
after(async () => {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise((done) => server.once('exit', done));
  }
  if (workDir) await rm(workDir, { recursive: true, force: true });
});

describe('E2E-1 Catalog search and availability (US-05, US-06)', () => {
  test('AT-05-03 search by text returns matching books', async () => {
    const r = await api('GET', '/books?query=software');
    assert.equal(r.status, 200);
    const books = r.body.books ?? r.body.items ?? r.body;
    assert.ok(Array.isArray(books) && books.length > 0);
  });

  test('AT-05-06 availableOnly filter returns only books with an available copy', async () => {
    const r = await api('GET', '/books?query=software&availableOnly=true');
    assert.equal(r.status, 200);
    const books = r.body.books ?? r.body.items ?? r.body;
    assert.ok(books.every((b) => (b.availableCopies ?? 1) > 0));
  });

  test('AT-05-05 invalid filter value is rejected with an RFC 7807 problem', async () => {
    const r = await api('GET', '/books?availableOnly=maybe');
    assert.equal(r.status, 400);
    assert.match(r.type, /problem\+json/);
  });

  test('AT-06-01 book detail shows counts, badge and shelf', async () => {
    const r = await api('GET', '/books/BK-1042');
    assert.equal(r.status, 200);
    assert.equal(r.body.availabilityStatus, 'AVAILABLE');
    assert.ok(r.body.totalCopies >= r.body.availableCopies);
    assert.ok(r.body.shelfLocation);
  });

  test('AT-06-05 unknown book returns 404 BOOK_NOT_FOUND', async () => {
    const r = await api('GET', '/books/BK-9999');
    assert.equal(r.status, 404);
    assert.equal(r.body.code, 'BOOK_NOT_FOUND');
  });
});

describe('E2E-2 Authentication and roles (NFR-03, NFR-08)', () => {
  test('protected endpoints require authentication', async () => {
    assert.equal((await api('GET', '/me/dashboard')).status, 401);
    assert.equal((await api('POST', '/loans/checkout', { body: { barcode: 'CP-1042-01', borrowerId: 'DEMO-STUDENT' } })).status, 401);
  });

  test('a forged credential is rejected', async () => {
    assert.equal((await api('GET', '/me/dashboard', { token: 'forged-token' })).status, 401);
  });

  test('AT-07-05 a student cannot use the circulation desk', async () => {
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-STUDENT', body: { barcode: 'CP-1042-01', borrowerId: 'DEMO-STUDENT' } });
    assert.equal(r.status, 403);
  });

  test('NFR-08 staff cannot open a member dashboard; members cannot list all fines', async () => {
    assert.equal((await api('GET', '/me/dashboard', { as: 'DEMO-LIBRARIAN' })).status, 403);
    assert.equal((await api('GET', '/fines', { as: 'DEMO-STUDENT' })).status, 403);
  });
});

describe('E2E-3 Checkout, dashboard and on-time check-in (US-07, US-09, US-17)', () => {
  let loanId;

  test('AT-07-01 librarian checks out an available copy; due in 14 days at 23:59:59 Istanbul', async () => {
    const before = await available('BK-1042');
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1042-01', borrowerId: 'DEMO-STUDENT' } });
    assert.equal(r.status, 201);
    const loan = loanOf(r.body);
    loanId = loan.id;
    assert.ok(loanId);
    const expected = new Date(Date.now() + 14 * 86_400_000);
    assert.equal(ISTANBUL.format(new Date(loan.dueDate)), ISTANBUL.format(expected));
    assert.equal(await available('BK-1042'), before - 1);
  });

  test('AT-07-02 the same copy cannot be lent twice', async () => {
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1042-01', borrowerId: 'DEMO-ACADEMIC' } });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'COPY_UNAVAILABLE');
  });

  test('AT-07-03 unknown barcode returns 404', async () => {
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-0000-00', borrowerId: 'DEMO-STUDENT' } });
    assert.equal(r.status, 404);
  });

  test('US-17 the member sees the new loan on the dashboard', async () => {
    const r = await api('GET', '/me/dashboard', { as: 'DEMO-STUDENT' });
    assert.equal(r.status, 200);
    assert.ok(r.body.currentLoans.some((l) => l.id === loanId || l.loanId === loanId));
  });

  test('AT-09-01 on-time return: no fine, copy available again', async () => {
    const before = await available('BK-1042');
    const r = await api('PUT', `/loans/${loanId}/return`, { as: 'DEMO-LIBRARIAN' });
    assert.equal(r.status, 200);
    assert.equal(r.body.fine ?? null, null);
    assert.equal(await available('BK-1042'), before + 1);
  });

  test('AT-09-04 a second return of the same loan is rejected and creates no fine', async () => {
    const r = await api('PUT', `/loans/${loanId}/return`, { as: 'DEMO-LIBRARIAN' });
    assert.equal(r.status, 409);
  });

  test('AT-09-05 unknown loan returns 404', async () => {
    assert.equal((await api('PUT', '/loans/LN-UNKNOWN/return', { as: 'DEMO-LIBRARIAN' })).status, 404);
  });

  test('US-17 the dashboard is empty again after the return', async () => {
    const r = await api('GET', '/me/dashboard', { as: 'DEMO-STUDENT' });
    assert.equal(r.body.currentLoans.length, 0);
  });
});

describe('E2E-4 Loan eligibility (US-08)', () => {
  test('TC-08-08a a member with an overdue loan is blocked with OVERDUE_LOANS', async () => {
    const before = await available('BK-1042');
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1042-02', borrowerId: 'DEMO-OVERDUE' } });
    assert.equal(r.status, 403);
    assert.ok(JSON.stringify(r.body).includes('OVERDUE_LOANS'));
    assert.equal(await available('BK-1042'), before, 'no copy may change state on a rejected checkout');
  });

  test('US-17 the overdue member sees an accrued fine preview', async () => {
    const r = await api('GET', '/me/dashboard', { as: 'DEMO-OVERDUE' });
    assert.equal(r.status, 200);
    assert.ok(r.body.accruedFinePreviewKurus > 0);
  });
});

describe('E2E-5 Reservation queue, overdue return, fine and pickup (US-11, US-15, US-09, US-07)', () => {
  let fineId;

  test('TC-11-01/08 two members reserve a book on loan and get queue positions 1 and 2', async () => {
    const first = await api('POST', '/reservations', { as: 'DEMO-STUDENT', body: { bookId: 'BK-1043' } });
    const second = await api('POST', '/reservations', { as: 'DEMO-ACADEMIC', body: { bookId: 'BK-1043' } });
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(first.body.queuePosition, 1);
    assert.equal(second.body.queuePosition, 2);
  });

  test('TC-11-04 a duplicate reservation is rejected', async () => {
    const r = await api('POST', '/reservations', { as: 'DEMO-STUDENT', body: { bookId: 'BK-1043' } });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'DUPLICATE_RESERVATION');
  });

  test('TC-11-02 a book with a copy on the shelf cannot be reserved', async () => {
    const r = await api('POST', '/reservations', { as: 'DEMO-STUDENT', body: { bookId: 'BK-1042' } });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'COPY_AVAILABLE');
  });

  test('AT-09-02/03 overdue return assesses the fine and holds the copy for the first member', async () => {
    const r = await api('PUT', '/loans/DEMO-LOAN-3/return', { as: 'DEMO-LIBRARIAN' });
    assert.equal(r.status, 200);
    assert.equal(r.body.fine.status, 'UNPAID');
    assert.equal(r.body.fine.dailyRateKurus, 500);
    assert.equal(r.body.fine.amountKurus, r.body.fine.chargeableDays * 500);
    assert.ok(JSON.stringify(r.body).includes('RESERVED'));
    fineId = r.body.fine.id;
  });

  test('AT-07-06 the held copy cannot be lent to the second member in the queue', async () => {
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1043-01', borrowerId: 'DEMO-ACADEMIC' } });
    assert.equal(r.status, 409);
  });

  test('AT-07-06 the first member picks up the held copy; the reservation is fulfilled', async () => {
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1043-01', borrowerId: 'DEMO-STUDENT' } });
    assert.equal(r.status, 201);
    const dashboard = await api('GET', '/me/dashboard', { as: 'DEMO-STUDENT' });
    assert.ok(dashboard.body.currentLoans.length === 1);
    assert.ok(!dashboard.body.activeReservations.some((x) => x.bookId === 'BK-1043'));
    const second = await api('GET', '/me/dashboard', { as: 'DEMO-ACADEMIC' });
    assert.equal(second.body.activeReservations.find((x) => x.bookId === 'BK-1043').queuePosition, 1);
  });

  test('US-16 librarian lists and settles the fine; the member balance drops to zero', async () => {
    const list = await api('GET', '/fines?memberId=DEMO-OVERDUE&status=UNPAID', { as: 'DEMO-LIBRARIAN' });
    assert.equal(list.status, 200);
    assert.ok(list.body.fines.some((f) => f.id === fineId));
    const before = await api('GET', '/me/dashboard', { as: 'DEMO-OVERDUE' });
    assert.ok(before.body.totalUnpaidFineKurus > 0);
    const settle = await api('POST', `/fines/${fineId}/settle`, { as: 'DEMO-LIBRARIAN', body: { status: 'PAID' } });
    assert.equal(settle.status, 200);
    const afterSettle = await api('GET', '/me/dashboard', { as: 'DEMO-OVERDUE' });
    assert.equal(afterSettle.body.totalUnpaidFineKurus, 0);
  });

  test('US-08 after paying and returning, the formerly blocked member may borrow again', async () => {
    const r = await api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1042-02', borrowerId: 'DEMO-OVERDUE' } });
    assert.equal(r.status, 201);
  });
});

describe('E2E-6 Reporting and concurrency (US-20, NFR-04)', () => {
  test('US-20 staff can open the overdue report; a student cannot', async () => {
    assert.equal((await api('GET', '/reports/overdue-loans', { as: 'DEMO-ADMIN' })).status, 200);
    assert.equal((await api('GET', '/reports/overdue-loans', { as: 'DEMO-LIBRARIAN' })).status, 200);
    assert.equal((await api('GET', '/reports/overdue-loans', { as: 'DEMO-STUDENT' })).status, 403);
  });

  test('AT-07-07 two parallel checkouts of the same copy: exactly one succeeds', async () => {
    const results = await Promise.all(['DEMO-ACADEMIC', 'DEMO-HOLDER'].map((borrowerId) =>
      api('POST', '/loans/checkout', { as: 'DEMO-LIBRARIAN', body: { barcode: 'CP-1042-01', borrowerId } })));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  });
});
