# SENG 321 - Software Engineering (Final Delivery / Sprint 4)
## Official Scrum Master Deliverables Report
### UniLib – University Smart Library & Resource Management System

---

* **Course:** SENG 321 / BM 321 - Software Engineering
* **Project Name:** UniLib (University Smart Library & Resource Management System)
* **Team:** Team 21
* **Document Owner / Role:** Ahmet Oba – **Scrum Master & Agile Process Coach** (`@ahmet5743`)
* **Reviewers / Stakeholders:** Rana Tokmak (Product Owner), Berkay İnam (Lead Architect), Türkan Eda Uluçay (QA Engineer), Eray Yıldırım (DevOps Engineer), Ozan Kenan Güngör (Integration Engineer)
* **Sprint Cycle:** Final Delivery / Sprint 4 (Docker, Integration & E2E Tests, SonarCloud Analysis, Jury Defense)
* **Sprint Dates:** December 15, 2026 – December 27, 2026
* **Date of Document:** December 27, 2026

---

## 1. Final Delivery Planning, Goal & Velocity Summary

### 1.1 Final Sprint Goal
> **Official Final Delivery Goal:**
> *"Package the integrated UniLib product into a single-command Docker Compose launch (`docker compose up --build`), deliver Turkish/English localization (`EN-03`) and borrowing history (`US-18`), verify end-to-end quality with automated API and Playwright browser E2E suites plus SonarCloud static analysis, align the as-built architecture for jury defense, and finalize the release (`v1.0.2-final`)."*

### 1.2 Semester Story Point & Final Scope Summary
* **Cumulative Velocity across 4 Sprints:**
  * **Sprint 1:** 26 SP (Foundation, OpenAPI contract, RACI, Git-Flow baseline — `v0.1.0-sprint1`)
  * **Sprint 2:** 21 SP + 4 architecture/QA enablers (SRS, C4/UML, NFRs, Figma prototypes, `US-06` — `v0.2.0-sprint2`)
  * **Sprint 3:** 53 SP delivered across MVP domains (`US-03`–`US-09`, `US-11`, `US-15`–`US-17`, `US-20`, `EN-02` — `v0.3.0-sprint3`)
  * **Sprint 4 (Final Delivery):** `EN-03` Localization (3 SP), `US-18` Borrowing History (2 SP), plus Docker Compose single-command packaging (`PR #84`, `PR #90`), API & Browser E2E Suites (`PR #89`), SonarCloud Static Analysis (`PR #84`, `PR #86`, `PR #92`), PO Decisions & Traceability (`PR #88`), and Final As-Built Architecture Alignment (`PR #97`).
* **Final Backlog Delivery Totals (`docs/srs/product-backlog.md` §9):** **13 of 22 stories Done (55 of 87 SP, 63%)** including **53 of 61 Must SP (87%)** with `US-01`/`US-02` delivered via loopback demo auth and `EN-02`/`EN-03` Done. Remaining `Should`/`Could` stories (`US-10`, `US-12`, `US-13`, `US-14`, `US-19`, `US-21`) and `US-22` (`Won't`) are documented in PO decisions `D-1`–`D-11`.

---

## 2. Daily Stand-up Meeting Records (Final Delivery)

As Scrum Master, I facilitated and documented three structured Final Sprint checkpoint stand-ups tracking Docker packaging, E2E verification, SonarCloud remediation, and release readiness.

