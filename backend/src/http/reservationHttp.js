import { ReservationError } from '../reservations/reservationService.js';
import { sendJson, sendProblem } from './problem.js';
import { authorizeRoles, isNonEmptyString, readJsonBody, RequestBodyError } from './staffRequest.js';

export function createReservationHandler({ authenticate, placeReservation }) {
  return async (req, res, pathname) => {
    if (!/^\/api\/v1\/reservations\/?$/.test(pathname)) return false;

    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', 'This method is not supported on this resource.');
      return true;
    }

    try {
      const member = await authorizeRoles(req, res, authenticate, ['STUDENT', 'ACADEMIC_STAFF']);
      if (!member) return true;
      const body = await readJsonBody(req, { invalidCode: 'INVALID_RESERVATION' });
      if (!isNonEmptyString(body.bookId) || Object.keys(body).length !== 1) {
        throw new RequestBodyError('INVALID_RESERVATION', 'Provide a JSON object with only a bookId.');
      }
      const reservation = await placeReservation({ bookId: body.bookId, memberId: member.id, memberType: member.role });
      sendJson(res, 201, reservation);
    } catch (error) {
      if (error instanceof ReservationError) {
        const title = { 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict' }[error.status];
        sendProblem(res, error.status, title, error.code, error.message, error.details);
      } else if (error instanceof RequestBodyError) {
        sendProblem(res, 400, 'Bad Request', error.code, error.message);
      } else {
        sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
      }
    }
    return true;
  };
}
