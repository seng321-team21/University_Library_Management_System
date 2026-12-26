import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

function browser(t, search = '') {
  function element() {
    const listeners = new Map();
    return {
      listeners, dataset: {}, hidden: true, textContent: '', value: '',
      addEventListener(name, callback) { listeners.set(name, callback); },
      setAttribute() {}, removeAttribute() {}, replaceChildren() {},
    };
  }
  const elements = new Map();
  const byId = (id) => {
    // These module tests do not mount the language selector.
    if (id === 'language') return null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const page = element();
  const historyCalls = [];
  const globals = {
    document: { getElementById: byId },
    location: { search },
    history: { replaceState: (...args) => historyCalls.push(args) },
    window: page,
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  return { byId, page, historyCalls };
}

const response = (data) => ({ ok: true, json: async () => data });

test('book navigation rejects URL traversal and accepts a valid submitted ID', async (t) => {
  const { byId, historyCalls } = browser(t, '?bookId=%2e%2e');
  const fetch = t.mock.method(globalThis, 'fetch', async () => response({
    id: 'BK-1042', title: 'Clean Code', author: 'Robert C. Martin',
    availabilityStatus: 'AVAILABLE', availableCopies: 1, totalCopies: 1, copies: [],
  }));
  await import('../public/book.js');
  assert.match(byId('message').textContent, /Book ID/);
  assert.equal(fetch.mock.callCount(), 0);

  byId('bookId').value = 'BK-1042';
  let prevented = false;
  byId('lookup').listeners.get('submit')({ preventDefault() { prevented = true; } });
  await setImmediate();
  assert.ok(prevented);
  assert.equal(historyCalls[0][2], '?bookId=BK-1042');
  assert.equal(fetch.mock.calls[0].arguments[0], '/api/v1/books/BK-1042');
  assert.equal(byId('title').textContent, 'Clean Code');
  assert.equal(byId('book').hidden, false);
  assert.equal(byId('message').hidden, true);
});

test('dashboard reloads restored pages but not ordinary pageshow and clears private data on pagehide', async (t) => {
  const { byId, page } = browser(t);
  const fetch = t.mock.method(globalThis, 'fetch', async (path) => response(
    path.endsWith('/history') ? { loans: [], totalReturned: 0 } : {
      currentLoans: [], activeReservations: [], totalUnpaidFineKurus: 1200, accruedFinePreviewKurus: 0,
    },
  ));
  await import('../public/dashboard.js');
  await setImmediate();
  const firstCalls = fetch.mock.callCount();
  assert.ok(firstCalls >= 1);
  assert.equal(byId('dashboard').hidden, false);
  assert.equal(byId('unpaid-fines').textContent, 'TRY 12.00');

  page.listeners.get('pageshow')({ persisted: false });
  await setImmediate();
  assert.equal(fetch.mock.callCount(), firstCalls);

  page.listeners.get('pagehide')();
  assert.equal(byId('dashboard').hidden, true);
  assert.equal(byId('unpaid-fines').textContent, '');
  page.listeners.get('pageshow')({ persisted: true });
  await setImmediate();
  assert.equal(fetch.mock.callCount(), 2 * firstCalls);
  assert.equal(byId('dashboard').hidden, false);
  assert.equal(byId('unpaid-fines').textContent, 'TRY 12.00');
});
