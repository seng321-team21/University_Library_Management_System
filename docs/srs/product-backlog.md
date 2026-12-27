# Product Backlog — Refined (Sprint 2) and Final Release Status

| Field | Value |
|---|---|
| Project | UniLib – University Smart Library & Resource Management System |
| Owner | Rana Tokmak – Product Owner |
| Version | 3.0 (final status 2026-12-25; refined 2026-12-04; v1 2026-11-04) |
| Related | [SRS](SRS.md) · GitHub issues #12–#43 · GitHub Projects Kanban board |

The GitHub issues are the working copy of this backlog. This document is the reviewed snapshot: ordering, estimates, acceptance criteria in Given / When / Then form, and the status of every item. **The final release status is in [§9](#9-final-release-status-v10)**; the status column in §3 is the Sprint 2 snapshot.

---

## 1. Product Goal

> Students find, reserve and borrow library books without queuing at the desk, and librarians run circulation from one screen with the rules applied for them.

## 2. Epics

| Epic | Issue | Goal | Stories | SP |
|---|---|---|---|---|
| E1 Accounts & Access | #12 | Single login, one role per user | US-01, US-02 | 8 |
| E2 Catalog | #13 | Accurate catalog that members can search | US-03, US-04, US-05, US-06 | 16 |
| E3 Circulation | #14 | Fast, rule-checked checkout, check-in and renewal | US-07, US-08, US-09, US-10 | 19 |
| E4 Reservations | #15 | Fair queue for books that are out | US-11, US-12, US-13 | 10 |
| E5 Fines & Notifications | #16 | Automatic fines and reminders | US-14, US-15, US-16 | 11 |
| E6 Member Dashboard | #17 | One page for the member's account | US-17, US-18 | 7 |
| E7 Admin & Reports | #18 | Configurable rules and planning reports | US-19, US-20, US-21, US-22 | 16 |
| Enablers | — | Technical base | EN-01, EN-02, EN-03 | 13 |

**Total:** 22 stories = **87 SP** and 3 enablers = **13 SP** (100 SP overall).

| MoSCoW | Stories | SP |
|---|---|---|
| Must | US-01 … US-09, US-11, US-15, US-16, US-17, US-20 | 61 |
| Should | US-10, US-12, US-13, US-14, US-19 | 16 |
| Could | US-18, US-21 | 7 |
| Won't (this release) | US-22 | 3 |
| **Total** | 22 | **87** |

---

## 3. Ordered Backlog

Order = sprint, then priority, then dependencies. **Status** is as of 2026-12-04.

| # | ID | Issue | Story | Epic | MoSCoW | SP | FR | NFR | Depends on | Sprint | Owner | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | EN-01 | #19 | Project skeleton and database schema | — | Enabler | 5 | — | — | — | 1 | Berkay | Partly done (Node backend + ERD; DB not wired) |
| 2 | EN-02 | #20 | Docker Compose and CI pipeline | — | Enabler | 5 | — | NFR-10, 12 | EN-01 | 1 | Eray | Partly done (OpenAPI CI; no Compose / test job) |
| 3 | US-01 | #22 | Log in with university account | E1 | Must | 5 | FR-01 | NFR-03 | EN-01 | 1 → **3** | Berkay | To do |
| 4 | US-02 | #23 | Assign roles to users | E1 | Must | 3 | FR-01 | NFR-03 | US-01 | 1 → **3** | Berkay | To do |
| 5 | US-03 | #24 | Add a new book with copies | E2 | Must | 5 | FR-04 | NFR-03, 05, 06, 13 | US-01, EN-01 | 1 → **3** | Rana | In review |
| 6 | US-04 | #25 | Edit or remove a book or copy | E2 | Must | 3 | FR-04 | NFR-03, 05, 06, 13 | US-03 | 1 → **3** | Rana | In review |
| 7 | US-05 | #26 | Search by title, author, ISBN, subject | E2 | Must | 5 | FR-02 | NFR-01, 09 | US-03 | 2 → **3** | Berkay | To do |
| 8 | US-06 | #27 | Availability and shelf location | E2 | Must | 3 | FR-03 | NFR-06 | US-03 | 2 | Rana | **Done** (PR #52) |
| 9 | US-07 | #28 | Check out a copy by barcode | E3 | Must | 8 | FR-05 | NFR-03, 04, 05 | US-03, US-01 | 2 → **3** | Ozan | In review (PR #64) |
| 10 | US-09 | #30 | Check in a returned copy | E3 | Must | 5 | FR-07 | NFR-05 | US-07 | 2 → **3** | Ozan | In review (PR #64) |
| 11 | US-08 | #29 | Block ineligible loans | E3 | Must | 3 | FR-06 | NFR-04, 05 | US-07, US-15 | 3 | Eda | Specified |
| 12 | US-15 | #36 | Calculate fines automatically | E5 | Must | 5 | FR-12 | NFR-05, 08 | US-09 | 3 | Eda | Specified |
| 13 | US-16 | #37 | Mark a fine as paid or waived | E5 | Must | 3 | FR-12 | NFR-05 | US-15 | 3 | Ahmet | To do |
| 14 | US-11 | #32 | Reserve a book that is on loan | E4 | Must | 5 | FR-09 | NFR-03, 04, 07 | US-09 | 3 | Eda | Specified |
| 15 | US-17 | #38 | Member dashboard | E6 | Must | 5 | FR-13 | NFR-08, 11 | US-07, 11, 15 | 3 | Ozan | In review (PR #64) |
| 16 | US-20 | #41 | List of overdue loans | E7 | Must | 3 | FR-15 | NFR-03 | US-07 | 3 | Ahmet | To do |
| 17 | US-13 | #34 | Cancel a reservation | E4 | Should | 2 | FR-09 | NFR-03, 05 | US-11 | 4 | Eda | Specified |
| 18 | US-12 | #33 | Notify when reserved book is ready | E4 | Should | 3 | FR-10 | — | US-11 | 4 | Eray | To do |
| 19 | US-14 | #35 | E-mail reminder before due date | E5 | Should | 3 | FR-11 | — | US-07 | 4 | Eray | To do |
| 20 | US-10 | #31 | Renew a loan online | E3 | Should | 3 | FR-08 | NFR-03 | US-07 | 4 | Ahmet | To do |
| 21 | US-19 | #40 | Loan rules per member type | E7 | Should | 5 | FR-14 | NFR-03 | US-02 | 4 | Berkay | To do |
| 22 | EN-03 | #21 | TR/EN localization setup | — | Enabler | 3 | — | NFR-09 | EN-01 | 4 | Ozan | To do |
| 23 | US-18 | #39 | Borrowing history | E6 | Could | 2 | FR-13 | NFR-08 | US-17 | 4 | Rana | To do (waits for US-17) |
| 24 | US-21 | #42 | Reports on popular books and members | E7 | Could | 5 | FR-15 | NFR-02 | US-07 | 4 | Ahmet | To do |
| 25 | US-22 | #43 | Suggest a book for purchase | E7 | Won't | 3 | FR-16 | — | US-01 | Backlog | — | Out of release |

## 4. Sprint Plan and Capacity

| Sprint | Planned items | Planned SP | Notes |
|---|---|---|---|
| 1 | EN-01, EN-02, US-01, US-02, US-03, US-04 | 26 | Foundation. US-01 … US-04 carried over. |
| 2 | US-05, US-06, US-07, US-09 (+ documentation enablers) | 21 | Requirements & architecture sprint. US-06 delivered; US-07/US-09 implemented in Sprint 3 (PR #64). |
| 3 | US-08, US-11, US-15, US-16, US-17, US-20 | 24 | MVP sprint. |
| 4 | US-10, US-12, US-13, US-14, US-18, US-19, US-21, EN-03 | 26 | Should / Could features and polish. |
| Backlog | US-22 | 3 | Won't this release. |

### 4.1 PO proposal for Sprint 3 ordering (to agree at sprint planning)
Sprint 3 has more carry-over than capacity, so the PO proposes this order and accepts that Could items move out first:

1. **Finish what is in review:** US-03/US-04 (catalog management), US-07/US-09/US-17 (PR #64).
2. **Unblock everything else:** US-01 + US-02 (login and roles). Every protected endpoint waits for these.
3. **Core MVP rules:** US-15 → US-08 → US-16, then US-11.
4. **Member value:** US-05 search (needed for NFR-07), US-20 overdue list.

---

## 5. Acceptance Criteria (Given / When / Then)

Stories with their own document keep the full criteria there; the main ones are repeated here so the backlog can be reviewed on its own.

### E1 Accounts & Access
**US-01 Log in with university account (5 SP)**
- *Given* a valid university account, *when* the user logs in, *then* they get a session token and land on the home page for their role.
- *Given* wrong credentials, *when* they log in, *then* they see an error and no token is issued.
- *Given* any user, *then* they have exactly one role: Student, Academic staff, Librarian or Admin.

**US-02 Assign roles to users (3 SP)**
- *Given* an admin, *when* they change a user's role, *then* the new role applies from the user's next request.
- *Given* a user with role X, *when* they call an endpoint not allowed for X, *then* they get `403 FORBIDDEN_ROLE` (role × endpoint matrix, NFR-03).

### E2 Catalog
**US-03 Add a new book with copies (5 SP)** — detail: `docs/sprint3/US-03-04-catalog-management.md`
- *Given* a librarian, *when* they submit a valid book with one or more copies, *then* the book is created with all copies `AVAILABLE` and appears in the catalog.
- *Given* a book without copies, an invalid ISBN or missing required fields, *then* it is rejected with `400` and every invalid field is listed.
- *Given* an ISBN or barcode that already exists, *then* it is rejected with `409` and nothing is saved.

**US-04 Edit or remove a book or copy (3 SP)** — detail: same document
- *Given* a librarian, *when* they edit book or copy details, *then* only the sent fields change.
- *Given* a copy that is not on loan or on hold, *when* they remove it, *then* it is deleted and the counts update.
- *Given* a copy on loan / on hold, or a book with such a copy or with waiting reservations, *when* removal is attempted, *then* it is rejected with `409`.

**US-05 Search books (5 SP)**
- *Given* 10,000 books, *when* a member searches part of a title, *then* matches return in under 2 s (p95).
- *Given* "Çalıkuşu" in the catalog, *when* the member searches `çalıkuşu` or `ÇALIKUŞU`, *then* it is found.
- *Given* no match, *then* a "no books found" message is shown.

**US-06 Availability and shelf location (3 SP) — Done** — detail: `docs/sprint2/US-06-book-availability-shelf-location.md`

### E3 Circulation
**US-07 Check out a copy by barcode (8 SP)**
- *Given* an available copy and an eligible member, *when* the librarian scans both, *then* a loan is created with the due date from the loan rules and the copy becomes `ON_LOAN`.
- *Given* a copy already on loan, *when* it is scanned, *then* `409 COPY_UNAVAILABLE` is shown and no loan is created.
- *Given* two librarians scanning the last copy at the same moment, *then* exactly one checkout succeeds (NFR-04).

**US-08 Block ineligible loans (3 SP)** — detail: `docs/sprint2/US-08-block-ineligible-loans.md`

**US-09 Check in a returned copy (5 SP)**
- *Given* an open loan, *when* the copy is checked in, *then* the loan is closed with the return time.
- *Given* a late return, *then* a fine is created (US-15).
- *Given* a reservation queue for the book, *then* the copy becomes `RESERVED` for the first member instead of `AVAILABLE`.

**US-10 Renew a loan online (3 SP)**
- *Given* an active, not overdue loan with no reservations on the book and fewer than 2 renewals, *when* the member renews, *then* the due date moves one loan period from today.
- *Given* a reservation exists or the renewal limit is reached, *then* the renewal is refused with the reason.

### E4 Reservations
**US-11 Reserve a book that is on loan (5 SP)** — detail: `docs/sprint2/US-11-reserve-a-book.md`

**US-12 Notify when reserved book is ready (3 SP)**
- *Given* a copy is held for a member at check-in, *then* that member receives an e-mail with the pickup deadline (3 days).
- *Given* the pickup window ends, *then* the reservation becomes `EXPIRED` and the copy passes to the next member.

**US-13 Cancel a reservation (2 SP)** — detail: `docs/sprint2/US-13-cancel-reservation.md`

### E5 Fines & Notifications
**US-14 E-mail reminder before due date (3 SP)**
- *Given* a loan due in 2 days, *then* the member receives one reminder e-mail.
- *Given* a loan that became overdue today, *then* the member receives one overdue notice.

**US-15 Calculate fines automatically (5 SP)** — detail: `docs/sprint2/US-15-calculate-fines.md`

**US-16 Mark a fine as paid or waived (3 SP)**
- *Given* an unpaid fine, *when* the librarian marks it `PAID` or `WAIVED` (with a reason), *then* the status changes and the action is audited.
- *Given* the member's unpaid total drops to 50.00 TRY or below, *then* they can borrow again immediately.

### E6 Member Dashboard
**US-17 Member dashboard (5 SP)**
- *Given* a member, *when* they open the dashboard, *then* they see current loans with due dates, active reservations with queue position and total unpaid fines.
- *Given* an overdue loan, *then* it is highlighted.
- *Given* another member's id, *then* no data of that member is returned (NFR-08).

**US-18 Borrowing history (2 SP)**
- *Given* a member with returned loans, *when* they open "History", *then* they see past loans with checkout and return dates, newest first.
- *Given* a different member or a non-staff user, *then* the history is not visible (NFR-08); librarians can view it.

### E7 Admin & Reports
**US-19 Loan rules per member type (5 SP)**
- *Given* an admin, *when* they change loan period, loan limit, renewal limit or fine rate for a member type, *then* new loans and newly calculated fines use the new values.

**US-20 List of overdue loans (3 SP)**
- *Given* overdue loans, *when* a librarian opens the list, *then* they see member, book, due date and days overdue, sorted by days overdue.

**US-21 Reports on popular books and active members (5 SP)**
- *Given* a date range, *when* an admin opens the report, *then* they see the top 10 most borrowed books and the top 10 most active members.

**US-22 Suggest a book for purchase (3 SP) — Won't this release.**

### Enablers
**EN-01 Project skeleton and DB schema (5 SP)** — skeleton runs locally; schema in `docs/architecture.md` §4 is created by migrations.
**EN-02 Docker Compose and CI (5 SP)** — `docker compose up` starts the stack; CI runs lint **and tests** on every PR.
**EN-03 TR/EN localization (3 SP)** — UI text comes from language files; the user can switch language.

---

## 6. Definition of Ready (DoR)

A story can enter a sprint when:
- [ ] It is written as *As a … I want … so that …* and linked to an FR.
- [ ] It has testable acceptance criteria (Given / When / Then).
- [ ] It is estimated in story points by the team.
- [ ] Its dependencies are done or planned in the same sprint.
- [ ] Open business-rule questions are answered (SRS §9).
- [ ] An owner is assigned.

## 7. Definition of Done (DoD)

A story is done when:
- [ ] All acceptance criteria pass, with automated tests where possible.
- [ ] Endpoints are documented in `docs/openapi.yaml` and the OpenAPI CI check passes.
- [ ] Line coverage of the changed code is ≥ 70 % and no test fails on `develop` (NFR-10).
- [ ] Errors are RFC 7807 Problems; role checks are in place (NFR-03, NFR-06).
- [ ] The PR is reviewed and approved by at least one teammate and merged into `develop`.
- [ ] The issue is closed and the board card is in *Done*.

---

## 8. Refinement Log (v1 → v2)

| Change | Reason |
|---|---|
| US-01, US-02, US-03, US-04 carried over from Sprint 1 to Sprint 3 | Not finished in Sprint 1; US-03/US-04 now implemented and in review. |
| US-05 carried over from Sprint 2 to Sprint 3 | Not started; required for NFR-01 and NFR-07. |
| US-07, US-09 implemented in Sprint 3 (PR #64) | Sprint 2 was used for requirements and architecture. |
| US-08 moved from Sprint 2 to Sprint 3 | The fine check depends on US-15. |
| Fine threshold fixed at > 50.00 TRY; ≥ 1 overdue loan also blocks | PO decision IMP-02. |
| Acceptance criteria rewritten as Given / When / Then | Testability for the acceptance test plan. |
| Business rules collected in SRS §4; open questions in SRS §9 | One place to decide values that several stories use. |
| Owners assigned from the Sprint 2 RACI and the issue tracker | Needed for the Definition of Ready. |
| v3.0: final release status added (§9); open PO questions decided (SRS §9, D-1 … D-11) | Final submission, 25 December 2026. |

---

## 9. Final Release Status (v1.0)

Status on 25 December 2026, from merged pull requests on `develop`. A story is **Done** when its code and tests are merged and its acceptance criteria pass in CI.

| ID | Issue | Story | MoSCoW | SP | Status | Evidence |
|---|---|---|---|---|---|---|
| US-03 | #24 | Add a new book with copies | Must | 5 | ✅ Done | PR #66 |
| US-04 | #25 | Edit or remove a book or copy | Must | 3 | ✅ Done | PR #66 |
| US-05 | #26 | Search books | Must | 5 | ✅ Done | PR #75, PR #82 (Turkish case) |
| US-06 | #27 | Availability and shelf location | Must | 3 | ✅ Done | PR #52 |
| US-07 | #28 | Check out a copy by barcode | Must | 8 | ✅ Done | PR #64 |
| US-08 | #29 | Block ineligible loans | Must | 3 | ✅ Done | PR #70 |
| US-09 | #30 | Check in a returned copy | Must | 5 | ✅ Done | PR #64 |
| US-11 | #32 | Reserve a book that is on loan | Must | 5 | ✅ Done | PR #71 |
| US-15 | #36 | Calculate fines automatically | Must | 5 | ✅ Done | PR #69 |
| US-16 | #37 | Mark a fine as paid or waived | Must | 3 | ✅ Done | PR #73 |
| US-17 | #38 | Member dashboard | Must | 5 | ✅ Done | PR #64 |
| US-20 | #41 | List of overdue loans | Must | 3 | ✅ Done | PR #73 |
| US-18 | #39 | Borrowing history | Could | 2 | ✅ Done | branch `feature/us-18-borrowing-history`, [story doc](../sprint4/US-18-borrowing-history.md) |
| US-01 | #22 | Log in with university account | Must | 5 | ◐ Partial | Demo sign-in with synthetic accounts and server-side sessions (PR #64); university SSO not built |
| US-02 | #23 | Assign roles to users | Must | 3 | ◐ Partial | Four roles enforced on every endpoint; roles come from the demo accounts, no admin role editor |
| US-10 | #31 | Renew a loan online | Should | 3 | Next release | — |
| US-12 | #33 | Notify when reserved book is ready | Should | 3 | Next release | Held copy already shows as "Ready for pickup" on the dashboard |
| US-13 | #34 | Cancel a reservation | Should | 2 | Next release | Contract placeholder (SRS D-10) |
| US-14 | #35 | E-mail reminder before due date | Should | 3 | Next release | — |
| US-19 | #40 | Loan rules per member type | Should | 5 | Next release | Fixed defaults (SRS D-9) |
| US-21 | #42 | Reports on popular books and members | Could | 5 | Next release | — |
| US-22 | #43 | Suggest a book for purchase | Won't | 3 | Out of release | SRS D-11 |

| Enabler | Issue | Status | Evidence |
|---|---|---|---|
| EN-01 Project skeleton and DB schema | #19 | ◐ Partial | Node.js modular monolith and ERD (`docs/architecture.md`); runs on an in-memory store, PostgreSQL not wired |
| EN-02 Docker Compose and CI | #20 | ✅ Done | `docker compose up --build` (PR #84); CI test, coverage, OpenAPI, browser and SonarCloud workflows |
| EN-03 TR/EN localization | #21 | ✅ Done | PR #82 |

### Totals

| | Stories | Story points |
|---|---|---|
| Done | 13 of 22 | **55 of 87 SP (63 %)** |
| Must done | 12 of 14 (US-01, US-02 partial) | **53 of 61 Must SP (87 %)** |
| Should done | 0 of 5 | 0 of 16 |
| Could done | 1 of 2 | 2 of 7 |
| Won't | 1 | 3 (not planned) |

### Product Owner notes for the review

- The **MVP goal is met**: a member can search, see availability, reserve, borrow, return, pay fines and see their dashboard and history; librarians run circulation and the catalog from one screen with the rules applied automatically.
- The two partial Must stories are about identity, not library behavior: the demo sign-in stands in for university SSO so every role can be shown live. Real SSO and a database (EN-01) are the first items for the next release.
- Should items were deliberately left for the next release so the team could finish every Must rule with tests (SRS §9).
- Board hygiene: issues #28, #30 and #38 are delivered by PR #64 but were not closed automatically; they can be closed with a link to PR #64.
