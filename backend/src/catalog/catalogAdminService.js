import { CopyStatus, normalizeIsbn } from './bookRepository.js';
import { AvailabilityService } from './availabilityService.js';

/**
 * Catalog management for librarians.
 *  - US-03 (#24): add a new book together with one or more physical copies.
 *  - US-04 (#25): edit or remove a book or a copy.
 *
 * Field limits follow the BOOKS / BOOK_COPIES tables in docs/architecture.md.
 * Every operation validates the whole request before it changes anything, so a
 * rejected request never leaves a half-written book or copy behind.
 */

export const BOOK_ID_PATTERN = /^[A-Za-z0-9-]{1,32}$/;
export const BARCODE_PATTERN = /^[A-Za-z0-9-]{1,50}$/;
export const MAX_COPIES_PER_REQUEST = 50;

/** Copy statuses a librarian may set by hand. ON_LOAN and RESERVED belong to circulation (US-07, US-09, US-11). */
export const EDITABLE_COPY_STATUSES = Object.freeze([CopyStatus.AVAILABLE, CopyStatus.MAINTENANCE, CopyStatus.LOST]);
const IN_CIRCULATION = new Set([CopyStatus.ON_LOAN, CopyStatus.RESERVED]);

const BOOK_FIELDS = {
  isbn: { required: true },
  title: { required: true, max: 255 },
  author: { required: true, max: 255 },
  category: { required: true, max: 50 },
  publisher: { required: false, max: 100 },
  publicationYear: { required: false },
};
const COPY_FIELDS = new Set(['barcode', 'shelfLocation']);
const COPY_PATCH_FIELDS = new Set(['shelfLocation', 'status']);
const SHELF_MAX = 30;

export class CatalogError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CatalogError';
    this.code = code;
  }
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** ISBN-10 or ISBN-13 with a valid check digit. Hyphens and spaces are allowed. */
export function isValidIsbn(value) {
  if (typeof value !== 'string') return false;
  if (!/^[0-9Xx\s-]+$/.test(value)) return false;
  const isbn = normalizeIsbn(value);
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce((acc, ch, i) => acc + (10 - i) * (ch === 'X' ? 10 : Number(ch)), 0);
    return sum % 11 === 0;
  }
  if (/^\d{13}$/.test(isbn)) {
    const sum = [...isbn].reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3), 0);
    return sum % 10 === 0;
  }
  return false;
}

