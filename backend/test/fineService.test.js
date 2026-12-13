import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MemberType } from '../src/fines/fineCalculator.js';
import { FineRepository, FineService, FineStatus } from '../src/fines/fineService.js';

const fixedClock = () => new Date('2026-12-04T12:00:00+03:00');
const newService = (options = {}) => new FineService({ clock: fixedClock, ...options });

const overdueReturn = (overrides = {}) => ({
  loanId: 'LN-1',
  memberId: 'MB-1',
  memberType: MemberType.STUDENT,
  dueDate: '2026-12-01',
  returnedAt: '2026-12-04T12:00:00+03:00',
  ...overrides,
});

test('TC-15-11 an overdue check-in creates an UNPAID fine record', () => {
  const service = newService();
  const fine = service.recordFineForReturn(overdueReturn());
  assert.equal(fine.id, 'FN-0001');
  assert.equal(fine.loanId, 'LN-1');
  assert.equal(fine.memberId, 'MB-1');
  assert.equal(fine.chargeableDays, 3);
  assert.equal(fine.amountKurus, 1500);
  assert.equal(fine.status, FineStatus.UNPAID);
  assert.equal(fine.createdAt, '2026-12-04T09:00:00.000Z');
});

test('no fine record is created for an on-time return (BR-15-9)', () => {
  const service = newService();
  const fine = service.recordFineForReturn(overdueReturn({ returnedAt: '2026-12-01T18:00:00+03:00' }));
  assert.equal(fine, null);
  assert.equal(service.totalUnpaidKurus('MB-1'), 0);
});

test('closed days configured on the service are not charged', () => {
  const service = newService({ closedDays: ['2026-12-03'] });
  assert.equal(service.recordFineForReturn(overdueReturn()).amountKurus, 1000);
});

test('rates configured on the service are used (rate at check-in time)', () => {
  const service = newService({ dailyRatesKurus: { [MemberType.STUDENT]: 1000, [MemberType.ACADEMIC_STAFF]: 300 } });
  assert.equal(service.recordFineForReturn(overdueReturn()).amountKurus, 3000);
});

test('a loan is never fined twice', () => {
  const service = newService();
  const first = service.recordFineForReturn(overdueReturn());
  const second = service.recordFineForReturn(overdueReturn({ returnedAt: '2026-12-10T12:00:00+03:00' }));
  assert.deepEqual(second, first);
  assert.equal(service.repository.findByMemberId('MB-1').length, 1);
});

test('totalUnpaidKurus sums only UNPAID fines of that member (input for US-08)', () => {
  const repository = new FineRepository();
  const service = newService({ repository });
  service.recordFineForReturn(overdueReturn({ loanId: 'LN-1' }));
  service.recordFineForReturn(overdueReturn({ loanId: 'LN-2', dueDate: '2026-12-03' }));
  service.recordFineForReturn(overdueReturn({ loanId: 'LN-3', memberId: 'MB-2' }));
  repository.add({ loanId: 'LN-4', memberId: 'MB-1', amountKurus: 9900, status: FineStatus.PAID });

  assert.equal(service.totalUnpaidKurus('MB-1'), 1500 + 500);
  assert.equal(service.totalUnpaidKurus('MB-2'), 1500);
  assert.equal(service.totalUnpaidKurus('MB-404'), 0);
});

test('repository returns copies so stored fines cannot be changed from outside', () => {
  const service = newService();
  const fine = service.recordFineForReturn(overdueReturn());
  fine.amountKurus = 0;
  assert.equal(service.repository.findByLoanId('LN-1').amountKurus, 1500);
  assert.equal(service.repository.findByLoanId('LN-404'), null);
});

test('missing loan or member id is rejected', () => {
  const service = newService();
  assert.throws(() => service.recordFineForReturn(overdueReturn({ loanId: undefined })), TypeError);
  assert.throws(() => service.recordFineForReturn(overdueReturn({ memberId: '' })), TypeError);
});

test('default service uses the real clock and default rates', () => {
  const service = new FineService();
  const fine = service.recordFineForReturn(overdueReturn());
  assert.equal(fine.amountKurus, 1500);
  assert.ok(!Number.isNaN(Date.parse(fine.createdAt)));
});
