import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BookRepository, CopyStatus } from '../src/catalog/bookRepository.js';
import { CatalogAdminService, CatalogError, isValidIsbn } from '../src/catalog/catalogAdminService.js';

const NOW = new Date('2026-12-04T10:00:00Z');

function setup({ reservations } = {}) {
  const repository = BookRepository.fromSeedFile();
  const log = [];
  const service = new CatalogAdminService({
    repository,
    reservations,
    audit: { record: (entry) => log.push(entry) },
    clock: () => NOW,
  });
  return { repository, service, log };
}

const newBook = (overrides = {}) => ({
  isbn: '978-0134685991',
  title: 'Effective Java',
  author: 'Joshua Bloch',
  category: 'Software Engineering',
  publisher: 'Addison-Wesley',
  publicationYear: 2018,
  copies: [{ shelfLocation: 'Floor 2 - Shelf B6' }, { shelfLocation: 'Floor 2 - Shelf B6' }],
  ...overrides,
});

function rejects(fn, code) {
  assert.throws(fn, (err) => err instanceof CatalogError && err.code === code, `expected ${code}`);
}

// --- ISBN ------------------------------------------------------------------

test('ISBN-10 and ISBN-13 check digits are validated', () => {
  assert.equal(isValidIsbn('978-0132350884'), true);
  assert.equal(isValidIsbn('0-306-40615-2'), true);
  assert.equal(isValidIsbn('0-8044-2957-X'), true);
  assert.equal(isValidIsbn('978-0132350885'), false);
  assert.equal(isValidIsbn('12345'), false);
  assert.equal(isValidIsbn('978-01323508A4'), false);
  assert.equal(isValidIsbn(9780132350884), false);
});

// --- US-03: add a book with copies ------------------------------------------

test('US-03: adds a book with its copies and it appears in the catalog', () => {
  const { service, log } = setup();
  const detail = service.addBook(newBook(), 'LIB-1');

  assert.equal(detail.id, 'BK-3006');
  assert.equal(detail.title, 'Effective Java');
  assert.equal(detail.totalCopies, 2);
  assert.equal(detail.availableCopies, 2);
  assert.equal(detail.availabilityStatus, 'AVAILABLE');
  assert.deepEqual(detail.copies.map((c) => c.barcode), ['CP-3006-01', 'CP-3006-02']);
  assert.deepEqual(log.map((e) => e.action), ['BOOK_ADDED']);
  assert.equal(log[0].actorId, 'LIB-1');
  assert.equal(log[0].at, NOW.toISOString());
});

test('US-03: librarian-supplied barcodes are kept and text is trimmed', () => {
  const { service } = setup();
  const detail = service.addBook(newBook({
    title: '  Effective Java  ',
    copies: [{ barcode: 'EJ-0001', shelfLocation: ' Floor 2 - Shelf B6 ' }, { shelfLocation: 'Reserve Desk - R1' }],
  }), 'LIB-1');
  assert.equal(detail.title, 'Effective Java');
  assert.deepEqual(detail.copies.map((c) => c.barcode).sort(), ['CP-3006-01', 'EJ-0001']);
  assert.ok(detail.copies.some((c) => c.shelfLocation === 'Floor 2 - Shelf B6'));
});

test('US-03: optional fields can be omitted', () => {
  const { service } = setup();
  const { publisher, publicationYear, ...minimal } = newBook();
  const detail = service.addBook(minimal, 'LIB-1');
  assert.equal('publisher' in detail, false);
  assert.equal('publicationYear' in detail, false);
});

test('US-03: at least one copy is required', () => {
  const { service } = setup();
  rejects(() => service.addBook(newBook({ copies: [] }), 'LIB-1'), 'INVALID_COPY_INPUT');
  rejects(() => service.addBook(newBook({ copies: undefined }), 'LIB-1'), 'INVALID_COPY_INPUT');
});

test('US-03: missing or invalid book fields are all reported in one error', () => {
  const { service } = setup();
  try {
    service.addBook(newBook({ title: '', author: undefined, isbn: '123', publicationYear: 3000, extra: 1 }), 'LIB-1');
    assert.fail('expected an error');
  } catch (err) {
    assert.equal(err.code, 'INVALID_BOOK_INPUT');
    for (const part of ['title', 'author', 'isbn', 'publicationYear', 'extra']) assert.match(err.message, new RegExp(part));
  }
});

