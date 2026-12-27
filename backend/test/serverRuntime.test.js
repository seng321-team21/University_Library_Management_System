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

async function startServer(t, demoMode, port = '0', containerDemo = false) {
  const directory = await mkdtemp(join(tmpdir(), 'unilib-runtime-'));
  const credentials = join(directory, 'credentials');
  const child = spawn(process.execPath, [SERVER], {
    env: {
      ...process.env,
      PORT: port,
      UNILIB_DEMO_AUTH: demoMode ? '1' : '0',
      UNILIB_DEMO_CONTAINER: containerDemo ? '1' : '0',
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

test('server.js container demo is explicit and retains auth, host and origin checks', { timeout: 10000 }, async (t) => {
  await assert.rejects(startServer(t, false, '0', true), /Server exited before readiness/);
  const { base, call, signIn, credentials } = await startServer(t, true, '0', true);
  assert.equal((await stat(credentials)).mode & 0o777, 0o700);
  assert.equal((await call('GET', '/demo.html')).status, 200);
  assert.equal((await call('GET', '/api/v1/me/dashboard')).status, 401);
  assert.equal((await call('POST', '/demo/session', { origin: 'http://example.invalid', body: {} })).status, 403);
  const rejectedHost = await new Promise((resolve, reject) => {
    get(base + '/', { headers: { Host: 'example.invalid' } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  assert.equal(rejectedHost, 400);
  const cookie = await signIn(STUDENT);
  assert.equal((await call('GET', '/api/v1/me/dashboard', { cookie })).status, 200);
  assert.equal((await call('POST', '/api/v1/loans/checkout', { cookie })).status, 403);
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

const catalogBook = {
  isbn: '978-1-59327-584-6',
  title: 'Catalog Integration Handbook',
  author: 'Demo Author',
  category: 'Integration',
  copies: [{ barcode: 'CATALOG-001', shelfLocation: 'Shelf I1' }],
};

test('server.js catalog create, edit and add-copy operations feed public search and checkout', { timeout: 10000 }, async (t) => {
  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const member = await signIn(STUDENT);

  const created = await call('POST', '/api/v1/books', { cookie: staff, body: catalogBook });
  assert.equal(created.status, 201);
  const location = created.headers.get('location');
  assert.equal(location, `/api/v1/books/${created.payload.id}`);
  assert.equal((await call('GET', location)).payload.availableCopies, 1);
  const search = await call('GET', '/api/v1/books?category=Integration&availableOnly=true');
  assert.equal(search.status, 200);
  assert.deepEqual(search.payload.map(({ id }) => id), [created.payload.id]);
  const wrongMethod = await call('PUT', '/api/v1/books');
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET, POST');

  const edit = await call('PATCH', location, { cookie: staff, body: { title: 'Updated Circulation Handbook' } });
  assert.equal(edit.status, 200);
  const shelf = await call('PATCH', '/api/v1/copies/CATALOG-001', { cookie: staff, body: { shelfLocation: 'Shelf I2' } });
  assert.equal(shelf.status, 200);
  const copies = await call('POST', location + '/copies', { cookie: staff, body: { copies: [{ shelfLocation: 'Shelf I3' }] } });
  assert.equal(copies.status, 201);
  assert.equal(copies.payload.availableCopies, 2);
  const detail = (await call('GET', location)).payload;
  assert.equal(detail.title, 'Updated Circulation Handbook');
  assert.equal(detail.copies.find(({ barcode }) => barcode === 'CATALOG-001').shelfLocation, 'Shelf I2');
  assert.equal((await call('GET', '/api/v1/books?query=updated%20circulation')).payload[0].id, detail.id);

  const borrowed = await call('POST', '/api/v1/loans/checkout', {
    cookie: staff, body: { barcode: 'CATALOG-001', borrowerId: STUDENT },
  });
  assert.equal(borrowed.status, 201);
  assert.equal(borrowed.payload.loan.bookId, detail.id);
  assert.equal((await call('GET', location)).payload.availableCopies, 1);
  assert.equal((await call('GET', '/api/v1/me/dashboard', { cookie: member })).payload.currentLoans[0].id, borrowed.payload.loan.id);
});

test('server.js serializes checkout against catalog deletion of the same copy', { timeout: 10000 }, async (t) => {
  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const member = await signIn(STUDENT);
  const [shelfEdit, firstLoan] = await Promise.all([
    call('PATCH', '/api/v1/copies/CP-1042-01', { cookie: staff, body: { shelfLocation: 'Shelf I9' } }),
    call('POST', '/api/v1/loans/checkout', { cookie: staff, body: { barcode: 'CP-1042-01', borrowerId: STUDENT } }),
  ]);
  assert.equal(shelfEdit.status, 200);
  assert.equal(firstLoan.status, 201);
  const sharedCopy = (await call('GET', '/api/v1/books/BK-1042')).payload.copies.find(({ barcode }) => barcode === 'CP-1042-01');
  assert.equal(sharedCopy.status, 'ON_LOAN');
  assert.equal(sharedCopy.shelfLocation, 'Shelf I9');
  assert.equal((await call('PUT', `/api/v1/loans/${firstLoan.payload.loan.id}/return`, { cookie: staff })).status, 200);

  const created = await call('POST', '/api/v1/books', { cookie: staff, body: catalogBook });
  assert.equal(created.status, 201);
  const location = created.headers.get('location');
  const [loan, removal] = await Promise.all([
    call('POST', '/api/v1/loans/checkout', { cookie: staff, body: { barcode: 'CATALOG-001', borrowerId: STUDENT } }),
    call('DELETE', '/api/v1/copies/CATALOG-001', { cookie: staff }),
  ]);
  const catalog = (await call('GET', location)).payload;
  const dashboard = (await call('GET', '/api/v1/me/dashboard', { cookie: member })).payload;
  if (loan.status === 201) {
    assert.equal(removal.status, 409);
    assert.equal(removal.payload.code, 'COPY_IN_CIRCULATION');
    assert.equal(catalog.copies[0].status, 'ON_LOAN');
    assert.equal(dashboard.currentLoans[0].id, loan.payload.loan.id);
  } else {
    assert.equal(removal.status, 204);
    assert.equal(loan.status, 404);
    assert.equal(loan.payload.code, 'COPY_NOT_FOUND');
    assert.equal(catalog.totalCopies, 0);
    assert.deepEqual(dashboard.currentLoans, []);
  }
});

test('server.js catalog mutations protect borrowed copies, reserved copies and books with waiting members', { timeout: 10000 }, async (t) => {
  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const member = await signIn(STUDENT);
  const queue = await call('POST', '/api/v1/reservations', { cookie: member, body: { bookId: 'BK-1043' } });
  assert.equal(queue.status, 201);
  for (const barcode of ['CP-1043-01', 'CP-1043-02']) {
    const removal = await call('DELETE', `/api/v1/copies/${barcode}`, { cookie: staff });
    assert.equal(removal.status, 409);
    assert.equal(removal.payload.code, 'COPY_IN_CIRCULATION');
    const edit = await call('PATCH', `/api/v1/copies/${barcode}`, { cookie: staff, body: { status: 'AVAILABLE' } });
    assert.equal(edit.status, 409);
    assert.equal(edit.payload.code, 'COPY_IN_CIRCULATION');
  }
  const blocked = await call('DELETE', '/api/v1/books/BK-1043', { cookie: staff });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.payload.code, 'BOOK_HAS_COPIES_IN_CIRCULATION');
  assert.equal((await call('GET', '/api/v1/me/dashboard', { cookie: member })).payload.activeReservations[0].id, queue.payload.id);
  const shelfEdit = await call('PATCH', '/api/v1/copies/CP-1043-01', { cookie: staff, body: { shelfLocation: 'Shelf B8' } });
  assert.equal(shelfEdit.status, 200);
  assert.equal(shelfEdit.payload.status, 'ON_LOAN');
});

test('server.js concurrent catalog writes preserve normalized ISBN and barcode uniqueness', { timeout: 10000 }, async (t) => {
  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const add = (body) => call('POST', '/api/v1/books', { cookie: staff, body });
  const isbnRace = await Promise.all([
    add(catalogBook),
    add({
      ...catalogBook, isbn: '9781593275846',
      copies: [{ barcode: 'CATALOG-002', shelfLocation: 'Shelf I1' }],
    }),
  ]);
  assert.deepEqual(isbnRace.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(isbnRace.find(({ status }) => status === 409).payload.code, 'DUPLICATE_ISBN');

  const barcodeRace = await Promise.all(['0-306-40615-2', '978-0134685991'].map((isbn) => add({
    ...catalogBook, isbn, copies: [{ barcode: 'CATALOG-003', shelfLocation: 'Shelf I1' }],
  })));
  assert.deepEqual(barcodeRace.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(barcodeRace.find(({ status }) => status === 409).payload.code, 'DUPLICATE_BARCODE');
  const result = await call('GET', '/api/v1/books?category=Integration');
  assert.equal(result.payload.length, 2);
  assert.ok(result.payload.every(({ totalCopies, availableCopies }) => totalCopies === 1 && availableCopies === 1));
});

test('server.js withdrawal preserves return and fine references and does not reassign identifiers', { timeout: 10000 }, async (t) => {
  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const returned = await call('PUT', '/api/v1/loans/DEMO-LOAN-3/return', { cookie: staff });
  assert.equal(returned.status, 200);
  const { fine, loan } = returned.payload;
  assert.ok(fine.amountKurus > 0);
  assert.equal((await call('DELETE', '/api/v1/copies/CP-1043-01', { cookie: staff })).status, 204);
  assert.equal((await call('GET', '/api/v1/books/BK-1043')).payload.totalCopies, 1);
  const rejectedBarcode = await call('POST', '/api/v1/books/BK-1043/copies', {
    cookie: staff, body: { copies: [{ barcode: 'CP-1043-01', shelfLocation: 'Shelf I1' }] },
  });
  assert.equal(rejectedBarcode.status, 409);
  assert.equal(rejectedBarcode.payload.code, 'DUPLICATE_BARCODE');
  const duplicateReturn = await call('PUT', `/api/v1/loans/${loan.id}/return`, { cookie: staff });
  assert.equal(duplicateReturn.payload.code, 'LOAN_ALREADY_RETURNED');
  const fined = (await call('GET', '/api/v1/fines', { cookie: staff })).payload.fines;
  assert.equal(fined.length, 1);
  assert.equal(fined[0].loanId, loan.id);
  assert.equal((await call('POST', `/api/v1/fines/${fine.id}/settle`, { cookie: staff, body: { status: 'PAID' } })).status, 200);

  const former = await call('POST', '/api/v1/books', { cookie: staff, body: catalogBook });
  assert.equal(former.status, 201);
  const oldLocation = former.headers.get('location');
  assert.equal((await call('DELETE', oldLocation, { cookie: staff })).status, 204);
  const next = await call('POST', '/api/v1/books', {
    cookie: staff, body: { ...catalogBook, isbn: '978-0134685991', copies: [{ shelfLocation: 'Shelf I2' }] },
  });
  assert.equal(next.status, 201);
  assert.notEqual(next.payload.id, former.payload.id);
  assert.equal((await call('GET', oldLocation)).status, 404);
});

test('server.js catalog admin fails closed in default mode and for verified non-librarians', { timeout: 10000 }, async (t) => {
  const plain = await startServer(t, false);
  const writes = [
    ['POST', '/api/v1/books', catalogBook],
    ['POST', '/api/v1/books/BK-1042/copies', { copies: [{ shelfLocation: 'Shelf I1' }] }],
    ['PATCH', '/api/v1/books/BK-1042', { title: 'Blocked edit' }],
    ['DELETE', '/api/v1/books/BK-1042'],
    ['PATCH', '/api/v1/copies/CP-1042-01', { status: 'MAINTENANCE' }],
    ['DELETE', '/api/v1/copies/CP-1042-01'],
  ];
  for (const [method, path, body] of writes) {
    const response = await plain.call(method, path, { body });
    assert.equal(response.status, 401);
    assert.equal(response.payload.code, 'AUTHENTICATION_REQUIRED');
  }
  assert.equal((await plain.call('GET', '/api/v1/books')).status, 200);
  const demo = await startServer(t, true);
  for (const account of [STUDENT, ACADEMIC, ADMIN]) {
    const cookie = await demo.signIn(account);
    const response = await demo.call('POST', '/api/v1/books', { cookie, body: catalogBook });
    assert.equal(response.status, 403);
    assert.equal(response.payload.code, 'FORBIDDEN_ROLE');
  }
  assert.equal((await demo.call('GET', '/api/v1/books?category=Integration')).payload.length, 0);
});

test('server.js US-18 borrowing history follows check-in, fines and settlement, scoped per member', { timeout: 10000 }, async (t) => {
  const plain = await startServer(t, false);
  for (const path of ['/api/v1/me/loans/history', `/api/v1/members/${ACADEMIC}/loans/history`]) {
    assert.equal((await plain.call('GET', path)).status, 401);
  }

  const { call, signIn } = await startServer(t, true);
  const staff = await signIn(LIBRARIAN);
  const admin = await signIn(ADMIN);
  const student = await signIn(STUDENT);
  const academic = await signIn(ACADEMIC);
  const overdue = await signIn(OVERDUE);
  const history = async (cookie, path = '/api/v1/me/loans/history') => {
    const result = await call('GET', path, { cookie });
    assert.equal(result.status, 200);
    return result.payload;
  };

  // Seeded demo history: two on-time returns for the academic account; none for the student.
  const seeded = await history(academic);
  assert.equal(seeded.memberId, ACADEMIC);
  assert.deepEqual(seeded.loans.map(({ id }) => id), ['DEMO-LOAN-H2', 'DEMO-LOAN-H1']);
  assert.ok(seeded.loans.every(({ returnedLate, fine }) => returnedLate === false && fine === null));
  assert.deepEqual((await history(student)).loans, []);
  // Returned loans stay out of the dashboard and the overdue report.
  assert.deepEqual((await call('GET', '/api/v1/me/dashboard', { cookie: academic })).payload.currentLoans, []);

  // A checkout appears in the history only once it is returned.
  const loan = (await call('POST', '/api/v1/loans/checkout', {
    cookie: staff, body: { barcode: 'CP-1042-01', borrowerId: STUDENT },
  })).payload.loan;
  assert.deepEqual((await history(student)).loans, []);
  assert.equal((await call('PUT', `/api/v1/loans/${loan.id}/return`, { cookie: staff })).status, 200);
  const afterReturn = await history(student);
  assert.equal(afterReturn.loans[0].id, loan.id);
  assert.equal(afterReturn.loans[0].returnedLate, false);

  // A late return carries its fine, and settlement is reflected in the history.
  const late = await call('PUT', '/api/v1/loans/DEMO-LOAN-3/return', { cookie: staff });
  assert.equal(late.status, 200);
  let overdueHistory = await history(overdue);
  assert.equal(overdueHistory.loans[0].id, 'DEMO-LOAN-3');
  assert.equal(overdueHistory.loans[0].returnedLate, true);
  assert.deepEqual(overdueHistory.loans[0].fine, { id: late.payload.fine.id, status: 'UNPAID', amountKurus: late.payload.fine.amountKurus });
  await call('POST', `/api/v1/fines/${late.payload.fine.id}/settle`, { cookie: staff, body: { status: 'PAID' } });
  overdueHistory = await history(overdue);
  assert.equal(overdueHistory.loans[0].fine.status, 'PAID');

  // Librarian lookup; members and admins cannot read another member's history (NFR-08).
  const lookup = await history(staff, `/api/v1/members/${OVERDUE}/loans/history`);
  assert.deepEqual(lookup, overdueHistory);
  assert.equal((await call('GET', `/api/v1/members/${OVERDUE}/loans/history`, { cookie: student })).status, 403);
  assert.equal((await call('GET', `/api/v1/members/${OVERDUE}/loans/history`, { cookie: admin })).status, 403);
  assert.equal((await call('GET', '/api/v1/members/DEMO-NOBODY/loans/history', { cookie: staff })).payload.code, 'MEMBER_NOT_FOUND');
  // Staff accounts are not borrowers and have no history route of their own.
  assert.equal((await call('GET', `/api/v1/members/${LIBRARIAN}/loans/history`, { cookie: staff })).status, 404);
  assert.equal((await call('GET', '/api/v1/me/loans/history', { cookie: staff })).status, 403);
});
