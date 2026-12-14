# SENG 321 - Software Engineering (Sprint 3)
## Official Scrum Master Deliverables Report
### UniLib – University Smart Library & Resource Management System

---

* **Course:** SENG 321 / BM 321 - Software Engineering
* **Project Name:** UniLib (University Smart Library & Resource Management System)
* **Team:** Team 21
* **Document Owner / Role:** Ahmet Oba – **Scrum Master & Agile Process Coach** (`@ahmet5743`)
* **Reviewers / Stakeholders:** Rana Tokmak (Product Owner), Berkay İnam (Lead Architect), Türkan Eda Uluçay (QA Engineer), Eray Yıldırım (DevOps Engineer), Ozan Kenan Güngör (Integration Engineer)
* **Sprint Cycle:** Sprint 3 (MVP & CI/CD)
* **Sprint Dates:** November 25, 2026 – December 14, 2026
* **Date of Document:** December 14, 2026

---

## 1. Sprint 3 Planning, Goal & Velocity Management

### 1.1 Sprint 3 Goal
> **Official Sprint 3 Goal:**
> *"Deliver the first working Minimum Viable Product (MVP) of UniLib covering Catalog Search & Management (US-03, US-04, US-05), Circulation & Member Dashboard (US-07, US-08, US-09, US-17), Reservations & Fines (US-11, US-15, US-16), and Operational Reporting (US-20), verified by an automated GitHub Actions CI pipeline enforcing OpenAPI validation and at least 50% unit-test code coverage."*

### 1.2 Sprint 3 Scope, Story Points & Delivery Status
* **Previous Velocity:**
  * Sprint 1: 26 SP (Foundation, OpenAPI contract, RACI, Git-Flow baseline)
  * Sprint 2: 21 SP + 4 architecture/QA enablers (SRS, C4/UML, NFRs, Figma prototypes, US-06 implementation)
* **Sprint 3 MVP & Carry-Over Tracking (53 SP implemented and merged into `develop`; 8 SP auth carry-over to final integration):**

| Issue | Story / Enabler | Priority | SP | Owner | Status & Evidence |
| :---: | :--- | :---: | :---: | :--- | :--- |
| `#24` | **US-03:** Add a new book with copies | Must | 5 | Rana Tokmak | **Merged — PR #66** (`d1be1bf`, issue `#24` closed) |
| `#25` | **US-04:** Edit or remove a book or copy | Must | 3 | Rana Tokmak | **Merged — PR #66** (`d1be1bf`, issue `#25` closed) |
| `#26` | **US-05:** Search books by title, author, ISBN, or category | Must | 5 | Berkay İnam | **Merged — PR #75** (`9908855`, issue `#26` closed) |
| `#28` | **US-07:** Check out a copy by barcode | Must | 8 | Ozan Kenan Güngör | **Merged — PR #64** (`b9737d6`, integrated runtime verified) |
| `#29` | **US-08:** Block ineligible loans | Must | 3 | Türkan Eda Uluçay | **Merged — PR #70** (`4f00031`, issue `#29` closed) |
| `#30` | **US-09:** Check in a returned copy | Must | 5 | Ozan Kenan Güngör | **Merged — PR #64** (`b9737d6`, integrated runtime verified) |
| `#32` | **US-11:** Reserve a book that is on loan | Must | 5 | Türkan Eda Uluçay | **Merged — PR #71** (issue `#32` closed) |
| `#36` | **US-15:** Calculate fines automatically | Must | 5 | Türkan Eda Uluçay | **Merged — PR #69** (`919d00e`, issue `#36` closed) |
| `#37` | **US-16:** Mark a fine as paid or waived | Must | 3 | Ahmet Oba | **Merged — PR #73** (`7df3f9c`, issue `#37` closed) |
| `#38` | **US-17:** Member dashboard | Must | 5 | Ozan Kenan Güngör | **Merged — PR #64** (`b9737d6`, integrated runtime verified) |
| `#41` | **US-20:** List of overdue loans | Must | 3 | Ahmet Oba | **Merged — PR #73** (`7df3f9c`, issue `#41` closed) |
| `#20` | **EN-02:** GitHub Actions CI & ≥50% coverage gate | Enabler | 3 *(Sprint 3 slice)* | Türkan Eda Uluçay & Eray Yıldırım | **Merged — PR #68, PR #74, PR #78** (`PR #61`, `#63` OpenAPI CI merged; `Backend CI` & `Backend tests & coverage` green on `develop`) |
| `#22`, `#23` | **US-01, US-02:** University login & role assignment | Must | 8 | Berkay İnam | **Carry-over** (Explicit loopback `demoAuth` boundary active in demo mode; SSO pending Week 10) |

