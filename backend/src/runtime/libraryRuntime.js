import { randomUUID } from 'node:crypto';
import { BookRepository, CopyStatus } from '../catalog/bookRepository.js';
import { CatalogAdminService } from '../catalog/catalogAdminService.js';
import { CheckoutError } from '../circulation/checkoutService.js';
import { createEligibilityCheck, isOpenLoan } from '../circulation/loanEligibility.js';
import { calculateFine, MemberType, toLibraryDate } from '../fines/fineCalculator.js';
import { FineRepository, FineService } from '../fines/fineService.js';
import { ReservationRepository, ReservationService } from '../reservations/reservationService.js';
import { createLoanPolicy } from './loanPolicy.js';

export function createLibraryRuntime({
  books = BookRepository.fromSeedFile(),
  principals = [],
  loans = [],
  reservations = new ReservationRepository(),
  policy = createLoanPolicy(),
  now = () => new Date(),
  beforeAudit = () => {},
} = {}) {
  const people = new Map(principals.map(({ id, name, role }) => [id, Object.freeze({
    id, name, role, memberType: MemberType[role],
  })]));
  let committed = {
    books: books.clone({ retainWithdrawn: true }),
    loans: new Map(loans.map((loan) => [loan.id, structuredClone(loan)])),
    reservations: reservations.clone(),
    fines: new FineRepository(),
    audits: [],
  };
  let writeQueue = Promise.resolve();

  const findPrincipal = (id) => people.get(id) ?? null;
  const findBorrower = (id) => {
    const principal = findPrincipal(id);
    return principal?.memberType ? principal : null;
  };
  const listMemberLoans = (snapshot, id) =>
    [...snapshot.loans.values()].filter((loan) => loan.borrowerId === id).map((loan) => structuredClone(loan));

  // Writers work on private copies. Readers keep using the previous snapshot
  // through every await, including audit validation just before publication.
  function withTransaction(work) {
    const result = writeQueue.then(async () => {
      const previous = committed;
      const draft = {
        books: previous.books.clone(),
        loans: structuredClone(previous.loans),
        reservations: previous.reservations.clone(),
        fines: previous.fines.clone(),
      };
      const events = [];
      let blockedCheckout;
      const audit = (action, fields) => events.push({ action, ...fields });
      const fineService = new FineService({ ...policy, repository: draft.fines, clock: now });
      const reservationService = new ReservationService({
        ...policy,
        books: draft.books,
        reservations: draft.reservations,
        clock: now,
        listMemberLoans: (id) => listMemberLoans(draft, id),
        checkEligibility: createEligibilityCheck({
          ...policy,
          listMemberLoans: (id) => listMemberLoans(draft, id),
          totalUnpaidKurus: (id) => fineService.totalUnpaidKurus(id),
        }),
        audit: (event) => audit('RESERVATION_TRANSITION', event),
      });
      const catalogAdminService = new CatalogAdminService({
        repository: draft.books,
        reservations: draft.reservations,
        audit: { record: (event) => events.push(event) },
        clock: now,
      });
      const tx = {
        findCopyByBarcode: (barcode) => draft.books.findCopyByBarcode(barcode),
        findBorrower,
        findPickupReservationForCopy: (barcode) => reservationService.findPickupReservationForCopy(barcode),
        checkEligibility: reservationService.checkEligibility,
        createLoan(fields) {
          if ([...draft.loans.values()].some((loan) => loan.barcode === fields.barcode && isOpenLoan(loan))) {
            throw new CheckoutError('COPY_UNAVAILABLE', 'This copy already has an open loan.');
          }
          const loan = { id: `LN-${randomUUID()}`, ...fields, returnedAt: null };
          draft.loans.set(loan.id, loan);
          return structuredClone(loan);
        },
        updateCopyStatus: (barcode, status) => draft.books.updateCopyStatus(barcode, status),
        fulfillReservation: (id, actorId, at) => reservationService.fulfillReservation(id, actorId, at),
        recordCheckoutAudit: (event) => audit('CHECKOUT', event),
        recordBlockedCheckoutAudit: (event) => { blockedCheckout = { action: 'CHECKOUT_BLOCKED', ...event }; },
        findLoanById: (id) => structuredClone(draft.loans.get(id) ?? null),
        assessReturnFine(loan, returnedAt, actorId) {
          const fine = fineService.recordFineForReturn({
            loanId: loan.id,
            memberId: loan.borrowerId,
            memberType: findBorrower(loan.borrowerId).memberType,
            dueDate: toLibraryDate(loan.dueDate),
            returnedAt,
          });
          if (fine) audit('FINE_ASSESSED', {
            fineId: fine.id, loanId: loan.id, memberId: fine.memberId, amountKurus: fine.amountKurus, actorId, returnedAt,
          });
          return fine;
        },
        markLoanReturned(id, returnedAt) {
          const loan = draft.loans.get(id);
          Object.assign(loan, { returnedAt, status: 'RETURNED' });
          return structuredClone(loan);
        },
        allocateReturnedCopy: (copy, at, actorId) => reservationService.allocateReturnedCopy(copy, at, actorId),
        recordReturnAudit: (event) => audit('RETURN', event),
        findFineById: (id) => draft.fines.findById(id),
        findFinesByMemberId: (id) => draft.fines.findByMemberId(id),
        updateFineSettlement: (id, fields) => draft.fines.updateSettlement(id, fields),
        recordFineAudit: (event) => audit('FINE_SETTLED', event),
      };

      for (const { barcode, nextReservation } of reservationService.expireOverdueReservations()) {
        const copyStatus = nextReservation ? CopyStatus.RESERVED : CopyStatus.AVAILABLE;
        draft.books.updateCopyStatus(barcode, copyStatus);
        audit('RESERVATION_COPY_EXPIRY', {
          barcode, previousCopyStatus: CopyStatus.RESERVED, copyStatus, at: now(),
        });
      }

      let value;
      try {
        value = await work(tx, reservationService, catalogAdminService);
      } catch (error) {
        if (blockedCheckout && error instanceof CheckoutError && error.code === 'MEMBER_INELIGIBLE') {
          await beforeAudit(structuredClone(blockedCheckout));
          committed = { ...previous, audits: [...previous.audits, blockedCheckout] };
        }
        throw error;
      }

      for (const event of events) await beforeAudit(structuredClone(event));
      committed = { ...draft, audits: [...previous.audits, ...events] };
      return value;
    });
    writeQueue = result.catch(() => {});
    return result;
  }

  const repository = {
    findBookById: (id) => committed.books.findBookById(id),
    findCopiesByBookId: (id) => committed.books.findCopiesByBookId(id),
    listBooks: () => committed.books.listBooks(),
    listCopies: () => committed.books.listCopies(),
  };

  const runCatalogWrite = (method) => (...args) =>
    withTransaction((_tx, _reservations, service) => service[method](...args));

  const catalogAdmin = {
    addBook: runCatalogWrite('addBook'),
    addCopies: runCatalogWrite('addCopies'),
    updateBook: runCatalogWrite('updateBook'),
    updateCopy: runCatalogWrite('updateCopy'),
    removeBook: runCatalogWrite('removeBook'),
    removeCopy: runCatalogWrite('removeCopy'),
  };

  function dashboardSnapshot() {
    const snapshot = committed;
    const service = new ReservationService({ books: snapshot.books, reservations: snapshot.reservations });
    return {
      now,
      listMemberLoans: (id) => listMemberLoans(snapshot, id),
      listMemberReservations: (id) => service.listMemberReservations(id),
      listMemberFines: (id) => snapshot.fines.findByMemberId(id),
      previewAccruedFineKurus(id, overdueLoanIds, asOf) {
        const memberType = findBorrower(id).memberType;
        return listMemberLoans(snapshot, id)
          .filter((loan) => overdueLoanIds.includes(loan.id))
          .reduce((sum, loan) => sum + calculateFine({
            ...policy, memberType, dueDate: toLibraryDate(loan.dueDate), returnedAt: asOf,
          }).amountKurus, 0);
      },
    };
  }

  return {
    findPrincipal,
    expireReservations: () => withTransaction(() => undefined),
    getAuditRecords: () => structuredClone(committed.audits),
    appOptions(authenticate) {
      return {
        repository,
        catalogAdmin: { authenticate, service: catalogAdmin },
        circulation: {
          authenticate,
          checkout: { withTransaction, getDueDate: policy.getDueDate, now },
          checkin: { withTransaction, now },
          dashboard: { snapshot: dashboardSnapshot },
        },
        reservations: {
          authenticate,
          placeReservation: (input) => withTransaction((_tx, service) => service.placeReservation(input)),
        },
        fineSettlement: { authenticate, withTransaction, listAllFines: () => committed.fines.list(), now },
        borrowingHistory: {
          authenticate,
          snapshot: dashboardSnapshot,
          findMember: findBorrower,
        },
        overdueLoans: {
          authenticate,
          listLoans: () => structuredClone([...committed.loans.values()]),
          findMember: findBorrower,
          findBook: repository.findBookById,
          now,
        },
      };
    },
  };
}