### 2.1 Stand-up Session 1: Final Sprint Kickoff & Feature Integration (December 18, 2026)
* **Format:** Virtual Sync (Discord Voice)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed since Sprint 3? | 2. What is planned next? | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Ozan Kenan Güngör** *(Integration)* | Reconciled Sprint 3 merged runtime (`v0.3.0-sprint3`). | Implement `EN-03` TR/EN localization (`PR #82`) and Turkish search normalization. | Needed PO confirmation on final loan period (`14` vs `15` days) and deferred stories (`IMP-13`). |
| **Rana Tokmak** *(PO)* | Finalized `US-03/04` and Sprint 3 backlog audit. | Implement `US-18` borrowing history (`PR #87`) and lock PO decisions `D-1`–`D-11` (`PR #88`). | Needed `US-17` dashboard layout alignment for history table. |
| **Türkan Eda Uluçay** *(QA)* | Published Sprint 3 test report (`PR #72`). | Build API E2E (`mvp.e2e.test.js`) and Playwright browser E2E (`mvp_browser_e2e.py`) suites (`PR #89`). | Needed stable single-server startup script for automated E2E runs. |
| **Eray Yıldırım** *(DevOps)* | Tagged `v0.3.0-sprint3` release. | Configure `Dockerfile`, `docker-compose.yml`, and SonarCloud CI (`PR #84`, `PR #85`). | Needed SonarCloud LCOV output configuration and `npm ci --ignore-scripts` hardening (`IMP-12`). |
| **Berkay İnam** *(Architect)* | Verified `US-05` catalog search merge (`PR #75`). | Align final C4 diagrams and ADR summary with delivered `v1.0.2-final` runtime (`PR #97`). | None. |
| **Ahmet Oba** *(Scrum Master)* | Compiled and submitted Sprint 3 package. | Track `EN-03`, `US-18`, Docker, E2E, and SonarCloud blockers; coordinate final PR reviews. | Ensuring all 4 final deliverables align cleanly ahead of Dec 27 deadline. |

---

### 2.2 Stand-up Session 2: Docker, E2E & SonarCloud Gate Check (December 25, 2026)
* **Format:** Hybrid Sync (Discord & GitHub Review Thread)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed recently? | 2. What is planned next? | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Ozan Kenan Güngör** *(Integration)* | Merged **PR #82** (`EN-03`) and **PR #83** (`CONTRIBUTIONS.md`). | Fix Docker demo host binding (`PR #90`), update blocked checkout UI (`PR #91`), resolve Sonar findings (`PR #92`). | QA Finding `F-1`: Docker image started without `UNILIB_DEMO_AUTH=1` and bound `127.0.0.1` (`IMP-11`). |
| **Eray Yıldırım** *(DevOps)* | Merged **PR #84** (Docker + SonarCloud, `v1.0.0-final`) & **PR #85** (README). | Update `docs/quality/sonarqube-report.md` (`PR #86`) after `#92` merges. | SonarCloud analysis needed refresh after final UI fixes (`IMP-12`). |
| **Türkan Eda Uluçay** *(QA)* | Opened **PR #89** (`29` API E2E + `9` browser E2E) and reported `F-1`. | Re-verify all open PRs (`#86–#92`) together and merge `integration-e2e-test-report.md`. | Blocked on `PR #90` to close `F-1` (`IMP-11`). |
| **Rana Tokmak** *(PO)* | Opened **PR #87** (`US-18` with `7/7` browser E2E) and **PR #88** (`SRS §9` & backlog). | Address review checks and merge `#87` & `#88`. | Fixed 320px overflow defect on borrowing history screen. |
| **Berkay İnam** *(Architect)* | Reviewed runtime & architecture consistency. | Draft `docs/architecture/final-architecture-alignment.md` (`PR #97`) with updated C4 L2/L3 diagrams. | None. |
| **Ahmet Oba** *(Scrum Master)* | Logged `IMP-11`–`IMP-13`, reviewed `PR #86`, `#90`, `#91`, `#92`. | Approve remaining PRs, track `F-1` closure, and prepare Final SM report & Teams ZIP. | Coordinating merge sequence (`#90`, `#92`, `#87`, `#88`, `#91`, `#86`). |

---

### 2.3 Stand-up Session 3: Final Merge, Release Tagging & Submission Audit (December 27, 2026)
* **Format:** Virtual Sync (Discord Voice)
* **Facilitator:** Ahmet Oba (Scrum Master)

