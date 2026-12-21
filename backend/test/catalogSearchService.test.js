import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CopyStatus } from '../src/catalog/bookRepository.js';
import { CatalogSearchError, searchCatalog } from '../src/catalog/catalogSearchService.js';

function makeRepository() {
  const books = [
    { id: 'BK-1', isbn: '978-0132350884', title: 'Clean Code', author: 'Robert C. Martin', category: 'Software Engineering' },
    { id: 'BK-2', isbn: '978-0201633610', title: 'Design Patterns', author: 'Erich Gamma', category: 'Software Engineering' },
    { id: 'BK-3', isbn: '978-0131103627', title: 'The C Programming Language', author: 'Brian Kernighan', category: 'Systems' },
  ];
  const copies = [
    { barcode: 'CP-1', bookId: 'BK-1', status: CopyStatus.AVAILABLE },
    { barcode: 'CP-2', bookId: 'BK-1', status: CopyStatus.ON_LOAN },
    { barcode: 'CP-3', bookId: 'BK-2', status: CopyStatus.ON_LOAN },
  ];
  return {
    listBooks: () => books,
    listCopies: () => copies,
  };
}

test('US-05: searches by partial title, author, subject category, and hyphen-insensitive ISBN', () => {
  const repository = makeRepository();

  assert.deepEqual(searchCatalog({ query: 'clean' }, { repository }).map((b) => b.id), ['BK-1']);
  assert.deepEqual(searchCatalog({ query: 'gamma' }, { repository }).map((b) => b.id), ['BK-2']);
  assert.deepEqual(searchCatalog({ query: 'systems' }, { repository }).map((b) => b.id), ['BK-3']);
  assert.deepEqual(searchCatalog({ query: '9780132350884' }, { repository }).map((b) => b.id), ['BK-1']);
});

test('US-05: filters by category and availableOnly and returns copy counts', () => {
  const repository = makeRepository();

  const allSe = searchCatalog({ category: 'software engineering' }, { repository });
  assert.deepEqual(allSe.map((b) => b.id), ['BK-1', 'BK-2']);
  assert.equal(allSe[0].totalCopies, 2);
  assert.equal(allSe[0].availableCopies, 1);

  const availSe = searchCatalog({ category: 'Software Engineering', availableOnly: true }, { repository });
  assert.deepEqual(availSe.map((b) => b.id), ['BK-1']);
});

test('US-05: validates repository and search parameters', () => {
  const repository = makeRepository();
  assert.throws(() => searchCatalog({}, {}), TypeError);
  assert.throws(
    () => searchCatalog({ query: 123 }, { repository }),
    (err) => err instanceof CatalogSearchError && err.code === 'INVALID_SEARCH_QUERY',
  );
  assert.throws(
    () => searchCatalog({ category: 123 }, { repository }),
    (err) => err instanceof CatalogSearchError && err.code === 'INVALID_SEARCH_QUERY',
  );
  assert.throws(
    () => searchCatalog({ availableOnly: 'yes' }, { repository }),
    (err) => err instanceof CatalogSearchError && err.code === 'INVALID_SEARCH_QUERY',
  );
});

test('NFR-09: English and Turkish case-insensitive search preserves Turkish letters', () => {
  const english = makeRepository();
  const repository = {
    listBooks: () => [
      ...english.listBooks(),
      { id: 'BK-TR1', title: 'Çalıkuşu', author: 'Reşat Nuri Güntekin', category: 'Türk Edebiyatı', isbn: '9789750719387' },
      { id: 'BK-TR2', title: 'İstanbul', author: 'Test Author', category: 'Şiir', isbn: '9780000000000' },
    ],
    listCopies: english.listCopies,
  };
  for (const query of ['çalıkuşu', 'ÇALIKUŞU', 'Çalıkuşu'.normalize('NFD')]) {
    assert.deepEqual(searchCatalog({ query }, { repository }).map((b) => b.id), ['BK-TR1']);
  }
  for (const query of ['İSTANBUL', 'istanbul']) {
    assert.deepEqual(searchCatalog({ query }, { repository }).map((b) => b.id), ['BK-TR2']);
  }
  assert.deepEqual(searchCatalog({ category: 'TÜRK EDEBİYATI' }, { repository }).map((b) => b.id), ['BK-TR1']);
  assert.deepEqual(searchCatalog({ category: 'SOFTWARE ENGINEERING' }, { repository }).map((b) => b.id), ['BK-1', 'BK-2']);
  assert.deepEqual(searchCatalog({ query: 'GÜNTEKİN' }, { repository }).map((b) => b.id), ['BK-TR1']);
  // Accent-insensitive transliteration (e.g. Calikusu) was not agreed in the SRS.
  assert.deepEqual(searchCatalog({ query: 'Calikusu' }, { repository }), []);
});
