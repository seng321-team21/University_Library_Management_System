import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  BORROWING_FINE_THRESHOLD_KURUS,
  createInMemoryFineStore,
  FineRecordStatus,
  FineSettlementError,
  listFines,
  settleFine,
} from '../src/fines/fineSettlementService.js';

const NOW = new Date('2026-12-13T11:00:00Z');
const LIBRARIAN = 'LIB-101';

function sampleFines() {
  return [
    { id: 'FN-0001', loanId: 'LN-10', memberId: 'STU-1', amountKurus: 4500, status: FineRecordStatus.UNPAID },
    { id: 'FN-0002', loanId: 'LN-11', memberId: 'STU-1', amountKurus: 2000, status: FineRecordStatus.UNPAID },
    { id: 'FN-0003', loanId: 'LN-12', memberId: 'STU-2', amountKurus: 1500, status: FineRecordStatus.PAID },
  ];
}

test('US-16: librarian marks an unpaid fine as PAID, audits it, and updates eligibility', async () => {
  const store = createInMemoryFineStore(sampleFines());

  const result = await settleFine(
    { fineId: 'FN-0002', status: 'PAID' },
    LIBRARIAN,
    { withTransaction: store.withTransaction, now: () => NOW },
  );

  assert.equal(result.fine.status, 'PAID');
  assert.equal(result.fine.settledBy, LIBRARIAN);
  assert.equal(result.fine.settledAt, NOW.toISOString());
  assert.equal(result.fine.reason, null);
  assert.equal(result.memberUnpaidTotalKurus, 4500);
  assert.equal(result.borrowingEligibleByFines, true);
  assert.ok(result.memberUnpaidTotalKurus <= BORROWING_FINE_THRESHOLD_KURUS);

  const audits = store.getAudits();
  assert.equal(audits.length, 1);
  assert.deepEqual(audits[0], {
    fineId: 'FN-0002',
    memberId: 'STU-1',
    previousStatus: 'UNPAID',
    newStatus: 'PAID',
    amountKurus: 2000,
    settledBy: LIBRARIAN,
    settledAt: NOW.toISOString(),
    reason: null,
  });
});

test('US-16: dropping unpaid total to exactly 50.00 TRY (5000 kurus) restores borrowing eligibility (BR-03)', async () => {
  const store = createInMemoryFineStore([
    { id: 'FN-1', loanId: 'LN-1', memberId: 'STU-9', amountKurus: 5000, status: FineRecordStatus.UNPAID },
    { id: 'FN-2', loanId: 'LN-2', memberId: 'STU-9', amountKurus: 1000, status: FineRecordStatus.UNPAID },
  ]);

  const result = await settleFine(
    { fineId: 'FN-2', status: 'WAIVED', reason: '  Library system outage on due date  ' },
    LIBRARIAN,
    { withTransaction: store.withTransaction, now: () => NOW },
  );

  assert.equal(result.fine.status, 'WAIVED');
  assert.equal(result.fine.reason, 'Library system outage on due date');
  assert.equal(result.memberUnpaidTotalKurus, 5000);
  assert.equal(result.borrowingEligibleByFines, true);
});

test('US-16: member remains ineligible when remaining unpaid fines stay above 50.00 TRY', async () => {
  const store = createInMemoryFineStore([
    { id: 'FN-1', loanId: 'LN-1', memberId: 'STU-9', amountKurus: 5500, status: FineRecordStatus.UNPAID },
    { id: 'FN-2', loanId: 'LN-2', memberId: 'STU-9', amountKurus: 500, status: FineRecordStatus.UNPAID },
  ]);

  const result = await settleFine(
    { fineId: 'FN-2', status: 'PAID', reason: 'Cash desk payment' },
    LIBRARIAN,
    { withTransaction: store.withTransaction, now: () => NOW },
  );

  assert.equal(result.fine.reason, 'Cash desk payment');
  assert.equal(result.memberUnpaidTotalKurus, 5500);
  assert.equal(result.borrowingEligibleByFines, false);
});

test('US-16: waiving a fine requires a non-empty string reason within length limit', async () => {
  const store = createInMemoryFineStore(sampleFines());

  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'WAIVED' }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'WAIVE_REASON_REQUIRED',
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'WAIVED', reason: '   ' }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'WAIVE_REASON_REQUIRED',
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'WAIVED', reason: 123 }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'INVALID_REASON',
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'WAIVED', reason: 'x'.repeat(501) }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'INVALID_REASON',
  );
});

test('US-16: rejects unknown fines, already settled fines, and invalid statuses or inputs', async () => {
  const store = createInMemoryFineStore(sampleFines());

  await assert.rejects(
    () => settleFine({ fineId: 'FN-9999', status: 'PAID' }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'FINE_NOT_FOUND',
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0003', status: 'PAID' }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'FINE_ALREADY_SETTLED',
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'UNPAID' }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'INVALID_FINE_STATUS',
  );
  await assert.rejects(
    () => settleFine({ fineId: ' ', status: 'PAID' }, LIBRARIAN, { withTransaction: store.withTransaction }),
    (err) => err instanceof FineSettlementError && err.code === 'INVALID_FINE_ID',
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'PAID' }, '', { withTransaction: store.withTransaction }),
    TypeError,
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'PAID' }, LIBRARIAN, {}),
    TypeError,
  );
  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'PAID' }, LIBRARIAN, { withTransaction: store.withTransaction, now: () => new Date('invalid') }),
    TypeError,
  );
});

test('US-16: transaction rolls back fine update when audit recording fails', async () => {
  const store = createInMemoryFineStore(sampleFines());
  const failingTransaction = (work) => store.withTransaction((tx) => work({
    ...tx,
    async recordFineAudit() {
      throw new Error('Audit storage unavailable');
    },
  }));

  await assert.rejects(
    () => settleFine({ fineId: 'FN-0001', status: 'PAID' }, LIBRARIAN, { withTransaction: failingTransaction, now: () => NOW }),
    /Audit storage unavailable/,
  );

  const all = await store.listAllFines();
  assert.equal(all.find((f) => f.id === 'FN-0001').status, 'UNPAID');
  assert.equal(store.getAudits().length, 0);
});

test('US-16: listFines filters by memberId and status and rejects invalid status', async () => {
  const store = createInMemoryFineStore(sampleFines());

  const stu1Unpaid = await listFines({ memberId: 'STU-1', status: 'UNPAID' }, { listAllFines: store.listAllFines });
  assert.equal(stu1Unpaid.length, 2);

  const paid = await listFines({ status: 'PAID' }, { listAllFines: store.listAllFines });
  assert.deepEqual(paid.map((f) => f.id), ['FN-0003']);

  await assert.rejects(
    () => listFines({ status: 'BOGUS' }, { listAllFines: store.listAllFines }),
    (err) => err instanceof FineSettlementError && err.code === 'INVALID_FINE_STATUS',
  );
  await assert.rejects(() => listFines({}, {}), TypeError);
});
