import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { bindText, clearText, getLanguage, initLocalization, LANGUAGE_STORAGE_KEY, messages, preferredLanguage, translate } from '../public/i18n.js';
import { formatDueDate, formatKurus, problemError, requestJson, statusLabel } from '../public/circulationUi.js';
import { createApp } from '../src/app.js';
import { BookRepository } from '../src/catalog/bookRepository.js';

const placeholders = (value) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test('EN-03: English and Turkish catalogs have matching non-empty keys and interpolation tokens', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.tr).sort());
  for (const key of Object.keys(messages.en)) {
    assert.ok(messages.en[key].trim(), key);
    assert.ok(messages.tr[key].trim(), key);
    assert.deepEqual(placeholders(messages.en[key]), placeholders(messages.tr[key]), key);
  }
  assert.equal(translate('catalog.resultCopies', { available: 2, total: 4 }, 'en'), ' — 2 of 4 copies available');
  assert.equal(translate('catalog.resultCopies', { available: 2, total: 4 }, 'tr'), ' — 4 kopyanın 2 tanesi müsait');
  assert.equal(translate('nav.catalog', {}, 'unsupported'), 'Catalog');
});

test('EN-03: missing, invalid and inaccessible storage falls back to English', () => {
  assert.equal(preferredLanguage({ getItem: (key) => {
    assert.equal(key, LANGUAGE_STORAGE_KEY);
    return 'tr';
  } }), 'tr');
  assert.equal(preferredLanguage({ getItem: () => null }), 'en');
  assert.equal(preferredLanguage({ getItem: () => 'fr' }), 'en');
  assert.equal(preferredLanguage({ getItem() { throw new Error('disabled'); } }), 'en');
});

test('EN-03: static localization keys in all four pages exist in both dictionaries', async () => {
  for (const name of ['index', 'circulation', 'dashboard', 'demo']) {
    const html = await readFile(new URL(`../public/${name}.html`, import.meta.url), 'utf8');
    assert.match(html, /<select id="language">/);
    assert.match(html, /<option value="en" lang="en">English<\/option>/);
    assert.match(html, /<option value="tr" lang="tr">Türkçe<\/option>/);
    for (const [, key] of html.matchAll(/data-i18n(?:-placeholder|-aria-label)?="([^"]+)"/g)) {
      assert.ok(Object.hasOwn(messages.en, key), `${name}: ${key}`);
      assert.ok(Object.hasOwn(messages.tr, key), `${name}: ${key}`);
    }
  }
});

test('EN-03: due dates preserve Istanbul time and currency uses exact integer kuruş', () => {
  const value = '2026-12-27T20:59:59.000Z';
  assert.equal(formatDueDate(value, 'en-GB'), '27 Dec 2026, 23:59');
  assert.match(formatDueDate(value, 'tr-TR'), /^27 Ara 2026,? 23:59$/);
  assert.equal(formatKurus(123456, 'en'), 'TRY 1,234.56');
  assert.equal(formatKurus(123456, 'tr'), '1.234,56 TL');
  assert.equal(formatKurus(1, 'tr'), '0,01 TL');
  assert.equal(formatKurus(0, 'en'), 'TRY 0.00');
  assert.equal(formatKurus(Number.MAX_SAFE_INTEGER, 'tr'), '90.071.992.547.409,91 TL');
  assert.throws(() => formatKurus(-1));
  assert.throws(() => formatDueDate('invalid'));
});

test('EN-03: error resolution preserves eligibility reasons, ignores unrecognized server details', () => {
  const error = problemError(403, { code: 'MEMBER_INELIGIBLE', reasons: ['UNPAID_FINES', 'OVERDUE_LOANS', 'UNPAID_FINES', 'UNEXPECTED'] });
  assert.deepEqual(error.keys, ['error.UNPAID_FINES', 'error.OVERDUE_LOANS']);
  const translated = error.keys.map((key) => translate(key, {}, 'tr')).join(' ');
  assert.match(translated, /ödenmemiş cezaları/);
  assert.match(translated, /gecikmiş kitapları/);
  assert.deepEqual(problemError(401, { code: 'AUTHENTICATION_REQUIRED' }).keys, ['error.AUTHENTICATION_REQUIRED']);
  assert.deepEqual(problemError(409, { code: 'DUPLICATE_RESERVATION' }).keys, ['error.DUPLICATE_RESERVATION']);
  assert.deepEqual(problemError(500, { code: 'UNKNOWN', detail: 'untranslated internal detail' }).keys, ['error.generic']);
  assert.equal(statusLabel('copy', 'RESERVED'), 'Held for reservation');
  assert.equal(statusLabel('copy', 'UNKNOWN'), 'Unknown status');
});

