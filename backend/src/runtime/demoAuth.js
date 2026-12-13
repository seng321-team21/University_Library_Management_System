import { createHash, randomBytes } from 'node:crypto';
import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJsonBody, RequestBodyError } from '../http/staffRequest.js';
import { sendJson, sendProblem } from '../http/problem.js';

const COOKIE_NAME = 'unilib_demo';
const SESSION_SECONDS = 60 * 60;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const token = () => randomBytes(32).toString('base64url');
const digest = (value) => createHash('sha256').update(value).digest('hex');

function cookieToken(req) {
  return req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
}

function requestHost(req) {
  return req.socket.localPort === 80 ? '127.0.0.1' : `127.0.0.1:${req.socket.localPort}`;
}

function sameOrigin(req) {
  return req.headers.origin === `http://${requestHost(req)}`;
}

function sessionCookie(value, maxAge) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}

export async function createDemoAuth({ directory, accountIds, findPrincipal, now = Date.now }) {
  if (!directory || !isAbsolute(directory)) {
    throw new Error('Set UNILIB_DEMO_CREDENTIALS_DIR to a new absolute directory in a private location.');
  }
  const parent = await realpath(dirname(directory));
  const credentialDirectory = join(parent, basename(directory));
  const repository = await realpath(fileURLToPath(new URL('../../../', import.meta.url)));
  const fromRepository = relative(repository, credentialDirectory);
  if (fromRepository !== '..' && !fromRepository.startsWith(`..${sep}`) && !isAbsolute(fromRepository)) {
    throw new Error('The demo credential directory must be outside the repository.');
  }
  await mkdir(credentialDirectory, { mode: 0o700 });
  const credentials = new Map();
  for (const id of accountIds) {
    const credential = token();
    credentials.set(digest(credential), id);
    await writeFile(join(credentialDirectory, `${id}.token`), credential + '\n', { mode: 0o600, flag: 'wx' });
  }
  const sessions = new Map();

  function authenticate(req) {
    if (req.headers.authorization !== undefined) {
      const value = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization)?.[1];
      return value ? findPrincipal(credentials.get(digest(value))) : null;
    }

    const value = cookieToken(req);
    if (!TOKEN_PATTERN.test(value ?? '')) return null;
    if (req.method !== 'GET' && req.method !== 'HEAD' && !sameOrigin(req)) return null;
    const key = digest(value);
    const session = sessions.get(key);
    if (!session) return null;
    if (session.expiresAt <= now()) {
      sessions.delete(key);
      return null;
    }
    return findPrincipal(session.id);
  }

  async function handleRequest(req, res, pathname) {
    if (req.headers.host !== requestHost(req)) {
      sendProblem(res, 400, 'Bad Request', 'INVALID_DEMO_HOST', 'Open the demo using its 127.0.0.1 address.');
      return true;
    }
    if (req.headers.origin !== undefined && !sameOrigin(req)) {
      sendProblem(res, 403, 'Forbidden', 'INVALID_DEMO_ORIGIN', 'Use the demo from its own origin.');
      return true;
    }
    if (pathname !== '/demo/session') return false;

    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST' && req.method !== 'DELETE') {
      res.setHeader('Allow', 'POST, DELETE');
      sendProblem(res, 405, 'Method Not Allowed', 'METHOD_NOT_ALLOWED', 'This method is not supported on this resource.');
      return true;
    }
    if (!sameOrigin(req)) {
      sendProblem(res, 403, 'Forbidden', 'INVALID_DEMO_ORIGIN', 'Use the demo from its own origin.');
      return true;
    }

    try {
      if (req.method === 'DELETE') {
        const current = cookieToken(req);
        if (current) sessions.delete(digest(current));
        res.setHeader('Set-Cookie', sessionCookie('', 0));
        res.writeHead(204).end();
        return true;
      }
      const { account, credential } = await readJsonBody(req, { invalidCode: 'INVALID_SIGN_IN' });
      const accountId = typeof credential === 'string' && TOKEN_PATTERN.test(credential)
        ? credentials.get(digest(credential)) : undefined;
      if (!accountId || accountId !== account) {
        sendProblem(res, 401, 'Unauthorized', 'INVALID_DEMO_CREDENTIALS', 'The demo account or credential is invalid.');
        return true;
      }
      const current = cookieToken(req);
      if (current) sessions.delete(digest(current));
      const issuedAt = now();
      for (const [key, session] of sessions) {
        if (session.expiresAt <= issuedAt) sessions.delete(key);
      }
      const value = token();
      sessions.set(digest(value), { id: accountId, expiresAt: issuedAt + SESSION_SECONDS * 1000 });
      res.setHeader('Set-Cookie', sessionCookie(value, SESSION_SECONDS));
      const { id, role } = findPrincipal(accountId);
      sendJson(res, 200, { id, role });
    } catch (error) {
      if (!(error instanceof RequestBodyError)) throw error;
      sendProblem(res, 400, 'Bad Request', error.code, error.message);
    }
    return true;
  }

  return { authenticate, handleRequest };
}
