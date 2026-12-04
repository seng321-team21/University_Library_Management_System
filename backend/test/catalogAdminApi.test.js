import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { BookRepository } from '../src/catalog/bookRepository.js';

/** Test authenticator: "Bearer <role>:<id>". Stands in for the US-01 JWT check. */
const authenticate = (req) => {
  const m = /^Bearer ([A-Z_]+):(\S+)$/.exec(req.headers.authorization ?? '');
  return m ? { role: m[1], id: m[2] } : null;
};

let server;
let baseUrl;
let audit;

async function start(options) {
  const srv = createApp(options);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  return srv;
}

before(async () => {
  audit = [];
  server = await start({
    repository: BookRepository.fromSeedFile(),
    catalogAdmin: { authenticate, audit: { record: (e) => audit.push(e) } },
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => { audit.length = 0; });

const LIBRARIAN = { authorization: 'Bearer LIBRARIAN:LIB-7' };

function call(method, path, { body, headers = LIBRARIAN, raw } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined || raw !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = raw ?? JSON.stringify(body);
  }
  return fetch(`${baseUrl}${path}`, init);
}

async function expectProblem(res, status, code) {
  assert.equal(res.status, status);
  assert.match(res.headers.get('content-type'), /application\/problem\+json/);
  const body = await res.json();
  assert.equal(body.code, code);
  assert.equal(body.status, status);
  return body;
}

const book = {
  isbn: '978-1-59327-584-6',
  title: 'The Linux Command Line',
  author: 'William Shotts',
  category: 'Computer Science',
  copies: [{ shelfLocation: 'Floor 3 - Shelf C4' }],
};

test('POST /books creates a book with copies; GET shows it in the catalog (US-03)', async () => {
  const res = await call('POST', '/api/v1/books', { body: book });
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(res.headers.get('location'), `/api/v1/books/${created.id}`);
  assert.equal(created.totalCopies, 1);
  assert.equal(created.availabilityStatus, 'AVAILABLE');
  assert.equal(audit[0].actorId, 'LIB-7');

  const fetched = await (await fetch(`${baseUrl}/api/v1/books/${created.id}`)).json();
  assert.equal(fetched.title, 'The Linux Command Line');
  assert.equal(fetched.copies[0].shelfLocation, 'Floor 3 - Shelf C4');
});

test('POST /books/{id}/copies adds copies to an existing book', async () => {
  const res = await call('POST', '/api/v1/books/BK-1042/copies', { body: { copies: [{ barcode: 'CC-EXTRA-1', shelfLocation: 'Floor 2 - Shelf B4' }] } });
  assert.equal(res.status, 201);
  const detail = await res.json();
  assert.ok(detail.copies.some((c) => c.barcode === 'CC-EXTRA-1'));
});

test('PATCH /books/{id} edits book details (US-04)', async () => {
  const res = await call('PATCH', '/api/v1/books/BK-3005', { body: { category: 'Algorithms' } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).category, 'Algorithms');
});

test('PATCH /copies/{barcode} edits a copy (US-04)', async () => {
  const res = await call('PATCH', '/api/v1/copies/CP-3005-01', { body: { status: 'AVAILABLE' } });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { barcode: 'CP-3005-01', bookId: 'BK-3005', shelfLocation: 'Floor 3 - Shelf C1', status: 'AVAILABLE' });
});

test('DELETE /copies/{barcode} and /books/{id} remove records with 204 (US-04)', async () => {
  const created = await (await call('POST', '/api/v1/books', { body: { ...book, isbn: '0-306-40615-2', copies: [{ shelfLocation: 'A' }, { shelfLocation: 'A' }] } })).json();
  const [first] = created.copies;

  const delCopy = await call('DELETE', `/api/v1/copies/${first.barcode}`);
  assert.equal(delCopy.status, 204);
  assert.equal((await (await fetch(`${baseUrl}/api/v1/books/${created.id}`)).json()).totalCopies, 1);

  const delBook = await call('DELETE', `/api/v1/books/${created.id}`);
  assert.equal(delBook.status, 204);
  await expectProblem(await fetch(`${baseUrl}/api/v1/books/${created.id}`), 404, 'BOOK_NOT_FOUND');
});

test('removing a book or copy in circulation returns 409', async () => {
  await expectProblem(await call('DELETE', '/api/v1/books/BK-1043'), 409, 'BOOK_HAS_COPIES_IN_CIRCULATION');
  await expectProblem(await call('DELETE', '/api/v1/copies/CP-1043-01'), 409, 'COPY_IN_CIRCULATION');
});

test('validation and conflict errors are RFC 7807 problems', async () => {
  await expectProblem(await call('POST', '/api/v1/books', { body: { ...book, isbn: '978-0132350884' } }), 409, 'DUPLICATE_ISBN');
  await expectProblem(await call('POST', '/api/v1/books', { body: { ...book, isbn: 'nope' } }), 400, 'INVALID_BOOK_INPUT');
  await expectProblem(await call('POST', '/api/v1/books', { raw: '{not json' }), 400, 'INVALID_BOOK_INPUT');
  await expectProblem(await call('POST', '/api/v1/books', { raw: JSON.stringify({ x: 'y'.repeat(70 * 1024) }) }), 400, 'INVALID_BOOK_INPUT');
  await expectProblem(await call('PATCH', '/api/v1/copies/CP-0000-00', { body: { status: 'LOST' } }), 404, 'COPY_NOT_FOUND');
  await expectProblem(await call('PATCH', '/api/v1/books/BK-9999', { body: { title: 'x' } }), 404, 'BOOK_NOT_FOUND');

  const noType = await fetch(`${baseUrl}/api/v1/books`, { method: 'POST', headers: LIBRARIAN, body: JSON.stringify(book) });
  await expectProblem(noType, 400, 'INVALID_BOOK_INPUT');
});

test('only an authenticated librarian can manage the catalog', async () => {
  const anon = await call('POST', '/api/v1/books', { body: book, headers: {} });
  await expectProblem(anon, 401, 'AUTHENTICATION_REQUIRED');
  assert.equal(anon.headers.get('www-authenticate'), 'Bearer');

  for (const role of ['STUDENT', 'ACADEMIC_STAFF', 'ADMIN']) {
    const res = await call('DELETE', '/api/v1/books/BK-2001', { headers: { authorization: `Bearer ${role}:U-1` } });
    await expectProblem(res, 403, 'FORBIDDEN_ROLE');
  }
  assert.ok((await fetch(`${baseUrl}/api/v1/books/BK-2001`)).ok, 'book must still exist');
});

test('GET /books/{id} stays public and lists the management methods in Allow', async () => {
  assert.equal((await fetch(`${baseUrl}/api/v1/books/BK-1042`)).status, 200);
  const res = await fetch(`${baseUrl}/api/v1/books/BK-1042`, { method: 'PUT' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, PATCH, DELETE');
});

test('without an authenticator the management routes stay inactive', async () => {
  const plain = await start({ repository: BookRepository.fromSeedFile() });
  try {
    const url = `http://127.0.0.1:${plain.address().port}`;
    const post = await fetch(`${url}/api/v1/books`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(book) });
    await expectProblem(post, 404, 'ROUTE_NOT_FOUND');
    const del = await fetch(`${url}/api/v1/books/BK-2001`, { method: 'DELETE' });
    assert.equal(del.status, 405);
    assert.equal(del.headers.get('allow'), 'GET');
  } finally {
    await new Promise((resolve) => plain.close(resolve));
  }
});
