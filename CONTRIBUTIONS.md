# Individual Contributions & Role Deliverables
## SENG 321 - Software Engineering (Fall 2026)

* **Project:** UniLib – University Smart Library & Resource Management System  
* **Repository:** [seng321-team21/University_Library_Management_System](https://github.com/seng321-team21/University_Library_Management_System)  
* **Team:** Team 21  
* **Milestones:**  
  * Sprint 1 Release: [`v0.1.0-sprint1`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v0.1.0-sprint1)  
  * Sprint 2 Baseline: [`v0.2.0-sprint2`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v0.2.0-sprint2)  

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
* **Agile Governance & Sprint 3 Reporting:** Authored the official Sprint 3 Scrum Master Deliverables Report (`docs/sprint3/scrum-master-report.md`) covering Sprint 3 Goal, velocity tracking, 3 dated Daily Stand-up logs, Sprint 2 retro follow-up, Sprint 3 Retrospective, Impediment Log (`IMP-06`–`IMP-10`), and Sprint 3 RACI matrix.
* **Peer Reviews & Board Administration:** Reviewed and approved Sprint 3 PRs (`#64`–`#74`), tracked issue closures (`#37`, `#41`), and compiled the Sprint 3 submission package.

### Evidence Links
* **Merged Feature PR (`US-16`, `US-20`):** [PR #73: feat: implement US-16 fine settlement and US-20 overdue loans (#37, #41) (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/73) · [CI Run #49138601243 (Success)](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49138601243)
* **Sprint 3 Scrum Master Report:** [`docs/sprint3/scrum-master-report.md`](https://github.com/seng321-team21/University_Library_Management_System/blob/develop/docs/sprint3/scrum-master-report.md)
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
* **Architectural & Code Review Leadership:** Reviewed and approved Sprint 3 PRs (`#64`–`#74`) against `docs/architecture.md` and modular-monolith boundaries (`ADR-01`, `ADR-04`).
* **Verification:** Merged `PR #75` into `develop`; combined `develop` test suite passes **41 / 41** tests with **96.90% lines**, **91.64% branches**, and **97.65% functions** coverage.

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
* **Core MVP Rules & Automated Tests:** Implemented `US-15` automatic overdue fine calculation (`fineCalculator.js`, `fineService.js` — `PR #69`), `US-08` loan eligibility enforcement (`loanEligibility.js` — `PR #70`), `US-11` FIFO book reservation queue (`reservationService.js` — `PR #71`), and authored the Sprint 3 Test Report (`PR #72`, `docs/sprint3/test-report.md`).
* **QA Peer Reviews:** Reviewed and approved `PR #64` and `PR #66`.

### Evidence Links
* [PR #68: ci: backend unit tests and coverage gate (Sprint 3) (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/68) · [CI Run #48966226737](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/48966226737)
* [PR #69: feat: US-15 overdue fine calculation (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/69)
* [PR #70: feat: US-08 block ineligible loans (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/70)
* [PR #71: feat: US-11 reserve a book (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/71)
* [PR #72: docs: Sprint 3 test report (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/72)
* Issues: [#29](https://github.com/seng321-team21/University_Library_Management_System/issues/29), [#32](https://github.com/seng321-team21/University_Library_Management_System/issues/32), [#36](https://github.com/seng321-team21/University_Library_Management_System/issues/36)

---

## 4. Ozan Kenan Güngör
* **Student ID:** 220204044  
* **GitHub Username:** [@ozankenangungor](https://github.com/ozankenangungor)  
* **Assigned Role:** **Implementation & Integration Engineer**  
* **Status:** PRs #64 and #65 are merged into develop. The integrated demo MVP and post-merge regression checks are verified. Formal story acceptance and the team release remain pending.

### Responsibilities & Deliverables (Sprint 3)
* **US-07 — Checkout (`#28`, 8 SP):** Implemented barcode-based checkout (`checkoutService.js`), delegated eligibility and due-date checks, copy-state transitions, reservation fulfillment, and transaction-scoped auditing.
* **US-09 — Check-in (`#30`, 5 SP):** Implemented return orchestration (`checkinService.js`), assessed-fine validation, reservation allocation, copy-state transitions, and transaction-scoped auditing.
* **US-17 — Member Dashboard (`#38`, 5 SP):** Implemented member-scoped loans, due dates, overdue indicators, active reservations, unpaid fines, and a separate accrued-fine preview (`dashboardService.js`).
* **Runtime, UI & OpenAPI Integration:** Wired the three stories through `server.js` with shared process-local transactions, catalog availability, reservations, fine assessment and settlement, and explicit loopback demo authentication. The live browser pages cover circulation and the member dashboard. Integrated the existing catalog administration service from PR #66 into the same transaction queue, preserving removal guards, identifier uniqueness and audit rollback. The design package is merged through PR #65.
* **Verification:** The final merged develop snapshot passed 201/201 tests on Node.js 22.24.0, with 97.70% statements and lines, 94.84% branches and 97.57% functions using c8. Earlier live browser checks exercised checkout, check-in, dashboard, reservations and session behavior; the final backend tree matches the tested integration candidate. OpenAPI lint passed with one warning on the planned cancellation operation. [Runtime acceptance evidence](docs/sprint3/runtime-acceptance.md). [Final develop snapshot](https://github.com/seng321-team21/University_Library_Management_System/commit/73d74e90ea558c6751562b5b944b88b5fda7071f) · [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324406) · [Coverage CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324477) · [OpenAPI CI after PR #64](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174250593)
* **Published review evidence:** The original feature head passed 57 tests. GitHub Actions OpenAPI validation passed for [`9886283`](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/46876011643) and [the reviewed feature tip](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/46880909278). The Scrum Master, Architect, and QA Engineer approved that PR revision.

### Evidence Links
* [PR #64: Add Sprint 3 checkout, check-in, and member dashboard (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/64)
* [PR #65: Add UI/UX prototypes and user flows (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/65)
* Issues: [#28](https://github.com/seng321-team21/University_Library_Management_System/issues/28), [#30](https://github.com/seng321-team21/University_Library_Management_System/issues/30), [#38](https://github.com/seng321-team21/University_Library_Management_System/issues/38)
* Implementation commits: [396a70c](https://github.com/seng321-team21/University_Library_Management_System/commit/396a70cd625667d74c376059191483f92760b1f3), [e8a3b36](https://github.com/seng321-team21/University_Library_Management_System/commit/e8a3b36d2f654a933664735d979c96f5da7f11ff), [d10977e](https://github.com/seng321-team21/University_Library_Management_System/commit/d10977e3164d179592f48dee4d2b05daeb6a8a9a), [4c505a4](https://github.com/seng321-team21/University_Library_Management_System/commit/4c505a408b5668ee7d18e32bf6ad458c183b704a), [e8463f9](https://github.com/seng321-team21/University_Library_Management_System/commit/e8463f9b41f1d96f862460786bb1be71e6676e27), [39e080e](https://github.com/seng321-team21/University_Library_Management_System/commit/39e080ea04483dc2246d3442f6654b951321e1ba), [4ca5baa](https://github.com/seng321-team21/University_Library_Management_System/commit/4ca5baa4d86d741ff51c77943c19b31a7244d9ae), [9886283](https://github.com/seng321-team21/University_Library_Management_System/commit/988628359d33880a511338ae0896c948f7243498).

* Design delivery: 21 distinct 1440 × 900 PNG exports and three editable Mermaid flows, with 17 application states and 97 prototype transitions reported in the design audit. See [UI/UX package](docs/ui-ux/README.md) and [Issue #59](https://github.com/seng321-team21/University_Library_Management_System/issues/59). Ahmet and Berkay approved the design revision; formal walkthrough and acceptance remain unconfirmed.

### Remaining Integration

The default server returns `401` for protected routes. The explicitly enabled demo exercises the integrated workflows with synthetic records. University SSO, database persistence, durable audits, final loan-policy decisions, and formal acceptance of US-07, US-09, and US-17 remain pending.

---

## 5. Rana Tokmak
* **Student ID:** 220204035  
* **GitHub Username:** [@ranatokmak2001](https://github.com/ranatokmak2001)  
* **Assigned Role:** **Product Owner & Requirements Engineer**  

### Responsibilities & Deliverables (Sprint 3)
* **US-03 & US-04 — Catalog Management (`#24` 5 SP, `#25` 3 SP):** Implemented librarian-only book and physical copy management (`catalogAdminService.js`, `catalogAdminHttp.js`), ISBN-10/13 check-digit validation, circulation removal guards (`BR-12`), and OpenAPI 3.1 contract updates (`PR #66`).
* **Refined SRS & Product Backlog (`#57`):** Authored `docs/srs/SRS.md` and `docs/srs/product-backlog.md` (`PR #67`).
* **Verification:** 51 automated tests passed (`96.97%` lines, `91.79%` branches, `100.00%` functions); `OpenAPI Specification Validation` run [`47352677282`](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/47352677282) passed; approved by SM, Architect, and QA.

### Evidence Links
* [PR #66: feat: US-03/US-04 catalog management (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/66)
* [PR #67: docs: Sprint 2 SRS and refined Product Backlog (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/67)
* Issues: [#24](https://github.com/seng321-team21/University_Library_Management_System/issues/24), [#25](https://github.com/seng321-team21/University_Library_Management_System/issues/25), [#57](https://github.com/seng321-team21/University_Library_Management_System/issues/57)

---

## 6. Eray Yıldırım
* **Student ID:** 220201026  
* **GitHub Username:** [@erayinyo07](https://github.com/erayinyo07)  
* **Assigned Role:** **DevOps & CI/CD Infrastructure Engineer**  

### Responsibilities & Deliverables (Sprint 3)
* **OpenAPI CI Pipeline (`PR #61`, `PR #63` — Merged):** Configured and tuned `.github/workflows/openapi-validation.yml` using `@redocly/cli` to validate `docs/openapi.yaml` on pushes and pull requests (`Run #45255053298` passed on `develop`).
* **Backend CI Workflow (`PR #74` — Approved):** Added `Backend CI` workflow on `feature/ci-coverage` (`Run #49129676476` passed; approved by SM and Architect).
* **Release & Branch Governance:** Maintained `main`/`develop` branch protection rulesets and Sprint 3 release coordination (`v0.3.0-sprint3`).

### Evidence Links
* [PR #61: ci: add OpenAPI specification validation workflow (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/61)
* [PR #63: fix(ci): adjust OpenAPI lint ruleset for OpenAPI 3.1 spec (Merged)](https://github.com/seng321-team21/University_Library_Management_System/pull/63) · [CI Run #45255053298](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/45255053298)
* [PR #74: Add backend CI pipeline and test coverage (Approved)](https://github.com/seng321-team21/University_Library_Management_System/pull/74) · [CI Run #49129676476](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49129676476)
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
* **UI/UX Prototypes & Figma Wireframes:** Interactive Student Catalog Search, Book Detail/Hold, and Librarian Circulation Desk prototypes are available in the UI/UX design package (Issue #59).
* **User-Flow Interaction Diagrams:** The UI/UX design package includes patron reservation and librarian checkout/check-in workflows.
* **API-to-UI Mapping:** Validated frontend UI state mappings against OpenAPI 3.0 schemas and resolved barcode scanner input field matching (`#28`, `#30`).

### Evidence Links
* **UI/UX & User-Flow Documentation:** [`docs/ui-ux/README.md`](docs/ui-ux/README.md) — [Issue #59](https://github.com/seng321-team21/University_Library_Management_System/issues/59), [final Figma design](https://www.figma.com/design/H5C5FaLxKkoxEPIIUdqzv9?node-id=28-851). PR #65 merged after two distinct teammate approvals; interactive access, human walkthrough and formal acceptance remain unconfirmed.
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
