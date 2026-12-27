import { bindText, clearText, initLocalization, translate as t } from './i18n.js';
import { errorText, formatDueDate, formatKurus, requestJson, UiError } from './circulationUi.js';
import { assertHistory, renderHistoryRows } from './historyUi.js';

initLocalization();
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
  bindText(tr.insertCell(), firstValue);
  bindText(tr.insertCell(), secondValue);
  return tr;
}

function clearDashboard() {
  $('dashboard').hidden = true;
  $('loan-rows').replaceChildren();
  $('reservation-rows').replaceChildren();
  $('history-rows').replaceChildren();
  clearText($('history-count'));
  $('history-count').hidden = true;
  clearText($('unpaid-fines'));
  clearText($('fine-preview'));
}

async function loadDashboard() {
  dashboardRequest?.abort();
  clearDashboard();
  dashboardRequest = new AbortController();
  const { signal } = dashboardRequest;
  const status = $('dashboard-status');
  delete status.dataset.state;
  bindText(status, () => t('dashboard.loading'));
  try {
    const [{ currentLoans, activeReservations, totalUnpaidFineKurus, accruedFinePreviewKurus }, history] =
      await Promise.all([
        requestJson('/api/v1/me/dashboard', { signal }),
        requestJson('/api/v1/me/loans/history', { signal }).then(assertHistory),
      ]);
    if (signal.aborted) return;
    if (!Array.isArray(currentLoans) || !Array.isArray(activeReservations)) {
      throw new UiError('error.dashboardResponse');
    }

    bindText($('unpaid-fines'), () => formatKurus(totalUnpaidFineKurus));
    bindText($('fine-preview'), () => formatKurus(accruedFinePreviewKurus));
    for (const loan of currentLoans) {
      const entry = row(loan.bookId, () => formatDueDate(loan.dueDate), () => t(loan.overdue ? 'dashboard.overdue' : 'dashboard.onTime'));
      if (loan.overdue) entry.classList.add('overdue-loan');
      $('loan-rows').append(entry);
    }
    for (const reservation of activeReservations) {
      $('reservation-rows').append(row(reservation.bookId,
        () => t(reservation.status === 'CONFIRMED' ? 'dashboard.ready' : 'dashboard.waiting'),
        () => reservation.queuePosition ?? '—'));
    }

    renderHistoryRows($('history-rows'), history.loans);
    $('history-table').hidden = history.loans.length === 0;
    $('empty-history').hidden = history.loans.length > 0;
    if (history.totalReturned > history.loans.length) {
      bindText($('history-count'), () => t('dashboard.historyCount', { shown: history.loans.length, total: history.totalReturned }));
      $('history-count').hidden = false;
    }

    $('loan-table').hidden = currentLoans.length === 0;
    $('empty-loans').hidden = currentLoans.length > 0;
    $('reservation-table').hidden = activeReservations.length === 0;
    $('empty-reservations').hidden = activeReservations.length > 0;
    $('dashboard').hidden = false;
    clearText(status);
  } catch (error) {
    if (signal.aborted) return;
    clearDashboard();
    bindText(status, () => errorText(error));
    status.dataset.state = 'error';
  }
}

window.addEventListener('pagehide', () => {
  dashboardRequest?.abort();
  clearDashboard();
});
window.addEventListener('pageshow', ({ persisted }) => {
  if (persisted) void loadDashboard();
});

void loadDashboard();
