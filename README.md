# University Library Management System

Web-based University Library Management System and OpenAPI contract for SENG 321.

## Run with Docker

Requirements: Docker Desktop (or Docker Engine with the Compose plugin).

From the repository root:

```bash
docker compose up --build
```

The catalog and demo are served at `http://127.0.0.1:8080/`. Open
`http://127.0.0.1:8080/demo.html` to sign in. In another terminal, read the
generated token for a demo account (do not commit or share the token):

```bash
docker compose exec -T backend cat /tmp/unilib-demo-credentials/DEMO-LIBRARIAN.token
docker compose exec -T backend cat /tmp/unilib-demo-credentials/DEMO-STUDENT.token
```

Use the matching account ID and token on the sign-in page. The accounts and
walkthrough below also apply to Docker. Compose publishes the port on host
loopback only; use the numeric `127.0.0.1` address, not a LAN address. The
container uses an explicit demo-only listener mode with the existing Host,
Origin, role and session checks. The tokens are generated in a private tmpfs
directory and change on restart. Demo data is process-local and resets on
restart; this is not production authentication or persistent storage.

Stop with `Ctrl+C`, then run `docker compose down` to remove the container.
For automated verification on a **fresh** Compose instance, run
`python backend/e2e/docker_smoke.py` after installing Playwright and Chromium
as described in the [localization guide](docs/sprint4/EN-03-localization.md).
The smoke test changes synthetic records and restarts the backend.

The image is built from `backend/Dockerfile` (Node.js 22 Alpine, production dependencies only, non-root user, health check on `/`). Configuration is in `docker-compose.yml`; the loan period is set with `UNILIB_LOAN_PERIOD_DAYS` (default 14).

## Run the backend

Use Node.js 22 to match CI. Run `npm ci` from `backend/` to install the locked dependencies, including the c8 coverage tool.

```bash
cd backend
npm ci
npm test
npm run test:coverage
npm start
```

The catalog is available at `http://127.0.0.1:8080/`. With demo mode disabled, the catalog serves the public sample books and copy statuses from `backend/src/data/seed.json`. It has no demo member records, sessions, or changes from another demo process. Protected APIs return `401 AUTHENTICATION_REQUIRED`.

## Start the Sprint 3 demo

Stop any server already using port 8080. Start the demo from `backend/` with a new private credential directory outside the repository.

With fish:

```fish
set -l unilib_demo_dir (mktemp -d)
env UNILIB_DEMO_AUTH=1 UNILIB_DEMO_CREDENTIALS_DIR="$unilib_demo_dir/credentials" npm start
```

Open `http://127.0.0.1:8080/demo.html`. Use a synthetic account ID and the matching credential from its private `.token` file, for example `DEMO-STUDENT.token`. The server creates the credential directory with owner-only access and rejects paths inside the repository or directories that already exist. Remove the private directory after stopping the demo.

| Account | Role | Starting data |
|---|---|---|
| `DEMO-LIBRARIAN` | Librarian | Catalog management, checkout, check-in, fine settlement, and overdue report |
| `DEMO-ADMIN` | Admin | Overdue report access |
| `DEMO-STUDENT` | Student | Empty dashboard |
| `DEMO-ACADEMIC` | Academic staff | No active loans; two returned loans in borrowing history |
| `DEMO-HOLDER` | Student | Two loans and one copy held for pickup |
| `DEMO-OVERDUE` | Student | Overdue loan `DEMO-LOAN-3` for `CP-1043-01` |

For a basic walkthrough, check out `CP-1042-01` to `DEMO-STUDENT` from the circulation page. Record the loan ID shown by the page. Switch to the student account to view that loan and its due date. Switch back to the librarian to check it in and verify the copy is available again in the catalog.

For the reservation flow, the student and academic accounts can queue for `BK-1043`. Checking in `DEMO-LOAN-3` assigns its copy to the first queued member and assesses the overdue fine. The librarian can then check out the held copy to that member. Fine listing, settlement, and overdue reporting are available through the API. Refresh the overdue member's dashboard to see the updated balance after settlement.

Outside Compose, demo mode binds to IPv4 loopback and checks the request host. Compose uses the explicit container-mode listener described above. Do not enable that listener on an exposed host. Browser sign-in sets an opaque, one-hour `HttpOnly`, `SameSite=Strict` cookie. Cookie-authenticated writes require the demo Origin. API clients can use their generated opaque credential as a Bearer credential. Identity and roles come from the server's synthetic accounts. The demo uses local HTTP. University SSO and production authentication remain separate work.

