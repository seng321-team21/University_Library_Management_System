# University Library Management System

Web-based University Library Management System and OpenAPI contract for SENG 321.

## Run the backend

Use Node.js 22, the version used by CI. There are no dependencies to install.

```bash
cd backend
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
| `DEMO-LIBRARIAN` | Librarian | Checkout, check-in, fine settlement, and overdue report |
| `DEMO-ADMIN` | Admin | Overdue report access |
| `DEMO-STUDENT` | Student | Empty dashboard |
| `DEMO-ACADEMIC` | Academic staff | Empty dashboard |
| `DEMO-HOLDER` | Student | Two loans and one copy held for pickup |
| `DEMO-OVERDUE` | Student | Overdue loan `DEMO-LOAN-3` for `CP-1043-01` |

For a basic walkthrough, check out `CP-1042-01` to `DEMO-STUDENT` from the circulation page. Record the loan ID shown by the page. Switch to the student account to view that loan and its due date. Switch back to the librarian to check it in and verify the copy is available again in the catalog.

For the reservation flow, the student and academic accounts can queue for `BK-1043`. Checking in `DEMO-LOAN-3` assigns its copy to the first queued member and assesses the overdue fine. The librarian can then check out the held copy to that member. Fine listing, settlement, and overdue reporting are available through the API. Refresh the overdue member's dashboard to see the updated balance after settlement.

Demo mode binds to IPv4 loopback and checks the request host. Browser sign-in sets an opaque, one-hour `HttpOnly`, `SameSite=Strict` cookie. Cookie-authenticated writes require the demo Origin. API clients can use their generated opaque credential as a Bearer credential. Identity and roles come from the server's synthetic accounts. The demo uses local HTTP. University SSO and production authentication remain separate work.

## Shared state and provisional policy

The catalog, circulation, reservations, fines, reporting, and dashboard read the same process-local state. Writes run in a single queue against private copies. The runtime publishes the full change after successful business and audit work. An eligibility rejection publishes its rejection audit while discarding the business draft. Dashboard reads use one committed snapshot and the existing fine calculator for previews. A return and a subsequent settlement update the same fine record. Reservation expiry uses the existing pickup window and runs in the write queue, with a demo timer checking every 30 seconds.

On restart, the demo reloads the sample catalog and synthetic circulation records. The new process issues new credentials and rejects sessions and credentials from the previous process. Database durability, cross-process coordination, and durable audit storage are pending.

- The provisional loan duration is 14 calendar days, matching AT-07-01. Configure it with `UNILIB_LOAN_PERIOD_DAYS`. Loans are due at 23:59:59 Europe/Istanbul on the due date.
- The existing limits are five open loans for students and ten for academic staff. A balance above 5,000 kuruş blocks borrowing due to fines. Exactly 5,000 kuruş is allowed when the remaining rules permit it.
- The existing daily rates are 500 kuruş for students and 300 for academic staff. Supply closure dates with `UNILIB_CLOSED_DAYS` as comma-separated `YYYY-MM-DD` values. Closed days are excluded from fine calculations and leave the due date in place.
- The existing reservation limits are three active reservations per member and a three-day pickup window. The queue is first come, first served.

The Product Owner still needs to confirm the 14-day duration against the earlier 15-day proposal, the eventual loan-limit settings and policy administration, and whether a due date on a closed day should move. Reservation cancellation remains a Sprint 4 contract placeholder. Catalog administration is tracked separately in PR #66.

- [OpenAPI contract](docs/openapi.yaml)
- [Sprint 3 runtime acceptance evidence](docs/sprint3/runtime-acceptance.md)
- [US-06 Book availability and shelf location](docs/sprint2/US-06-book-availability-shelf-location.md)
