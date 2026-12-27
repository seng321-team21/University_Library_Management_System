// US-06: show a book's availability badge, copy counts and shelf location.

import { bindText, clearText, initLocalization, translate as t } from './i18n.js';
import { errorText, requestJson, statusLabel, UiError } from './circulationUi.js';

initLocalization();
const $ = (id) => document.getElementById(id);

function showMessage(render) {
  $('book').hidden = true;
  bindText($('message'), render);
  $('message').hidden = false;
}

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function render(book) {
  $('message').hidden = true;
  clearText($('message'));
  $('title').textContent = book.title;
  $('meta').textContent = [book.author, book.publisher, book.publicationYear, `ISBN ${book.isbn}`]
    .filter(Boolean).join(' · ');

  const badge = $('badge');
  badge.className = `badge ${book.availabilityStatus}`;
  bindText(badge, () => statusLabel('availability', book.availabilityStatus));

  $('available').textContent = book.availableCopies;
  $('total').textContent = book.totalCopies;
  $('shelf').textContent = book.shelfLocation ?? '—';

  const rows = book.copies.map((copy) => {
    const tr = document.createElement('tr');
    const status = document.createElement('td');
    bindText(status, () => statusLabel('copy', copy.status));
    tr.append(cell(copy.barcode), cell(copy.shelfLocation), status);
    return tr;
  });
  $('copies').replaceChildren(...rows);
  $('reserve').dataset.bookId = book.id;
  $('reserve').hidden = book.availableCopies !== 0 || book.availabilityStatus === 'UNAVAILABLE';
  clearText($('reserve-status'));
  $('book').hidden = false;
}

let activeLookup;
async function load(bookId) {
  activeLookup?.abort();
  activeLookup = new AbortController();
  const { signal } = activeLookup;
  try {
    // URL query values bypass the input's HTML pattern; validate before fetching.
    if (!/^[A-Za-z0-9-]{1,32}$/.test(bookId)) throw new UiError('error.INVALID_BOOK_ID');
    const book = await requestJson(`/api/v1/books/${encodeURIComponent(bookId)}`, { signal });
    if (!signal.aborted) render(book);
  } catch (error) {
    if (!signal.aborted) showMessage(() => errorText(error));
  }
}

$('lookup').addEventListener('submit', (event) => {
  event.preventDefault();
  const bookId = $('bookId').value.trim();
  history.replaceState(null, '', `?bookId=${encodeURIComponent(bookId)}`);
  void load(bookId);
});

$('search').addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = $('search-status');
  const results = $('search-results');
  const button = event.currentTarget.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  results.replaceChildren();
  bindText(status, () => t('catalog.searching'));
  try {
    const params = new URLSearchParams({ query: $('query').value.trim() });
    if ($('availableOnly').checked) params.set('availableOnly', 'true');
    const books = await requestJson(`/api/v1/books?${params}`);
    for (const book of books) {
      const link = document.createElement('a');
      link.href = `/?bookId=${encodeURIComponent(book.id)}`;
      link.textContent = book.title;
      const row = document.createElement('li');
      const count = document.createElement('span');
      bindText(count, () => t('catalog.resultCopies', { available: book.availableCopies, total: book.totalCopies }));
      row.append(link, count);
      results.append(row);
    }
    if (books.length) clearText(status);
    else bindText(status, () => t('catalog.noResults'));
  } catch (error) {
    bindText(status, () => errorText(error));
  } finally {
    button.disabled = false;
  }
});

$('reserve').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const status = $('reserve-status');
  const { bookId } = button.dataset;
  button.disabled = true;
  bindText(status, () => t('catalog.reserving'));
  try {
    const reservation = await requestJson('/api/v1/reservations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookId }),
    });
    if (button.dataset.bookId === bookId) {
      bindText(status, () => t('catalog.reservationSuccess', { position: reservation.queuePosition }));
    }
  } catch (error) {
    if (button.dataset.bookId === bookId) bindText(status, () => errorText(error));
  } finally {
    button.disabled = false;
  }
});

const initial = new URLSearchParams(location.search).get('bookId');
if (initial) {
  $('bookId').value = initial;
  void load(initial);
}