* **Team Capacity:** 6 members $\times$ 10 hours/week $\times$ 2.5 weeks = 150 engineering hours.

---

## 2. Daily Stand-up Meeting Records (Sprint 3)

As Scrum Master, I facilitated and documented three structured Sprint 3 checkpoint stand-ups tracking implementation progress, CI readiness, and blockers.

### 2.1 Stand-up Session 1: Sprint 3 MVP Kickoff & OpenAPI CI Alignment (November 27, 2026)
* **Format:** Virtual Sync (Discord Voice)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed since Sprint 2? | 2. What is planned next? | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Rana Tokmak** *(PO)* | Finalized `US-06` merge (`PR #52`) and `v0.2.0-sprint2` baseline. | Finalize `SRS.md` / `product-backlog.md` snapshot and build `US-03`/`US-04` catalog admin endpoints. | Needed OpenAPI lint rules adjusted for 3.1 syntax (`IMP-06`). |
| **Ozan Kenan Güngör** *(Integration)* | Audited circulation UI flows against `openapi.yaml`. | Implement `US-07` checkout, `US-09` check-in, and `US-17` dashboard with unit/HTTP tests. | `US-01`/`US-02` auth not yet merged; needed provisional `authenticate(req)` hook. |
| **Türkan Eda Uluçay** *(QA)* | Delivered Sprint 2 NFR metrics and acceptance test plan (`PR #53`). | Implement core business rules (`US-08`, `US-11`, `US-15`) and set up backend test/coverage CI gate. | Waiting on `checkout` and `catalog` PRs to verify shared `app.js` test runner. |
| **Berkay İnam** *(Architect)* | Published C4/UML & PostgreSQL ERD (`PR #54`). | Implement `US-05` catalog search and review modular-monolith compliance across Sprint 3 PRs. | Ensuring zero-dependency Node modules stay aligned with `ADR-01` and `ADR-02`. |
| **Eray Yıldırım** *(DevOps)* | Tagged `v0.2.0-sprint2` and added OpenAPI workflow (`PR #61`). | Fix OpenAPI 3.1 Redocly lint rules (`PR #63`) and coordinate Sprint 3 CI & release tagging. | Redocly minimal preset rejected valid OpenAPI 3.1 `struct` items. |
| **Ahmet Oba** *(Scrum Master)* | Published Sprint 2 SM report (`PR #55`) and `CONTRIBUTIONS.md` (`PR #62`). | Track Sprint 3 Kanban board, resolve `IMP-06`/`IMP-08`, and implement `US-16` & `US-20`. | Needed shared convention for provisional auth across independent feature PRs. |

---