function checkText(errors, name, value, { required, max }) {
  if (value === undefined || value === null) {
    if (required) errors.push(`${name} is required`);
    return undefined;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${name} must be a non-empty string`);
    return undefined;
  }
  const trimmed = value.trim();
  if (max && trimmed.length > max) errors.push(`${name} must be at most ${max} characters`);
  return trimmed;
}

/**
 * Validates book fields. With partial=true (edit), only the fields present are
 * checked and required fields may be omitted, but not cleared.
 */
function validateBookFields(input, { partial }, now) {
  const errors = [];
  const unknown = Object.keys(input).filter((k) => !(k in BOOK_FIELDS));
  if (unknown.length) errors.push(`unknown field(s): ${unknown.join(', ')}`);

  const out = {};
  for (const [name, rule] of Object.entries(BOOK_FIELDS)) {
    if (partial && !(name in input)) continue;
    const value = input[name];

    if (name === 'publicationYear') {
      if (value === undefined || value === null) {
        if (partial && value === null) out.publicationYear = undefined;
        continue;
      }
      const maxYear = now.getUTCFullYear() + 1;
      if (!Number.isInteger(value) || value < 1450 || value > maxYear) {
        errors.push(`publicationYear must be a whole number between 1450 and ${maxYear}`);
      } else out.publicationYear = value;
      continue;
    }

    if (partial && rule.required && (value === null || value === undefined)) {
      errors.push(`${name} cannot be removed`);
      continue;
    }
    if (partial && !rule.required && value === null) {
      out[name] = undefined;
      continue;
    }
    const text = checkText(errors, name, value, { required: rule.required, max: rule.max });
    if (text === undefined) continue;
    if (name === 'isbn' && !isValidIsbn(text)) errors.push('isbn must be a valid ISBN-10 or ISBN-13');
    out[name] = text;
  }
  if (errors.length) throw new CatalogError('INVALID_BOOK_INPUT', `Invalid book: ${errors.join('; ')}.`);
  return out;
}

function validateCopyInputs(copies) {
  if (!Array.isArray(copies) || copies.length === 0) {
    throw new CatalogError('INVALID_COPY_INPUT', 'Provide at least one copy with a shelfLocation.');
  }
  if (copies.length > MAX_COPIES_PER_REQUEST) {
    throw new CatalogError('INVALID_COPY_INPUT', `At most ${MAX_COPIES_PER_REQUEST} copies can be added in one request.`);
  }
  const errors = [];
  const seen = new Set();
  const out = copies.map((copy, i) => {
    if (!isPlainObject(copy)) {
      errors.push(`copies[${i}] must be an object`);
      return null;
    }
    const unknown = Object.keys(copy).filter((k) => !COPY_FIELDS.has(k));
    if (unknown.length) errors.push(`copies[${i}] has unknown field(s): ${unknown.join(', ')}`);
    const shelfLocation = checkText(errors, `copies[${i}].shelfLocation`, copy.shelfLocation, { required: true, max: SHELF_MAX });
    let barcode;
    if (copy.barcode !== undefined) {
      if (typeof copy.barcode !== 'string' || !BARCODE_PATTERN.test(copy.barcode)) {
        errors.push(`copies[${i}].barcode may only contain letters, digits and dashes (max 50)`);
      } else if (seen.has(copy.barcode)) {
        errors.push(`copies[${i}].barcode ${copy.barcode} is repeated in the request`);
      } else {
        barcode = copy.barcode;
        seen.add(barcode);
      }
    }
    return { barcode, shelfLocation };
  });
  if (errors.length) throw new CatalogError('INVALID_COPY_INPUT', `Invalid copies: ${errors.join('; ')}.`);
  return out;
}

export class CatalogAdminService {
  /**
   * @param {object} deps
   * @param {import('./bookRepository.js').BookRepository} deps.repository
   * @param {{ countActiveForBook(bookId: string): number }} [deps.reservations]
   *        Optional. When given, a book with PENDING/CONFIRMED reservations cannot be removed.
   * @param {{ record(entry: object): void }} [deps.audit] Optional audit sink (NFR-05).
   * @param {() => Date} [deps.clock]
   */
  constructor({ repository, reservations, audit, clock = () => new Date() }) {
    this.repository = repository;
    this.reservations = reservations;
    this.audit = audit;
    this.clock = clock;
    this.availability = new AvailabilityService(repository);
  }

  #record(action, actorId, entity, id, details) {
    this.audit?.record({ action, actorId, entity, id, at: this.clock().toISOString(), ...(details && { details }) });
  }

  #requireBook(bookId) {
    if (typeof bookId !== 'string' || !BOOK_ID_PATTERN.test(bookId)) {
      throw new CatalogError('INVALID_BOOK_ID', 'Book id may only contain letters, digits and dashes.');
    }
    const book = this.repository.findBookById(bookId);
    if (!book) throw new CatalogError('BOOK_NOT_FOUND', `No book found with id '${bookId}'.`);
    return book;
  }

  #requireCopy(barcode) {
    if (typeof barcode !== 'string' || !BARCODE_PATTERN.test(barcode)) {
      throw new CatalogError('INVALID_BARCODE', 'Barcode may only contain letters, digits and dashes.');
    }
    const copy = this.repository.findCopyByBarcode(barcode);
    if (!copy) throw new CatalogError('COPY_NOT_FOUND', `No copy found with barcode '${barcode}'.`);
    return copy;
  }

  #assertIsbnFree(isbn, exceptBookId) {
    const existing = this.repository.findBookByIsbn(isbn);
    if (existing && existing.id !== exceptBookId) {
      throw new CatalogError('DUPLICATE_ISBN', `ISBN ${isbn} is already used by book '${existing.id}'.`);
    }
  }

  #nextBookId() {
    const max = this.repository.listBookIds()
      .map((id) => /^BK-(\d+)$/.exec(id)?.[1])
      .filter(Boolean)
      .reduce((m, n) => Math.max(m, Number(n)), 1000);
    return `BK-${max + 1}`;
  }

  /** Gives copies without a barcode one in the CP-<book number>-NN format used by the seed data. */
  #assignBarcodes(bookId, copies) {
    for (const { barcode } of copies) {
      if (barcode && this.repository.hasBarcode(barcode)) {
        throw new CatalogError('DUPLICATE_BARCODE', `Barcode ${barcode} is already used by another copy.`);
      }
    }
    const taken = new Set(copies.map((c) => c.barcode).filter(Boolean));
    const prefix = `CP-${bookId.replace(/^BK-/, '')}-`;
    let n = 0;
    return copies.map((copy) => {
      if (copy.barcode) return copy;
      let barcode;
      do {
        n += 1;
        barcode = `${prefix}${String(n).padStart(2, '0')}`;
      } while (taken.has(barcode) || this.repository.hasBarcode(barcode));
      taken.add(barcode);
      return { ...copy, barcode };
    });
  }

  #addCopies(bookId, copies) {
    const withBarcodes = this.#assignBarcodes(bookId, copies);
    withBarcodes.forEach(({ barcode, shelfLocation }) => {
      this.repository.addCopy({ barcode, bookId, shelfLocation, status: CopyStatus.AVAILABLE });
    });
    return withBarcodes.map((c) => c.barcode);
  }

  /** US-03: adds a book and its copies. Returns the new BookDetail. */
  addBook(input, actorId) {
    if (!isPlainObject(input)) throw new CatalogError('INVALID_BOOK_INPUT', 'Provide a JSON object with book fields and copies.');
    const { copies, ...bookInput } = input;
    const book = validateBookFields(bookInput, { partial: false }, this.clock());
    const copyInputs = validateCopyInputs(copies);
    this.#assertIsbnFree(book.isbn);

    const id = this.#nextBookId();
    const stored = Object.fromEntries(Object.entries({ id, ...book }).filter(([, v]) => v !== undefined));
    // Barcodes are checked before the book is stored, so a duplicate leaves the catalog unchanged.
    const planned = this.#assignBarcodes(id, copyInputs);
    this.repository.addBook(stored);
    const barcodes = this.#addCopies(id, planned);
    this.#record('BOOK_ADDED', actorId, 'BOOK', id, { barcodes });
    return this.availability.getBookDetail(id);
  }

  /** US-03 / US-04: adds more copies to an existing book. */
  addCopies(bookId, input, actorId) {
    this.#requireBook(bookId);
    if (!isPlainObject(input)) throw new CatalogError('INVALID_COPY_INPUT', 'Provide a JSON object with a copies array.');
    const unknown = Object.keys(input).filter((k) => k !== 'copies');
    if (unknown.length) throw new CatalogError('INVALID_COPY_INPUT', `Invalid copies: unknown field(s): ${unknown.join(', ')}.`);
    const barcodes = this.#addCopies(bookId, validateCopyInputs(input.copies));
    this.#record('COPIES_ADDED', actorId, 'BOOK', bookId, { barcodes });
    return this.availability.getBookDetail(bookId);
  }

  /** US-04: edits book details. Only the fields sent are changed; the id never changes. */
  updateBook(bookId, patch, actorId) {
    const current = this.#requireBook(bookId);
    if (!isPlainObject(patch) || Object.keys(patch).length === 0) {
      throw new CatalogError('INVALID_BOOK_INPUT', 'Provide at least one book field to change.');
    }
    if ('id' in patch || 'copies' in patch) {
      throw new CatalogError('INVALID_BOOK_INPUT', 'The book id cannot be changed, and copies are edited on their own resource.');
    }
    const fields = validateBookFields(patch, { partial: true }, this.clock());
    if (fields.isbn) this.#assertIsbnFree(fields.isbn, bookId);

    // Optional fields sent as null are cleared (removed from the record).
    const next = { ...current, ...fields };
    Object.keys(next).forEach((k) => next[k] === undefined && delete next[k]);
    this.repository.replaceBook(bookId, next);
    this.#record('BOOK_UPDATED', actorId, 'BOOK', bookId, { fields: Object.keys(fields) });
    return this.availability.getBookDetail(bookId);
  }

  /**
   * US-04: edits a copy's shelf location and/or status.
   * Status may only be set to AVAILABLE, MAINTENANCE or LOST, and not while the
   * copy is on loan or held for a reservation (those transitions belong to circulation).
   */
  updateCopy(barcode, patch, actorId) {
    const copy = this.#requireCopy(barcode);
    if (!isPlainObject(patch) || Object.keys(patch).length === 0) {
      throw new CatalogError('INVALID_COPY_INPUT', 'Provide shelfLocation and/or status to change.');
    }
    const errors = [];
    const unknown = Object.keys(patch).filter((k) => !COPY_PATCH_FIELDS.has(k));
    if (unknown.length) errors.push(`unknown or read-only field(s): ${unknown.join(', ')}`);
    const fields = {};
    if ('shelfLocation' in patch) {
      const shelf = checkText(errors, 'shelfLocation', patch.shelfLocation, { required: true, max: SHELF_MAX });
      if (shelf !== undefined) fields.shelfLocation = shelf;
    }
    if ('status' in patch) {
      if (!EDITABLE_COPY_STATUSES.includes(patch.status)) {
        errors.push(`status must be one of ${EDITABLE_COPY_STATUSES.join(', ')}`);
      } else fields.status = patch.status;
    }
    if (errors.length) throw new CatalogError('INVALID_COPY_INPUT', `Invalid copy: ${errors.join('; ')}.`);

    if (fields.status && fields.status !== copy.status && IN_CIRCULATION.has(copy.status)) {
      throw new CatalogError('COPY_IN_CIRCULATION',
        `Copy ${barcode} is ${copy.status}; its status changes through check-in or reservation handling.`);
    }
    this.repository.updateCopy(barcode, fields);
    this.#record('COPY_UPDATED', actorId, 'COPY', barcode, { fields: Object.keys(fields), from: copy.status });
    const { bookId, shelfLocation, status } = this.repository.findCopyByBarcode(barcode);
    return { barcode, bookId, shelfLocation, status };
  }

  /** US-04: removes a copy that is not on loan and not held for a reservation. */
  removeCopy(barcode, actorId) {
    const copy = this.#requireCopy(barcode);
    if (IN_CIRCULATION.has(copy.status)) {
      throw new CatalogError('COPY_IN_CIRCULATION', `Copy ${barcode} is ${copy.status} and cannot be removed until it is checked in.`);
    }
    this.repository.removeCopy(barcode);
    this.#record('COPY_REMOVED', actorId, 'COPY', barcode, { bookId: copy.bookId });
  }

  /**
   * US-04: removes a book and all of its copies. Refused while any copy is on
   * loan or held, or while members are waiting in its reservation queue.
   */
  removeBook(bookId, actorId) {
    this.#requireBook(bookId);
    const busy = this.repository.findCopiesByBookId(bookId).filter((c) => IN_CIRCULATION.has(c.status));
    if (busy.length) {
      throw new CatalogError('BOOK_HAS_COPIES_IN_CIRCULATION',
        `Book '${bookId}' has ${busy.length} cop${busy.length === 1 ? 'y' : 'ies'} on loan or on hold: ${busy.map((c) => c.barcode).join(', ')}.`);
    }
    const waiting = this.reservations?.countActiveForBook(bookId) ?? 0;
    if (waiting > 0) {
      throw new CatalogError('BOOK_HAS_ACTIVE_RESERVATIONS', `Book '${bookId}' has ${waiting} active reservation(s).`);
    }
    const barcodes = this.repository.findCopiesByBookId(bookId).map((c) => c.barcode);
    this.repository.removeBook(bookId);
    this.#record('BOOK_REMOVED', actorId, 'BOOK', bookId, { barcodes });
  }
}
