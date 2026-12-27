import { CopyStatus } from './bookRepository.js';

export class CatalogSearchError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CatalogSearchError';
    this.code = code;
  }
}

function normalizeText(value) {
  return String(value ?? '').trim().normalize('NFC').toLowerCase();
}

function normalizeTurkish(value) {
  return String(value ?? '').trim().normalize('NFC').toLocaleLowerCase('tr-TR');
}

// Match in both modes because the catalog contains both English and Turkish titles.
// Keep existing English case-insensitive matches while handling dotted/dotless I.
function matchesText(value, query, exact = false) {
  const compare = (candidate, term) => exact ? candidate === term : candidate.includes(term);
  return compare(normalizeText(value), normalizeText(query))
    || compare(normalizeTurkish(value), normalizeTurkish(query));
}

function normalizeIsbn(value) {
  return normalizeText(value).replace(/[-\s]/g, '');
}

function matchesQuery(book, rawQuery) {
  if (!rawQuery) return true;
  const qIsbn = normalizeIsbn(rawQuery);

  const isbn = normalizeIsbn(book.isbn);

  return (
    matchesText(book.title, rawQuery)
    || matchesText(book.author, rawQuery)
    || matchesText(book.category, rawQuery)
    || (qIsbn.length > 0 && isbn.includes(qIsbn))
  );
}

/**
 * Searches the library catalog by title, author, ISBN, or subject category (US-05).
 */
export function searchCatalog(
  { query, category, availableOnly = false } = {},
  { repository } = {},
) {
  if (!repository || typeof repository.listBooks !== 'function' || typeof repository.listCopies !== 'function') {
    throw new TypeError('Catalog search requires a repository with listBooks and listCopies.');
  }
  if (query !== undefined && typeof query !== 'string') {
    throw new CatalogSearchError('INVALID_SEARCH_QUERY', 'Search query must be a string.');
  }
  if (category !== undefined && typeof category !== 'string') {
    throw new CatalogSearchError('INVALID_SEARCH_QUERY', 'Category filter must be a string.');
  }
  if (typeof availableOnly !== 'boolean') {
    throw new CatalogSearchError('INVALID_SEARCH_QUERY', 'availableOnly must be a boolean.');
  }

  const trimmedQuery = query?.trim() ?? '';
  const trimmedCategory = category?.trim() ?? '';
  const books = repository.listBooks();
  const copies = repository.listCopies();

  const countsByBook = new Map();
  for (const copy of copies) {
    let counts = countsByBook.get(copy.bookId);
    if (!counts) {
      counts = { total: 0, available: 0 };
      countsByBook.set(copy.bookId, counts);
    }
    counts.total += 1;
    if (copy.status === CopyStatus.AVAILABLE) counts.available += 1;
  }

  return books
    .filter((book) => {
      if (!matchesQuery(book, trimmedQuery)) return false;
      if (trimmedCategory && !matchesText(book.category, trimmedCategory, true)) return false;
      const counts = countsByBook.get(book.id) ?? { total: 0, available: 0 };
      if (availableOnly && counts.available === 0) return false;
      return true;
    })
    .map((book) => {
      const counts = countsByBook.get(book.id) ?? { total: 0, available: 0 };
      return {
        id: book.id,
        isbn: book.isbn,
        title: book.title,
        author: book.author,
        category: book.category,
        totalCopies: counts.total,
        availableCopies: counts.available,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}
