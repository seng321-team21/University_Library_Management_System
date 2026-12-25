import { DEFAULT_HISTORY_LIMIT, getBorrowingHistory, MAX_HISTORY_LIMIT } from '../dashboard/borrowingHistoryService.js';
import { sendJson, sendProblem } from './problem.js';
import { authorizeRoles, decodePathSegment } from './staffRequest.js';

const MEMBER_ROLES = ['STUDENT', 'ACADEMIC_STAFF'];
// Individual histories are personal data (NFR-08): only circulation staff may
// look up another member. Admins work with aggregate reports instead.
const STAFF_ROLES = ['LIBRARIAN'];
const MEMBER_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

function readLimit(searchParams) {
  const raw = searchParams.get('limit');
  if (raw === null) return DEFAULT_HISTORY_LIMIT;
  if (!/^\d{1,3}$/.test(raw)) return null;
  const limit = Number(raw);
  return limit >= 1 && limit <= MAX_HISTORY_LIMIT ? limit : null;
}

/**
 * US-18 routes:
 *  GET /api/v1/me/loans/history                  the signed-in member's own history
 *  GET /api/v1/members/{memberId}/loans/history  a librarian looking up a member
 *
 * `snapshot()` returns { listMemberLoans, listMemberFines } read from one
 * committed state; `findMember(id)` returns the borrower or null.
 */
export function createBorrowingHistoryHandler({ authenticate, snapshot, findMember }) {
  if (typeof authenticate !== 'function' || typeof snapshot !== 'function' || typeof findMember !== 'function') {
    return undefined;
  }

  return async (req, res, pathname, searchParams) => {
    const own = /^\/api\/v1\/me\/loans\/history\/?$/.test(pathname);
    const staffMatch = !own && pathname.match(/^\/api\/v1\/members\/([^/]+)\/loans\/history\/?$/);
    if (!own && !staffMatch) return false;

    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', 'This method is not supported on this resource.');
      return true;
    }

    try {
      const principal = await authorizeRoles(req, res, authenticate, own ? MEMBER_ROLES : STAFF_ROLES);
      if (!principal) return true;

      let memberId = principal.id;
      if (staffMatch) {
        memberId = decodePathSegment(staffMatch[1]);
        if (!memberId || !MEMBER_ID_PATTERN.test(memberId)) {
          sendProblem(res, 400, 'Bad Request', 'INVALID_MEMBER_ID', 'Member id may only contain letters, digits and dashes.');
          return true;
        }
        if (!findMember(memberId)) {
          sendProblem(res, 404, 'Not Found', 'MEMBER_NOT_FOUND', 'No member matches this identifier.');
          return true;
        }
      }

      const limit = readLimit(searchParams ?? new URLSearchParams());
      if (limit === null) {
        sendProblem(res, 400, 'Bad Request', 'INVALID_LIMIT', `limit must be a whole number from 1 to ${MAX_HISTORY_LIMIT}.`);
        return true;
      }

      sendJson(res, 200, await getBorrowingHistory(memberId, { ...snapshot(), limit }));
    } catch (error) {
      console.error(error);
      sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
    }
    return true;
  };
}
