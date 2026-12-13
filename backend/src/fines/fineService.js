import { calculateFine, DEFAULT_DAILY_RATES_KURUS } from './fineCalculator.js';

/**
 * Fine record statuses (US-15 creates UNPAID; US-16 sets PAID or WAIVED).
 */
export const FineStatus = Object.freeze({
  UNPAID: 'UNPAID',
  PAID: 'PAID',
  WAIVED: 'WAIVED',
});

/**
 * In-memory fine store. Same idea as BookRepository: it can be replaced by a
 * DB-backed implementation exposing the same methods when EN-1 is merged.
 */
export class FineRepository {
  #fines = new Map();
  #nextId = 1;

  add(fine) {
    const id = `FN-${String(this.#nextId).padStart(4, '0')}`;
    this.#nextId += 1;
    const record = { id, ...fine };
    this.#fines.set(id, record);
    return { ...record };
  }

  findByLoanId(loanId) {
    const fine = [...this.#fines.values()].find((f) => f.loanId === loanId);
    return fine ? { ...fine } : null;
  }

  findByMemberId(memberId) {
    return [...this.#fines.values()].filter((f) => f.memberId === memberId).map((f) => ({ ...f }));
  }

  findById(id) {
    const fine = this.#fines.get(id);
    return fine ? { ...fine } : null;
  }

  list() {
    return [...this.#fines.values()].map((fine) => ({ ...fine }));
  }

  updateSettlement(id, { status, settledAt, settledBy, reason }) {
    const fine = this.#fines.get(id);
    if (!fine) throw new Error(`Unknown fine: ${id}`);
    Object.assign(fine, { status, settledAt, settledBy, reason });
    return { ...fine };
  }

  clone() {
    const repository = new FineRepository();
    repository.#fines = new Map(this.list().map((fine) => [fine.id, fine]));
    repository.#nextId = this.#nextId;
    return repository;
  }
}

/**
 * Creates fines automatically at check-in (BR-15-7) and answers the
 * "unpaid total" question used by the loan-eligibility check (US-08).
 */
export class FineService {
  constructor({
    repository = new FineRepository(),
    closedDays = [],
    dailyRatesKurus = DEFAULT_DAILY_RATES_KURUS,
    clock = () => new Date(),
  } = {}) {
    this.repository = repository;
    this.closedDays = closedDays;
    this.dailyRatesKurus = dailyRatesKurus;
    this.clock = clock;
  }

  /**
   * Called by check-in (US-09). Returns the created fine, or null when the
   * loan was returned on time or only closed days passed (BR-15-9).
   * A loan is never fined twice.
   */
  recordFineForReturn({ loanId, memberId, memberType, dueDate, returnedAt }) {
    if (!loanId || !memberId) throw new TypeError('loanId and memberId are required.');
    const existing = this.repository.findByLoanId(loanId);
    if (existing) return existing;

    const result = calculateFine({
      dueDate,
      returnedAt,
      memberType,
      closedDays: this.closedDays,
      dailyRatesKurus: this.dailyRatesKurus,
    });
    if (result.amountKurus === 0) return null;

    return this.repository.add({
      loanId,
      memberId,
      chargeableDays: result.chargeableDays,
      dailyRateKurus: result.dailyRateKurus,
      amountKurus: result.amountKurus,
      status: FineStatus.UNPAID,
      createdAt: this.clock().toISOString(),
    });
  }

  /** Sum of a member's UNPAID fines in kuruş (used by US-08, BR-08-2). */
  totalUnpaidKurus(memberId) {
    return this.repository
      .findByMemberId(memberId)
      .filter((f) => f.status === FineStatus.UNPAID)
      .reduce((sum, f) => sum + f.amountKurus, 0);
  }
}
