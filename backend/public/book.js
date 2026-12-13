// US-06: show a book's availability badge, copy counts and shelf location.

import { requestJson } from './circulationUi.js';

const BADGE_LABELS = {
  AVAILABLE: 'Available on shelf',
  ON_LOAN: 'On loan / on hold',
  UNAVAILABLE: 'Not available',
};

const COPY_STATUS_LABELS = {
  AVAILABLE: 'Available',
  ON_LOAN: 'On loan',
  RESERVED: 'Held for reservation',
  MAINTENANCE: 'In maintenance',
  LOST: 'Lost',
};

const $ = (id) => document.getElementById(id);

function showMessage(text) {
  $('book').hidden = true;
  $('message').textContent = text;
  $('message').hidden = false;
}

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function render(book) {
  $('message').hidden = true;
  $('title').textContent = book.title;
  $('meta').textContent = [book.author, book.publisher, book.publicationYear, `ISBN ${book.isbn}`]
    .filter(Boolean).join(' · ');

  const badge = $('badge');
  badge.className = `badge ${book.availabilityStatus}`;
  badge.textContent = BADGE_LABELS[book.availabilityStatus] ?? book.availabilityStatus;

  $('available').textContent = book.availableCopies;
  $('total').textContent = book.totalCopies;
  $('shelf').textContent = book.shelfLocation ?? '—';

  const rows = book.copies.map((copy) => {
    const tr = document.createElement('tr');
    tr.append(cell(copy.barcode), cell(copy.shelfLocation), cell(COPY_STATUS_LABELS[copy.status] ?? copy.status));
    return tr;
  });
  $('copies').replaceChildren(...rows);
  $('reserve').dataset.bookId = book.id;
  $('reserve').hidden = book.availableCopies !== 0 || book.availabilityStatus === 'UNAVAILABLE';
  $('reserve-status').textContent = '';
  $('book').hidden = false;
}

async function load(bookId) {
  try {
    const res = await fetch(`/api/v1/books/${encodeURIComponent(bookId)}`);
    const body = await res.json();
    if (!res.ok) return showMessage(body.detail ?? 'Book could not be loaded.');
    render(body);
  } catch {
    showMessage('The library service is not reachable right now.');
  }
}

$('lookup').addEventListener('submit', (event) => {
  event.preventDefault();
  const bookId = $('bookId').value.trim();
  history.replaceState(null, '', `?bookId=${encodeURIComponent(bookId)}`);
  load(bookId);
});

$('search').addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = $('search-status');
  const results = $('search-results');
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  results.replaceChildren();
  status.textContent = 'Searching…';
  try {
    const params = new URLSearchParams({ query: $('query').value.trim() });
    if ($('availableOnly').checked) params.set('availableOnly', 'true');
    const books = await requestJson(`/api/v1/books?${params}`);
    for (const book of books) {
      const link = document.createElement('a');
      link.href = `/?bookId=${encodeURIComponent(book.id)}`;
      link.textContent = book.title;
      const row = document.createElement('li');
      row.append(link, ` — ${book.availableCopies} of ${book.totalCopies} copies available`);
      results.append(row);
    }
    status.textContent = books.length ? '' : 'No books match your search.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

$('reserve').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const status = $('reserve-status');
  const { bookId } = button.dataset;
  button.disabled = true;
  status.textContent = 'Placing reservation…';
  try {
    const reservation = await requestJson('/api/v1/reservations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookId }),
    });
    if (button.dataset.bookId === bookId) status.textContent = `Reservation placed. Queue position ${reservation.queuePosition}.`;
  } catch (error) {
    if (button.dataset.bookId === bookId) status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

const initial = new URLSearchParams(location.search).get('bookId');
if (initial) {
  $('bookId').value = initial;
  load(initial);
}