test('US-03: duplicate ISBN is rejected, ignoring hyphens', () => {
  const { service } = setup();
  rejects(() => service.addBook(newBook({ isbn: '9780132350884' }), 'LIB-1'), 'DUPLICATE_ISBN');
});

test('US-03: a duplicate barcode leaves the catalog unchanged', () => {
  const { service, repository } = setup();
  const before = repository.listBookIds().length;
  rejects(() => service.addBook(newBook({ copies: [{ barcode: 'CP-1042-01', shelfLocation: 'A' }] }), 'LIB-1'), 'DUPLICATE_BARCODE');
  rejects(() => service.addBook(newBook({ copies: [{ barcode: 'X-1', shelfLocation: 'A' }, { barcode: 'X-1', shelfLocation: 'A' }] }), 'LIB-1'), 'INVALID_COPY_INPUT');
  assert.equal(repository.listBookIds().length, before);
});

test('US-03: shelf location longer than 30 characters is rejected', () => {
  const { service } = setup();
  rejects(() => service.addBook(newBook({ copies: [{ shelfLocation: 'x'.repeat(31) }] }), 'LIB-1'), 'INVALID_COPY_INPUT');
});

test('US-03: copies can be added to an existing book', () => {
  const { service } = setup();
  const detail = service.addCopies('BK-1043', { copies: [{ shelfLocation: 'Floor 2 - Shelf B5' }] }, 'LIB-1');
  assert.equal(detail.totalCopies, 3);
  assert.equal(detail.availabilityStatus, 'AVAILABLE');
  assert.ok(detail.copies.some((c) => c.barcode === 'CP-1043-03'));
  rejects(() => service.addCopies('BK-9999', { copies: [{ shelfLocation: 'A' }] }, 'LIB-1'), 'BOOK_NOT_FOUND');
});

// --- US-04: edit or remove a book ---------------------------------------------

test('US-04: edits only the fields sent and keeps the copies', () => {
  const { service, log } = setup();
  const detail = service.updateBook('BK-1042', { title: 'Clean Code (2nd printing)', publicationYear: 2009 }, 'LIB-1');
  assert.equal(detail.title, 'Clean Code (2nd printing)');
  assert.equal(detail.publicationYear, 2009);
  assert.equal(detail.author, 'Robert C. Martin');
  assert.equal(detail.totalCopies, 4);
  assert.deepEqual(log[0].details.fields.sort(), ['publicationYear', 'title']);
});

test('US-04: optional fields can be cleared, required ones cannot', () => {
  const { service } = setup();
  const detail = service.updateBook('BK-1042', { publisher: null }, 'LIB-1');
  assert.equal('publisher' in detail, false);
  rejects(() => service.updateBook('BK-1042', { title: null }, 'LIB-1'), 'INVALID_BOOK_INPUT');
});

test('US-04: id cannot change, empty edits and duplicate ISBNs are rejected', () => {
  const { service } = setup();
  rejects(() => service.updateBook('BK-1042', { id: 'BK-1' }, 'LIB-1'), 'INVALID_BOOK_INPUT');
  rejects(() => service.updateBook('BK-1042', {}, 'LIB-1'), 'INVALID_BOOK_INPUT');
  rejects(() => service.updateBook('BK-1042', { isbn: '978-0201633610' }, 'LIB-1'), 'DUPLICATE_ISBN');
  // Re-saving its own ISBN is fine.
  assert.equal(service.updateBook('BK-1042', { isbn: '9780132350884' }, 'LIB-1').isbn, '9780132350884');
  rejects(() => service.updateBook('BK-9999', { title: 'x' }, 'LIB-1'), 'BOOK_NOT_FOUND');
  rejects(() => service.updateBook('bad id!', { title: 'x' }, 'LIB-1'), 'INVALID_BOOK_ID');
});

test('US-04: a book with no copies in circulation is removed with its copies', () => {
  const { service, repository, log } = setup();
  service.removeBook('BK-2001', 'LIB-1');
  assert.equal(repository.findBookById('BK-2001'), null);
  assert.equal(repository.findCopyByBarcode('CP-2001-01'), null);
  assert.deepEqual(log[0], {
    action: 'BOOK_REMOVED', actorId: 'LIB-1', entity: 'BOOK', id: 'BK-2001', at: NOW.toISOString(),
    details: { barcodes: ['CP-2001-01'] },
  });
});

