import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';

import { CopyStatus } from '../src/catalog/bookRepository.js';
import { createCatalogSearchHandler } from '../src/http/catalogSearchHttp.js';

async function startSearchApi(t, handler) {
  const server = createServer(async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (handler && await handler(req, res, pathname, searchParams)) return;
    res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, options) => fetch(base + path, options);
}

test('US-05 HTTP: GET /api/v1/books searches and filters catalog', async (t) => {
  const repository = {
    listBooks: () => [
      { id: 'BK-1', isbn: '978-0132350884', title: 'Clean Code', author: 'Robert C. Martin', category: 'SE' },
      { id: 'BK-2', isbn: '978-0201633610', title: 'Design Patterns', author: 'Erich Gamma', category: 'SE' },
    ],
    listCopies: () => [
      { barcode: 'CP-1', bookId: 'BK-1', status: CopyStatus.AVAILABLE },
      { barcode: 'CP-2', bookId: 'BK-2', status: CopyStatus.ON_LOAN },
    ],
  };
  const request = await startSearchApi(t, createCatalogSearchHandler({ repository }));

  const res = await request('/api/v1/books?query=clean&availableOnly=true');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.length, 1);
  assert.equal(body[0].id, 'BK-1');

  const badAvail = await request('/api/v1/books?availableOnly=maybe');
  assert.equal(badAvail.status, 400);
  assert.equal((await badAvail.json()).code, 'INVALID_SEARCH_QUERY');

  const wrongMethod = await request('/api/v1/books', { method: 'POST' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET');
});
