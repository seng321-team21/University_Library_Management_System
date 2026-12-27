# Individual Contributions & Role Deliverables
## SENG 321 - Software Engineering (Fall 2026)

* **Project:** UniLib – University Smart Library & Resource Management System  
* **Repository:** [seng321-team21/University_Library_Management_System](https://github.com/seng321-team21/University_Library_Management_System)  
* **Team:** Team 21  
* **Milestones:**  
  * Sprint 1 Release: [`v0.1.0-sprint1`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v0.1.0-sprint1)  
  * Sprint 2 Baseline: [`v0.2.0-sprint2`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v0.2.0-sprint2)  
  * Sprint 3 MVP Release: [`v0.3.0-sprint3`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v0.3.0-sprint3)  
  * Final Submission Release: [`v1.0.2-final`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v1.0.2-final)  

---

# SPRINT 4 DELIVERABLES & CONTRIBUTIONS

## Ahmet Oba — Scrum Master & Agile Process Coach

* **Student ID:** 240201024 · **GitHub:** [@ahmet5743](https://github.com/ahmet5743)
* **Final Agile Governance & Process Report:** Authored [`docs/sprint4/scrum-master-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint4/scrum-master-report.md) documenting the Final Sprint Goal, cumulative semester velocity (100+ SP scope across 4 sprints), three dated Final Sprint Stand-up records, Sprint 3 retro follow-up, Final Project Retrospective, Final Impediment Log (`IMP-11`–`IMP-13`, including tracking QA Finding `F-1` and SonarCloud fixes), Final RACI Matrix, and jury readiness audit.
* **Peer Reviews & Quality Gate Oversight:** Reviewed and approved Final Sprint PRs including [PR #86](https://github.com/seng321-team21/University_Library_Management_System/pull/86) (SonarCloud report), [PR #90](https://github.com/seng321-team21/University_Library_Management_System/pull/90) (Docker Compose demo fix), [PR #91](https://github.com/seng321-team21/University_Library_Management_System/pull/91) (final design & integration evidence), [PR #92](https://github.com/seng321-team21/University_Library_Management_System/pull/92) (UI Sonar findings), plus Sprint 3 closeout PRs [PR #80](https://github.com/seng321-team21/University_Library_Management_System/pull/80) and [PR #81](https://github.com/seng321-team21/University_Library_Management_System/pull/81).
* **Final Submission Assembly:** Compiled the integrated Final Submission Report, `CONTRIBUTIONS.md` alignment across all 6 members, PDF documentation, and final Teams archive (`SENG321_Final_Team21.zip`).

---

## Berkay İnam — Lead Software Architect & Tech Lead

* **Student ID:** 240201015 · **GitHub:** [@berkay6767-wq](https://github.com/berkay6767-wq)
* **Final As-Built Architecture Alignment (`PR #97`):** Authored [`docs/architecture/final-architecture-alignment.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/architecture/final-architecture-alignment.md) and updated [`docs/architecture/README.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/architecture/README.md), aligning the Sprint 2 target architecture with the delivered `v1.0.2-final` modular monolith (`libraryRuntime.js`, `demoAuth.js`, `loanPolicy.js`), updated C4 Level 2 (Docker) and Level 3 (Component) Mermaid diagrams, target-vs-delivered traceability, component-to-story mapping, and `ADR-01`–`ADR-06`.
* **Evidence:** [PR #97 (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/97) · [Develop CI Runs #52151060583–#52151060643 (Success)](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52151060643).

---

## Türkan Eda Uluçay — Quality Assurance & Test Automation Engineer

* **Student ID:** 220205024 · **GitHub:** [@edaaaulcy](https://github.com/edaaaulcy)
* **API end-to-end tests:** Added `backend/e2e/mvp.e2e.test.js`. It starts the real server in demo mode and tests the MVP journeys over HTTP: catalog search and errors, sign-in and roles, checkout → dashboard → return, blocking a member with overdue loans (US-08), reservation hold and pickup (US-11), fine assessment and settlement (US-15), the overdue report and two simultaneous checkouts of one copy. 29/29 tests pass (`npm run test:e2e`).
* **Browser end-to-end test:** Added `backend/e2e/mvp_browser_e2e.py` (Playwright): demo sign-in, catalog, reservation, checkout, return with a fine, member dashboard and a 390 px mobile view. 9/9 checks, stable over repeated runs.
* **E2E CI workflow:** Added `.github/workflows/e2e-tests.yml`, which runs both suites on every push and PR and uploads the logs as the `e2e-reports` artifact.
* **Integration & E2E test report:** Wrote [`docs/quality/integration-e2e-test-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/quality/integration-e2e-test-report.md) with results per test level (unit, integration, API E2E, browser E2E, localization), coverage (97.70 % lines) and QA findings. Finding F-1 (the Docker image could not show the protected features) was reported to integration and fixed in [PR #90](https://github.com/seng321-team21/University_Library_Management_System/pull/90).
* **Acceptance and reviews:** Confirmed MVP acceptance of US-07, US-09 and US-17 on issue [#28](https://github.com/seng321-team21/University_Library_Management_System/issues/28) (209/209 tests, 16/16 live API scenarios). Reviewed and approved [PR #87](https://github.com/seng321-team21/University_Library_Management_System/pull/87) (US-18), including its access control. Tested all open PRs (#86–#92) together before the final merge: no conflicts, 227/227 backend tests, 29/29 API E2E tests and 9/9 browser checks.
* **Evidence:** [PR #89](https://github.com/seng321-team21/University_Library_Management_System/pull/89) (branch `feature/final-e2e-tests`), [E2E workflow runs](https://github.com/seng321-team21/University_Library_Management_System/actions/workflows/e2e-tests.yml).

---

## Ozan Kenan Güngör — Implementation & Integration Engineer

* **EN-03 ([#21](https://github.com/seng321-team21/University_Library_Management_System/issues/21), 3 SP):** Added Turkish and English language files and a language selector to the catalog, circulation desk, dashboard and demo sign-in pages. Search now handles Turkish case and Unicode normalization without changing the API contract.
* **Tests and review:** Added localization unit tests and a Playwright smoke test. [PR #82](https://github.com/seng321-team21/University_Library_Management_System/pull/82) was approved by Eray and Rana and merged into `develop` on 23 December 2026. The merged build passed all 209 Node tests (97.70% backend line coverage); all nine browser checks passed on the PR.
* **Evidence:** [Implementation commit](https://github.com/seng321-team21/University_Library_Management_System/commit/391874d5b6d3ba6122a734333dd03e725a1ecd77), [merge commit](https://github.com/seng321-team21/University_Library_Management_System/commit/8b67cbf07f2fc250c51727125715c3d02d731862), [post-merge CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/51414127727), [browser CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/50923316230).
* **Final Docker and regression verification (26 December):** [PR #90](https://github.com/seng321-team21/University_Library_Management_System/pull/90) enables the existing local demo in Compose and adds a container smoke workflow. [Docker CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/51966487793) passed checkout, check-in, dashboard, localization, local access controls and fresh credentials after restart.
* **Final UI and design follow-ups:** [PR #91](https://github.com/seng321-team21/University_Library_Management_System/pull/91) updates the blocked checkout prototype and export. [PR #92](https://github.com/seng321-team21/University_Library_Management_System/pull/92) handles the current frontend analysis findings and tests malformed request destinations. The three circulation/dashboard story issues (#28, #30, #38) and UI/UX issue #59 are closed with acceptance and peer-review evidence.
* **Final merged verification (27 December):** PRs #87–#92 and #86 merged after peer approval. [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602385): 227/227 tests, 97.82% statement/line coverage; [API and browser E2E](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602460): 29/29 API tests and 9/9 browser checks; [merged-code Docker smoke](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104380540): passed. See the [final verification](docs/quality/integration-e2e-test-report.md#9-post-merge-verification--27-december-2026). University SSO and persistent storage remain outside the working demo.

---

## Rana Tokmak — Product Owner & Requirements Engineer

* **Student ID:** 220204035 · **GitHub:** [@ranatokmak2001](https://github.com/ranatokmak2001)
* **US-18 — Borrowing history ([#39](https://github.com/seng321-team21/University_Library_Management_System/issues/39), Could, 2 SP):** Added `GET /api/v1/me/loans/history` for members and `GET /api/v1/members/{memberId}/loans/history` for librarians (`borrowingHistoryService.js`, `borrowingHistoryHttp.js`), wired into the shared runtime snapshot. Returned loans are listed newest first with late-return flags and their fine and settlement status. Admins and other members are refused (NFR-08), and responses are not cached. Added a history panel to the member dashboard and a member lookup to the circulation desk, in Turkish and English, and two returned demo loans for `DEMO-ACADEMIC`.
* **Tests and E2E report:** 14 new Node tests (13 unit/API tests and a `server.js` integration test covering check-in, a late-return fine and settlement); suite total 223/223 passed. New modules have 100% line coverage. Added the browser E2E test `backend/e2e/borrowing_history_e2e.py` (7/7 checks, both languages, 320 px) and its CI workflow `borrowing-history-e2e.yml`. The 320 px check found a page-overflow defect, which was fixed before submission. Report: [`docs/sprint4/US-18-borrowing-history.md`](docs/sprint4/US-18-borrowing-history.md#test-report).
* **Product Owner decisions and final backlog:** Recorded decisions D-1 … D-11 in [SRS §9](docs/srs/SRS.md#9-product-owner-decisions). These cover the 14-day loan period, loan limits, fine rates, reservation limits, closed-day due dates and the scope deferred to the next release. Updated the SRS traceability matrix to the delivered system and added the [final release status](docs/srs/product-backlog.md#9-final-release-status-v10) (55 of 87 SP; 53 of 61 Must SP). Reviewed and approved EN-03 ([PR #82](https://github.com/seng321-team21/University_Library_Management_System/pull/82)).
* **Evidence:** branches `feature/us-18-borrowing-history` and `docs/po-final-decisions`; screenshots in [`docs/sprint4/assets/`](docs/sprint4/assets/).

---

## 4. Eray Yıldırım — DevOps & CI/CD Infrastructure Engineer

* **Student ID:** 220201026 · **GitHub:** [@erayinyo07](https://github.com/erayinyo07)
* **Docker packaging:** Added `backend/Dockerfile` (Node.js 22 Alpine, production dependencies only with `npm ci --omit=dev --ignore-scripts`, non-root `node` user, health check on `/`), `backend/.dockerignore` and `docker-compose.yml`. The whole application starts with one command, `docker compose up --build`, on port 8080. Verified on Windows 11 with Docker Desktop (WSL 2 backend): the image built, the container started, and the catalog page loaded at `http://127.0.0.1:8080/`.
* **Docker documentation:** Added the "Run with Docker" section to the README ([PR #85](https://github.com/seng321-team21/University_Library_Management_System/pull/85)).
* **Browser E2E run:** Installed Playwright with Chromium on Windows and ran `backend/e2e/localization_smoke.py`, which finished with `EN-03 BROWSER SMOKE: PASS`.
* **SonarCloud integration:** Set up the SonarCloud project under the `seng321-team21` organization, added `sonar-project.properties` and `.github/workflows/sonarcloud.yml`. The workflow runs `npm run test:coverage` with LCOV output and uploads the report to SonarCloud. Automatic analysis was turned off so that the CI analysis is the single source of results.
* **Static analysis fixes:** Worked through the findings on [PR #84](https://github.com/seng321-team21/University_Library_Management_System/pull/84): pinned `SonarSource/sonarqube-scan-action` to a commit SHA, and added `--ignore-scripts` to `npm ci` in the workflow and the Dockerfile. The final PR #84 analysis passed the quality gate with 0 open security, reliability and maintainability issues and 96.8% coverage.
* **SonarQube report:** Wrote [`docs/quality/sonarqube-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/quality/sonarqube-report.md) with the quality gate result, issue counts, coverage and duplication figures ([PR #86](https://github.com/seng321-team21/University_Library_Management_System/pull/86)).
* **Release:** Created the release tag `v1.0.0-final` on the merge commit of PR #84 (`6d16321`).
* **Evidence:** [PR #84](https://github.com/seng321-team21/University_Library_Management_System/pull/84), [PR #85](https://github.com/seng321-team21/University_Library_Management_System/pull/85), [PR #86](https://github.com/seng321-team21/University_Library_Management_System/pull/86), [SonarCloud project](https://sonarcloud.io/project/overview?id=seng321-team21_University_Library_Management_System)

---

# SPRINT 3 DELIVERABLES & CONTRIBUTIONS

---

## 1. Ahmet Oba
* **Student ID:** 240201024  
* **GitHub Username:** [@ahmet5743](https://github.com/ahmet5743)  
* **Assigned Role:** **Scrum Master & Agile Process Coach**  

### Responsibilities & Deliverables (Sprint 3)
* **US-16 — Mark a Fine as Paid or Waived (`#37`, Must, 3 SP — Merged):** Implemented transactional fine settlement (`fineSettlementService.js` + `fineSettlementHttp.js`) enforcing `LIBRARIAN` authorization, mandatory waive reasons, state-transition locking (`UNPAID` ➔ `PAID`/`WAIVED`), atomic audit recording with rollback on failure, and live borrowing-eligibility recalculation against the `50.00 TRY` (`5000` kuruş) threshold (`BR-03`).
* **US-20 — List of Overdue Loans (`#41`, Must, 3 SP — Merged):** Implemented overdue loan reporting (`overdueLoansService.js` + `overdueLoansHttp.js`) enforcing `LIBRARIAN`/`ADMIN` authorization, unreturned-only filtering, `Europe/Istanbul` overdue day computation, member/book enrichment, and deterministic sorting by `daysOverdue` or `dueDate`.
* **Agile Governance & Sprint 3 Reporting:** Authored and merged the official Sprint 3 Scrum Master Deliverables Report (`docs/sprint3/scrum-master-report.md`, `PR #77`) and `CONTRIBUTIONS.md` (`PR #76`) covering Sprint 3 Goal, velocity tracking, 3 dated Daily Stand-up logs, Sprint 2 retro follow-up, Sprint 3 Retrospective, Impediment Log (`IMP-06`–`IMP-10`), and Sprint 3 RACI matrix.
* **Peer Reviews & Board Administration:** Reviewed and approved Sprint 3 PRs (`#64`–`#74`), tracked issue closures (`#37`, `#41`), and compiled the Sprint 3 submission package.

### Evidence Links
* **Merged Feature PR (`US-16`, `US-20`):** [PR #73: feat: implement US-16 fine settlement and US-20 overdue loans (#37, #41) (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/73) · [CI Run #49138601243 (Success)](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49138601243)
* **Merged Scrum Master Docs PRs:** [PR #76 (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/76) · [PR #77 (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/77) · [`docs/sprint3/scrum-master-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint3/scrum-master-report.md)
* **Closed Sprint 3 Issues:**
  * [#37: US-16 Mark a fine as paid or waived (Closed)](https://github.com/seng321-team21/University_Library_Management_System/issues/37)
  * [#41: US-20 List of overdue loans (Closed)](https://github.com/seng321-team21/University_Library_Management_System/issues/41)

---

## 2. Berkay İnam
* **Student ID:** 240201015  
* **GitHub Username:** [@berkay6767-wq](https://github.com/berkay6767-wq)  
* **Assigned Role:** **Lead Software Architect & Tech Lead**  

### Responsibilities & Deliverables (Sprint 3)
* **US-05 — Catalog Search (`#26`, Must, 5 SP — Merged):** Implemented catalog search service and HTTP endpoint (`catalogSearchService.js`, `catalogSearchHttp.js`) supporting filtering by title, author, ISBN, and category, accompanied by unit and HTTP tests (`catalogSearchService.test.js`, `catalogSearchHttp.test.js`).
* **Architectural & Code Review Leadership:** Reviewed and approved Sprint 3 PRs (`#64`–`#74`, `#76`, `#77`) against `docs/architecture.md` and modular-monolith boundaries (`ADR-01`, `ADR-04`).
* **Verification:** Merged `PR #75` into `develop` (`CI Run #49140683192` passed).

### Evidence Links
* **Merged Feature PR (`US-05`):** [PR #75: feat: implement US-05 catalog search by title, author, ISBN, and category (#26) (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/75) · [CI Run #49140683192 (Success)](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49140683192)
* **Closed Issue:** [#26: US-05 Search books by title, author, ISBN or subject (Closed)](https://github.com/seng321-team21/University_Library_Management_System/issues/26)

---

## 3. Türkan Eda Uluçay
* **Student ID:** 220205024  
* **GitHub Username:** [@edaaaulcy](https://github.com/edaaaulcy)  
* **Assigned Role:** **Quality Assurance & Test Automation Engineer**  

### Responsibilities & Deliverables (Sprint 3)
* **GitHub Actions Test & ≥50% Coverage Gate (`PR #68` — Merged):** Configured `.github/workflows/backend-tests.yml` and `npm run test:coverage` enforcing ≥ 50% line, branch, and function coverage on every push and PR to `develop`/`main`.
* **Core MVP Rules & Automated Tests (All Merged):** Implemented `US-15` automatic overdue fine calculation (`fineCalculator.js`, `fineService.js` — `PR #69`), `US-08` loan eligibility enforcement (`loanEligibility.js` — `PR #70`), `US-11` FIFO book reservation queue (`reservationService.js` — `PR #71`), and authored the Sprint 3 Test Report (`PR #72`, `docs/sprint3/test-report.md`).
* **QA Peer Reviews:** Reviewed and approved `PR #64` and `PR #66`.

### Evidence Links
* [PR #68: ci: backend unit tests and coverage gate (Sprint 3) (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/68) · [CI Run #48966226737](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/48966226737)
* [PR #69: feat: US-15 overdue fine calculation (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/69)
* [PR #70: feat: US-08 block ineligible loans (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/70)
* [PR #71: feat: US-11 reserve a book (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/71)
* [PR #72: docs: Sprint 3 test report (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/72) · [`docs/sprint3/test-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint3/test-report.md)
* Closed Issues: [#29](https://github.com/seng321-team21/University_Library_Management_System/issues/29), [#32](https://github.com/seng321-team21/University_Library_Management_System/issues/32), [#36](https://github.com/seng321-team21/University_Library_Management_System/issues/36)

---

## 4. Ozan Kenan Güngör
* **Student ID:** 220204044  
* **GitHub Username:** [@ozankenangungor](https://github.com/ozankenangungor)  
* **Assigned Role:** **Implementation & Integration Engineer**  
* **Status:** PRs #64, #65, and #79 are merged into develop. The integrated demo MVP and post-merge regression checks are verified.

### Responsibilities & Deliverables (Sprint 3)
* **US-07 — Checkout (`#28`, 8 SP):** Implemented barcode-based checkout (`checkoutService.js`), delegated eligibility and due-date checks, copy-state transitions, reservation fulfillment, and transaction-scoped auditing.
* **US-09 — Check-in (`#30`, 5 SP):** Implemented return orchestration (`checkinService.js`), assessed-fine validation, reservation allocation, copy-state transitions, and transaction-scoped auditing.
* **US-17 — Member Dashboard (`#38`, 5 SP):** Implemented member-scoped loans, due dates, overdue indicators, active reservations, unpaid fines, and a separate accrued-fine preview (`dashboardService.js`).
* **Runtime, UI & OpenAPI Integration:** Wired the stories through `server.js` (`libraryRuntime.js`, `demoAuth.js`, `loanPolicy.js`) with shared process-local transactions, catalog availability, reservations, fine assessment and settlement, and explicit loopback demo authentication. The live browser pages cover circulation and the member dashboard. Integrated the existing catalog administration service from PR #66 into the same transaction queue, preserving removal guards, identifier uniqueness and audit rollback. The design package is merged through PR #65, and final delivery evidence (`docs/sprint3/runtime-acceptance.md`) through PR #79.
* **Verification:** The merged develop snapshot passed 201/201 tests on Node.js 22.24.0, with 97.70% statements and lines, 94.84% branches and 97.57% functions using c8. Earlier live browser checks exercised checkout, check-in, dashboard, reservations and session behavior. OpenAPI lint passed with one warning on the planned cancellation operation. [Runtime acceptance evidence](docs/sprint3/runtime-acceptance.md). [Final develop snapshot](https://github.com/seng321-team21/University_Library_Management_System/commit/52721f7) · [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49285243790) · [Coverage CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49285243756) · [OpenAPI CI after PR #64](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174250593)

### Evidence Links
* [PR #64: Add Sprint 3 checkout, check-in, and member dashboard (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/64)
* [PR #65: Add UI/UX prototypes and user flows (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/65)
* [PR #79: docs: finalize Sprint 3 integration and delivery evidence (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/79)
* Issues: [#28](https://github.com/seng321-team21/University_Library_Management_System/issues/28), [#30](https://github.com/seng321-team21/University_Library_Management_System/issues/30), [#38](https://github.com/seng321-team21/University_Library_Management_System/issues/38), [#59](https://github.com/seng321-team21/University_Library_Management_System/issues/59)
* Implementation commits: [396a70c](https://github.com/seng321-team21/University_Library_Management_System/commit/396a70cd625667d74c376059191483f92760b1f3), [e8a3b36](https://github.com/seng321-team21/University_Library_Management_System/commit/e8a3b36d2f654a933664735d979c96f5da7f11ff), [d10977e](https://github.com/seng321-team21/University_Library_Management_System/commit/d10977e3164d179592f48dee4d2b05daeb6a8a9a), [4c505a4](https://github.com/seng321-team21/University_Library_Management_System/commit/4c505a408b5668ee7d18e32bf6ad458c183b704a), [e8463f9](https://github.com/seng321-team21/University_Library_Management_System/commit/e8463f9b41f1d96f862460786bb1be71e6676e27), [39e080e](https://github.com/seng321-team21/University_Library_Management_System/commit/39e080ea04483dc2246d3442f6654b951321e1ba), [4ca5baa](https://github.com/seng321-team21/University_Library_Management_System/commit/4ca5baa4d86d741ff51c77943c19b31a7244d9ae), [9886283](https://github.com/seng321-team21/University_Library_Management_System/commit/988628359d33880a511338ae0896c948f7243498).
* Design delivery: 21 distinct 1440 × 900 PNG exports and three editable Mermaid flows, with 17 application states and 97 prototype transitions reported in the design audit. See [UI/UX package](docs/ui-ux/README.md).

---

## 5. Rana Tokmak
* **Student ID:** 220204035  
* **GitHub Username:** [@ranatokmak2001](https://github.com/ranatokmak2001)  
* **Assigned Role:** **Product Owner & Requirements Engineer**  

### Responsibilities & Deliverables (Sprint 3)
* **US-03 & US-04 — Catalog Management (`#24` 5 SP, `#25` 3 SP — Merged):** Implemented librarian-only book and physical copy management (`catalogAdminService.js`, `catalogAdminHttp.js`), ISBN-10/13 check-digit validation, circulation removal guards (`BR-12`), and OpenAPI 3.1 contract updates (`PR #66`).
* **Refined SRS & Product Backlog (`#57` — Merged):** Authored `docs/srs/SRS.md` and `docs/srs/product-backlog.md` (`PR #67`).
* **Verification:** 51 tests passed on PR #66 (`96.97%` lines, `91.79%` branches, `100.00%` functions); `OpenAPI Specification Validation`, `Backend tests & coverage`, and `Backend CI` all passed prior to merge (`PR #66` Run `#49154544597`/`#49154544555`/`#49154544516`).

### Evidence Links
* [PR #66: feat: US-03/US-04 catalog management (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/66)
* [PR #67: docs: Sprint 2 SRS and refined Product Backlog (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/67)
* Closed Issues: [#24](https://github.com/seng321-team21/University_Library_Management_System/issues/24), [#25](https://github.com/seng321-team21/University_Library_Management_System/issues/25), [#57](https://github.com/seng321-team21/University_Library_Management_System/issues/57)

---

## 6. Eray Yıldırım
* **Student ID:** 220201026  
* **GitHub Username:** [@erayinyo07](https://github.com/erayinyo07)  
* **Assigned Role:** **DevOps & CI/CD Infrastructure Engineer**  

### Responsibilities & Deliverables (Sprint 3)
* **OpenAPI CI Pipeline (`PR #61`, `PR #63` — Merged):** Configured and tuned `.github/workflows/openapi-validation.yml` using `@redocly/cli` to validate `docs/openapi.yaml` on pushes and pull requests (`Run #45255053298` passed on `develop`).
* **Backend CI Workflow & Documentation (`PR #74`, `PR #78` — Merged):** Added `.github/workflows/backend-ci.yml` (`PR #74`) running `npm ci`, `npm test`, and `npm run test:coverage`, and updated `README.md` (`PR #78`) with Sprint 3 CI and coverage documentation.
* **Branch Governance:** Maintained `main`/`develop` branch protection rulesets and Sprint 3 release coordination (`v0.3.0-sprint3`).

### Evidence Links
* [PR #61: ci: add OpenAPI specification validation workflow (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/61)
* [PR #63: fix(ci): adjust OpenAPI lint ruleset for OpenAPI 3.1 spec (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/63) · [CI Run #45255053298](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/45255053298)
* [PR #74: Add backend CI pipeline and test coverage (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/74)
* [PR #78: Update README with Sprint 3 CI documentation (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/78)
* Issue: [#20](https://github.com/seng321-team21/University_Library_Management_System/issues/20)

---

# SPRINT 2 DELIVERABLES & CONTRIBUTIONS

---

## 1. Ahmet Oba
* **Student ID:** 240201024  
* **GitHub Username:** [@ahmet5743](https://github.com/ahmet5743)  
* **Assigned Role:** **Scrum Master & Agile Process Coach**  

### Responsibilities & Deliverables (Sprint 2)
* **Agile Governance & Sprint Planning:** Defined the official Sprint 2 Goal focused on Requirements & Architecture (21 SP: US-05, US-06, US-07, US-09). Managed team capacity and velocity tracking (Sprint 1: 26 SP delivered; Sprint 2: 21 SP + 4 Architecture/Doc Enablers).
* **Daily Stand-up Facilitation:** Conducted and documented 3 dated Daily Stand-up meetings (Nov 10 Kickoff, Nov 16 Mid-Sprint, Nov 21 Pre-submission) capturing 3-question sync logs across all 6 members.
* **Retrospective Management:** Audited Sprint 1 retrospective action items and facilitated the Sprint 2 Retrospective (What Went Well, What Could Be Improved, 3 actionable improvements for Sprint 3 MVP).
* **Impediment & Risk Tracking (IMP-01 – IMP-05):** Logged, prioritized, and resolved 5 critical technical and process blockers, including concurrent reservation locking (IMP-01), the 50 TL unpaid fine threshold (IMP-02), and UI-to-API DTO alignment (IMP-03).
* **Sprint 2 RACI Responsibility Matrix:** Formulated the updated cross-functional RACI matrix defining Responsible, Accountable, Consulted, and Informed roles across all Sprint 2 deliverables.
* **GitHub Projects Administration:** Administered the team's Kanban board workflow, enforcing column transitions (Backlog ➔ Ready ➔ In Progress ➔ In Review ➔ Done), Definition of Ready (DoR), and Definition of Done (DoD).
* **Peer Reviews & Approvals (Review Leadership):** Conducted rigorous peer reviews and approvals on incoming documentation and code pull requests.

### Evidence Links
* **Official Scrum Master Deliverables Report:** [`docs/sprint2/scrum-master-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint2/scrum-master-report.md)
* **Pull Request (Scrum Master):** [PR #55: Create scrum-master-report.md (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/55)
* **Pull Request Reviews & Approvals:**
  * [PR #54 Approved: C4 models, UML diagrams, and database ER schema for Sprint 2](https://github.com/seng321-team21/University_Library_Management_System/pull/54)
  * [PR #53 Approved: docs(nfr): add Sprint 2 non-functional requirements and quality measures](https://github.com/seng321-team21/University_Library_Management_System/pull/53)
* **Assigned Backlog Stories (Scheduled for Sprint 3/4):**
  * [#31: US-10 Renew a loan online](https://github.com/seng321-team21/University_Library_Management_System/issues/31)
  * [#37: US-16 Mark a fine as paid or waived](https://github.com/seng321-team21/University_Library_Management_System/issues/37)
  * [#41: US-20 List of overdue loans](https://github.com/seng321-team21/University_Library_Management_System/issues/41)
  * [#42: US-21 Reports on popular books and active members](https://github.com/seng321-team21/University_Library_Management_System/issues/42)

---

## 2. Berkay İnam
* **Student ID:** 240201015  
* **GitHub Username:** [@berkay6767-wq](https://github.com/berkay6767-wq)  
* **Assigned Role:** **Lead Software Architect & Tech Lead**  

### Responsibilities & Deliverables (Sprint 2)
* **Software Architecture Document (SAD):** Authored the comprehensive system architecture document satisfying the 25-point course rubric.
* **C4 Architecture Models:** Designed C4 Level 1 (System Context), Level 2 (Container), and Level 3 (Component) diagrams representing all frontend, backend, database, cache, and external boundary interactions.
* **UML Design Suite:** Modeled the Domain Class Diagram, Sequence Diagram 1 (Concurrency-safe book reservation), Sequence Diagram 2 (Circulation desk checkout & return), and State Machine (Book copy & reservation lifecycles).
* **Database Relational Schema (ERD):** Specified PostgreSQL 16 schema containing 7 tables (`USERS`, `BOOKS`, `BOOK_COPIES`, `LOANS`, `RESERVATIONS`, `FINES`, `AUDIT_LOGS`) with constraints, PK/FK relationships, and search indexing.
* **Architecture Decision Records (ADRs):** Documented ADR-01 (Modular Monolith), ADR-02 (Pessimistic Row-Level Locking `SELECT FOR UPDATE`), ADR-03 (Stateless JWT / RBAC), and ADR-04 (API-First OpenAPI contract enforcement).
* **Backlog Execution:** Completed architectural analysis and indexing design for `#26` (US-05: Catalog Search).

### Evidence Links
* **Architecture Documentation:** [`docs/architecture.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/architecture.md)
* **Pull Request:** [PR #54: C4 models, UML diagrams, and database ER schema for Sprint 2](https://github.com/seng321-team21/University_Library_Management_System/pull/54)
* **Assigned Issues:**
  * [#26: US-05 Search books by title, author, ISBN or subject](https://github.com/seng321-team21/University_Library_Management_System/issues/26)

---

## 3. Rana Tokmak
* **Student ID:** 220204035  
* **GitHub Username:** [@ranatokmak2001](https://github.com/ranatokmak2001)  
* **Assigned Role:** **Product Owner & Requirements Engineer**  

### Responsibilities & Deliverables (Sprint 2)
* **Software Requirements Specification (SRS):** Elaborated 16 Functional Requirements (FR-01 to FR-16) and refined the 22-story product backlog.
* **Acceptance Criteria & Story Points:** Formulated testable Given/When/Then acceptance criteria and assigned Fibonacci story points (87 SP total across Must, Should, Could, Won't).
* **Feature Implementation (US-06):** Implemented backend catalog availability and shelf location logic (`availabilityService.js`), integrated RFC 7807 error responses, updated `docs/openapi.yaml`, and delivered 19 unit/integration tests with 100% pass rate.

### Evidence Links
* **Pull Request:** [PR #52: feat: US-06 book availability & shelf location](https://github.com/seng321-team21/University_Library_Management_System/pull/52)
* **Documentation:** [`docs/sprint2/US-06-book-availability-shelf-location.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint2/US-06-book-availability-shelf-location.md)
* **Assigned Issues:**
  * [#27: US-06 See book availability and shelf location](https://github.com/seng321-team21/University_Library_Management_System/issues/27)

---

## 4. Türkan Eda Uluçay
* **Student ID:** 220205024  
* **GitHub Username:** [@edaaaulcy](https://github.com/edaaaulcy)  
* **Assigned Role:** **Quality Assurance & Test Automation Engineer**  

### Responsibilities & Deliverables (Sprint 2)
* **NFR & Quality-Measure Specifications:** Formulated comprehensive non-functional requirements categorized under ISO/IEC 25010 (Performance, Security, Reliability, Usability, Maintainability).
* **Measurable Quality Metrics:** Defined concrete pass/fail quality gates, target metrics (e.g. catalog response time $<2$s for 10k items, 99% uptime), and testing tools (k6, Jest, Supertest).
* **Quality Assurance Code Review:** Conducted thorough testing and code quality review on PR #52 with actionable feedback on copy edge cases and Git-Flow issue linking.

### Evidence Links
* **NFR & Quality Measures Document:** [`docs/sprint2/nfr-quality-measures.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint2/nfr-quality-measures.md)
* **Pull Request:** [PR #53: docs(nfr): add Sprint 2 non-functional requirements and quality measures](https://github.com/seng321-team21/University_Library_Management_System/pull/53)
* **Code Review on PR #52:** [Review on PR #52](https://github.com/seng321-team21/University_Library_Management_System/pull/52#pullrequestreview-1)

---

## 5. Ozan Kenan Güngör
* **Student ID:** 220204044  
* **GitHub Username:** [@ozankenangungor](https://github.com/ozankenangungor)  
* **Assigned Role:** **Implementation & Integration Engineer**  

### Responsibilities & Deliverables (Sprint 2)
* **UI/UX Prototypes & Figma Wireframes:** Designed interactive user interface prototypes for Student Catalog Search, Book Detail/Hold, and Librarian Circulation Desk.
* **User-Flow Interaction Diagrams:** Designed step-by-step user-flow diagrams illustrating patron reservation journeys and librarian checkout/check-in workflows.
* **API-to-UI Mapping:** Validated frontend UI state mappings against OpenAPI 3.0 schemas and resolved barcode scanner input field matching (`#28`, `#30`).

### Evidence Links
* **UI/UX & User-Flow Documentation:** [`docs/sprint2/ui-ux-and-user-flows.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint2/ui-ux-and-user-flows.md)
* **Assigned Stories:**
  * [#28: US-07 Check out a copy by barcode](https://github.com/seng321-team21/University_Library_Management_System/issues/28)
  * [#30: US-09 Check in a returned copy](https://github.com/seng321-team21/University_Library_Management_System/issues/30)

---

## 6. Eray Yıldırım
* **Student ID:** 220201026  
* **GitHub Username:** [@erayinyo07](https://github.com/erayinyo07)  
* **Assigned Role:** **DevOps & CI/CD Infrastructure Engineer**  

### Responsibilities & Deliverables (Sprint 2)
* **Git-Flow Governance:** Maintained `main` and `develop` branch protection rulesets and validated pull request peer review compliance.
* **Deployment Architecture & Docker Topology:** Documented multi-container deployment environment (Nginx, Node/Java API, PostgreSQL 16, Redis 7, MailHog) on isolated Docker bridge network.
* **Release Management:** Prepared Sprint 2 release tagging (`v0.2.0-sprint2`) and release notes.

### Evidence Links
* **Pull Request:** [PR #56: docs: add Sprint 2 documentation folders (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/56)
* **Release Tag:** [`v0.2.0-sprint2`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v0.2.0-sprint2)
* **Assigned Issues:**
  * [#20: EN-02 Docker Compose setup and CI pipeline](https://github.com/seng321-team21/University_Library_Management_System/issues/20)

---

# SPRINT 1 ARCHIVED DELIVERABLES & CONTRIBUTIONS
*(Retained for full auditability and verification)*

## 1. Eray Yıldırım (DevOps)
* Initialized repo structure, Git-Flow strategy, GitHub Rulesets, and automated backlog importing.
* Tagged Sprint 1 release `v0.1.0-sprint1`. Merged PRs #1, #3, #4, #44, #45, #47.

## 2. Rana Tokmak (Product Owner)
* Authored initial Product Backlog, Vision, System Boundary, and `rana2.pdf`.

## 3. Berkay İnam (Lead Architect)
* Authored `docs/openapi.yaml` contract, high-level system boundary, and PR #2.

## 4. Ahmet Oba (Scrum Master)
* Authored Sprint 1 Project Foundation Report, Daily Stand-ups, RACI matrix, and PR reviews.

## 5. Ozan Kenan Güngör (Integration Engineer)
* Conducted feasibility analysis and reviewed circulation API endpoints.

## 6. Türkan Eda Uluçay (QA Engineer)
* Formulated QA strategy, acceptance criteria verification, and API contract checklist.
