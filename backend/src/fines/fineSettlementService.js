/**
 * Fine settlement service (US-16 / FR-12 / BR-03 / NFR-05).
 *
 * Allows a librarian to mark an UNPAID fine as PAID or WAIVED (with a required
 * reason), records an audit entry inside the same transaction, and reports the
 * member's remaining unpaid total against the 50.00 TRY (5000 kuruş) block.
 */

export const BORROWING_FINE_THRESHOLD_KURUS = 5000;
export const MAX_REASON_LENGTH = 500;

export const FineRecordStatus = Object.freeze({
  UNPAID: 'UNPAID',
  PAID: 'PAID',
  WAIVED: 'WAIVED',
});

export const SettlementStatus = Object.freeze({
  PAID: FineRecordStatus.PAID,
  WAIVED: FineRecordStatus.WAIVED,
});

export class FineSettlementError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'FineSettlementError';
    this.code = code;
  }
}

function normalizeReason(status, reason) {
  if (reason === undefined || reason === null) {
    if (status === SettlementStatus.WAIVED) {
      throw new FineSettlementError('WAIVE_REASON_REQUIRED', 'A non-empty reason is required when waiving a fine.');
    }
    return null;
  }
  if (typeof reason !== 'string') {
    throw new FineSettlementError('INVALID_REASON', 'Reason must be a string.');
  }
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    if (status === SettlementStatus.WAIVED) {
      throw new FineSettlementError('WAIVE_REASON_REQUIRED', 'A non-empty reason is required when waiving a fine.');
    }
    return null;
  }
  if (trimmed.length > MAX_REASON_LENGTH) {
    throw new FineSettlementError('INVALID_REASON', `Reason must be at most ${MAX_REASON_LENGTH} characters.`);
  }
  return trimmed;
}

function computeUnpaidTotalKurus(fines) {
  return fines
    .filter((fine) => fine.status === FineRecordStatus.UNPAID)
    .reduce((sum, fine) => {
      if (!Number.isSafeInteger(fine.amountKurus) || fine.amountKurus < 0) {
        throw new TypeError('Fine amounts must be non-negative safe integers in kuruş.');
      }
      return sum + fine.amountKurus;
    }, 0);
}

/**
 * Marks an UNPAID fine as PAID or WAIVED inside a transaction with full auditing.
 */
export async function settleFine(
  { fineId, status, reason },
  librarianId,
  { withTransaction, now = () => new Date() } = {},
) {
  if (typeof librarianId !== 'string' || !librarianId.trim()) {
    throw new TypeError('Fine settlement requires a verified librarian ID.');
  }
  if (typeof withTransaction !== 'function') {
    throw new TypeError('Fine settlement requires a withTransaction runner.');
  }
  if (typeof fineId !== 'string' || !fineId.trim()) {
    throw new FineSettlementError('INVALID_FINE_ID', 'Provide a valid fine identifier.');
  }
  if (status !== SettlementStatus.PAID && status !== SettlementStatus.WAIVED) {
    throw new FineSettlementError('INVALID_FINE_STATUS', "Target status must be 'PAID' or 'WAIVED'.");
  }

  const normalizedReason = normalizeReason(status, reason);

  return withTransaction(async (tx) => {
    const existing = await tx.findFineById(fineId);
    if (!existing) {
      throw new FineSettlementError('FINE_NOT_FOUND', `No fine matches '${fineId}'.`);
    }
    if (existing.status !== FineRecordStatus.UNPAID) {
      throw new FineSettlementError('FINE_ALREADY_SETTLED', `Fine '${fineId}' is already ${existing.status}.`);
    }

    const settledAt = now();
    if (!(settledAt instanceof Date) || !Number.isFinite(settledAt.getTime())) {
      throw new TypeError('Clock must return a valid Date.');
    }

    const updatedFine = await tx.updateFineSettlement(fineId, {
      status,
      settledAt: settledAt.toISOString(),
      settledBy: librarianId,
      reason: normalizedReason,
    });

    await tx.recordFineAudit({
      fineId,
      memberId: existing.memberId,
      previousStatus: existing.status,
      newStatus: status,
      amountKurus: existing.amountKurus,
      settledBy: librarianId,
      settledAt: settledAt.toISOString(),
      reason: normalizedReason,
    });

    const memberFines = await tx.findFinesByMemberId(existing.memberId);
    const memberUnpaidTotalKurus = computeUnpaidTotalKurus(memberFines);

    return {
      fine: updatedFine,
      memberUnpaidTotalKurus,
      borrowingEligibleByFines: memberUnpaidTotalKurus <= BORROWING_FINE_THRESHOLD_KURUS,
    };
  });
}

/**
 * Lists fines with optional `memberId` and `status` filters.
 */
export async function listFines({ memberId, status } = {}, { listAllFines } = {}) {
  if (typeof listAllFines !== 'function') {
    throw new TypeError('Listing fines requires a listAllFines dependency.');
  }
  if (status !== undefined && !Object.values(FineRecordStatus).includes(status)) {
    throw new FineSettlementError('INVALID_FINE_STATUS', "Filter status must be 'UNPAID', 'PAID', or 'WAIVED'.");
  }

  const all = await listAllFines();
  return all.filter((fine) => {
    if (memberId !== undefined && fine.memberId !== memberId) return false;
    if (status !== undefined && fine.status !== status) return false;
    return true;
  });
}

/**
 * Transactional in-memory fine store for unit/API testing and MVP composition.
 */
export function createInMemoryFineStore(initialFines = []) {
  const fines = new Map(initialFines.map((fine) => [fine.id, { ...fine }]));
  const audits = [];

  return {
    async listAllFines() {
      return [...fines.values()].map((fine) => ({ ...fine }));
    },
    getAudits() {
      return audits.map((entry) => ({ ...entry }));
    },
    async withTransaction(work) {
      const snapshot = new Map([...fines.entries()].map(([id, f]) => [id, { ...f }]));
      const auditCount = audits.length;
      const tx = {
        async findFineById(id) {
          const fine = fines.get(id);
          return fine ? { ...fine } : null;
        },
        async findFinesByMemberId(memberId) {
          return [...fines.values()].filter((f) => f.memberId === memberId).map((f) => ({ ...f }));
        },
        async updateFineSettlement(id, patch) {
          const current = fines.get(id);
          const next = { ...current, ...patch };
          fines.set(id, next);
          return { ...next };
        },
        async recordFineAudit(entry) {
          audits.push({ ...entry });
        },
      };

      try {
        return await work(tx);
      } catch (err) {
        fines.clear();
        for (const [id, f] of snapshot.entries()) fines.set(id, f);
        audits.length = auditCount;
        throw err;
      }
    },
  };
}
