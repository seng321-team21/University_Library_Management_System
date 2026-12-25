# Software Requirements Specification (SRS)
## UniLib – University Smart Library & Resource Management System

| Field | Value |
|---|---|
| Course | SENG 321 – Software Engineering (Fall 2026) |
| Team | Team 21 |
| Document owner | Rana Tokmak – Product Owner & Requirements Engineer |
| Reviewers | Berkay İnam (Architecture), Türkan Eda Uluçay (QA), Ahmet Oba (Scrum Master) |
| Version | 1.1 (final release; 1.0 was the Sprint 2 deliverable, issue #57) |
| Status | Final — Product Owner decisions recorded in §9 |
| Companion documents | [Refined Product Backlog](product-backlog.md) · [NFR & Quality Measures](../sprint2/nfr-quality-measures.md) · [Architecture (SAD)](../architecture.md) · [API contract](../openapi.yaml) · [Acceptance Test Plan](../sprint2/acceptance-test-plan.md) |

---

## 1. Introduction

### 1.1 Purpose
This document specifies **what** UniLib must do. It defines the functional requirements FR-01 to FR-16, the business rules behind them, the external interfaces and the data the system keeps. It is the reference for the architecture (`docs/architecture.md`), the API contract (`docs/openapi.yaml`) and the acceptance tests (`docs/sprint2/acceptance-test-plan.md`).

The non-functional requirements (NFR-01 to NFR-13) are specified in detail, with metrics and pass/fail gates, in `docs/sprint2/nfr-quality-measures.md`. Section 5 of this SRS summarises them and links them to the functional requirements.

### 1.2 Scope
UniLib is a web application for a university library. It replaces paper-and-spreadsheet circulation with one system that:

- lets students and academic staff **find a book, see where it is and whether it can be borrowed**, reserve it when all copies are out, and follow their loans, reservations and fines;
- lets librarians **maintain the catalog** and **check copies out and in by barcode**, with loan rules and fines applied automatically;
- gives administrators **control over roles and loan rules** and **reports** for collection planning.

**Primary success metric:** a student can go from search to a placed reservation in **under 90 seconds** (NFR-07).

**Out of scope for this release:** online payment of fines, RFID / barcode-scanner hardware drivers (a scanner acts as a keyboard), inter-library loans, e-books and digital lending, production single sign-on (an identity-provider stub is used, ADR-03), purchase suggestions (US-22, *Won't*).

### 1.3 Definitions

| Term | Meaning |
|---|---|
| Book | A catalog record (title, author, ISBN …). One book can have many copies. |
| Copy | One physical item of a book, identified by a unique **barcode** and kept on a **shelf location**. |
| Member | A borrower: **Student** or **Academic staff**. |
| Librarian | Library staff working at the circulation desk and on the catalog. |
| Admin | Manages users, roles and loan rules; views reports. |
| Loan | A copy checked out to a member, with a due date. |
| Reservation (hold) | A member's place in the queue for a book that has no available copy. |
| Fine | Money owed for returning a copy late. Stored in kuruş (1 TRY = 100 kuruş). |
| Closed day | A day the library is closed (holiday list). No fine is charged for it. |
| MoSCoW | Priority scale: Must, Should, Could, Won't (this release). |
| SP | Story points (Fibonacci scale). |

### 1.4 Conventions
- **"shall"** marks a mandatory requirement, **"should"** a desirable one.
- Requirement IDs: `FR-xx` functional, `NFR-xx` non-functional, `BR-xx` business rule, `US-xx` user story, `EN-xx` technical enabler.
- Every FR names its user stories, its priority and the acceptance criteria that verify it. Story-level detail lives in the [Product Backlog](product-backlog.md) and in `docs/sprint2/US-*.md` / `docs/sprint3/US-*.md`.

### 1.5 References
- Product Backlog v1 — Rana Tokmak, 2026-11-04 (imported as GitHub issues #12–#43).
- Sprint 2 Scrum Master Report — `docs/sprint2/scrum-master-report.md` (decisions IMP-01 … IMP-05).
- ISO/IEC 25010 (product quality model), RFC 7807 (Problem Details for HTTP APIs), OpenAPI 3.1.

---

## 2. Overall Description

### 2.1 Product Perspective
UniLib is a new, self-contained system built as a **modular monolith** (ADR-01): a browser front end, a REST API under `/api/v1`, a PostgreSQL 16 database, and an e-mail service for notifications. Users log in through the university identity provider; in the course environment an identity-provider stub issues JWTs (ADR-03). The whole stack starts with one Docker Compose command (EN-02, NFR-12).

### 2.2 User Classes

| Role | Who | Main goals | Frequency |
|---|---|---|---|
| **Student** (member) | Undergraduate and graduate students | Search, check availability, reserve, renew, track loans and fines | Weekly; peaks in exam weeks |
| **Academic staff** (member) | Lecturers, research assistants | Same as student, with higher loan limit and lower fine rate | Monthly |
| **Librarian** | Circulation-desk and cataloguing staff | Check out / check in by barcode, maintain catalog, settle fines, follow up overdue loans | Daily, many times |
| **Admin** | Library manager / IT | Assign roles, configure loan rules, view reports | Occasionally |

Each user has **exactly one role** (FR-01). Access is enforced on the server for every endpoint (NFR-03).

### 2.3 Operating Environment
- Desktop browsers: current Chrome, Firefox and Edge; screens from 360 px wide (NFR-12).
- Server: Docker containers (API, PostgreSQL 16, Redis 7, MailHog in development), see `docs/architecture.md` §6.
- Interface languages: Turkish and English (NFR-09, EN-03).

### 2.4 Design and Implementation Constraints
- The REST contract in `docs/openapi.yaml` is the source of truth (API-first, ADR-04). CI validates it on every PR.
- All errors are RFC 7807 Problem responses with a machine-readable `code` (NFR-06).
- Copy-state changes that compete for the same copy (checkout, reservation allocation) run in one transaction with row locking (ADR-02, NFR-04).
- Money is stored as integer kuruş to avoid rounding errors.
- Personal data (loans, fines, history) is visible only to the member and library staff (NFR-08, KVKK).

### 2.5 Assumptions and Dependencies
- Every member has a university ID that is also printed as a barcode on the student / staff card.
- Every copy carries a barcode label.
- The university identity provider returns a stable user id and the user type (student / academic staff / staff).
- An SMTP server is available for e-mail notifications (MailHog in development).

---

## 3. Functional Requirements

Each requirement is written as *the system shall …*. Priorities follow the stories that implement it. Business rules referenced as `BR-` are collected in Section 4.

### E1 — Accounts & Access

#### FR-01 Authentication and roles
**Stories:** US-01 (#22, Must), US-02 (#23, Must) · **NFR:** NFR-03
1. The system shall let users log in with their **university account**; it shall not keep separate passwords.
2. The system shall give every user **exactly one role**: Student, Academic staff, Librarian or Admin.
3. An admin shall be able to **assign and change** a user's role. The change takes effect at the user's next request.
4. Every API endpoint and page shall check the role on the server. A request without valid authentication gets `401 AUTHENTICATION_REQUIRED`; a request from a role that may not use the operation gets `403 FORBIDDEN_ROLE`.

### E2 — Catalog

#### FR-02 Catalog search
**Story:** US-05 (#26, Must) · **NFR:** NFR-01, NFR-09
1. The system shall search books by **title, author, ISBN or subject (category)**, with partial matches.
2. Search shall be **case-insensitive with Turkish rules** (`ı/I`, `i/İ`, `ş`, `ğ`, `ü`, `ö`, `ç`).
3. Results shall show title, author, availability badge and available-copy count; filters for category and "available only" shall be offered.
4. An empty result shall show a "no books found" message.
5. On a catalog of 10,000 books, p95 response time shall be ≤ 2 s (NFR-01).

#### FR-03 Availability and shelf location
**Story:** US-06 (#27, Must — **done**, PR #52) · **NFR:** NFR-06 · Detail: `docs/sprint2/US-06-book-availability-shelf-location.md`
1. The book page shall show total and available copy counts **computed from the current copy records** (never stored separately).
2. It shall show one badge: `AVAILABLE` (a copy is on the shelf), `ON_LOAN` (no copy on the shelf but copies on loan or on hold), `UNAVAILABLE` (no copy in circulation).
3. It shall show the shelf to go to and the list of copies with barcode, shelf and status.

#### FR-04 Catalog maintenance
**Stories:** US-03 (#24, Must), US-04 (#25, Must) · **NFR:** NFR-03, NFR-05, NFR-06, NFR-13 · Detail: `docs/sprint3/US-03-04-catalog-management.md`
1. A librarian shall be able to **add a book with one or more copies**; the book shall appear in the catalog immediately.
2. A librarian shall be able to **add copies** to an existing book, **edit** book and copy details, and **remove** a book or a copy.
3. The system shall reject invalid or duplicate data (BR-04-2 … BR-04-5) and protect copies in circulation (BR-04-7 … BR-04-9).
4. Every change shall be recorded in the audit log (NFR-05).

### E3 — Circulation

#### FR-05 Checkout by barcode
**Story:** US-07 (#28, Must) · **NFR:** NFR-03, NFR-04, NFR-05
1. A librarian shall check out a copy by scanning (or typing) the **copy barcode** and the **member id**.
2. For an available copy and an eligible member (FR-06), the system shall create a loan with a due date from the loan rules (BR-01) and set the copy to `ON_LOAN` in the same transaction.
3. A copy that is not available shall be rejected with `409 COPY_UNAVAILABLE`; no loan is created.
4. If the copy was held for this member's reservation, the reservation shall be marked fulfilled.

#### FR-06 Borrowing eligibility
**Story:** US-08 (#29, Must) · **NFR:** NFR-04, NFR-05 · Detail: `docs/sprint2/US-08-block-ineligible-loans.md`
1. The system shall block a loan when the member has reached the **loan limit** (BR-02), has **unpaid fines above the threshold** (BR-03) or has **an overdue loan** (BR-04).
2. The response shall give **every** reason (`LOAN_LIMIT_REACHED`, `UNPAID_FINES`, `OVERDUE_LOANS`) and the screen shall show it in plain words.
3. The check shall run on the server inside the checkout transaction so parallel checkouts cannot bypass it.
4. The same rules shall apply to reservations (FR-09) and renewals (FR-08).

#### FR-07 Check-in
**Story:** US-09 (#30, Must) · **NFR:** NFR-05
1. Checking in a copy shall close the open loan and record the return time.
2. If the return is late, a fine shall be created (FR-12).
3. If members are waiting for the book, the copy shall become `RESERVED` for the first member in the queue (FR-10); otherwise it becomes `AVAILABLE`.

#### FR-08 Online renewal
**Story:** US-10 (#31, Should) · **NFR:** NFR-03
1. A member shall be able to renew an active loan online if **nobody has reserved the book**, the **renewal limit** (BR-05) is not reached, the loan is **not overdue** and the member is eligible (FR-06).
2. A renewal shall extend the due date by one loan period counted from the renewal day.

### E4 — Reservations

#### FR-09 Reservation queue
**Stories:** US-11 (#32, Must), US-13 (#34, Should) · **NFR:** NFR-03, NFR-04, NFR-07 · Detail: `docs/sprint2/US-11-reserve-a-book.md`, `docs/sprint2/US-13-cancel-reservation.md`
1. A member shall be able to reserve a book **only when no copy is available** and at least one copy is in circulation.
2. A member shall not reserve the same book twice, a book they currently have on loan, or more than the reservation limit (BR-06).
3. The queue is first come, first served. The member shall see their **position in the queue**.
4. A member shall be able to **cancel** their own active reservation; everyone behind them moves up. If a copy was already held for them, it passes to the next member or returns to the shelf.

#### FR-10 Ready-for-pickup notification
**Story:** US-12 (#33, Should)
1. When a returned copy is held for a member, the system shall notify that member by e-mail (and on the dashboard).
2. The copy shall be held for the pickup window (BR-07). When it ends, the reservation expires and the copy passes to the next member.

### E5 — Fines & Notifications

#### FR-11 Due-date reminders
**Story:** US-14 (#35, Should)
1. The system shall send an e-mail reminder **2 days before** the due date.
2. It shall send an overdue notice on the first day a loan is overdue.

#### FR-12 Fines
**Stories:** US-15 (#36, Must), US-16 (#37, Must) · **NFR:** NFR-05, NFR-08 · Detail: `docs/sprint2/US-15-calculate-fines.md`
1. At check-in the system shall calculate **fine = chargeable overdue days × daily rate** of the member type (BR-08); closed days are not charged.
2. A librarian shall be able to mark a fine **PAID** or **WAIVED**; waiving requires a reason. The change is audited.
3. When unpaid fines drop to or below the threshold, the member can borrow again immediately (BR-03).

### E6 — Member Dashboard

#### FR-13 Member dashboard and history
**Stories:** US-17 (#38, Must), US-18 (#39, Could) · **NFR:** NFR-08, NFR-11
1. A member shall see, on one page, their **current loans with due dates** (overdue ones highlighted), **active reservations with queue position** and **total unpaid fines**.
2. A member shall see their **borrowing history** (past loans with return dates).
3. A member's loans, history and fines shall be visible **only to that member and to library staff**.

### E7 — Admin & Reports

#### FR-14 Loan rules per member type
**Story:** US-19 (#40, Should) · **NFR:** NFR-03
1. An admin shall configure, per member type: **loan period, loan limit, renewal limit and daily fine rate**, plus the **closed-day list** and the **fine threshold**.
2. New values apply to new loans and to fines calculated after the change; existing due dates do not change.

#### FR-15 Operational reports
**Stories:** US-20 (#41, Must), US-21 (#42, Could) · **NFR:** NFR-02, NFR-03
1. A librarian shall see a list of **all overdue loans** with member, book, due date and days overdue, sortable by days overdue.
2. An admin shall see reports of the **most borrowed books** and **most active members** for a chosen date range.

#### FR-16 Purchase suggestions *(Won't — this release)*
**Story:** US-22 (#43, Won't)
1. Academic staff can suggest a book for purchase; a librarian approves or rejects it. Kept in the backlog for a future release.

---

## 4. Business Rules

Values marked **Agreed** were decided in Sprint 2; values marked **Decided** were confirmed by the Product Owner for the final release (§9). Until FR-14 (US-19) ships, they are fixed defaults in `backend/src/runtime/loanPolicy.js` (the loan period can be overridden with `UNILIB_LOAN_PERIOD_DAYS`).

| ID | Rule | Value | Status | Used by |
|---|---|---|---|---|
| BR-01 | Loan period | **14 days** for students and academic staff | **Decided** (D-1) | FR-05, FR-08 |
| BR-02 | Loan limit (active loans) | Student **5**, Academic staff **10** | **Decided** (D-2) | FR-06 |
| BR-03 | Fine threshold that blocks borrowing | Unpaid total **> 50.00 TRY** blocks; exactly 50.00 is allowed | **Agreed** (IMP-02) | FR-06, FR-12 |
| BR-04 | Overdue block | **≥ 1** overdue, unreturned loan blocks borrowing | **Agreed** (IMP-02) | FR-06 |
| BR-05 | Renewal limit | **2** renewals per loan | **Decided** (D-7), applies when US-10 ships | FR-08 |
| BR-06 | Reservation limit | **3** active reservations per member | **Decided** (D-4) | FR-09 |
| BR-07 | Pickup window for a held copy | **3 days** | **Decided** (D-4) | FR-10 |
| BR-08 | Daily fine rate | Student **5.00 TRY**, Academic staff **3.00 TRY**; rate at check-in time applies | **Decided** (D-3) | FR-12 |
| BR-09 | Overdue days | Calendar days after the due date up to and including the return date; closed days excluded; a due date on a closed day does not move | Agreed (US-15 spec), **Decided** (D-8) | FR-12 |
| BR-10 | Copy statuses | `AVAILABLE`, `ON_LOAN`, `RESERVED` (held for pickup), `MAINTENANCE`, `LOST` | Agreed (US-06) | FR-03 … FR-10 |
| BR-11 | Manual copy status | Librarians may set only `AVAILABLE`, `MAINTENANCE`, `LOST`; `ON_LOAN` / `RESERVED` change only through circulation | Agreed (US-04) | FR-04 |
| BR-12 | Removal protection | A copy on loan / on hold, or a book with such copies or with waiting reservations, cannot be removed | Agreed (US-04) | FR-04 |
| BR-13 | Identifiers | ISBN-10/13 with valid check digit, unique; copy barcode unique | Agreed (US-03) | FR-04 |

Detailed per-story rules (BR-04-x, BR-08-x, BR-11-x, BR-13-x, BR-15-x) are in the story documents and must stay consistent with this table.

---

## 5. Non-Functional Requirements (summary)

Full definitions, measurement methods and quality gates: `docs/sprint2/nfr-quality-measures.md`.

| ID | Requirement | Target | Constrains |
|---|---|---|---|
| NFR-01 | Catalog search time | p95 ≤ 2 s on 10,000 books | FR-02 |
| NFR-02 | API time under load | p95 ≤ 500 ms at 50 concurrent users | FR-03, FR-05, FR-07, FR-09 |
| NFR-03 | Role-based access control | 100 % of role × endpoint matrix enforced | FR-01 and all |
| NFR-04 | No double allocation of the last copy | exactly 1 success in 50 parallel requests | FR-05, FR-06, FR-09 |
| NFR-05 | Auditable state transitions | 100 % of transitions logged | FR-04, FR-05, FR-07, FR-09, FR-12 |
| NFR-06 | Consistent, safe errors | 100 % RFC 7807, no stack traces | all API |
| NFR-07 | Search-to-reservation | ≤ 90 s for 80 % of test users | FR-02, FR-03, FR-09 |
| NFR-08 | Privacy of history and fines | 0 cross-member leaks | FR-12, FR-13 |
| NFR-09 | Turkish language support | 100 % of i18n test set | FR-02, EN-03 |
| NFR-10 | Test coverage, CI health | ≥ 70 % lines, 0 failing tests on `develop` | all |
| NFR-11 | Accessibility | WCAG 2.1 AA, Lighthouse ≥ 90 | FR-02, FR-03, FR-13 |
| NFR-12 | Setup and compatibility | 1-command start; Chrome/Firefox/Edge; ≥ 360 px | all UI |
| NFR-13 | Input validation, dependency hygiene | 0 high/critical `npm audit` findings | all API |

---

## 6. External Interface Requirements

### 6.1 User Interfaces
Screens are prototyped in Figma (`docs/ui-ux/`, issue #59): login, catalog search and results, book detail with availability and "Reserve" action, member dashboard, librarian circulation desk (checkout / check-in), catalog management, overdue list, admin rules and reports. All screens shall support Turkish and English and keyboard-only use (NFR-09, NFR-11). Barcode scanners work as keyboard input in the barcode fields.

### 6.2 Software Interfaces (REST API)
- Base path `/api/v1`, JSON over HTTPS, contract in `docs/openapi.yaml`.
- Authentication: `Authorization: Bearer <JWT>` (`bearerAuth` security scheme).
- Errors: `application/problem+json` with `title`, `status`, `code`, `detail`.

| FR | Main operations |
|---|---|
| FR-02 | `GET /books?query=&category=&availableOnly=` |
| FR-03 | `GET /books/{bookId}` |
| FR-04 | `POST /books`, `PATCH /books/{bookId}`, `DELETE /books/{bookId}`, `POST /books/{bookId}/copies`, `PATCH /copies/{barcode}`, `DELETE /copies/{barcode}` |
| FR-05 | `POST /loans/checkout` |
| FR-07 | `PUT /loans/{loanId}/return` |
| FR-08 | *not in this release:* `POST /loans/{loanId}/renew` |
| FR-09 | `POST /reservations` · `PUT /reservations/{reservationId}/cancel` stays a contract placeholder (US-13, D-10) |
| FR-12 | `GET /fines`, `POST /fines/{fineId}/settle` |
| FR-13 | `GET /me/dashboard`, `GET /me/loans/history`, `GET /members/{memberId}/loans/history` (librarian) |
| FR-15 | `GET /reports/overdue-loans` · *not in this release:* `/admin/loan-rules` (FR-14), `/reports/popular-books` (US-21) |

### 6.3 Hardware Interfaces
None beyond a USB barcode scanner in keyboard mode.

### 6.4 Communication Interfaces
- E-mail over SMTP for FR-10 and FR-11 (MailHog in development).
- Identity provider (stub in the course environment) issuing JWTs with `sub`, `roles` and member type.

---

## 7. Data Requirements

The logical data model is the ERD in `docs/architecture.md` §4. Summary:

| Entity | Key data | Rules |
|---|---|---|
| User | id, university id, name, e-mail, role, member type | One role per user (FR-01) |
| Book | id, ISBN (unique), title, author, category, publisher, publication year | Counts are derived from copies (FR-03) |
| BookCopy | barcode (unique), book, shelf location, status | Status values BR-10 |
| Loan | member, copy, checkout time, due date, return time, renewal count, status | One open loan per copy |
| Reservation | member, book, queue time, status (`PENDING`, `CONFIRMED`, `CANCELLED`, `FULFILLED`, `EXPIRED`), held copy, expiry | Limits BR-06, BR-07 |
| Fine | loan, member, chargeable days, daily rate, amount (kuruş), status (`UNPAID`, `PAID`, `WAIVED`), reason | BR-08, BR-09 |
| LoanRule | member type, loan period, loan limit, renewal limit, daily rate | FR-14 |
| AuditLog | actor, action, entity, entity id, time, previous / new state | NFR-05 |

**Retention:** loans, fines and audit records are kept for at least the academic year plus one year. Removing a book or copy from the catalog is a **soft delete** in the database so history stays intact.

---

## 8. Traceability Matrix

| FR | Stories (issue) | Priority | NFR | Story document | Final status (v1.0, 2026-12-25) |
|---|---|---|---|---|---|
| FR-01 | US-01 (#22), US-02 (#23) | Must | NFR-03 | `README.md` (demo) | **Partial** — server-side roles and demo sign-in with synthetic accounts (PR #64); university SSO not in release |
| FR-02 | US-05 (#26) | Must | NFR-01, NFR-09 | — | **Done** (PR #75; Turkish case folding PR #82) |
| FR-03 | US-06 (#27) | Must | NFR-06 | `sprint2/US-06-…` | **Done** (PR #52) |
| FR-04 | US-03 (#24), US-04 (#25) | Must | NFR-03, 05, 06, 13 | `sprint3/US-03-04-…` | **Done** (PR #66) |
| FR-05 | US-07 (#28) | Must | NFR-03, 04, 05 | `sprint3/runtime-acceptance.md` | **Done** (PR #64) |
| FR-06 | US-08 (#29) | Must | NFR-04, 05 | `sprint2/US-08-…` | **Done** (PR #70) |
| FR-07 | US-09 (#30) | Must | NFR-05 | `sprint3/runtime-acceptance.md` | **Done** (PR #64) |
| FR-08 | US-10 (#31) | Should | NFR-03 | — | Not in release |
| FR-09 | US-11 (#32), US-13 (#34) | Must / Should | NFR-03, 04, 07 | `sprint2/US-11-…`, `US-13-…` | US-11 **Done** (PR #71); US-13 not in release (D-10) |
| FR-10 | US-12 (#33) | Should | — | — | Not in release (held copy is shown on the dashboard; no e-mail) |
| FR-11 | US-14 (#35) | Should | — | — | Not in release |
| FR-12 | US-15 (#36), US-16 (#37) | Must | NFR-05, 08 | `sprint2/US-15-…` | **Done** (PR #69, PR #73) |
| FR-13 | US-17 (#38), US-18 (#39) | Must / Could | NFR-08, 11 | `sprint4/US-18-…` | US-17 **Done** (PR #64); US-18 **Done** (branch `feature/us-18-borrowing-history`) |
| FR-14 | US-19 (#40) | Should | NFR-03 | — | Not in release (fixed defaults, D-9) |
| FR-15 | US-20 (#41), US-21 (#42) | Must / Could | NFR-02, 03 | — | US-20 **Done** (PR #73); US-21 not in release |
| FR-16 | US-22 (#43) | Won't | — | — | Out of release (D-11) |

All **Must** requirements except university SSO (FR-01) are delivered. Should items FR-08, FR-10, FR-11 and FR-14 move to the next release.

Test cases for each row are listed in `docs/sprint2/acceptance-test-plan.md` §7.

---

## 9. Product Owner Decisions

These questions came from the Sprint 2 story documents, the QA consistency audit, PR #64 and the Sprint 3 README. The Product Owner decided them for the final release on 25 December 2026. Each decision matches what the code does today; changing one later is a backlog item, not a silent code change.

| ID | Question | Decision | Status | Raised in |
|---|---|---|---|---|
| D-1 | Loan period: 14 or 15 days? | **14 calendar days** for both member types, due at 23:59:59 Istanbul time. The 15-day proposal is withdrawn. | Decided | PR #64 |
| D-2 | Default loan limits | **Student 5, Academic staff 10** open loans | Decided | US-08 BR-08-1 |
| D-3 | Default fine rates | **Student 5.00 TRY/day, Academic staff 3.00 TRY/day** | Decided | US-15 BR-15-5 |
| D-4 | Reservation limit and pickup window | **3** active reservations per member; held copy kept **3 days** | Decided | US-11 |
| D-5 | Accent-insensitive search (`Calikusu` finds `Çalıkuşu`) | Turkish **case**-insensitive search is required and delivered (PR #82). Accent-insensitive matching moves to the next release. | Decided — deferred | Acceptance plan AT-05-02 |
| D-6 | Check-in endpoint name | Keep **`PUT /loans/{loanId}/return`** (contract and code) | Decided | QA audit item 3 |
| D-7 | Renewal limit | **2** renewals per loan, applied when US-10 ships | Decided — deferred with US-10 | this SRS |
| D-8 | Should a due date that falls on a closed day move? | **No.** The due date stays; closed days are excluded only from fine days (BR-09). | Decided | Sprint 3 README |
| D-9 | Loan-rule administration (US-19) | Not in this release. Rules are fixed defaults in `loanPolicy.js`; the loan period can be set with `UNILIB_LOAN_PERIOD_DAYS`. | Decided — deferred | Sprint 3 README |
| D-10 | Reservation cancellation (US-13) | Not in this release. The endpoint stays in the contract as a documented placeholder so the API shape is agreed. | Decided — deferred | Sprint 3 README |
| D-11 | Purchase suggestions (US-22) | Confirmed **Won't** for this release. | Decided | Product Backlog v1 |

---

## 10. Change History

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-11-04 | Rana Tokmak | Product Backlog v1: 7 epics, 22 stories, 3 enablers, FR-01 … FR-16 |
| 1.0 | 2026-12-04 | Rana Tokmak | Detailed SRS: requirements written out, business-rule table, interfaces, data, traceability, open decisions; backlog refined (see `product-backlog.md`) |
| 1.1 | 2026-12-25 | Rana Tokmak | Final release: PO decisions D-1 … D-11, final traceability status, interfaces updated to the delivered API (incl. US-18 history) |
