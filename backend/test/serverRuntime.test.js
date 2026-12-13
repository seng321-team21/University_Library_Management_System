import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
const LIBRARIAN = 'DEMO-LIBRARIAN';
const ADMIN = 'DEMO-ADMIN';
const STUDENT = 'DEMO-STUDENT';
const ACADEMIC = 'DEMO-ACADEMIC';
const HOLDER = 'DEMO-HOLDER';
const OVERDUE = 'DEMO-OVERDUE';

async function startServer(t, demoMode, port = '0') {
  const directory = await mkdtemp(join(tmpdir(), 'unilib-runtime-'));
  const credentials = join(directory, 'credentials');
  const child = spawn(process.execPath, [SERVER], {
    env: {
      ...process.env,
      PORT: port,
      UNILIB_DEMO_AUTH: demoMode ? '1' : '0',
      UNILIB_DEMO_CREDENTIALS_DIR: credentials,
      UNILIB_LOAN_PERIOD_DAYS: '14',
      UNILIB_CLOSED_DAYS: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = once(child, 'close');
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  };
  t.after(async () => {
    try {
      await stop();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
  child.stderr.resume();
  const lines = createInterface({ input: child.stdout });
  const base = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => reject(new Error(`Server exited before readiness (${code}).`)));
    lines.on('line', (line) => {
      const ready = /^UniLib API listening on (http:\/\/127\.0\.0\.1:\d+)\/api\/v1$/.exec(line);
      if (ready) resolve(ready[1]);
    });
  });

  async function call(method, path, { cookie, body, headers, origin = base } = {}) {
    const options = { method, headers: { ...headers } };
    if (origin) options.headers.Origin = origin;
    if (cookie) options.headers.Cookie = cookie;
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await fetch(base + path, options);
    const status = response.status;
    const contentType = response.headers.get('content-type') ?? '';
    const payload = contentType.includes('json') ? await response.json() : await response.text();
    if (path !== '/demo/session') t.diagnostic(`${method} ${path} -> ${status}${payload?.code ? ' ' + payload.code : ''}`);
    return { status, payload, headers: response.headers };
  }

  const credential = async (account) => (await readFile(join(credentials, `${account}.token`), 'utf8')).trim();
  async function signIn(account) {
    const { status, headers, payload } = await call('POST', '/demo/session', {
      body: { account, credential: await credential(account) },
    });
    assert.equal(status, 200);
    assert.equal(payload.id, account);
    const cookie = headers.get('set-cookie');
    assert.ok(cookie?.includes('HttpOnly'));
    assert.ok(cookie?.includes('SameSite=Strict'));
    assert.equal(headers.get('cache-control'), 'no-store');
    return cookie.split(';')[0];
  }

  return { base, call, signIn, credential, credentials, stop };
}

test('server.js default mode serves catalog and rejects every protected operation', { timeout: 10000 }, async (t) => {
  const { call, credentials } = await startServer(t, false);
  await assert.rejects(stat(credentials), { code: 'ENOENT' });
  assert.equal((await call('GET', '/')).status, 200);
  assert.equal((await call('GET', '/api/v1/books?query=9780132350884')).payload[0].id, 'BK-1042');
  assert.equal((await call('GET', '/api/v1/books/BK-1042')).payload.availableCopies, 2);
  assert.equal((await call('GET', '/api/v1/books?availableOnly=invalid')).status, 400);
  const wrongReservationMethod = await call('GET', '/api/v1/reservations');
  assert.equal(wrongReservationMethod.status, 405);
  assert.equal(wrongReservationMethod.headers.get('allow'), 'POST');
  for (const [method, path] of [
    ['POST', '/api/v1/loans/checkout'],
    ['PUT', '/api/v1/loans/DEMO-LOAN-3/return'],
    ['GET', '/api/v1/me/dashboard'],
    ['POST', '/api/v1/reservations'],
    ['GET', '/api/v1/fines'],
    ['POST', '/api/v1/fines/FN-0001/settle'],
    ['GET', '/api/v1/reports/overdue-loans'],
  ]) {
    const response = await call(method, path);
    assert.equal(response.status, 401);
    assert.equal(response.payload.code, 'AUTHENTICATION_REQUIRED');
  }
  assert.equal((await call('POST', '/demo/session', { body: { account: STUDENT, credential: 'invalid' } })).status, 404);
  assert.equal((await call('PUT', '/api/v1/reservations/RSV-0001/cancel')).status, 404);
});

test('server.js demo rejects forged credentials, wrong roles, cross-member input and foreign Origins', { timeout: 10000 }, async (t) => {
  const { base, call, signIn, credential, credentials } = await startServer(t, true);
  assert.equal((await stat(credentials)).mode & 0o777, 0o700);
  assert.equal((await stat(join(credentials, `${STUDENT}.token`))).mode & 0o777, 0o600);
  assert.equal((await call('GET', '/api/v1/me/dashboard', {
    headers: { Authorization: 'Bearer ' + 'x'.repeat(43), 'X-User-Id': STUDENT, 'X-Role': 'STUDENT' },
  })).status, 401);
  assert.equal((await call('GET', '/api/v1/me/dashboard', {
    headers: { Cookie: 'unilib_demo=' + 'x'.repeat(43) },
  })).status, 401);
  assert.equal((await call('POST', '/demo/session', { body: { account: LIBRARIAN, credential: await credential(STUDENT) } })).status, 401);
  assert.equal((await call('POST', '/demo/session', { origin: 'http://example.invalid', body: {} })).status, 403);
  const rejectedHost = await new Promise((resolve, reject) => {
    get(base + '/api/v1/books', { headers: { Host: 'example.invalid' } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  assert.equal(rejectedHost, 400);

  const cookie = await signIn(STUDENT);
  assert.equal((await call('POST', '/api/v1/loans/checkout', { cookie })).status, 403);
  assert.equal((await call('PUT', '/api/v1/loans/DEMO-LOAN-3/return', { cookie })).status, 403);
  assert.equal((await call('GET', '/api/v1/fines', { cookie })).status, 403);
  assert.equal((await call('POST', '/api/v1/fines/FN-0001/settle', { cookie })).status, 403);
  assert.equal((await call('GET', '/api/v1/reports/overdue-loans', { cookie })).status, 403);
  assert.equal((await call('POST', '/api/v1/reservations', {
    cookie, body: { bookId: 'BK-1043', borrowerId: HOLDER },
  })).status, 400);
  assert.equal((await call('POST', '/api/v1/reservations', { cookie, origin: 'http://example.invalid' })).status, 403);
  assert.equal((await call('POST', '/api/v1/reservations', { cookie, origin: null, body: { bookId: 'BK-1043' } })).status, 401);
  const own = await call('GET', `/api/v1/me/dashboard?memberId=${HOLDER}`, { cookie });
  assert.equal(own.status, 200);
  assert.deepEqual(own.payload.currentLoans, []);
  assert.deepEqual(own.payload.activeReservations, []);

  const admin = await signIn(ADMIN);
  assert.equal((await call('GET', '/api/v1/reports/overdue-loans', { cookie: admin })).status, 200);
  assert.equal((await call('GET', '/api/v1/me/dashboard', { cookie: admin })).status, 403);
  assert.equal((await call('POST', '/api/v1/reservations', { cookie: admin })).status, 403);
  assert.equal((await call('POST', '/api/v1/loans/checkout', { cookie: admin })).status, 403);
  assert.equal((await call('POST', '/api/v1/fines/FN-0001/settle', { cookie: admin })).status, 403);
  assert.equal((await call('GET', '/api/v1/me/dashboard', {
    headers: { Authorization: 'Bearer ' + await credential(STUDENT) },
  })).status, 200);
  assert.equal((await call('DELETE', '/demo/session', { cookie })).status, 204);
  assert.equal((await call('GET', '/api/v1/me/dashboard', { cookie })).status, 401);
});

test('server.js demo integrates checkout, FIFO reservation pickup, overdue fine, settlement and eligibility', { timeout: 10000 }, async (t) => {
  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const student = await signIn(STUDENT);
  const academic = await signIn(ACADEMIC);
  const overdue = await signIn(OVERDUE);
  for (const path of ['/demo.html', '/circulation.html', '/dashboard.html']) {
    assert.equal((await call('GET', path)).status, 200);
  }
  assert.equal((await call('GET', '/api/v1/me/dashboard', { cookie: staff })).status, 403);

  const checkout = (barcode, borrowerId) => call('POST', '/api/v1/loans/checkout', {
    cookie: staff, body: { barcode, borrowerId },
  });
  const checkin = (loanId) => call('PUT', `/api/v1/loans/${loanId}/return`, { cookie: staff });
  const dashboard = async (cookie) => {
    const result = await call('GET', '/api/v1/me/dashboard', { cookie });
    assert.equal(result.status, 200);
    return result.payload;
  };
  const listFines = async () => {
    const result = await call('GET', `/api/v1/fines?memberId=${OVERDUE}`, { cookie: staff });
    assert.equal(result.status, 200);
    return result.payload.fines;
  };

  const initial = await call('GET', '/api/v1/books?query=Clean%20Code&availableOnly=true');
  assert.equal(initial.status, 200);
  assert.equal(initial.payload[0].availableCopies, 2);
  const race = await Promise.all([checkout('CP-1042-01', STUDENT), checkout('CP-1042-01', ACADEMIC)]);
  const winner = race.find((response) => response.status === 201).payload.loan;
  assert.deepEqual(race.map(({ status }) => status).sort(), [201, 409]);
  assert.equal((await call('GET', '/api/v1/books/BK-1042')).payload.availableCopies, 1);
  assert.equal((await call('GET', '/api/v1/books?query=Clean%20Code')).payload[0].availableCopies, 1);
  const normal = await checkin(winner.id);
  assert.equal(normal.status, 200);
  assert.equal(normal.payload.fine, null);
  assert.equal(normal.payload.copyStatus, 'AVAILABLE');
  assert.equal((await call('GET', '/api/v1/books/BK-1042')).payload.availableCopies, 2);

  const reserve = (cookie) => call('POST', '/api/v1/reservations', { cookie, body: { bookId: 'BK-1043' } });
  const first = await reserve(student);
  const second = await reserve(academic);
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(first.payload.queuePosition, 1);
  assert.equal(second.payload.queuePosition, 2);

  const report = await call('GET', '/api/v1/reports/overdue-loans?sort=daysOverdue&order=desc', { cookie: staff });
  assert.equal(report.status, 200);
  assert.equal(report.payload.items[0].loanId, 'DEMO-LOAN-3');
  const accrued = await dashboard(overdue);
  assert.equal(accrued.currentLoans[0].overdue, true);
  assert.ok(accrued.accruedFinePreviewKurus > 5000);
  assert.equal(accrued.totalUnpaidFineKurus, 0);
  assert.deepEqual(await listFines(), []);
  assert.equal((await checkout('CP-1042-02', OVERDUE)).payload.code, 'OVERDUE_LOANS');

  const returnRace = await Promise.all([checkin('DEMO-LOAN-3'), checkin('DEMO-LOAN-3')]);
  assert.deepEqual(returnRace.map(({ status }) => status).sort(), [200, 409]);
  const returned = returnRace.find(({ status }) => status === 200).payload;
  assert.equal(returned.copyStatus, 'RESERVED');
  assert.equal(returned.fine.amountKurus, accrued.accruedFinePreviewKurus);
  assert.equal((await listFines()).length, 1);
  assert.equal((await dashboard(student)).activeReservations[0].status, 'CONFIRMED');
  assert.equal((await dashboard(academic)).activeReservations[0].queuePosition, 1);
  assert.equal((await checkout('CP-1043-01', ACADEMIC)).payload.code, 'COPY_UNAVAILABLE');
  const pickup = await checkout('CP-1043-01', STUDENT);
  assert.equal(pickup.status, 201);
  const memberView = await dashboard(student);
  assert.deepEqual(memberView.activeReservations, []);
  assert.equal(memberView.currentLoans[0].id, pickup.payload.loan.id);
  assert.equal(memberView.currentLoans[0].dueDate, pickup.payload.loan.dueDate);
  assert.equal((await dashboard(overdue)).totalUnpaidFineKurus, returned.fine.amountKurus);
  assert.equal((await checkout('CP-1042-02', OVERDUE)).payload.code, 'UNPAID_FINES');

  const settled = await call('POST', `/api/v1/fines/${returned.fine.id}/settle`, { cookie: staff, body: { status: 'PAID' } });
  assert.equal(settled.status, 200);
  assert.equal(settled.payload.fine.status, 'PAID');
  assert.equal((await dashboard(overdue)).totalUnpaidFineKurus, 0);
  assert.equal((await listFines())[0].status, 'PAID');
  assert.equal((await checkout('CP-1042-02', OVERDUE)).status, 201);
  t.diagnostic(`FIFO 1 then 2, one fine of ${returned.fine.amountKurus} kuruş, settlement cleared dashboard and restored borrowing`);
});

test('server.js restart restores the catalog seed and rejects previous demo credentials and sessions', { timeout: 10000 }, async (t) => {
  const initial = await startServer(t, true);
  const staff = await initial.signIn(LIBRARIAN);
  const previousMemberCookie = await initial.signIn(STUDENT);
  const previousCredential = await initial.credential(STUDENT);
  assert.equal((await initial.call('POST', '/api/v1/loans/checkout', {
    cookie: staff, body: { barcode: 'CP-1042-01', borrowerId: STUDENT },
  })).status, 201);
  assert.equal((await initial.call('GET', '/api/v1/books/BK-1042')).payload.availableCopies, 1);
  await initial.stop();

  const restarted = await startServer(t, true, new URL(initial.base).port);
  assert.equal(restarted.base, initial.base);
  assert.equal((await restarted.call('GET', '/api/v1/books/BK-1042')).payload.availableCopies, 2);
  assert.equal((await restarted.call('GET', '/api/v1/me/dashboard', { cookie: previousMemberCookie })).status, 401);
  assert.equal((await restarted.call('GET', '/api/v1/me/dashboard', {
    headers: { Authorization: `Bearer ${previousCredential}` },
  })).status, 401);
  const freshMemberCookie = await restarted.signIn(STUDENT);
  const dashboard = await restarted.call('GET', '/api/v1/me/dashboard', { cookie: freshMemberCookie });
  assert.equal(dashboard.status, 200);
  assert.deepEqual(dashboard.payload.currentLoans, []);
});
