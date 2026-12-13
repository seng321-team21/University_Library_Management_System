[SENG321_Sprint_3_Agile_Process_and_Scrum_Master_Report.md](https://github.com/user-attachments/files/36290872/SENG321_Sprint_3_Agile_Process_and_Scrum_Master_Report.md)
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
* **Date of Document:** December 13, 2026

---

## 1. Sprint 3 Planning, Goal & Velocity Management

### 1.1 Sprint 3 Goal
> **Official Sprint 3 Goal:**
> *"Deliver the first working Minimum Viable Product (MVP) of UniLib covering Catalog Search & Management (US-03, US-04, US-05), Circulation & Member Dashboard (US-07, US-08, US-09, US-17), Reservations & Fines (US-11, US-15, US-16), and Operational Reporting (US-20), verified by an automated GitHub Actions CI pipeline enforcing OpenAPI validation and at least 50% unit-test code coverage."*

### 1.2 Sprint 3 Scope, Story Points & Delivery Status
* **Previous Velocity:**
  * Sprint 1: 26 SP (Foundation, OpenAPI contract, RACI, Git-Flow baseline)
  * Sprint 2: 21 SP + 4 architecture/QA enablers (SRS, C4/UML, NFRs, Figma prototypes, US-06 implementation)
* **Sprint 3 MVP & Carry-Over Tracking (53 SP implemented across Sprint 3 PRs; 8 SP auth carry-over to final integration):**

| Issue | Story / Enabler | Priority | SP | Owner | Status & Evidence |
| :---: | :--- | :---: | :---: | :--- | :--- |
| `#26` | **US-05:** Search books by title, author, ISBN, or category | Must | 5 | Berkay İnam | **Done — PR #75 Merged** (`develop` CI Run `#49140683192` passed) |
| `#37` | **US-16:** Mark a fine as paid or waived | Must | 3 | Ahmet Oba | **Done — PR #73 Merged** (`develop` CI Run `#49138601243` passed) |
| `#41` | **US-20:** List of overdue loans | Must | 3 | Ahmet Oba | **Done — PR #73 Merged** (`develop` CI Run `#49138601243` passed) |
| `#20` | **EN-02:** GitHub Actions CI & ≥50% coverage gate | Enabler | 3 *(Sprint 3 slice)* | Türkan Eda Uluçay & Eray Yıldırım | **Done — PR #68 Merged** (`PR #61`, `#63` OpenAPI CI merged; `PR #74` CI enhancement approved) |
| `#24` | **US-03:** Add a new book with copies | Must | 5 | Rana Tokmak | **Approved — PR #66** (51 tests passing, 96.97% line cov.) |
| `#25` | **US-04:** Edit or remove a book or copy | Must | 3 | Rana Tokmak | **Approved — PR #66** |
| `#28` | **US-07:** Check out a copy by barcode | Must | 8 | Ozan Kenan Güngör | **Approved — PR #64** (57 tests passing, 99.02% line cov.) |
| `#30` | **US-09:** Check in a returned copy | Must | 5 | Ozan Kenan Güngör | **Approved — PR #64** |
| `#38` | **US-17:** Member dashboard | Must | 5 | Ozan Kenan Güngör | **Approved — PR #64** |
| `#29` | **US-08:** Block ineligible loans | Must | 3 | Türkan Eda Uluçay | **Approved — PR #70** (39 tests passing, 97.91% line cov.) |
| `#32` | **US-11:** Reserve a book that is on loan | Must | 5 | Türkan Eda Uluçay | **Approved — PR #71** (43 tests passing, 98.45% line cov.) |
| `#36` | **US-15:** Calculate fines automatically | Must | 5 | Türkan Eda Uluçay | **Approved — PR #69** (44 tests passing, 98.22% line cov.) |
| `#22`, `#23` | **US-01, US-02:** University login & role assignment | Must | 8 | Berkay İnam | **Carry-over** (Provisional `authenticate(req)` boundary in place) |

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
| **Ozan Kenan Güngör** *(Integration)* | Opened **PR #64** (`US-07/09/17`, 57 tests, 99.02% cov.) and **PR #65** (UI/UX exports). | Coordinate PR reviews and integrate fine/eligibility adapters. | Waiting on peer review approvals to merge PR #64 (`IMP-09`). |
| **Türkan Eda Uluçay** *(QA)* | Reviewed PR #64 and PR #66; started implementing `US-08`, `US-11`, `US-15` rule engines. | Open PRs for `US-08`, `US-11`, `US-15` and configure automated 50% coverage gate in GitHub Actions. | Needed `package.json` `test:coverage` script with Node 22 thresholds (`IMP-10`). |
| **Berkay İnam** *(Architect)* | Reviewed circulation/catalog architecture contracts against `docs/architecture.md`. | Implement `US-05` catalog search service/HTTP and support full PR review sweep. | None. |
| **Eray Yıldırım** *(DevOps)* | Merged **PR #63** fixing OpenAPI CI validation (`Run #45255053298` passed). | Prepare backend CI coverage workflow (`PR #74`) and Sprint 3 release (`v0.3.0-sprint3`). | None. |
| **Ahmet Oba** *(Scrum Master)* | Audited open PR queue (`#64–#67`) and logged `IMP-07` & `IMP-09`. | Implement `US-16` fine settlement and `US-20` overdue loans report; facilitate PR reviews. | Ensuring peer reviews complete before Dec 13 code freeze. |

---

### 2.3 Stand-up Session 3: Pre-Submission Merge & CI Verification (December 13, 2026)
* **Format:** Virtual Sync (Discord Voice)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed recently? | 2. What is planned next? | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Türkan Eda Uluçay** *(QA)* | Merged **PR #68** (CI `Backend tests & coverage` gate), opened **PR #69** (`US-15`), **PR #70** (`US-08`), **PR #71** (`US-11`), and **PR #72** (`Sprint 3 test report`). | Merge approved PRs `#69–#72` into `develop`. | None; 50% coverage gate is automated and green across all runs. |
| **Ahmet Oba** *(Scrum Master)* | Merged **PR #73** (`US-16` & `US-20`, `#37` & `#41` closed; CI Run `#49138601243` passed) and approved PRs `#64–#74`. | Submit Sprint 3 Scrum Master report & `CONTRIBUTIONS.md` and finalize submission package. | None. |
| **Berkay İnam** *(Architect)* | Merged **PR #75** (`US-05` catalog search, `#26` closed; `develop` CI Run `#49140683192` passed) and reviewed all open PRs (`#64–#74`). | Coordinate `US-01`/`US-02` integration in final sprint. | None. |
| **Ozan Kenan Güngör** *(Integration)* | PR #64 and PR #65 approved by SM, Architect, and QA. | Merge PR #64 and PR #65 into `develop`. | None. |
| **Rana Tokmak** *(PO)* | PR #66 and PR #67 approved by SM, Architect, and QA. | Rebase PR #66 onto updated `develop` (`IMP-07`) and merge with PR #67. | Minor rebase needed on `app.js` after PR #73 (`IMP-07`). |
| **Eray Yıldırım** *(DevOps)* | Opened **PR #74** (`Backend CI` run `#49129676476` passed; approved by SM & Architect). | Tag `v0.3.0-sprint3` on `main` once `develop` merges are finalized. | None. |

---

## 3. Retrospective Records

### 3.1 Sprint 2 Retrospective Follow-up (Actions Applied in Sprint 3)
1. **Action 1 (Environment Consistency):** Eliminated local framework/database drift during MVP unit testing by keeping all Sprint 3 backend modules zero-dependency Node.js ES modules with deterministic in-memory stores/transactions.
2. **Action 2 (Test-First / High Coverage Discipline):** Every Sprint 3 feature PR (`#64`, `#66`, `#69`, `#70`, `#71`, `#73`, `#75`) shipped with dedicated unit/HTTP test suites exceeding 90% coverage, far above the 50% Sprint 3 requirement.
3. **Action 3 (Proactive Blocker Tracking):** Standardized the `authenticate(req)` injection pattern so feature PRs progressed independently without stalling on `US-01`/`US-02`.

### 3.2 Sprint 3 Retrospective (For Final Week 10 Release)

```mermaid
flowchart TD
    subgraph WWW["What Went Well"]
        W1["High unit & HTTP test coverage (>96% on develop and >96% across all feature PRs)"]
        W2["Automated GitHub Actions CI enforcing OpenAPI lint and 50% coverage gate"]
        W3["Strong cross-role peer reviews (SM, Architect, QA approvals across #64-#75)"]
    end

    subgraph CBI["What Could Be Improved"]
        I1["PRs #64-#67 sat in review queue mid-sprint before review escalation"]
        I2["Parallel edits in app.js caused rebase need on PR #66 after PR #73 merged"]
        I3["Docker Compose single-command stack & auth (US-01/02) deferred to final integration"]
    end

    subgraph ACT["Action Items for Final Submission (Week 10)"]
        A1["Enforce 48-hour PR review & merge SLA with rebase right after upstream merges"]
        A2["Wire all merged services (Catalog, Circulation, Reservations, Fines, Reports, Auth) into unified server + Docker Compose"]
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
| **IMP-07** | Dec 04, 2026 | Rana (PO) | **Shared File Overlap (`app.js` / `openapi.yaml`):** `PR #64`, `PR #66`, and `PR #73` all wire routes into `backend/src/app.js`. | **Medium** | Coordinated merge order and rebase instructions; `PR #73` and `PR #75` merged cleanly, leaving `PR #66` for quick rebase. | **MITIGATED** |
| **IMP-08** | Dec 02, 2026 | Ozan (Integration) | **Auth Dependency Bottleneck:** `US-01`/`US-02` not yet merged, risking deadlock on protected routes. | **High** | Standardized opt-in `authenticate(req)` injection returning `{ id, role }` across all protected handlers (`PR #64`, `#66`, `#73`). | **RESOLVED** |
| **IMP-09** | Dec 11, 2026 | Ahmet (SM) | **PR Review Queue Delay:** PRs `#64–#67` remained open with 0 reviews mid-sprint. | **High** | Completed full SM review sweep across `#64–#74` and coordinated Architect/QA sign-offs (`#68`, `#73`, `#75` merged). | **RESOLVED** |
| **IMP-10** | Dec 11, 2026 | Eda (QA) | **Automated 50% Coverage Gate Missing in CI:** `develop` initially validated only OpenAPI syntax. | **High** | Coordinated `EN-02` Sprint 3 coverage requirement; QA delivered `PR #68` (`backend-tests.yml`, merged into `develop`, Runs `#49138601243` & `#49140683192` green). | **RESOLVED** |

---

## 5. Sprint 3 RACI Responsibility Assignment Matrix

* **R = Responsible** | **A = Accountable** | **C = Consulted** | **I = Informed**

| Deliverable / Artifact | Rana Tokmak<br>*(PO)* | Ahmet Oba<br>*(SM)* | Berkay İnam<br>*(Arch)* | Türkan Eda Uluçay<br>*(QA)* | Eray Yıldırım<br>*(DevOps)* | Ozan Kenan Güngör<br>*(Integration)* |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Catalog Management MVP (`US-03`, `US-04`)** | **A / R** | C | C | C | I | I |
| **Catalog Search MVP (`US-05`)** | C | C | **A / R** | C | I | I |
| **Circulation & Dashboard MVP (`US-07`, `US-09`, `US-17`)** | C | C | C | C | I | **A / R** |
| **Eligibility, Reservations & Fine Calc (`US-08`, `US-11`, `US-15`)** | C | C | C | **A / R** | I | C |
| **Fine Settlement & Overdue List (`US-16`, `US-20`)** | C | **A / R** | C | C | I | C |
| **GitHub Actions CI — OpenAPI & Tests/Coverage Gate** | I | C | C | **R** *(Tests CI & Report)* | **A / R** *(OpenAPI CI & Release)* | I |
| **Release Tagging (`v0.3.0-sprint3`)** | I | C | I | I | **A / R** | I |
| **Sprint 3 Stand-ups, Retro, RACI, Impediments & Package** | C | **A / R** | C | C | C | C |

---

## 6. GitHub Projects, Git-Flow & Definition of Done Audit

* **Branching Hygiene:** All Sprint 3 work was developed on isolated `feature/*` branches (`feature/ci-backend-tests`, `feature/us-16-20-fines-overdue`, `feature/us-05-catalog-search`, `feature/sprint3-circulation-dashboard`, `feature/us-03-04-catalog-management`, `feature/US-08-loan-eligibility`, `feature/US-11-reservations`, `feature/US-15-fine-calculation`, `feature/ci-coverage`, `feature/sprint3-test-report`) following the team Git-Flow branching model.
* **Sprint 3 DoD Verification:**
  1. Unit + HTTP tests pass with **≥ 50%** line, branch, and function coverage (`npm run test:coverage` — `develop` currently at **96.90%** lines, **41/41** tests passing).
  2. GitHub Actions workflows (`OpenAPI Specification Validation` and `Backend tests & coverage`) pass cleanly.
  3. All errors conform to RFC 7807 `application/problem+json`.
  4. Pull requests link target backlog issues and undergo peer review prior to merge into `develop`.

---

*Prepared and maintained by Ahmet Oba, Scrum Master & Agile Process Coach (Team 21).*

## 7. Final merged MVP — integration evidence addendum (2026-12-14)

This technical addendum records verified repository state after the report dated December 13. Historical planning, stand-up, velocity and review records above are retained; no new Scrum Master or Product Owner acceptance is asserted.

- PR #64 (circulation, dashboard and shared runtime) merged at `b9737d6`; PR #65 (UI/UX package) merged at `73d74e9`. Catalog administration from PR #66 and SRS/backlog from PR #67 are also merged.
- Final develop snapshot: `73d74e90ea558c6751562b5b944b88b5fda7071f`. There were no open pull requests at verification time.
- Independent regression: 201/201 tests, zero failures or skips; c8 statements 97.70%, branches 94.84%, functions 97.57%, lines 97.70%. The 50% gates passed. Backend CI passed after both merges; OpenAPI passed after PR #64 and in an independent lint of final develop.
- The demo MVP now shares one process-local runtime for catalog, circulation, reservations, fines, dashboard and overdue reporting. The shared-file integration risk (IMP-07) is technically resolved. Production university authentication and durable database/audit storage remain open.
- The design package contains 21 PNG exports and three Mermaid flows. Formal story acceptance and a human interactive Figma walkthrough remain unconfirmed. No Sprint 3 tag or release had been published at verification time; release coordination remains with DevOps.

[Final develop snapshot](https://github.com/seng321-team21/University_Library_Management_System/commit/73d74e90ea558c6751562b5b944b88b5fda7071f) · [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324406) · [Coverage CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324477) · [OpenAPI CI after PR #64](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174250593)

See [final runtime evidence](runtime-acceptance.md) and [QA integration addendum](test-report.md). The earlier 41-test and per-PR figures remain historical measurements, not the final merged regression result.