### 2.2 Stand-up Session 2: Mid-Sprint Feature PRs & Integration Check (December 4, 2026)
* **Format:** Hybrid Sync (Campus & Discord)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed recently? | 2. What is planned next? | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Rana Tokmak** *(PO)* | Opened **PR #66** (`US-03/04`, 51 tests) and **PR #67** (SRS & Backlog). | Address peer review feedback and coordinate rebase on `develop`. | Shared `backend/src/app.js` / `docs/openapi.yaml` edits (`IMP-07`). |
| **Ozan Kenan Güngör** *(Integration)* | Opened **PR #64** (`US-07/09/17`, 57 tests, 99.02% cov.) and **PR #65** (UI/UX exports). | Coordinate PR reviews and integrate fine/eligibility/catalog adapters into unified runtime. | Waiting on peer review approvals to merge PR #64 (`IMP-09`). |
| **Türkan Eda Uluçay** *(QA)* | Reviewed PR #64 and PR #66; started implementing `US-08`, `US-11`, `US-15` rule engines. | Open PRs for `US-08`, `US-11`, `US-15` and configure automated 50% coverage gate in GitHub Actions. | Needed `package.json` `test:coverage` script with Node 22 thresholds (`IMP-10`). |
| **Berkay İnam** *(Architect)* | Reviewed circulation/catalog architecture contracts against `docs/architecture.md`. | Implement `US-05` catalog search service/HTTP and support full PR review sweep. | None. |
| **Eray Yıldırım** *(DevOps)* | Merged **PR #63** fixing OpenAPI CI validation (`Run #45255053298` passed). | Prepare `Backend CI` coverage workflow (`PR #74`) and README CI docs (`PR #78`). | None. |
| **Ahmet Oba** *(Scrum Master)* | Audited open PR queue (`#64–#67`) and logged `IMP-07` & `IMP-09`. | Implement `US-16` fine settlement and `US-20` overdue loans report; facilitate PR reviews. | Ensuring peer reviews complete before Dec 13 code freeze. |

---

### 2.3 Stand-up Session 3: Final Integration, Merge & CI Verification (December 13–14, 2026)
* **Format:** Virtual Sync (Discord Voice)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed? | 2. Final Verification Status | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Türkan Eda Uluçay** *(QA)* | Merged **PR #68** (CI coverage gate), **PR #69** (`US-15`), **PR #70** (`US-08`), **PR #71** (`US-11`), and **PR #72** (`docs/sprint3/test-report.md`). | All QA rule modules at 100% line coverage; CI 50% gate active and passing. | None. |
| **Ahmet Oba** *(Scrum Master)* | Merged **PR #73** (`US-16` & `US-20`), **PR #76** (`CONTRIBUTIONS.md`), **PR #77** (`scrum-master-report.md`); reviewed `#64–#74`. | Issues `#37` and `#41` closed; final submission PDF/ZIP compiled. | None. |
| **Berkay İnam** *(Architect)* | Merged **PR #75** (`US-05` catalog search, `#26` closed) and reviewed `#64–#74`. | Search API live and covered; `US-01`/`US-02` queued for final SSO integration. | None. |
| **Ozan Kenan Güngör** *(Integration)* | Merged **PR #64** (`b9737d6`), **PR #65** (`73d74e9`, 21 PNGs + 3 Mermaid flows), and **PR #79** (`52721f7`, unified runtime + `runtime-acceptance.md`). | **201/201** tests passing in CI (`97.70%` lines, `94.84%` branches, `97.57%` functions). | None. |
| **Rana Tokmak** *(PO)* | Merged **PR #66** (`US-03/04`, `#24` & `#25` closed) and **PR #67** (SRS & Product Backlog, `#57` closed). | Catalog admin integrated into shared runtime transaction queue. | None. |
| **Eray Yıldırım** *(DevOps)* | Merged **PR #74** (`Backend CI` workflow) and **PR #78** (`README.md` CI docs). | CI Runs `#49285243790` & `#49285243756` green on final `develop` (`52721f7`). | Release tag `v0.3.0-sprint3` pending final tag publish. |

---

## 3. Retrospective Records

