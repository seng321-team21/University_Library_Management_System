// US-18: shared rendering of borrowing-history rows for the member dashboard
// and the librarian lookup on the circulation desk.
import { bindText, translate as t } from './i18n.js';
import { formatDueDate, formatKurus, requestJson, statusLabel, UiError } from './circulationUi.js';

const bookTitles = new Map();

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

function fineText(fine) {
  if (fine === null) return t('dashboard.noFineShort');
  return t('dashboard.fineWithStatus', { amount: formatKurus(fine.amountKurus), status: statusLabel('fine', fine.status) });
}

export function assertHistory(history) {
  if (!history || !Array.isArray(history.loans) || !Number.isSafeInteger(history.totalReturned)) {
    throw new UiError('error.historyResponse');
  }
  return history;
}

/** Replaces the rows of `tbody` with one row per returned loan. */
export function renderHistoryRows(tbody, loans) {
  tbody.replaceChildren(...loans.map((loan) => {
    const tr = document.createElement('tr');
    tr.dataset.loanId = loan.id;
    if (loan.returnedLate) tr.classList.add('overdue-loan');
    tr.insertCell().append(bookLink(loan.bookId));
    bindText(tr.insertCell(), () => formatDueDate(loan.checkoutDate));
    bindText(tr.insertCell(), () => formatDueDate(loan.returnedAt));
    bindText(tr.insertCell(), () => t(loan.returnedLate ? 'dashboard.returnedLate' : 'dashboard.returnedOnTime'));
    bindText(tr.insertCell(), () => fineText(loan.fine));
    return tr;
  }));
}