| Team Member & Role | 1. What was completed? | 2. Final Verification Status | 3. Impediments / Blockers |
| :--- | :--- | :--- | :--- |
| **Ozan Kenan Güngör** *(Integration)* | Merged **PR #90** (`F-1` Docker fix), **PR #91** (`F-3` design fix), **PR #92** (UI Sonar fixes), **PR #93**, **PR #94**, **PR #96**. | Docker smoke workflow (`52104380540`) and final `main` CI green; release `v1.0.2-final` published. | None. |
| **Türkan Eda Uluçay** *(QA)* | Merged **PR #89** (`integration-e2e-test-report.md` with post-merge verification §9). | `227/227` unit+integration tests (`97.82%` c8 lines), `29/29` API E2E, `9/9` browser E2E passing. | None. |
| **Rana Tokmak** *(PO)* | Merged **PR #87** (`US-18`, `#39` closed) and **PR #88** (`D-1`–`D-11` & backlog). | All delivered stories verified; `US-07`, `US-09`, `US-17`, `US-18`, `UI/UX` closed. | None. |
| **Eray Yıldırım** *(DevOps)* | Merged **PR #86** (final SonarCloud metrics) and **PR #95** (`CONTRIBUTIONS.md`). | SonarCloud Quality Gate **Passed** (`0` bugs, `0` vulnerabilities, `2` minor smells / `10 min` debt, `92.1%` LCOV). | None. |
| **Berkay İnam** *(Architect)* | Merged **PR #97** (`final-architecture-alignment.md`). | Final `develop` (`49270d6`) green across all 4 workflows (`52151060583`–`52151060643`). | None. |
| **Ahmet Oba** *(Scrum Master)* | Reviewed/approved PRs `#86–#92`, authored Final SM Report (`docs/sprint4/scrum-master-report.md`), updated `CONTRIBUTIONS.md`, and compiled Final Submission Package. | Ready for final Teams submission and jury architectural defense. | None. |

---

## 3. Retrospective Records

### 3.1 Sprint 3 Retrospective Follow-up (Actions Applied in Final Delivery)
1. **Action 1 (Timely PR Reviews & Rebasing):** All Final Sprint PRs (`#82`–`#97`) were reviewed across roles (SM, QA, Integration, PO, DevOps) and merged sequentially with zero unresolved conflicts.
2. **Action 2 (One-Command Docker Execution):** Implemented `docker-compose.yml` and `backend/Dockerfile` (`PR #84`), then resolved `F-1` (`PR #90`) so `docker compose up --build` starts the full demo stack with `tmpfs` ephemeral credentials and automated Docker smoke verification.
3. **Action 3 (Static Analysis & E2E Automation):** Configured SonarCloud (`sonarcloud.yml`), `c8` coverage (`>=50%`), API E2E (`mvp.e2e.test.js`), and Playwright browser E2E (`mvp_browser_e2e.py`, `localization_smoke.py`, `borrowing_history_e2e.py`) on every push and PR.

### 3.2 Final Project Retrospective (Semester Reflection)

```mermaid
flowchart TD
    subgraph WWW["What Went Well"]
        W1["All 4 deliverables met: 1-command Docker, 227 unit/int + 29 API E2E + 25 browser E2E checks, SonarCloud Passed"]
        W2["97.82% backend c8 coverage and 92.1% full SonarCloud LCOV coverage with 0 bugs / 0 vulnerabilities"]
        W3["Strong cross-role collaboration across all 6 members with intact Git history across 4 releases"]
    end

    subgraph CBI["Lessons Learned"]
        I1["Container networking and loopback demo auth differed from host dev mode (caught by QA E2E as F-1)"]
        I2["Production PostgreSQL persistence and University SSO require dedicated sprint capacity beyond in-memory MVP"]
        I3["UI accessibility attributes (tabindex on scrollable tables) should be tested against Sonar rules earlier"]
    end

    subgraph ACT["Recommendations for Future Evolution"]
        A1["Swap in-memory libraryRuntime adapters for PostgreSQL 16 schema (EN-01) and University OIDC/JWT (US-01/02)"]
        A2["Implement remaining Should/Could backlog items (US-10, US-12, US-14, US-19, US-21)"]
        A3["Audit keyboard navigation for the 2 minor SonarCloud tabindex code smells"]
    end

    WWW --> ACT
    CBI --> ACT
```

---

## 4. Impediment & Risk Management Log (Final Sprint)

