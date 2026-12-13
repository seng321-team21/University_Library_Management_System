import { formatDueDate, formatKurus, requestJson } from './circulationUi.js';

const $ = (id) => document.getElementById(id);
const bookTitles = new Map();
let dashboardRequest;

function bookLink(bookId) {
  const link = document.createElement('a');
  const encodedId = encodeURIComponent(bookId);
  link.href = `/?bookId=${encodedId}`;
  link.textContent = bookId;
  if (!bookTitles.has(bookId)) {
    bookTitles.set(bookId, requestJson(`/api/v1/books/${encodedId}`).then((book) => book.title).catch(() => null));
  }
  bookTitles.get(bookId).then((title) => {
    if (typeof title === 'string' && title.trim()) link.textContent = title;
  });
  return link;
}

function row(bookId, firstValue, secondValue) {
  const tr = document.createElement('tr');
  tr.insertCell().append(bookLink(bookId));
  tr.insertCell().textContent = firstValue;
  tr.insertCell().textContent = secondValue;
  return tr;
}

async function loadDashboard() {
  dashboardRequest = new AbortController();
  const { signal } = dashboardRequest;
  const status = $('dashboard-status');
  delete status.dataset.state;
  status.textContent = 'Loading your dashboard…';
  try {
    const { currentLoans, activeReservations, totalUnpaidFineKurus, accruedFinePreviewKurus } =
      await requestJson('/api/v1/me/dashboard', { signal });
    if (signal.aborted) return;
    if (!Array.isArray(currentLoans) || !Array.isArray(activeReservations)) {
      throw new Error('The service returned an incomplete dashboard.');
    }

    $('unpaid-fines').textContent = formatKurus(totalUnpaidFineKurus);
    $('fine-preview').textContent = formatKurus(accruedFinePreviewKurus);
    for (const loan of currentLoans) {
      const entry = row(loan.bookId, formatDueDate(loan.dueDate), loan.overdue ? 'Overdue' : 'On time');
      if (loan.overdue) entry.classList.add('overdue-loan');
      $('loan-rows').append(entry);
    }
    for (const reservation of activeReservations) {
      const label = reservation.status === 'CONFIRMED' ? 'Ready for pickup' : 'Waiting';
      $('reservation-rows').append(row(reservation.bookId, label, reservation.queuePosition ?? '—'));
    }

    $('loan-table').hidden = currentLoans.length === 0;
    $('empty-loans').hidden = currentLoans.length > 0;
    $('reservation-table').hidden = activeReservations.length === 0;
    $('empty-reservations').hidden = activeReservations.length > 0;
    $('dashboard').hidden = false;
    status.textContent = '';
  } catch (error) {
    if (signal.aborted) return;
    status.textContent = error.message;
    status.dataset.state = 'error';
  }
}

window.addEventListener('pagehide', () => {
  dashboardRequest?.abort();
  $('dashboard').hidden = true;
  $('loan-rows').replaceChildren();
  $('reservation-rows').replaceChildren();
  $('unpaid-fines').textContent = '';
  $('fine-preview').textContent = '';
});
window.addEventListener('pageshow', ({ persisted }) => {
  if (persisted) loadDashboard();
});

loadDashboard();
