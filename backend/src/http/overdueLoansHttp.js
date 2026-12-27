import { listOverdueLoans, OverdueLoansError } from '../reports/overdueLoansService.js';
import { sendJson, sendProblem } from './problem.js';
import { authorizeRoles } from './staffRequest.js';

const ALLOWED_ROLES = ['LIBRARIAN', 'ADMIN'];

/**
 * HTTP handler for US-20 overdue loans report:
 *  - GET /api/v1/reports/overdue-loans?sort=daysOverdue|dueDate&order=asc|desc
 */
export function createOverdueLoansHandler({ authenticate, listLoans, findMember, findBook, now } = {}) {
  if (typeof authenticate !== 'function' || typeof listLoans !== 'function') {
    return undefined;
  }

  return async (req, res, pathname, searchParams) => {
    if (!/^\/api\/v1\/reports\/overdue-loans\/?$/.test(pathname)) return false;

    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', `${req.method} is not supported on this resource.`);
      return true;
    }

    try {
      const principal = await authorizeRoles(req, res, authenticate, ALLOWED_ROLES);
      if (!principal) return true;

      const sort = searchParams.get('sort') ?? undefined;
      const order = searchParams.get('order') ?? undefined;
      const report = await listOverdueLoans({ sort, order }, { listLoans, findMember, findBook, now });
      sendJson(res, 200, report);
      return true;
    } catch (error) {
      if (error instanceof OverdueLoansError) {
        sendProblem(res, 400, 'Bad Request', error.code, error.message);
      } else {
        console.error(error);
        sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
      }
      return true;
    }
  };
}