test('EN-03: translation modules are served by the real HTTP app with JavaScript MIME types', async (t) => {
  const server = createApp({ repository: BookRepository.fromSeedFile() });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const path of ['/i18n.js', '/locales/en.js', '/locales/tr.js']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^text\/javascript/);
    assert.ok((await response.text()).length > 100);
  }
});

test('EN-03: switching language re-renders bound results without changing input or replaying actions', () => {
  function element(attrs = {}, textContent = '') {
    return {
      attrs: new Map(Object.entries(attrs)),
      textContent,
      dataset: { i18n: attrs['data-i18n'] },
      getAttribute(name) { return this.attrs.get(name); },
      setAttribute(name, value) { this.attrs.set(name, value); },
      removeAttribute(name) { this.attrs.delete(name); },
    };
  }
  const staticLabel = element({ 'data-i18n': 'nav.catalog' });
  const preservedInput = Object.assign(element({ 'data-i18n-placeholder': 'catalog.searchPlaceholder' }), { value: 'Çalıkuşu' });
  const navigation = element({ 'data-i18n-aria-label': 'nav.label' });
  const result = element();
  const cleared = element();
  const control = { hidden: true };
  const callbacks = new Map();
  const selector = {
    value: 'en', closest: () => control,
    addEventListener: (name, handler) => callbacks.set(name, handler),
  };
  const storage = new Map();
  const elements = [staticLabel, preservedInput, navigation, result, cleared];
  const document = {
    documentElement: { lang: 'en' },
    getElementById: () => selector,
    querySelectorAll: (query) => elements.filter((node) => node.attrs.has(query.slice(1, -1))),
  };
  const window = { addEventListener: (name, handler) => callbacks.set(name, handler) };

  const previous = new Map(['document', 'window', 'localStorage'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  try {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
    Object.defineProperty(globalThis, 'window', { configurable: true, value: window });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    } });
    initLocalization();
    bindText(result, () => translate('catalog.resultCopies', { available: 2, total: 4 }));
    bindText(cleared, () => translate('dashboard.loading'));
    clearText(cleared);
    assert.equal(control.hidden, false);
    assert.equal(result.textContent, ' — 2 of 4 copies available');
    selector.value = 'tr';
    callbacks.get('change')();
    assert.equal(getLanguage(), 'tr');
    assert.equal(document.documentElement.lang, 'tr');
    assert.equal(storage.get(LANGUAGE_STORAGE_KEY), 'tr');
    assert.equal(staticLabel.textContent, 'Katalog');
    assert.equal(preservedInput.getAttribute('placeholder'), 'Kitap adı, yazar, ISBN veya kategori');
    assert.equal(preservedInput.value, 'Çalıkuşu');
    assert.equal(navigation.getAttribute('aria-label'), 'Kütüphane');
    assert.equal(result.textContent, ' — 4 kopyanın 2 tanesi müsait');
    assert.equal(cleared.textContent, '');
    // A restored page must read the latest preference without replaying actions.
    storage.set(LANGUAGE_STORAGE_KEY, 'en');
    callbacks.get('pageshow')({ persisted: true });
    assert.equal(selector.value, 'en');
    assert.equal(result.textContent, ' — 2 of 4 copies available');
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});

test('JSON helper rejects unsafe destinations before fetch and preserves valid local requests', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ ok: true }) }));
  for (const path of ['https://example.invalid/books', '//example.invalid', '/api/v1/books/../loans',
    '/api/v1/books/%2e%2e', '/api/v1/books/a%2Fb', '/api/v1/books/x#fragment', '/api/v1/books/x\\y']) {
    await assert.rejects(requestJson(path), { name: 'UiError' });
  }
  assert.equal(fetch.mock.callCount(), 0);
  assert.deepEqual(await requestJson('/api/v1/books?query=Clean+Code'), { ok: true });
  assert.deepEqual(await requestJson('/api/v1/members/DEMO-STUDENT/loans/history'), { ok: true });
  assert.deepEqual(await requestJson('/demo/session', { method: 'POST' }), { ok: true });
  assert.equal(fetch.mock.callCount(), 3);
  assert.deepEqual(fetch.mock.calls[2].arguments[1], { method: 'POST', mode: 'same-origin', redirect: 'error' });
});
