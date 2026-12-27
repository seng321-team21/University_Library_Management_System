# Integration and End-to-End (E2E) Test Report — Final Submission

| Field | Value |
|---|---|
| Project | UniLib – University Smart Library & Resource Management System |
| Deliverable | Final deliverable 2: automated integration and E2E test reports |
| Author | Türkan Eda Uluçay (QA & Test Automation Engineer) |
| Original QA snapshot | `develop` @ `3417f1e` (after the `v1.0.0-final` tag `6d16321`, documentation-only changes since) plus the E2E suite of PR #89 (`b23e7a7`). Cross-check: the same E2E suite also passes on top of PR #87 (US-18; 223 backend tests). |
| Environment | Node.js 22.24.0 · Python 3 + Playwright 1.63 · headless Chromium 159 · run date 25 December 2026 |
| Related | [Acceptance test plan](../sprint2/acceptance-test-plan.md) · [NFR & quality measures](../sprint2/nfr-quality-measures.md) · [Sprint 3 test report](../sprint3/test-report.md) · [SonarCloud report](sonarqube-report.md) |

## 1. Summary

| Level | What runs | Tests | Result |
|---|---|---|---|
| Unit | Business services in isolation (`backend/test`, `npm test`) | 146 | **146 passed** |
| Integration | HTTP routes through `createApp`, the shared library runtime and the real server entry point (`backend/test`) | 63 | **63 passed** |
| API E2E | Real `node src/server.js` process in demo mode, complete journeys over HTTP only (`backend/e2e/mvp.e2e.test.js`, `npm run test:e2e`) | 29 | **29 passed** (3 consecutive runs, no flakiness) |
| Browser E2E – MVP | Real server + Chromium: member and librarian journeys through the actual pages (`backend/e2e/mvp_browser_e2e.py`) | 9 checks | **9 passed** (5 consecutive runs) |
| Browser E2E – localization | EN-03 regression (`backend/e2e/localization_smoke.py`, Ozan) | 9 checkpoints | **9 passed** |
| Coverage of `backend/src` (unit + integration) | c8 | – | **97.70 % lines, 94.79 % branches, 97.60 % functions** (gate 50 %) |

The original QA snapshot passed all automated levels. F-1 and F-3 have since been addressed; see section 6 and the post-merge verification in section 9.

## 2. How to Run

```bash
cd backend
npm ci
npm test                 # unit + integration (209 tests)
npm run test:coverage    # same, with the 50 % coverage gate
npm run test:e2e         # API E2E against a freshly started server

pip install playwright==1.62.0 && python -m playwright install chromium
python e2e/mvp_browser_e2e.py        # browser E2E of the MVP journeys
python e2e/localization_smoke.py     # EN-03 browser regression
```

Every E2E run starts its own server on a free port with a new temporary credential directory outside the repository, and stops it afterwards. No state is shared between runs.

In CI, `.github/workflows/e2e-tests.yml` runs the API and browser E2E on every push and pull request to `develop`/`main` and publishes the results on the run summary page and as the `e2e-reports` artifact. Unit and integration tests run in `backend-tests.yml` / `backend-ci.yml`, static analysis in `sonarcloud.yml`.

## 3. Integration Tests (63)

Integration tests exercise several components together through real HTTP requests or the shared transactional runtime.

| File | Tests | What is integrated |
|---|---|---|
| `serverRuntime.test.js` | 10 | Real server entry point: demo authentication, sessions, restart, host/origin checks, default-mode fail-closed |
| `libraryRuntime.test.js` | 14 | Catalog, circulation, reservations, fines and audit in one write queue; rollback on audit failure |
| `circulationHttp.test.js` | 12 | Checkout, check-in and dashboard routes with authentication and roles |
| `catalogAdminApi.test.js` | 10 | Catalog management routes (US-03/US-04) |
| `booksApi.test.js` | 8 | Book availability route (US-06) |
| `fineSettlementHttp.test.js` | 3 | Fine listing and settlement routes (US-16) |
| `overdueLoansHttp.test.js` | 3 | Overdue report route (US-20) |
| `demoAuth.test.js` | 2 | Credential files and token checks |
| `catalogSearchHttp.test.js` | 1 | Search route (US-05) |

