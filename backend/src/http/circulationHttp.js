import { CopyStatus } from '../catalog/bookRepository.js';
import { checkoutCopy, CheckoutError } from '../circulation/checkoutService.js';
import { checkinCopy, CheckinError } from '../circulation/checkinService.js';
import { getMemberDashboard } from '../dashboard/dashboardService.js';
import { sendJson, sendProblem } from './problem.js';

const MAX_CHECKOUT_BYTES = 4096;
const SERVICE_PROBLEMS = new Map([
  ['COPY_NOT_FOUND', [404, 'Not Found', 'No copy matches this barcode.']],
  ['BORROWER_NOT_FOUND', [404, 'Not Found', 'No member matches this identifier.']],
  ['LOAN_NOT_FOUND', [404, 'Not Found', 'No loan matches this identifier.']],
  ['COPY_UNAVAILABLE', [409, 'Conflict', 'This copy is unavailable for checkout.']],
  ['LOAN_ALREADY_RETURNED', [409, 'Conflict', 'This loan has already been returned.']],
  ['LOAN_NOT_OPEN', [409, 'Conflict', 'This loan is closed for check-in.']],
  ['LOAN_COPY_MISMATCH', [409, 'Conflict', 'The copy linked to this loan cannot be checked in.']],
  ['MEMBER_INELIGIBLE', [403, 'Forbidden', 'This member is ineligible for checkout.']],
]);
// Display order also selects the primary code when multiple reasons apply.
const ELIGIBILITY_REASONS = ['LOAN_LIMIT_REACHED', 'UNPAID_FINES', 'OVERDUE_LOANS'];

function isIdentifier(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

async function readCheckoutRequest(req) {
  const mediaType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') return null;

  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_CHECKOUT_BYTES) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
  if (!isIdentifier(body?.barcode) || !isIdentifier(body.borrowerId) || Object.keys(body).length !== 2) return null;
  return { barcode: body.barcode, borrowerId: body.borrowerId };
}

function readLoanId(segment) {
  try {
    const id = decodeURIComponent(segment);
    return isIdentifier(id) && !id.includes('/') ? id : null;
  } catch {
    return null;
  }
}

function loanResponse({ id, bookId, borrowerId, barcode, status, checkoutDate, dueDate, returnedAt }) {
  return { id, bookId, borrowerId, barcode, status, checkoutDate, dueDate, returnedAt };
}

function fineResponse(fine) {
  if (fine === null) return null;
  const { id, status, amountKurus, chargeableDays, dailyRateKurus } = fine;
  return { id, status, amountKurus, chargeableDays, dailyRateKurus };
}

/**
 * Provisional until the API and auth contracts are approved. The caller supplies
 * authentication that returns a verified { id, role } or null and the existing
 * service dependencies. Each route requires its dependencies to be configured.
 */
export function createCirculationHandler({ authenticate, checkout, checkin, dashboard }) {
  if (typeof authenticate !== 'function') return undefined;

  const canCheckout = typeof checkout?.withTransaction === 'function' && typeof checkout.getDueDate === 'function';
  const canCheckin = typeof checkin?.withTransaction === 'function';
  const canDashboard = typeof dashboard?.snapshot === 'function' || (typeof dashboard?.listMemberLoans === 'function'
    && typeof dashboard.listMemberReservations === 'function'
    && typeof dashboard.listMemberFines === 'function'
    && typeof dashboard.previewAccruedFineKurus === 'function');

  return async (req, res, pathname) => {
    const isCheckout = canCheckout && /^\/api\/v1\/loans\/checkout\/?$/.test(pathname);
    const returnMatch = canCheckin && pathname.match(/^\/api\/v1\/loans\/([^/]+)\/return\/?$/);
    const isDashboard = canDashboard && /^\/api\/v1\/me\/dashboard\/?$/.test(pathname);
    if (!isCheckout && !returnMatch && !isDashboard) return false;

    res.setHeader('Cache-Control', 'no-store');
    const method = isCheckout ? 'POST' : returnMatch ? 'PUT' : 'GET';
    if (req.method !== method) {
      res.setHeader('Allow', method);
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', 'This method is not supported on this resource.');
      return true;
    }

    try {
      const principal = await authenticate(req);
      if (!isIdentifier(principal?.id)) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendProblem(res, 401, 'Unauthorized', 'AUTHENTICATION_REQUIRED', 'Valid authentication is required.');
        return true;
      }
      const { role } = principal;
      const authorized = isDashboard ? role === 'STUDENT' || role === 'ACADEMIC_STAFF' : role === 'LIBRARIAN';
      if (!authorized) {
        sendProblem(res, 403, 'Forbidden', 'FORBIDDEN_ROLE', 'Your role cannot access this resource.');
        return true;
      }

      if (isCheckout) {
        const input = await readCheckoutRequest(req);
        if (!input) {
          sendProblem(res, 400, 'Bad Request', 'INVALID_CHECKOUT', 'Provide a JSON object with a barcode and borrowerId.');
        } else {
          const loan = await checkoutCopy(input, principal.id, checkout);
          sendJson(res, 201, { loan: loanResponse(loan), copyStatus: CopyStatus.ON_LOAN });
        }
      } else if (returnMatch) {
        const loanId = readLoanId(returnMatch[1]);
        if (!loanId) {
          sendProblem(res, 400, 'Bad Request', 'INVALID_LOAN_ID', 'Provide a valid loan identifier.');
        } else {
          const { loan, copyStatus, fine } = await checkinCopy(loanId, principal.id, checkin);
          sendJson(res, 200, { loan: loanResponse(loan), copyStatus, fine: fineResponse(fine) });
        }
      } else {
        const snapshot = dashboard.snapshot?.() ?? dashboard;
        sendJson(res, 200, await getMemberDashboard(principal.id, snapshot));
      }
    } catch (error) {
      const isServiceError = isCheckout ? error instanceof CheckoutError : returnMatch && error instanceof CheckinError;
      const problem = isServiceError ? SERVICE_PROBLEMS.get(error.code) : undefined;
      if (problem) {
        const [status, title, detail] = problem;
        let { code } = error;
        let reasons;
        if (code === 'MEMBER_INELIGIBLE' && Array.isArray(error.reasons)) {
          const recognized = ELIGIBILITY_REASONS.filter((reason) => error.reasons.includes(reason));
          code = recognized[0] ?? code;
          if (recognized.length > 1) reasons = recognized;
        }
        sendProblem(res, status, title, code, detail, reasons);
      } else {
        sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
      }
    }
    return true;
  };
}
