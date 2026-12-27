# UniLib – Final As-Built Architecture Alignment & Design Review (`v1.0.2-final`)

* **Course:** SENG 321 / BM 321 – Software Engineering (Fall 2026)
* **Project:** UniLib – University Smart Library & Resource Management System (Team 21)
* **Author / Role:** Berkay İnam (`@berkay6767-wq`, 240201015) – **Lead Software Architect & Tech Lead**
* **Baseline Documents:** [`docs/architecture.md`](../architecture.md) · [`docs/openapi.yaml`](../openapi.yaml) · [`docs/quality/integration-e2e-test-report.md`](../quality/integration-e2e-test-report.md) · [`docs/quality/sonarqube-report.md`](../quality/sonarqube-report.md)
* **Final Release:** [`v1.0.2-final`](https://github.com/seng321-team21/University_Library_Management_System/releases/tag/v1.0.2-final) (`main` @ `83c4a8f`)

---

## 1. Purpose

In Sprint 2, [`docs/architecture.md`](../architecture.md) established the target production architecture (C4 Levels 1–3, UML Class/Sequence/State diagrams, PostgreSQL 16 ERD, and `ADR-01`–`ADR-04`). This document aligns that baseline with the **delivered `v1.0.2-final` modular monolith**, documenting every real module, deployment container, runtime boundary, quality metric, and architectural trade-off for the final submission and jury defense.

---

## 2. Final As-Built C4 Diagrams

### 2.1 C4 Level 2 – Container & Docker Deployment View (`v1.0.2-final`)

```mermaid
flowchart LR
    Member["Student / Academic Staff<br/>(Browser: TR / EN)"]
    Staff["Librarian / Admin<br/>(Browser: TR / EN)"]

    subgraph DockerHost["Docker Host (docker compose up --build)"]
        subgraph Container["unilib-backend Container (Node.js 22 Alpine, non-root)"]
            StaticUI["Static Web UI<br/>(backend/public/*.html, *.js, locales/)"]
            HttpApi["REST API & Auth Boundary<br/>(backend/src/app.js, http/*.js)"]
            Runtime["Unified Modular Monolith Runtime<br/>(libraryRuntime.js, demoAuth.js, loanPolicy.js)"]
            State[("Process-Local Transactional Store<br/>+ Write Queue + Audit Log")]
            Seed["seed.json<br/>(Sample Catalog)"]
        end
        Tmpfs[("tmpfs: Demo Credentials<br/>(owner-only, regenerated on restart)")]
    end

    Member -- "HTTP :8080 (127.0.0.1)" --> StaticUI
    Staff -- "HTTP :8080 (127.0.0.1)" --> StaticUI
    StaticUI -- "fetch /api/v1 (Cookie / Bearer)" --> HttpApi
    HttpApi --> Runtime
    Runtime --> State
    Seed --> Runtime
    Runtime -. "UNILIB_DEMO_AUTH=1" .-> Tmpfs
```

### 2.2 C4 Level 3 – Backend Component View (`backend/src/`)

```mermaid
flowchart TD
    Entry["server.js<br/>(HTTP Bootstrap & Signal Handling)"] --> App["app.js<br/>(Route Dispatch & Static Serving)"]
    Entry --> Auth["runtime/demoAuth.js<br/>(Loopback Session & Bearer Auth)"]
    Entry --> Policy["runtime/loanPolicy.js<br/>(14-Day Loan & Closed-Day Policy)"]
    Entry --> Runtime["runtime/libraryRuntime.js<br/>(Shared Write Queue & Rollback)"]

    App --> H1["http/catalogSearchHttp.js"]
    App --> H2["http/catalogAdminHttp.js"]
    App --> H3["http/circulationHttp.js"]
    App --> H4["http/reservationHttp.js"]
    App --> H5["http/fineSettlementHttp.js"]
    App --> H6["http/overdueLoansHttp.js"]
    App --> H7["http/borrowingHistoryHttp.js"]
    App --> Problem["http/problem.js & staffRequest.js<br/>(RFC 7807 Errors & Auth Helpers)"]

    H1 --> S1["catalog/catalogSearchService.js<br/>catalog/availabilityService.js<br/>catalog/bookRepository.js"]
    H2 --> S2["catalog/catalogAdminService.js"]
    H3 --> S3["circulation/checkoutService.js<br/>circulation/checkinService.js<br/>circulation/loanEligibility.js<br/>dashboard/dashboardService.js"]
    H4 --> S4["reservations/reservationService.js"]
    H5 --> S5["fines/fineSettlementService.js<br/>fines/fineCalculator.js<br/>fines/fineService.js"]
    H6 --> S6["reports/overdueLoansService.js"]
    H7 --> S7["dashboard/borrowingHistoryService.js"]

    S1 --> Runtime
    S2 --> Runtime
    S3 --> Runtime
    S4 --> Runtime
    S5 --> Runtime
    S6 --> Runtime
    S7 --> Runtime
```

---

## 3. Target Architecture vs. Final Delivered System (Traceability)

| Architectural Layer | Sprint 2 Target (`docs/architecture.md`) | Delivered `v1.0.2-final` Implementation | Rationale / Next-Release Path |
| :--- | :--- | :--- | :--- |
| **Runtime & Style** | Modular Monolith (`ADR-01`) | Zero-dependency Node.js 22 ES Modules in `backend/src/` | Kept exact domain boundaries (`catalog`, `circulation`, `reservations`, `fines`, `dashboard`, `reports`, `http`, `runtime`) |
| **API Contract** | OpenAPI 3.1 (`ADR-04`) | `docs/openapi.yaml` validated by Redocly CI on every PR | Matches live `/api/v1` endpoints; `PUT /reservations/{id}/cancel` kept as planned placeholder (SRS `D-10`) |
| **Error Handling** | RFC 7807 Problem JSON | `backend/src/http/problem.js` (`application/problem+json`) | Uniform `title`, `status`, `code`, `detail` responses with no stack traces (`NFR-06`) |
| **Persistence** | PostgreSQL 16 (7-table ERD) | In-memory transactional store in `libraryRuntime.js` seeded from `seed.json` | Enables instant single-command Docker demo and deterministic CI/E2E runs; repository interfaces mirror PostgreSQL tables for future swap (`EN-01`) |
| **Concurrency** | `SELECT ... FOR UPDATE` (`ADR-02`) | Serialized single-process write queue with snapshot rollback on failure | Verified by parallel checkout E2E (2 simultaneous requests -> exactly one `201` and one `409`) |
| **Authentication** | University SSO / JWT (`ADR-03`) | Fail-closed `401` default; explicit loopback `demoAuth.js` (opaque token + `HttpOnly`, `SameSite=Strict` cookie + Origin check) | Lets reviewers/jury test all 4 roles safely without external IdP infrastructure (`US-01`/`US-02` partial) |
| **Frontend UI** | Web Client (Figma flows) | Vanilla HTML/CSS/ES Modules in `backend/public/` with TR/EN localization (`EN-03`) | Covers catalog, book detail/reserve, circulation desk, member dashboard, borrowing history, and demo sign-in; 320px/390px responsive |
| **Deployment** | Multi-container Compose | Single `docker compose up --build` (`backend/Dockerfile` Node 22 Alpine, non-root, health check, `tmpfs` credentials) | One-command verifiable launch on `http://127.0.0.1:8080/` |

---

## 4. Component-to-Story Traceability Matrix

| Domain / Layer | Repository Files | User Story / Enabler | Delivery PR |
| :--- | :--- | :--- | :--- |
| **Catalog Availability** | `catalog/availabilityService.js`, `catalog/bookRepository.js`, `public/book.js` | `US-06` (`#27`) | PR #52 |
| **Catalog Management** | `catalog/catalogAdminService.js`, `http/catalogAdminHttp.js` | `US-03`, `US-04` (`#24`, `#25`) | PR #66 |
| **Catalog Search** | `catalog/catalogSearchService.js`, `http/catalogSearchHttp.js` | `US-05` (`#26`) | PR #75, PR #82 |
| **Circulation & Dashboard** | `circulation/checkoutService.js`, `checkinService.js`, `dashboard/dashboardService.js`, `http/circulationHttp.js`, `public/circulation.*`, `public/dashboard.*` | `US-07`, `US-09`, `US-17` (`#28`, `#30`, `#38`) | PR #64 |
| **Eligibility Enforcement** | `circulation/loanEligibility.js` | `US-08` (`#29`) | PR #70 |
| **Reservations (FIFO)** | `reservations/reservationService.js`, `http/reservationHttp.js` | `US-11` (`#32`) | PR #71 |
| **Fine Calculation** | `fines/fineCalculator.js`, `fines/fineService.js` | `US-15` (`#36`) | PR #69 |
| **Fine Settlement & Overdue** | `fines/fineSettlementService.js`, `http/fineSettlementHttp.js`, `reports/overdueLoansService.js`, `http/overdueLoansHttp.js`, `http/staffRequest.js` | `US-16`, `US-20` (`#37`, `#41`) | PR #73 |
| **Borrowing History** | `dashboard/borrowingHistoryService.js`, `http/borrowingHistoryHttp.js`, `public/historyUi.js` | `US-18` (`#39`) | PR #87 |
| **Localization (TR/EN)** | `public/i18n.js`, `public/locales/tr.js`, `public/locales/en.js` | `EN-03` (`#21`) | PR #82 |
| **Shared Runtime & Auth** | `runtime/libraryRuntime.js`, `demoAuth.js`, `demoData.js`, `loanPolicy.js`, `server.js`, `app.js` | `EN-01` (partial), `US-01`/`US-02` (demo) | PR #64, PR #90 |
| **Docker & CI/CD** | `docker-compose.yml`, `backend/Dockerfile`, `.github/workflows/*.yml`, `sonar-project.properties` | `EN-02` (`#20`) | PR #61, #63, #68, #74, #84, #85, #89, #90 |

---

## 5. Architecture Decision Records (Final Summary)

* **ADR-01 (Modular Monolith):** Preserved clear domain modules with injected dependencies instead of premature microservices, keeping latency low and unit/integration testing fast (`227/227` tests).
* **ADR-02 (Transactional Serialization & Rollback):** Replaced external database row locks with an atomic process-local write queue and snapshot rollback in `libraryRuntime.js` to prevent double-allocation and partial writes on audit failure. Migrating to PostgreSQL `SELECT ... FOR UPDATE` only requires swapping the store adapter.
* **ADR-03 (Fail-Closed Authentication & Loopback Demo Mode):** Default server refuses protected routes (`401`). Explicit demo mode binds to loopback (or container demo mode published strictly on `127.0.0.1:8080`), generates ephemeral per-start credentials in `tmpfs`, enforces `HttpOnly`/`SameSite=Strict` cookies, and validates `Origin` on writes.
* **ADR-04 (API-First OpenAPI 3.1):** `docs/openapi.yaml` remains the authoritative contract, linted automatically via Redocly in CI.
* **ADR-05 (Zero-Dependency Node.js 22 Runtime):** Eliminates runtime supply-chain risk and keeps the Docker Alpine image minimal (`npm ci --omit=dev --ignore-scripts`, non-root `node` user).
* **ADR-06 (Static Analysis & Quality Gates):** SonarCloud (`sonarcloud.yml`) + `c8` coverage (`>=50%`) + Playwright E2E (`e2e-tests.yml`) run on pushes/PRs.

---

## 6. Verified Final Quality Metrics

* **Backend Unit + Integration Tests:** `227 / 227` passed (`c8` backend line/statement coverage: **`97.82%`**, gate: `50%`).
* **API E2E Tests:** `29 / 29` passed (`backend/e2e/mvp.e2e.test.js`).
* **Browser E2E Tests (Playwright):** `9 / 9` MVP checks passed + `9 / 9` EN-03 localization checkpoints + `7 / 7` US-18 checks.
* **SonarCloud Quality Gate:** **Passed** (`0` bugs / reliability issues, `0` vulnerabilities / security issues, `0` security hotspots, `2` minor maintainability code smells / `10 min` estimated technical debt, `0.6%` duplication, `92.1%` combined backend+frontend LCOV coverage, ratings **A / A / A**).
* **Docker Compose Smoke:** Verified single-command launch (`docker compose up --build`) with checkout, check-in, dashboard, localization, access control, and fresh credentials after restart.

---

## 7. Known Scope Boundaries (Next Release)

1. **Production Identity Provider (`US-01`, `US-02`):** Replace `demoAuth.js` with university SSO/OIDC issuing signed JWTs and an admin role-management endpoint.
2. **Durable Storage (`EN-01`):** Replace the process-local runtime store with the PostgreSQL 16 schema documented in [`docs/architecture.md`](../architecture.md) §4 and persistent audit logging.
3. **Accessibility Review of Scrollable History Tables:** Review the 2 minor SonarCloud `tabindex` findings in `circulation.html:51` and `dashboard.html:48` without breaking keyboard scrolling.
4. **Deferred Backlog Stories:** `US-10`, `US-12`, `US-13`, `US-14`, `US-19`, `US-21` (next release) and `US-22` (won't release), per PO decisions `D-1`–`D-11` in [`docs/srs/SRS.md`](../srs/SRS.md).
