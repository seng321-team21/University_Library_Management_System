import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, stat, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { createDemoAuth } from '../src/runtime/demoAuth.js';
import { createLibraryRuntime } from '../src/runtime/libraryRuntime.js';

const MEMBER = { id: 'DEMO-AUDIT', name: 'Demo Audit Member', role: 'STUDENT' };

test('demo authentication rejects a credential directory reached through a symlink into the repository', async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), 'unilib-auth-path-'));
  const repository = fileURLToPath(new URL('../../', import.meta.url));
  const link = join(temporary, 'worktree');
  const directoryName = '.demo-audit-' + randomUUID();
  t.after(async () => {
    await rm(join(repository, directoryName), { force: true, recursive: true });
    await rm(temporary, { force: true, recursive: true });
  });
  await symlink(repository, link, 'dir');
  // No accounts are provisioned even if the directory validation regresses.
  await assert.rejects(createDemoAuth({
    directory: join(link, directoryName), accountIds: [], findPrincipal: () => null,
  }), /outside the repository/);
  await assert.rejects(stat(join(repository, directoryName)), { code: 'ENOENT' });
});

test('a replaced session is invalid and a demo browser session expires at the one-hour boundary', { timeout: 10000 }, async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), 'unilib-auth-session-'));
  t.after(() => rm(temporary, { force: true, recursive: true }));
  const directory = join(temporary, 'credentials');
  let now = 0;
  const runtime = createLibraryRuntime({ principals: [MEMBER] });
  const demoAuth = await createDemoAuth({
    directory, accountIds: [MEMBER.id], findPrincipal: runtime.findPrincipal, now: () => now,
  });
  const server = createApp({ ...runtime.appOptions(demoAuth.authenticate), demoAuth });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const credential = (await readFile(join(directory, MEMBER.id + '.token'), 'utf8')).trim();

  async function signIn(previousCookie) {
    const headers = { Origin: origin, 'Content-Type': 'application/json' };
    if (previousCookie) headers.Cookie = previousCookie;
    const response = await fetch(origin + '/demo/session', {
      method: 'POST', headers, body: JSON.stringify({ account: MEMBER.id, credential }),
    });
    assert.equal(response.status, 200);
    await response.json();
    return response.headers.get('set-cookie').split(';')[0];
  }

  async function dashboardStatus(cookie) {
    const response = await fetch(origin + '/api/v1/me/dashboard', { headers: { Cookie: cookie } });
    await response.json();
    return response.status;
  }

  const original = await signIn();
  assert.equal(await dashboardStatus(original), 200);
  const replacement = await signIn(original);
  assert.equal(await dashboardStatus(original), 401);
  now = 3_599_999;
  assert.equal(await dashboardStatus(replacement), 200);
  now = 3_600_000;
  assert.equal(await dashboardStatus(replacement), 401);
  assert.equal(await dashboardStatus(replacement), 401);
});
