import { FineSettlementError, listFines, settleFine } from '../fines/fineSettlementService.js';
import { sendJson, sendProblem } from './problem.js';
import { authorizeRoles, decodePathSegment, readJsonBody, RequestBodyError } from './staffRequest.js';

const ALLOWED_ROLES = ['LIBRARIAN'];

const SETTLEMENT_PROBLEMS = new Map([
  ['FINE_NOT_FOUND', [404, 'Not Found']],
  ['FINE_ALREADY_SETTLED', [409, 'Conflict']],
  ['INVALID_FINE_ID', [400, 'Bad Request']],
  ['INVALID_FINE_STATUS', [400, 'Bad Request']],
  ['WAIVE_REASON_REQUIRED', [400, 'Bad Request']],
  ['INVALID_REASON', [400, 'Bad Request']],
]);

/**
 * HTTP handler for US-16 fine listing and settlement:
 *  - GET  /api/v1/fines
 *  - POST /api/v1/fines/{fineId}/settle
 */
export function createFineSettlementHandler({ authenticate, withTransaction, listAllFines, now } = {}) {
  if (typeof authenticate !== 'function' || typeof withTransaction !== 'function' || typeof listAllFines !== 'function') {
    return undefined;
  }

  return async (req, res, pathname, searchParams) => {
    const isList = /^\/api\/v1\/fines\/?$/.test(pathname);
    const settleMatch = pathname.match(/^\/api\/v1\/fines\/([^/]+)\/settle\/?$/);
    if (!isList && !settleMatch) return false;

    res.setHeader('Cache-Control', 'no-store');
    const expectedMethod = isList ? 'GET' : 'POST';
    if (req.method !== expectedMethod) {
      res.setHeader('Allow', expectedMethod);
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', `${req.method} is not supported on this resource.`);
      return true;
    }

    try {
      const principal = await authorizeRoles(req, res, authenticate, ALLOWED_ROLES);
      if (!principal) return true;

      if (isList) {
        const memberId = searchParams.get('memberId') ?? undefined;
        const status = searchParams.get('status') ?? undefined;
        const fines = await listFines({ memberId, status }, { listAllFines });
        sendJson(res, 200, { fines, count: fines.length });
        return true;
      }

      const fineId = decodePathSegment(settleMatch[1]);
      if (!fineId) {
        sendProblem(res, 400, 'Bad Request', 'INVALID_FINE_ID', 'Provide a valid fine identifier.');
        return true;
      }

      const body = await readJsonBody(req, { invalidCode: 'INVALID_FINE_INPUT' });
      const unknownKeys = Object.keys(body).filter((key) => key !== 'status' && key !== 'reason');
      if (unknownKeys.length > 0) {
        sendProblem(res, 400, 'Bad Request', 'INVALID_FINE_INPUT', `Unexpected field(s): ${unknownKeys.join(', ')}.`);
        return true;
      }

      const result = await settleFine(
        { fineId, status: body.status, reason: body.reason },
        principal.id,
        { withTransaction, now },
      );
      sendJson(res, 200, result);
      return true;
    } catch (error) {
      if (error instanceof RequestBodyError) {
        sendProblem(res, 400, 'Bad Request', error.code, error.message);
      } else if (error instanceof FineSettlementError && SETTLEMENT_PROBLEMS.has(error.code)) {
        const [status, title] = SETTLEMENT_PROBLEMS.get(error.code);
        sendProblem(res, status, title, error.code, error.message);
      } else {
        console.error(error);
        sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
      }
      return true;
    }
  };
}