### 3.1 Sprint 2 Retrospective Follow-up (Actions Applied in Sprint 3)
1. **Action 1 (Environment Consistency):** Eliminated local framework/database drift during MVP unit testing by keeping all Sprint 3 backend modules zero-dependency Node.js ES modules with deterministic in-memory stores/transactions (`createLibraryRuntime`).
2. **Action 2 (Test-First / High Coverage Discipline):** Every Sprint 3 feature PR (`#64`, `#66`, `#69`, `#70`, `#71`, `#73`, `#75`) shipped with dedicated unit/HTTP test suites exceeding 90% coverage, far above the 50% Sprint 3 requirement.
3. **Action 3 (Proactive Blocker Tracking):** Standardized the `authenticate(req)` injection pattern and `demoAuth` loopback mode so feature PRs integrated cleanly before production SSO (`US-01`/`US-02`).

### 3.2 Sprint 3 Retrospective (For Final Week 10 Release)

```mermaid
flowchart TD
    subgraph WWW["What Went Well"]
        W1["All 17 Sprint 3 PRs (#64-#79 + #61-#63) merged cleanly into develop with 201/201 passing tests"]
        W2["Automated GitHub Actions CI enforcing OpenAPI lint and 50% c8 coverage gate (~97.7% achieved)"]
        W3["Full runtime integration (PR #64 + #66 + #73 + #75) verified end-to-end"]
    end

    subgraph CBI["What Could Be Improved"]
        I1["PRs #64-#67 sat in review queue mid-sprint before review escalation"]
        I2["Parallel edits in app.js caused temporary rebase work across feature PRs"]
        I3["Docker Compose single-command stack & production SSO (US-01/02) deferred to Week 10"]
    end

    subgraph ACT["Action Items for Final Submission (Week 10)"]
        A1["Enforce 48-hour PR review & merge SLA with timely rebasing"]
        A2["Containerize unified runtime with PostgreSQL 16 + Redis + MailHog via one docker-compose command"]
        A3["Run SonarQube static analysis and end-to-end integration suite on live Docker stack"]
    end

    WWW --> ACT
    CBI --> ACT
```

---

## 4. Impediment & Risk Management Log (Sprint 3)

| ID | Date Logged | Reported By | Description of Impediment / Risk | Impact | Scrum Master Action & Resolution | Status |
| :--- | :---: | :---: | :--- | :---: | :--- | :---: |
| **IMP-06** | Nov 26, 2026 | Eray (DevOps) | **OpenAPI 3.1 Lint Failure:** Initial Redocly CI workflow failed (`Run #45252475939`) on OpenAPI 3.1 `struct` rules. | **Medium** | Tracked CI fix with DevOps; resolved in `PR #63` (`Run #45255053298` green). | **RESOLVED** |
| **IMP-07** | Dec 04, 2026 | Rana (PO) | **Shared File Overlap (`app.js` / `openapi.yaml`):** `PR #64`, `PR #66`, and `PR #73` all wire routes into `backend/src/app.js`. | **Medium** | Coordinated sequential merges and unified runtime integration (`libraryRuntime.js`); `PR #64`, `#66`, `#73`, `#75` all merged cleanly. | **RESOLVED** |
| **IMP-08** | Dec 02, 2026 | Ozan (Integration) | **Auth Dependency Bottleneck:** `US-01`/`US-02` not yet merged, risking deadlock on protected routes. | **High** | Standardized opt-in `authenticate(req)` injection returning `{ id, role }` and loopback `demoAuth` across all protected handlers. | **RESOLVED** |
| **IMP-09** | Dec 11, 2026 | Ahmet (SM) | **PR Review Queue Delay:** PRs `#64–#67` remained open with 0 reviews mid-sprint. | **High** | Completed full SM review sweep across `#64–#74` and coordinated Architect/QA approvals; all Sprint 3 PRs merged. | **RESOLVED** |
| **IMP-10** | Dec 11, 2026 | Eda (QA) | **Automated 50% Coverage Gate Missing in CI:** `develop` initially validated only OpenAPI syntax. | **High** | Coordinated `EN-02` Sprint 3 coverage requirement; QA delivered `PR #68` (`backend-tests.yml`) and DevOps added `PR #74` (`backend-ci.yml`). | **RESOLVED** |