| ID | Date Logged | Reported By | Description of Impediment / Risk | Impact | Scrum Master Action & Resolution | Status |
| :--- | :---: | :---: | :--- | :---: | :--- | :---: |
| **IMP-11** | Dec 25, 2026 | Eda (QA) | **Docker Protected-Feature Gap (`F-1`):** Initial `docker compose up` launched without demo auth and bound `127.0.0.1` inside container, returning `401` or unreachable routes. | **High** | Escalated `F-1` from QA to Integration; verified `PR #90` fix (`UNILIB_DEMO_CONTAINER=1`, `tmpfs` credentials, `127.0.0.1:8080` host publish, Docker smoke CI green). | **RESOLVED** |
| **IMP-12** | Dec 24, 2026 | Ozan & Eray | **SonarCloud Findings & Stale Metrics:** Early `develop` scan showed security/maintainability findings and missing frontend LCOV coverage. | **Medium** | Tracked fixes across `PR #84` (`--ignore-scripts`, pinned action SHA) and `PR #92` (frontend LCOV + UI fixes), then refreshed `sonarqube-report.md` (`PR #86`) to **0 bugs / 0 vulnerabilities**. | **RESOLVED** |
| **IMP-13** | Dec 24, 2026 | Ozan (Integration) | **Open Policy Decisions (`D-1`–`D-11`):** Needed formal PO closure on loan duration (`14` days), fine rates, reservation cancellation (`US-13`), and deferred scope. | **Medium** | Coordinated PO review; Rana codified decisions `D-1`–`D-11` in `docs/srs/SRS.md` §9 and finalized backlog traceability (`PR #88`). | **RESOLVED** |

---

## 5. Final RACI Responsibility Assignment Matrix

* **R = Responsible** | **A = Accountable** | **C = Consulted** | **I = Informed**

| Final Deliverable / Artifact | Rana Tokmak<br>*(PO)* | Ahmet Oba<br>*(SM)* | Berkay İnam<br>*(Arch)* | Türkan Eda Uluçay<br>*(QA)* | Eray Yıldırım<br>*(DevOps)* | Ozan Kenan Güngör<br>*(Integration)* |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **One-Command Docker & Compose Deployment** | I | C | C | C | **A / R** | **R** *(Demo Container Fix)* |
| **TR/EN Localization (`EN-03`) & UI Polish** | C | C | C | C | C | **A / R** |
| **Borrowing History (`US-18`) & PO Decisions (`D-1`–`D-11`)** | **A / R** | C | C | C | I | C |
| **Automated Integration & E2E Test Suites + Report** | C | C | C | **A / R** | C | C |
| **SonarCloud CI Integration & Analysis Report** | I | C | C | C | **A / R** | C |
| **Final As-Built Architecture Alignment (C4 / ADRs)** | C | C | **A / R** | C | I | C |
| **Final Scrum Master Report, RACI, Stand-ups & Package** | C | **A / R** | C | C | C | C |

---

## 6. Final Definition of Done & Jury Readiness Audit

1. **Single-Command Docker Launch:** `docker compose up --build` starts UniLib cleanly at `http://127.0.0.1:8080/` with fresh `tmpfs` credentials and verified Docker smoke CI.
2. **Automated Tests:** **227 / 227** backend unit & integration tests (`97.82%` c8 lines), **29 / 29** API E2E tests, **9 / 9** MVP browser E2E checks, **10 / 10** localization/Docker smoke checkpoints, and **7 / 7** `US-18` browser checks pass in CI.
3. **SonarCloud Static Analysis:** Quality Gate **Passed** (`0` bugs, `0` vulnerabilities, `0` hotspots, `2` minor maintainability smells / `10 min` debt, `92.1%` LCOV coverage, ratings **A/A/A**).
4. **Repository & History Integrity:** Intact commit history across `v0.1.0-sprint1`, `v0.2.0-sprint2`, `v0.3.0-sprint3`, and `v1.0.2-final`, with verified individual contributions from all 6 team members in `CONTRIBUTIONS.md`.

---

*Prepared and maintained by Ahmet Oba, Scrum Master & Agile Process Coach (Team 21).*
