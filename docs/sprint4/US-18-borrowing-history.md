# US-18 — Borrowing History

| Field | Value |
|---|---|
| Story | As a **member**, I want to **see my borrowing history** so that **I can find books I read before**. |
| Epic | E6 Member Dashboard |
| Priority | Could |
| Story points | 2 |
| Requirement | FR-13.2, FR-13.3 |
| Related NFRs | NFR-03 (role checks), NFR-06 (RFC 7807 errors), NFR-08 (privacy), NFR-09 (Turkish), NFR-10 (coverage), NFR-11 (accessibility) |
| GitHub issue | [#39](https://github.com/seng321-team21/University_Library_Management_System/issues/39) |
| Owner | Rana Tokmak (Product Owner) |
| Depends on | US-17 member dashboard (PR #64), US-09 check-in (PR #64), US-15/US-16 fines (PR #69, PR #73) |

## Acceptance Criteria

From the [Product Backlog](../srs/product-backlog.md#e6-member-dashboard):

1. **Member sees past loans.** *Given* a member with returned loans, *when* they open the dashboard, *then* they see their returned loans with borrow and return dates, newest return first.
2. **Visible only to the member and library staff.** *Given* another member, an admin, or an unauthenticated user, *then* the history is not returned. *Given* a librarian, *then* they can look up any member's history.

Additional criteria agreed for the final release:

3. An active (not yet returned) loan never appears in the history; it stays in "Current loans".
4. A late return is marked **Returned late** and shows its fine amount and status (`UNPAID`, `PAID`, `WAIVED`). Settling the fine updates the history.
5. A member with no returns sees an empty-state message.
6. All labels, dates (Istanbul time) and amounts are shown in Turkish and English.
7. The history table stays usable on a 320 px wide screen.

## Business Rules

| ID | Rule |
|---|---|
| BR-18-1 | The history contains only loans with a return time. Order: newest return first, then newest checkout, then loan id. |
| BR-18-2 | `returnedLate` is true when the return time is after the due date. |
| BR-18-3 | The fine shown for a loan is the fine record created at check-in (US-15), with its current settlement status (US-16). |
| BR-18-4 | Members (`STUDENT`, `ACADEMIC_STAFF`) read only their own history, taken from the verified session identity, never from a request parameter. |
| BR-18-5 | Only `LIBRARIAN` may look up another member. `ADMIN` cannot read individual histories (data minimization, NFR-08); admins use aggregate reports (US-20, US-21). |
| BR-18-6 | Responses carry `Cache-Control: no-store` so personal history is not cached by browsers or proxies. |
| BR-18-7 | `limit` (1–200, default 50) bounds the response; `totalReturned` reports the full count. |

## API

Documented in [`docs/openapi.yaml`](../openapi.yaml) (`getMyBorrowingHistory`, `getMemberBorrowingHistory`, schemas `BorrowingHistory`, `HistoryLoan`).

| Operation | Endpoint | Roles | Errors |
|---|---|---|---|
| Own history | `GET /api/v1/me/loans/history?limit=` | STUDENT, ACADEMIC_STAFF | 400 `INVALID_LIMIT`, 401, 403 |
| Member lookup | `GET /api/v1/members/{memberId}/loans/history?limit=` | LIBRARIAN | 400 `INVALID_MEMBER_ID` / `INVALID_LIMIT`, 401, 403, 404 `MEMBER_NOT_FOUND` |

Example response:

```json
{
  "memberId": "DEMO-OVERDUE",
  "totalReturned": 1,
  "loans": [
    {
      "id": "DEMO-LOAN-3",
      "bookId": "BK-1043",
      "barcode": "CP-1043-01",
      "checkoutDate": "2026-11-29T17:49:00.000Z",
      "dueDate": "2026-12-13T20:59:59.000Z",
      "returnedAt": "2026-12-25T17:49:00.000Z",
      "returnedLate": true,
      "fine": { "id": "FINE-…", "status": "UNPAID", "amountKurus": 6000 }
    }
  ]
}
```

## User Interface

| Page | Change |
|---|---|
| Member dashboard (`/dashboard.html`) | New **Borrowing history** panel: book (title link), borrowed, returned, status, fine. Empty-state message when there are no returns. |
| Circulation desk (`/circulation.html`) | New **Member borrowing history** form for librarians: enter a member ID to see that member's history. |

Late returns are highlighted the same way as overdue loans. On narrow screens the table scrolls inside its panel; the scroll area is keyboard-focusable and labelled by the panel heading (WCAG 2.1 AA, NFR-11).

| Member dashboard (English) | Librarian lookup after a late return (Turkish) |
|---|---|
| ![Member dashboard with borrowing history](assets/US-18-member-dashboard-en.png) | ![Librarian borrowing history lookup](assets/US-18-librarian-lookup-tr.png) |

## Implementation

| Part | File |
|---|---|
| History rules (filtering, ordering, late flag, fines, scope check) | `backend/src/dashboard/borrowingHistoryService.js` |
| HTTP routes, role checks, Problem responses | `backend/src/http/borrowingHistoryHttp.js` |
| Wiring | `backend/src/app.js` (`borrowingHistory` option), `backend/src/runtime/libraryRuntime.js` (reads one committed snapshot, the same one the dashboard uses) |
| Demo data | `backend/src/runtime/demoData.js`: two on-time returns for `DEMO-ACADEMIC` |
| UI | `backend/public/historyUi.js` (shared rows), `dashboard.html/.js`, `circulation.html/.js`, `styles.css`, `locales/en.js`, `locales/tr.js` |
| Tests | `backend/test/borrowingHistory.test.js`, `backend/test/serverRuntime.test.js` (US-18 integration test), `backend/e2e/borrowing_history_e2e.py` |
| CI | `.github/workflows/borrowing-history-e2e.yml` |

## Test Report

Run on 25 December 2026, Node.js 22, Chromium (Playwright 1.62) headless.

### Unit and API tests — `backend/test/borrowingHistory.test.js` (13 tests, all passed)

| Area | What is checked |
|---|---|
| Service | Only returned loans; newest return first; tie ordering; `returnedLate`; fine attached with status; `limit` and `totalReturned`; empty history; ISO date strings accepted; records outside the member scope and invalid dates rejected |
| HTTP | Own history for both member roles; `?limit` and six invalid values; librarian lookup; members, admins and librarians refused on the wrong route (403); 401 with `WWW-Authenticate: Bearer`; unknown member 404; malformed id 400; `POST` → 405 with `Allow: GET`; service failure → generic 500 without internal details; handler off without dependencies |

### Integration test — `backend/test/serverRuntime.test.js` (real `server.js`, demo mode)

`server.js US-18 borrowing history follows check-in, fines and settlement, scoped per member` — passed. It signs in five demo accounts over HTTP and checks:

- the seeded academic history, the empty student history, and that returned loans stay out of the dashboard;
- a new checkout appears only after it is checked in;
- a late return (`DEMO-LOAN-3`) shows `returnedLate: true` and its `UNPAID` fine, and shows `PAID` after settlement through `POST /fines/{id}/settle`;
- the librarian lookup returns exactly the member's own view; students and admins get 403; unknown and staff IDs get 404;
- default (non-demo) mode returns 401 on both routes.

### Browser end-to-end test — `backend/e2e/borrowing_history_e2e.py`

```
PASS: seeded history, newest return first, book titles, TR/EN labels
PASS: empty history state in both languages
PASS: librarian lookup shows late return with unpaid fine, retranslated in place
PASS: unknown member and empty lookup messages
PASS: member dashboard history matches the librarian view
PASS: a member is refused another member's history
PASS: 320px history view in both languages, no page errors
US-18 BORROWING HISTORY E2E: PASS
```

The 320 px check found a real defect during development: the five-column table widened the page on small phones. It was fixed by scrolling the table inside its panel; the existing EN-03 browser smoke test (`localization_smoke.py`) also still passes.

### Full suite and coverage

| Measure | Result |
|---|---|
| Node tests | **223 / 223 passed** (209 before US-18 + 14 new), 0 failed, 0 skipped |
| `borrowingHistoryService.js` | 100 % lines, 100 % branches, 100 % functions |
| `borrowingHistoryHttp.js` | 100 % lines, 97.3 % branches, 100 % functions |
| All backend files | 99.08 % lines, 96.55 % branches, 98.27 % functions |
| Browser E2E | US-18: 7/7 checks passed · EN-03 smoke: 9/9 checks passed |

Coverage was measured with Node's built-in coverage (`node --test --experimental-test-coverage`); CI measures it with c8 (`npm run test:coverage`).

## How to Try It

```bash
docker compose up --build              # public catalog only (no demo sign-in)
# or, for the signed-in demo:
cd backend && UNILIB_DEMO_AUTH=1 UNILIB_DEMO_CREDENTIALS_DIR="$(mktemp -d)/credentials" npm start
```

1. Sign in as `DEMO-ACADEMIC` at `http://127.0.0.1:8080/demo.html` and open the dashboard: two returned loans.
2. Sign in as `DEMO-LIBRARIAN`, open the circulation desk, check in `DEMO-LOAN-3`, then look up `DEMO-OVERDUE`: one late return with an unpaid fine.
3. Switch the language to Türkçe: the table and messages change without reloading.

Run the tests:

```bash
cd backend && npm test
python backend/e2e/borrowing_history_e2e.py   # needs: pip install playwright && python -m playwright install chromium
```

## Definition of Done

- [x] Acceptance criteria 1–7 pass with automated tests.
- [x] Endpoints documented in `docs/openapi.yaml`.
- [x] Coverage of new modules ≥ 90 % (100 % lines).
- [x] RFC 7807 errors and role checks (NFR-03, NFR-06, NFR-08).
- [x] Turkish and English UI (NFR-09); 320 px layout and keyboard-accessible scroll area (NFR-11, NFR-12).
- [x] Browser E2E test in CI (`borrowing-history-e2e.yml`).
- [ ] Peer review by at least one teammate.
- [ ] Merged into `develop`.