The remaining 146 tests are unit tests of the services, including the QA-owned rule modules (`fineCalculator`, `fineService`, `loanEligibility`, `reservationService`: 66 tests, 100 % lines).

## 4. API E2E Results (29/29)

| Journey | Test cases | Result |
|---|---|---|
| **E2E-1 Catalog** (US-05, US-06) | Search by text; available-only filter; invalid filter → 400 RFC 7807; detail with counts/badge/shelf; unknown book → 404 | 5/5 |
| **E2E-2 Authentication and roles** (NFR-03, NFR-08) | No credential → 401; forged credential → 401; student at circulation desk → 403; staff cannot open a member dashboard, members cannot list all fines → 403 | 4/4 |
| **E2E-3 Checkout → dashboard → on-time return** (US-07, US-09, US-17) | AT-07-01 loan due in 14 days at 23:59:59 Istanbul and availability −1; AT-07-02 copy already lent → 409; AT-07-03 unknown barcode → 404; loan on member dashboard; AT-09-01 return without fine and availability +1; AT-09-04 second return → 409; AT-09-05 unknown loan → 404; dashboard empty again | 8/8 |
| **E2E-4 Eligibility** (US-08) | Member with an overdue loan blocked with `OVERDUE_LOANS`, no copy changes state; accrued fine preview on that member's dashboard | 2/2 |
| **E2E-5 Reservation → overdue return → fine → pickup → settlement** (US-11, US-15, US-09, US-07, US-16) | Queue positions 1 and 2; duplicate → 409; copy on shelf → 409 `COPY_AVAILABLE`; overdue return creates an UNPAID fine of chargeable days × 500 kuruş and holds the copy; second member cannot take the held copy; first member picks it up and the second moves to position 1; librarian lists and settles the fine, balance 0; the formerly blocked member can borrow again | 8/8 |
| **E2E-6 Reporting and concurrency** (US-20, NFR-04) | Overdue report for admin and librarian, 403 for a student; two parallel checkouts of one copy → exactly one 201 and one 409 | 2/2 |

## 5. Browser E2E Results

**MVP journeys (9/9)**, `mvp_browser_e2e.py`:

1. Catalog search and book page; no reserve button while a copy is on the shelf
2. Reservation from the book page with queue position 1
3. Librarian checkout on the circulation page (loan ID and Istanbul due date shown)
4. Ineligible member refused at checkout with the overdue reason shown
5. Member dashboard lists the loan and the reservation position
6. On-time return, then overdue return with the assessed fine and the copy held
7. Held copy picked up and shown on the member dashboard
8. Catalog, book and dashboard pages fit a 390 px screen (no horizontal overflow)
9. No unhandled JavaScript errors during the whole run

**Localization (EN-03)**: all 9 checkpoints passed – Turkish/English switching and persistence, no replay of reservations or checkouts on language switch, localized errors, checkout and return messages, fine currency translation, dashboard privacy after sign-out, and 320 px views in both languages.

## 6. Findings

