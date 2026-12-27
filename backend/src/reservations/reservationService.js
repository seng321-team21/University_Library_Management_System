import { CopyStatus } from '../catalog/bookRepository.js';

/**
 * Reservations (US-11, FR-09).
 *
 * Rules (docs/sprint2/US-11-reserve-a-book.md):
 *  - BR-11-1  A book can be reserved only when it has 0 available copies.
 *  - BR-11-2  Not when no copy is in circulation (all lost / in maintenance).
 *  - BR-11-3  No second active reservation (PENDING or CONFIRMED) for the same book.
 *  - BR-11-4  Not for a book the member currently has on loan.
 *  - BR-11-5  Not when the member is blocked from borrowing (US-08 rules).
 *  - BR-11-6  At most 3 active reservations per member.
 *  - BR-11-7  First come, first served; the member sees the queue position.
 *  - BR-11-8  The reservation is always for the authenticated member: the caller
 *             passes the member id from the token, never from the request body.
 *
 * Lifecycle:
 *   PENDING --copy checked in (US-09)--> CONFIRMED --member borrows (US-07)--> FULFILLED
 *                                         \--pickup window (3 days) ends--> EXPIRED
 *   (CANCELLED is added by US-13 in Sprint 4.)
 *
 * The hooks used by the circulation services in src/circulation are provided
 * with the same names: allocateReturnedCopy, findPickupReservationForCopy,
 * fulfillReservation and listMemberReservations.
 */

export const ReservationStatus = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  FULFILLED: 'FULFILLED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
});

export const MAX_ACTIVE_RESERVATIONS = 3;
export const PICKUP_WINDOW_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE = new Set([ReservationStatus.PENDING, ReservationStatus.CONFIRMED]);
const IN_CIRCULATION = new Set([CopyStatus.ON_LOAN, CopyStatus.RESERVED]);
const OPEN_LOAN_STATUSES = new Set(['ACTIVE', 'OVERDUE']);