---

## 5. Sprint 3 RACI Responsibility Assignment Matrix

* **R = Responsible** | **A = Accountable** | **C = Consulted** | **I = Informed**

| Deliverable / Artifact | Rana Tokmak<br>*(PO)* | Ahmet Oba<br>*(SM)* | Berkay İnam<br>*(Arch)* | Türkan Eda Uluçay<br>*(QA)* | Eray Yıldırım<br>*(DevOps)* | Ozan Kenan Güngör<br>*(Integration)* |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Catalog Management MVP (`US-03`, `US-04`)** | **A / R** | C | C | C | I | C |
| **Catalog Search MVP (`US-05`)** | C | C | **A / R** | C | I | I |
| **Circulation, Dashboard & Shared Runtime (`US-07`, `US-09`, `US-17`)** | C | C | C | C | I | **A / R** |
| **Eligibility, Reservations & Fine Calc (`US-08`, `US-11`, `US-15`)** | C | C | C | **A / R** | I | C |
| **Fine Settlement & Overdue List (`US-16`, `US-20`)** | C | **A / R** | C | C | I | C |
| **GitHub Actions CI — OpenAPI & Tests/Coverage Gate** | I | C | C | **R** *(Tests CI & Report)* | **A / R** *(CI & Release)* | I |
| **Release Tagging (`v0.3.0-sprint3`)** | I | C | I | I | **A / R** | I |
| **Sprint 3 Stand-ups, Retro, RACI, Impediments & Package** | C | **A / R** | C | C | C | C |

---

## 6. GitHub Projects, Git-Flow & Definition of Done Audit

* **Branching Hygiene:** All Sprint 3 work was developed on isolated feature/docs branches (`PR #61`–`#79`) following the team Git-Flow branching model without rewriting shared commit history.
* **Sprint 3 DoD Verification:**
  1. Integrated unit & HTTP runtime tests pass **201 / 201** in CI with **97.70%** lines/statements, **94.84%** branches, and **97.57%** functions coverage (`npm run test:coverage` enforcing ≥ 50% across all four metrics).
  2. GitHub Actions workflows (`Backend CI`, `Backend tests & coverage`, and `OpenAPI Specification Validation`) all pass on final `develop` (`52721f7`).
  3. All errors conform to RFC 7807 `application/problem+json`.
  4. All 17 Sprint 3 PRs (`#61, #63–#79`) underwent peer review and merged cleanly into `develop`.

---

## 7. Final Merged MVP — Integration Evidence Addendum (2026-12-14)

This addendum records the verified repository state across the final integrated `develop` snapshot (`52721f7`):

* All Sprint 3 pull requests (`#61`–`#79`) are merged into `develop`, including `PR #64` (`b9737d6`), `PR #65` (`73d74e9`), `PR #66` (`d1be1bf`), `PR #67` (`785175a`), `PR #78` (`ca2f211`), and `PR #79` (`52721f7`). Zero pull requests remain open.
* Integrated regression on Node.js 22 (`c8` coverage gate): **201 / 201 tests passed**, zero failures, skips, or cancellations; **97.70% statements/lines**, **94.84% branches**, **97.57% functions** — all four 50% CI gates passed (`Backend CI` Run `#49285243790`, `Backend tests & coverage` Run `#49285243756`, `OpenAPI Specification Validation` Run `#49174250593`).
* The demo MVP shares one process-local runtime (`libraryRuntime.js`) for catalog search/management, circulation, reservations, fines, dashboard, and overdue reporting. Production SSO (`US-01`/`US-02`) and durable PostgreSQL storage remain scoped for final Week 10 integration.
* See [final runtime evidence](runtime-acceptance.md) and [QA test report](test-report.md).

---

*Prepared and maintained by Ahmet Oba, Scrum Master & Agile Process Coach (Team 21).*