Catalog administration is available through the librarian API. `POST /api/v1/books` adds a book with copies. Search and availability use the same committed catalog as checkout. Removed records remain withdrawn internally for historical references, and the runtime reserves their book IDs and copy barcodes until restart. See the [US-03 and US-04 story document](docs/sprint3/US-03-04-catalog-management.md) for the full set of endpoints and rules.

## Shared state and provisional policy

The catalog, circulation, reservations, fines, reporting, and dashboard read the same process-local state. Writes run in a single queue against private copies. The runtime publishes the full change after successful business and audit work. An eligibility rejection publishes its rejection audit while discarding the business draft. Dashboard reads use one committed snapshot and the existing fine calculator for previews. A return and a subsequent settlement update the same fine record. Reservation expiry uses the existing pickup window and runs in the write queue, with a demo timer checking every 30 seconds.

On restart, the demo reloads the sample catalog and synthetic circulation records. The new process issues new credentials and rejects sessions and credentials from the previous process. Database durability, cross-process coordination, and durable audit storage are pending.

- The provisional loan duration is 14 calendar days, matching AT-07-01. Configure it with `UNILIB_LOAN_PERIOD_DAYS`. Loans are due at 23:59:59 Europe/Istanbul on the due date.
- The existing limits are five open loans for students and ten for academic staff. A balance above 5,000 kuruş blocks borrowing due to fines. Exactly 5,000 kuruş is allowed when the remaining rules permit it.
- The existing daily rates are 500 kuruş for students and 300 for academic staff. Supply closure dates with `UNILIB_CLOSED_DAYS` as comma-separated `YYYY-MM-DD` values. Closed days are excluded from fine calculations and leave the due date in place.
- The existing reservation limits are three active reservations per member and a three-day pickup window. The queue is first come, first served.

The Product Owner confirmed these values for the final release (SRS §9, decisions D-1 … D-11): the loan period is 14 days, a due date on a closed day does not move, loan-rule administration (US-19) and reservation cancellation (US-13) move to the next release, and the cancellation endpoint stays in the contract as a placeholder. See the [final release status](docs/srs/product-backlog.md#9-final-release-status-v10).

## Automated testing and continuous integration (Sprint 3)

Both backend workflows use Node.js 22, install dependencies with `npm ci`, and run the backend tests and coverage with `npm run test:coverage`. The c8 gate requires at least 50% coverage for each of statements, branches, functions, and lines.

- [Backend CI](.github/workflows/backend-ci.yml) runs on branch pushes and on pull requests targeting `main` or `develop`.
- [Backend tests and coverage](.github/workflows/backend-tests.yml) runs on pushes to `main` or `develop`, pull requests targeting either branch, and manual dispatch. It publishes a job summary and uploads the `coverage-report` artifact.
- [OpenAPI validation](.github/workflows/openapi-validation.yml) runs separately when OpenAPI changes meet its trigger filters.

The coverage artifact contains `test-output.txt`, including the c8 text report. The workflow also lists `lcov.info`, which the current text-only c8 command does not generate. The coverage gate and text artifact succeed.

| Verified integrated Sprint 3 results | Result |
|---|---:|
| Tests passed | 201/201 |
| Statements | 97.69–97.70% |
| Branches | 94.84% |
| Functions | 97.57% |
| Lines | 97.69–97.70% |

The integrated run had zero failures and skips. It preserves the 162 previously accepted feature tests and the 31 catalog administration tests from PR #66, and adds eight integration tests. Historical reference from PR #78's earlier baseline was 20 passing tests, 92.94% statement and line coverage, 88.75% branch coverage, and 94.73% function coverage.

## Final release verification (27 December 2026)

The merged code passed 227 backend tests (97.82% backend line coverage), 29 API E2E tests, the MVP and borrowing-history browser suites, and a real Docker Compose smoke test. Full-project SonarCloud coverage is 92.1%, with a passing quality gate.

- [Integration and E2E report](docs/quality/integration-e2e-test-report.md#9-post-merge-verification--27-december-2026)
- [SonarCloud and technical debt report](docs/quality/sonarqube-report.md)
- [Final scope](docs/srs/product-backlog.md#9-final-release-status-v10) and [individual contributions](CONTRIBUTIONS.md)

The demo uses synthetic accounts and process-local state. University SSO and a persistent database are not included.

## Related documentation

- [OpenAPI contract](docs/openapi.yaml)
- [Sprint 3 runtime acceptance evidence](docs/sprint3/runtime-acceptance.md)
- [US-06 Book availability and shelf location](docs/sprint2/US-06-book-availability-shelf-location.md)
- [US-03 and US-04 Catalog management](docs/sprint3/US-03-04-catalog-management.md)
- [US-18 Borrowing history (API, UI, tests and E2E report)](docs/sprint4/US-18-borrowing-history.md)