test('US-04: a book with copies on loan or on hold cannot be removed', () => {
  const { service, repository } = setup();
  rejects(() => service.removeBook('BK-1043', 'LIB-1'), 'BOOK_HAS_COPIES_IN_CIRCULATION');
  assert.ok(repository.findBookById('BK-1043'));
});

test('US-04: a book with members in its reservation queue cannot be removed', () => {
  const { service } = setup({ reservations: { countActiveForBook: (id) => (id === 'BK-3005' ? 2 : 0) } });
  rejects(() => service.removeBook('BK-3005', 'LIB-1'), 'BOOK_HAS_ACTIVE_RESERVATIONS');
  service.removeBook('BK-2001', 'LIB-1');
});

// --- US-04: edit or remove a copy ---------------------------------------------

test('US-04: copy shelf location and status can be edited', () => {
  const { service } = setup();
  assert.deepEqual(service.updateCopy('CP-3005-01', { status: 'AVAILABLE', shelfLocation: 'Floor 3 - Shelf C2' }, 'LIB-1'), {
    barcode: 'CP-3005-01', bookId: 'BK-3005', shelfLocation: 'Floor 3 - Shelf C2', status: CopyStatus.AVAILABLE,
  });
  assert.equal(service.updateCopy('CP-1042-01', { status: 'LOST' }, 'LIB-1').status, 'LOST');
});

test('US-04: circulation statuses cannot be set or overridden by hand', () => {
  const { service } = setup();
  rejects(() => service.updateCopy('CP-1042-01', { status: 'ON_LOAN' }, 'LIB-1'), 'INVALID_COPY_INPUT');
  rejects(() => service.updateCopy('CP-1042-03', { status: 'AVAILABLE' }, 'LIB-1'), 'COPY_IN_CIRCULATION');
  // Moving a copy on loan to another home shelf is allowed.
  assert.equal(service.updateCopy('CP-1042-03', { shelfLocation: 'Floor 2 - Shelf B5' }, 'LIB-1').status, 'ON_LOAN');
});

test('US-04: invalid copy edits are rejected', () => {
  const { service } = setup();
  rejects(() => service.updateCopy('CP-1042-01', {}, 'LIB-1'), 'INVALID_COPY_INPUT');
  rejects(() => service.updateCopy('CP-1042-01', { barcode: 'NEW' }, 'LIB-1'), 'INVALID_COPY_INPUT');
  rejects(() => service.updateCopy('CP-1042-01', { shelfLocation: '' }, 'LIB-1'), 'INVALID_COPY_INPUT');
  rejects(() => service.updateCopy('CP-0000-00', { status: 'LOST' }, 'LIB-1'), 'COPY_NOT_FOUND');
  rejects(() => service.updateCopy('bad code', { status: 'LOST' }, 'LIB-1'), 'INVALID_BARCODE');
});

test('US-04: a copy can be removed unless it is on loan or on hold', () => {
  const { service, repository } = setup();
  service.removeCopy('CP-3005-01', 'LIB-1');
  assert.equal(repository.findCopyByBarcode('CP-3005-01'), null);
  rejects(() => service.removeCopy('CP-1043-01', 'LIB-1'), 'COPY_IN_CIRCULATION');
  rejects(() => service.removeCopy('CP-1043-02', 'LIB-1'), 'COPY_IN_CIRCULATION');
  rejects(() => service.removeCopy('CP-3005-01', 'LIB-1'), 'COPY_NOT_FOUND');
});

test('US-04: availability reflects catalog edits immediately (US-06 stays consistent)', () => {
  const { service } = setup();
  service.removeCopy('CP-3005-02', 'LIB-1');
  const detail = service.updateCopy('CP-3005-01', { status: 'MAINTENANCE' }, 'LIB-1');
  assert.equal(detail.status, 'MAINTENANCE');
  const book = service.availability.getBookDetail('BK-3005');
  assert.equal(book.totalCopies, 1);
  assert.equal(book.availabilityStatus, 'UNAVAILABLE');
});