/** Error with the Problem code and HTTP status from the US-11 acceptance criteria. */
export class ReservationError extends Error {
  constructor(code, status, message, details) {
    super(message);
    this.name = 'ReservationError';
    this.code = code;
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

/** In-memory reservation store (replaceable by a DB-backed one, like BookRepository). */
export class ReservationRepository {
  #reservations = new Map();
  #nextId = 1;
  #sequence = 0;

  add(reservation) {
    const id = `RSV-${String(this.#nextId).padStart(4, '0')}`;
    this.#nextId += 1;
    this.#sequence += 1;
    const record = { id, ...reservation, sequence: this.#sequence };
    this.#reservations.set(id, record);
    return { ...record };
  }

  update(id, changes) {
    const record = this.#reservations.get(id);
    if (!record) throw new ReservationError('RESERVATION_NOT_FOUND', 404, `No reservation '${id}'.`);
    Object.assign(record, changes);
    return { ...record };
  }

  findById(id) {
    const record = this.#reservations.get(id);
    return record ? { ...record } : null;
  }

  list(filter = () => true) {
    return [...this.#reservations.values()]
      .filter(filter)
      .sort((a, b) => a.sequence - b.sequence)
      .map((r) => ({ ...r }));
  }

  countActiveForBook(bookId) {
    return this.list((reservation) => reservation.bookId === bookId && ACTIVE.has(reservation.status)).length;
  }

  clone() {
    const repository = new ReservationRepository();
    repository.#reservations = new Map(this.list().map((reservation) => [reservation.id, reservation]));
    repository.#nextId = this.#nextId;
    repository.#sequence = this.#sequence;
    return repository;
  }
}

function toDate(value, label) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${label} must be a valid date.`);
  return date;
}

function publicView(reservation, queuePosition = null) {
  const { sequence, ...rest } = reservation;
  return { ...rest, queuePosition };
}

export class ReservationService {
  /**
   * @param {object} deps
   * @param {object} deps.books  BookRepository (findBookById, findCopiesByBookId).
   * @param {ReservationRepository} [deps.reservations]
   * @param {(memberId: string) => object[]|Promise<object[]>} [deps.listMemberLoans]
   * @param {(borrower: object, at: Date) => object|Promise<object>} [deps.checkEligibility]
   *        US-08 `checkEligibility`, returning { eligible, reasons }.
   * @param {(event: object) => void} [deps.audit]  Called on every state change (NFR-05).
   * @param {() => Date} [deps.clock]
   */
  constructor({
    books,
    reservations = new ReservationRepository(),
    listMemberLoans = async () => [],
    checkEligibility = async () => ({ eligible: true, reasons: [] }),
    audit = () => {},
    clock = () => new Date(),
    maxActiveReservations = MAX_ACTIVE_RESERVATIONS,
    pickupWindowDays = PICKUP_WINDOW_DAYS,
  }) {
    if (typeof books?.findBookById !== 'function' || typeof books.findCopiesByBookId !== 'function') {
      throw new TypeError('A book repository is required.');
    }
    this.books = books;
    this.reservations = reservations;
    this.listMemberLoans = listMemberLoans;
    this.checkEligibility = checkEligibility;
    this.audit = audit;
    this.clock = clock;
    this.maxActiveReservations = maxActiveReservations;
    this.pickupWindowDays = pickupWindowDays;
  }

  #record(reservation, from, to, actorId, at) {
    this.audit({ reservationId: reservation.id, bookId: reservation.bookId, actorId, at, from, to });
  }

  /** 1-based position among PENDING reservations for the same book, or null. */
  queuePosition(reservation) {
    if (reservation.status !== ReservationStatus.PENDING) return null;
    const queue = this.reservations.list(
      (r) => r.bookId === reservation.bookId && r.status === ReservationStatus.PENDING,
    );
    return queue.findIndex((r) => r.id === reservation.id) + 1;
  }

  /**
   * Places a hold for the authenticated member (BR-11-8).
   * Asynchronous data is read first; the rule checks and the insert then run
   * without any await in between, so two identical requests sent at the same
   * moment cannot both succeed (TC-11-09).
   */
  async placeReservation({ memberId, memberType, bookId }) {
    if (typeof memberId !== 'string' || !memberId.trim()) throw new TypeError('An authenticated member id is required.');
    if (typeof bookId !== 'string' || !bookId.trim()) throw new TypeError('A book id is required.');

    const book = this.books.findBookById(bookId);
    if (!book) throw new ReservationError('BOOK_NOT_FOUND', 404, `No book found with id '${bookId}'.`);

    const now = this.clock();
    const [loans, eligibility] = await Promise.all([
      this.listMemberLoans(memberId),
      this.checkEligibility({ id: memberId, memberType }, now),
    ]);

    // --- critical section: no await below this line ---
    const active = this.reservations.list((r) => r.borrowerId === memberId && ACTIVE.has(r.status));
    if (active.some((r) => r.bookId === bookId)) {
      throw new ReservationError('DUPLICATE_RESERVATION', 409, 'You already have an active reservation for this book.');
    }
    if (loans.some((l) => l.bookId === bookId && OPEN_LOAN_STATUSES.has(l.status) && l.returnedAt == null)) {
      throw new ReservationError('ALREADY_ON_LOAN', 409, 'You currently have this book on loan.');
    }

    const copies = this.books.findCopiesByBookId(bookId);
    if (copies.some((c) => c.status === CopyStatus.AVAILABLE)) {
      throw new ReservationError('COPY_AVAILABLE', 409, 'A copy is on the shelf; borrow it instead of reserving.');
    }
    if (!copies.some((c) => IN_CIRCULATION.has(c.status))) {
      throw new ReservationError('NO_CIRCULATING_COPY', 409, 'No copy of this book is in circulation.');
    }

    if (eligibility?.eligible !== true) {
      throw new ReservationError('MEMBER_BLOCKED', 403, 'You are currently blocked from borrowing.', eligibility?.reasons ?? []);
    }
    if (active.length >= this.maxActiveReservations) {
      throw new ReservationError(
        'RESERVATION_LIMIT_REACHED', 403,
        `You already have ${this.maxActiveReservations} active reservations.`,
      );
    }

    const created = this.reservations.add({
      bookId,
      borrowerId: memberId,
      status: ReservationStatus.PENDING,
      reservedAt: now.toISOString(),
      barcode: null,
      expiresAt: null,
    });
    this.#record(created, null, ReservationStatus.PENDING, memberId, now.toISOString());
    return publicView(created, this.queuePosition(created));
  }

  /** Reservations of one member, newest last, with queue positions (US-17 dashboard). */
  listMemberReservations(memberId) {
    return this.reservations
      .list((r) => r.borrowerId === memberId)
      .map((r) => publicView(r, this.queuePosition(r)));
  }

  /**
   * Check-in hook (US-09): holds the returned copy for the first member in the
   * queue. Returns the CONFIRMED reservation, or null when nobody is waiting
   * (then the copy becomes AVAILABLE).
   */
  allocateReturnedCopy(copy, returnedAt, librarianId = null) {
    const at = toDate(returnedAt, 'Return time');
    const [next] = this.reservations.list(
      (r) => r.bookId === copy.bookId && r.status === ReservationStatus.PENDING,
    );
    if (!next) return null;
    const confirmed = this.reservations.update(next.id, {
      status: ReservationStatus.CONFIRMED,
      barcode: copy.barcode,
      confirmedAt: at.toISOString(),
      expiresAt: new Date(at.getTime() + this.pickupWindowDays * DAY_MS).toISOString(),
    });
    this.#record(confirmed, ReservationStatus.PENDING, ReservationStatus.CONFIRMED, librarianId, at.toISOString());
    return publicView(confirmed);
  }

  /** Checkout hook (US-07): the CONFIRMED reservation holding this copy, if any. */
  findPickupReservationForCopy(barcode) {
    const [held] = this.reservations.list(
      (r) => r.barcode === barcode && r.status === ReservationStatus.CONFIRMED,
    );
    return held ? publicView(held) : null;
  }

  /** Checkout hook (US-07): the member collected the held copy. */
  fulfillReservation(reservationId, librarianId = null, asOf = this.clock()) {
    const reservation = this.reservations.findById(reservationId);
    if (!reservation) throw new ReservationError('RESERVATION_NOT_FOUND', 404, `No reservation '${reservationId}'.`);
    if (reservation.status !== ReservationStatus.CONFIRMED) {
      throw new ReservationError('RESERVATION_NOT_CONFIRMED', 409, 'Only a confirmed reservation can be fulfilled.');
    }
    const at = toDate(asOf, 'Fulfillment time').toISOString();
    const fulfilled = this.reservations.update(reservationId, { status: ReservationStatus.FULFILLED, fulfilledAt: at });
    this.#record(fulfilled, ReservationStatus.CONFIRMED, ReservationStatus.FULFILLED, librarianId, at);
    return publicView(fulfilled);
  }

  /**
   * Expires CONFIRMED reservations whose pickup window has ended (TC-11-12)
   * and passes each held copy to the next member in the queue.
   * Returns one entry per expired hold; `nextReservation: null` means the copy
   * should become AVAILABLE again.
   */
  expireOverdueReservations(asOf = this.clock()) {
    const now = toDate(asOf, 'Expiry time');
    const overdue = this.reservations.list(
      (r) => r.status === ReservationStatus.CONFIRMED && new Date(r.expiresAt).getTime() < now.getTime(),
    );
    return overdue.map((held) => {
      const expired = this.reservations.update(held.id, { status: ReservationStatus.EXPIRED });
      this.#record(expired, ReservationStatus.CONFIRMED, ReservationStatus.EXPIRED, null, now.toISOString());
      const nextReservation = this.allocateReturnedCopy({ bookId: held.bookId, barcode: held.barcode }, now);
      return { expired: publicView(expired), barcode: held.barcode, nextReservation };
    });
  }
}
