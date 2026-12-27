import { createApp } from './app.js';
import { createDemoAuth } from './runtime/demoAuth.js';
import { DEMO_PRINCIPALS, demoRecords } from './runtime/demoData.js';
import { createLibraryRuntime } from './runtime/libraryRuntime.js';
import { createLoanPolicy } from './runtime/loanPolicy.js';

const port = Number(process.env.PORT ?? 8080);
const demoEnabled = process.env.UNILIB_DEMO_AUTH === '1';
const containerDemo = process.env.UNILIB_DEMO_CONTAINER === '1';
if (containerDemo && !demoEnabled) {
  throw new Error('UNILIB_DEMO_CONTAINER requires UNILIB_DEMO_AUTH=1.');
}
const closedDays = process.env.UNILIB_CLOSED_DAYS?.trim();
const policy = createLoanPolicy({
  loanPeriodDays: process.env.UNILIB_LOAN_PERIOD_DAYS === undefined ? undefined : Number(process.env.UNILIB_LOAN_PERIOD_DAYS),
  closedDays: closedDays ? closedDays.split(',').map((day) => day.trim()) : [],
});
const runtime = createLibraryRuntime({ policy, ...(demoEnabled ? demoRecords(policy, new Date()) : {}) });
const demoAuth = demoEnabled ? await createDemoAuth({
  directory: process.env.UNILIB_DEMO_CREDENTIALS_DIR,
  accountIds: DEMO_PRINCIPALS.map(({ id }) => id),
  findPrincipal: runtime.findPrincipal,
}) : null;
// Compose publishes the container listener on the host's loopback only.
const demoHost = demoEnabled ? (containerDemo ? '0.0.0.0' : '127.0.0.1') : undefined;
const server = createApp({ ...runtime.appOptions(demoAuth?.authenticate ?? (() => null)), demoAuth });

process.once('SIGINT', () => server.close());
process.once('SIGTERM', () => server.close());

server.listen(port, demoHost, () => {
  const address = `http://127.0.0.1:${server.address().port}`;
  console.log(`UniLib API listening on ${address}/api/v1`);
  console.log(`Book availability page: ${address}/?bookId=BK-1042`);
  if (demoEnabled) console.log(`Demo sign-in: ${address}/demo.html`);
});

if (demoEnabled) {
  const expiryTimer = setInterval(() => {
    runtime.expireReservations().catch(() => console.error('Could not process demo reservation expiry.'));
  }, 30_000);
  expiryTimer.unref();
  server.once('close', () => clearInterval(expiryTimer));
}