| ID | Severity | Finding | Evidence | Status |
|---|---|---|---|---|
| F-1 | **High** | **The Docker image cannot demonstrate the protected features.** `docker compose up` starts `node src/server.js` without `UNILIB_DEMO_AUTH`, so only the public catalog, search and book pages work; checkout, check-in, dashboard, reservations and fines return `401 AUTHENTICATION_REQUIRED` and there is no way to sign in. Enabling demo mode is not enough on its own: in demo mode the server binds to `127.0.0.1` inside the container, which the published port cannot reach. | Same configuration started locally (`NODE_ENV=production PORT=… node src/server.js`): `GET /`, `/api/v1/books/BK-1042`, search → 200; `GET /api/v1/me/dashboard`, `POST /api/v1/loans/checkout` → 401. Image build could not be repeated in the QA sandbox (Docker Hub not reachable). | Addressed by PR #90 (Ozan): Compose enables demo sign-in, the server binds `0.0.0.0` only in container demo mode, the port is published on `127.0.0.1:8080` only, credentials are generated per start in a tmpfs, and a Docker Compose smoke workflow was added. QA re-check: all open PRs (#86–#92) merged together – 227/227 backend tests, 29/29 API E2E, 9/9 browser checks (3 runs). Actual merged-code [Docker smoke CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104380540) passed on 27 December. **Resolved.** |
| F-2 | Info | US-13 *Cancel a reservation* (#34) is not in the final release: `PUT /reservations/{id}/cancel` stays a contract placeholder and returns 404. | PO decision D-10 in `docs/srs/SRS.md` | Out of release (decided) |
| F-3 | Low | The design's checkout-blocked screen shows a single reason; US-08 asks to list every reason with numbers (e.g. "Loan limit 5/5", unpaid amount). The live page shows the reason text. | `docs/ui-ux/exports/checkout-blocked.png` | Resolved for the design deliverable in merged PR #91: updated illustrative reasons, limits, fine and matching export. The live page shows reason text; reviewer-account Figma access was not separately confirmed. |
| F-4 | Info | Loan period 14 days and "a due date on a closed day does not move" match the implementation and the E2E checks. | PO decisions D-1 and D-8 in `docs/srs/SRS.md` | Resolved |

No functional defect was found in the journeys above. Earlier QA defects (shelf location for lost copies, misleading badge, endpoints not wired in `server.js`, `app.js` merge conflicts, missing search) were fixed during Sprints 2–3.

## 7. Requirement Coverage by E2E

| Story / NFR | Covered by |
|---|---|
| US-05 Search, US-06 Availability | E2E-1, browser 1 |
| US-07 Checkout, US-09 Check-in | E2E-3, E2E-5, browser 3, 6, 7 |
| US-08 Eligibility | E2E-4, E2E-5, browser 4 |
| US-11 Reservations | E2E-5, browser 2, 5, 7 |
| US-15 Fines, US-16 Settlement | E2E-5, browser 6 |
| US-17 Dashboard | E2E-3, E2E-4, E2E-5, browser 5, 7 |
| US-20 Overdue report | E2E-6 |
| NFR-03 RBAC, NFR-08 Privacy | E2E-2, E2E-6 |
| NFR-04 Concurrency | E2E-6 |
| NFR-06 Error format | E2E-1 |
| NFR-09 Turkish support | Localization smoke |
| NFR-10 Coverage | 97.70 % lines (gate 50 %) |
| NFR-12 Mobile layout | Browser 8, localization smoke (320 px) |

## 8. Limitations

- State is process-local; database durability, university SSO and notification delivery are outside the delivered scope.
- Browser E2E covers Chromium only.
- The original QA sandbox could not build the image. The later merged-code Docker smoke built and started it in GitHub Actions and passed (section 9).

## 9. Post-merge verification — 27 December 2026

All seven final PRs (#86–#92) are merged. Verified snapshot: [develop @ e233f9c](https://github.com/seng321-team21/University_Library_Management_System/commit/e233f9ca52d9b3c5b6db6edd215acc77ab841c9b).

| Check | Result | Evidence |
|---|---|---|
| Backend tests | 227/227 passed | [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602385) |
| Backend c8 coverage | 97.82% lines / statements, 95.30% branches, 97.67% functions | [Coverage](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602369) |
| API E2E | 29/29 passed | [API and browser E2E](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602460) |
| MVP browser E2E | 9/9 checks passed | [API and browser E2E](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602460) |
| Borrowing-history browser E2E | Passed | [US-18 workflow](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104380510) |
| Docker Compose + localization | Passed (container, 10 localization checkpoints, restart/credential rotation) | [Docker smoke](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104380540) |
| SonarCloud | Quality gate passed; [metrics and debt](sonarqube-report.md) | [Scan](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602466) |

The Docker and borrowing-history runs tested [`2d96d9e`](https://github.com/seng321-team21/University_Library_Management_System/commit/2d96d9e52baac1197ed882d4d79ed3d2f267c2c9); the subsequent merges through `e233f9c` changed documentation and prototype exports only, not application/test/workflow/container files. F-1 is therefore verified on the final code. Original counts in sections 1–5 describe the dated QA baseline, not the 227-test merged snapshot.
