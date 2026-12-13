import { CatalogError } from '../catalog/catalogAdminService.js';
import { sendJson, sendProblem } from './problem.js';

const MAX_BODY_BYTES = 64 * 1024;
const LIBRARIAN = 'LIBRARIAN';

const PROBLEMS = new Map([
  ['INVALID_BOOK_INPUT', [400, 'Bad Request']],
  ['INVALID_COPY_INPUT', [400, 'Bad Request']],
  ['INVALID_BOOK_ID', [400, 'Bad Request']],
  ['INVALID_BARCODE', [400, 'Bad Request']],
  ['BOOK_NOT_FOUND', [404, 'Book Not Found']],
  ['COPY_NOT_FOUND', [404, 'Copy Not Found']],
  ['DUPLICATE_ISBN', [409, 'Conflict']],
  ['DUPLICATE_BARCODE', [409, 'Conflict']],
  ['COPY_IN_CIRCULATION', [409, 'Conflict']],
  ['BOOK_HAS_COPIES_IN_CIRCULATION', [409, 'Conflict']],
  ['BOOK_HAS_ACTIVE_RESERVATIONS', [409, 'Conflict']],
]);

class BodyError extends Error {}

async function readJson(req) {
  const mediaType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') throw new BodyError('Send the request body as application/json.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      req.resume();
      throw new BodyError('Request body is too large.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new BodyError('Request body is not valid JSON.');
  }
}

function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/**
 * Matches the catalog management routes (US-03, US-04). Returns the route and
 * the methods it supports, or null when the path is not a management route.
 *  POST   /books                     add a book with copies   (US-03)
 *  PATCH  /books/{bookId}            edit book details        (US-04)
 *  DELETE /books/{bookId}            remove a book            (US-04)
 *  POST   /books/{bookId}/copies     add copies to a book     (US-03/04)
 *  PATCH  /copies/{barcode}          edit a copy              (US-04)
 *  DELETE /copies/{barcode}          remove a copy            (US-04)
 * GET /books/{bookId} (US-06) stays in app.js.
 */
export function matchCatalogAdminRoute(pathname) {
  if (/^\/api\/v1\/books\/?$/.test(pathname)) return { route: 'books', methods: ['POST'] };
  let m = pathname.match(/^\/api\/v1\/books\/([^/]+)\/copies\/?$/);
  if (m) return { route: 'bookCopies', id: m[1], methods: ['POST'] };
  m = pathname.match(/^\/api\/v1\/books\/([^/]+)\/?$/);
  if (m) return { route: 'book', id: m[1], methods: ['PATCH', 'DELETE'] };
  m = pathname.match(/^\/api\/v1\/copies\/([^/]+)\/?$/);
  if (m) return { route: 'copy', id: m[1], methods: ['PATCH', 'DELETE'] };
  return null;
}

/**
 * Provisional until US-01 (login) and US-02 (roles) are merged: the caller
 * supplies `authenticate(req)` that returns a verified { id, role } or null.
 * Without it the routes stay inactive. Only LIBRARIAN may manage the catalog.
 *
 * The returned handler resolves to true when it answered the request.
 */
export function createCatalogAdminHandler({ authenticate, service }) {
  if (typeof authenticate !== 'function' || !service) return undefined;

  return async (req, res, pathname) => {
    const match = matchCatalogAdminRoute(pathname);
    if (!match) return false;
    const publicRead = match.route === 'books' || match.route === 'book';
    if (publicRead && req.method === 'GET') return false;
    if (!match.methods.includes(req.method)) {
      const methods = publicRead ? ['GET', ...match.methods] : match.methods;
      res.setHeader('Allow', methods.join(', '));
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', `${req.method} is not supported on this resource.`);
      return true;
    }

    res.setHeader('Cache-Control', 'no-store');
    try {
      const principal = await authenticate(req);
      if (typeof principal?.id !== 'string' || principal.id.trim() === '') {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendProblem(res, 401, 'Unauthorized', 'AUTHENTICATION_REQUIRED', 'Valid authentication is required.');
        return true;
      }
      if (principal.role !== LIBRARIAN) {
        sendProblem(res, 403, 'Forbidden', 'FORBIDDEN_ROLE', 'Only librarians can manage the catalog.');
        return true;
      }

      const id = match.id === undefined ? undefined : decodeSegment(match.id);
      if (match.id !== undefined && id === null) {
        const code = match.route === 'copy' ? 'INVALID_BARCODE' : 'INVALID_BOOK_ID';
        sendProblem(res, 400, 'Bad Request', code, 'Malformed identifier in the path.');
        return true;
      }
      const actor = principal.id;

      if (match.route === 'books') {
        const detail = await service.addBook(await readJson(req), actor);
        res.setHeader('Location', `/api/v1/books/${encodeURIComponent(detail.id)}`);
        sendJson(res, 201, detail);
      } else if (match.route === 'bookCopies') {
        sendJson(res, 201, await service.addCopies(id, await readJson(req), actor));
      } else if (match.route === 'book' && req.method === 'PATCH') {
        sendJson(res, 200, await service.updateBook(id, await readJson(req), actor));
      } else if (match.route === 'book') {
        await service.removeBook(id, actor);
        res.writeHead(204).end();
      } else if (req.method === 'PATCH') {
        sendJson(res, 200, await service.updateCopy(id, await readJson(req), actor));
      } else {
        await service.removeCopy(id, actor);
        res.writeHead(204).end();
      }
    } catch (error) {
      if (error instanceof BodyError) {
        const code = match.route === 'copy' || match.route === 'bookCopies' ? 'INVALID_COPY_INPUT' : 'INVALID_BOOK_INPUT';
        sendProblem(res, 400, 'Bad Request', code, error.message);
      } else if (error instanceof CatalogError && PROBLEMS.has(error.code)) {
        const [status, title] = PROBLEMS.get(error.code);
        sendProblem(res, status, title, error.code, error.message);
      } else {
        console.error(error);
        sendProblem(res, 500, 'Internal Server Error', 'INTERNAL_ERROR', 'Unexpected internal system error.');
      }
    }
    return true;
  };
}
