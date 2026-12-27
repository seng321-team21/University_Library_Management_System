import { sendProblem } from './problem.js';

const DEFAULT_MAX_BODY_BYTES = 4096;

export class RequestBodyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RequestBodyError';
    this.code = code;
  }
}

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function decodePathSegment(segment) {
  try {
    const decoded = decodeURIComponent(segment);
    return isNonEmptyString(decoded) && !decoded.includes('/') ? decoded : null;
  } catch {
    return null;
  }
}

/**
 * Authenticates the request and enforces that the caller holds one of `allowedRoles`.
 * Sends a 401 or 403 Problem response and returns null when access is denied.
 */
export async function authorizeRoles(req, res, authenticate, allowedRoles) {
  const principal = await authenticate(req);
  if (!isNonEmptyString(principal?.id)) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    sendProblem(res, 401, 'Unauthorized', 'AUTHENTICATION_REQUIRED', 'Valid authentication is required.');
    return null;
  }
  if (!allowedRoles.includes(principal.role)) {
    sendProblem(res, 403, 'Forbidden', 'FORBIDDEN_ROLE', 'Your role cannot access this resource.');
    return null;
  }
  return principal;
}

/**
 * Reads and parses a strict JSON object request body within `maxBytes`.
 */
export async function readJsonBody(req, { maxBytes = DEFAULT_MAX_BODY_BYTES, invalidCode = 'INVALID_INPUT' } = {}) {
  const mediaType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    throw new RequestBodyError(invalidCode, 'Send the request body as application/json.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) {
      req.resume();
      throw new RequestBodyError(invalidCode, 'Request body exceeds the maximum allowed size.');
    }
    chunks.push(chunk);
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestBodyError(invalidCode, 'Request body is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new RequestBodyError(invalidCode, 'Request body must be a JSON object.');
  }
  return parsed;
}
