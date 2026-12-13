# US-03 / US-04 — Catalog Management (Add, Edit, Remove Books and Copies)

| Field | US-03 | US-04 |
|---|---|---|
| Title | Add a new book with copies | Edit or remove a book or copy |
| Epic | E2 Catalog | E2 Catalog |
| Priority | Must | Must |
| Story Points | 5 | 3 |
| Requirement | FR-04 | FR-04 |
| GitHub Issue | #24 | #25 |
| Owner | Rana Tokmak (Product Owner) | Rana Tokmak (Product Owner) |
| Dependencies | US-01 (login), EN-01 (skeleton) | US-03 |
| Related NFRs | NFR-03, NFR-05, NFR-06, NFR-13 | NFR-03, NFR-05, NFR-06, NFR-13 |

## User Stories

> **US-03** — As a **librarian**, I want to **add a new book with its copies** so that **it appears in the catalog**.
>
> **US-04** — As a **librarian**, I want to **edit or remove a book or copy** so that **the catalog stays accurate**.

## Business Rules

| ID | Rule |
|---|---|
| BR-04-1 | Only the **LIBRARIAN** role can add, edit or remove books and copies. Members and admins get `403 FORBIDDEN_ROLE` (NFR-03). |
| BR-04-2 | A new book needs **ISBN, title, author and category** and **at least one copy**. Publisher and publication year are optional. Field lengths follow the `BOOKS` / `BOOK_COPIES` tables in `docs/architecture.md`. |
| BR-04-3 | The **ISBN** must be a valid ISBN-10 or ISBN-13 (check digit verified) and **unique** in the catalog. Hyphens and spaces are ignored when comparing. |
| BR-04-4 | Every copy has a **unique barcode** and a **shelf location** (max 30 characters). If the librarian leaves the barcode empty, the system generates `CP-<book number>-NN`. New copies start as `AVAILABLE`. |
| BR-04-5 | A request is validated **as a whole before anything is saved**. A rejected request never leaves a half-created book or copy. |
| BR-04-6 | When editing a book, only the fields sent change. The book **id never changes**. Optional fields can be cleared; required fields cannot. |
| BR-04-7 | A librarian may set a copy's status by hand only to `AVAILABLE`, `MAINTENANCE` or `LOST`. `ON_LOAN` and `RESERVED` are owned by circulation (US-07, US-09, US-11) and cannot be set or overridden here. The shelf location of a copy on loan can still be changed. |
| BR-04-8 | A **copy** that is on loan or held for a reservation **cannot be removed** (`409 COPY_IN_CIRCULATION`). |
| BR-04-9 | A **book** is removed together with all its copies, but not while any copy is on loan / on hold (`409 BOOK_HAS_COPIES_IN_CIRCULATION`) or while members wait in its reservation queue (`409 BOOK_HAS_ACTIVE_RESERVATIONS`). |
| BR-04-10 | Every successful add, edit and removal is passed to the audit log with the librarian's id and a timestamp (NFR-05). |

## Acceptance Criteria

**US-03 — Add a book**

1. **Add with copies.** Given a librarian, when they submit a valid book with two copies, then the book is created (`201`), it gets a new id, both copies are `AVAILABLE`, and `GET /books/{id}` shows it with `availabilityStatus: AVAILABLE`.
2. **At least one copy.** Given a book with no copies, then the request is rejected with `400 INVALID_COPY_INPUT`.
3. **Field errors.** Given missing or invalid fields, then the request is rejected with `400 INVALID_BOOK_INPUT` and the message lists every invalid field.
4. **Duplicate ISBN.** Given an ISBN already in the catalog (with or without hyphens), then the request is rejected with `409 DUPLICATE_ISBN`.
5. **Duplicate barcode.** Given a barcode that already exists, then the request is rejected with `409 DUPLICATE_BARCODE` and nothing is saved.
6. **More copies later.** Given an existing book, when the librarian adds copies, then the copy counts and availability badge update immediately.

**US-04 — Edit or remove**

7. **Edit book.** Given a book, when the librarian changes its title, then only the title changes and the copies are untouched.
8. **Edit copy.** Given a copy in maintenance, when the librarian sets it to `AVAILABLE` or moves it to another shelf, then the change is saved and shown on the book page.
9. **Protected statuses.** Given a copy on loan, when the librarian tries to change its status, then the request is rejected with `409 COPY_IN_CIRCULATION`.
10. **Remove copy.** Given a copy that is not on loan or on hold, when the librarian removes it, then it is deleted (`204`) and the book's counts drop by one.
11. **Remove book.** Given a book with no copies in circulation and no reservations, when the librarian removes it, then the book and its copies are deleted (`204`) and `GET /books/{id}` returns `404`.
12. **Blocked removal.** Given a book with a copy on loan, then removal is rejected with `409 BOOK_HAS_COPIES_IN_CIRCULATION`.
13. **Access control.** Given no token, the response is `401 AUTHENTICATION_REQUIRED`; given a student, academic-staff or admin token, the response is `403 FORBIDDEN_ROLE`.

## API

| Operation | Endpoint | Success |
|---|---|---|
| Add book with copies (US-03) | `POST /api/v1/books` | `201` + `BookDetail`, `Location` header |
| Add copies to a book | `POST /api/v1/books/{bookId}/copies` | `201` + `BookDetail` |
| Edit book (US-04) | `PATCH /api/v1/books/{bookId}` | `200` + `BookDetail` |
| Remove book (US-04) | `DELETE /api/v1/books/{bookId}` | `204` |
| Edit copy (US-04) | `PATCH /api/v1/copies/{barcode}` | `200` + `CopyRecord` |
| Remove copy (US-04) | `DELETE /api/v1/copies/{barcode}` | `204` |

All are documented in `docs/openapi.yaml` (`NewBook`, `NewCopy`, `BookUpdate`, `CopyUpdate`, `CopyRecord`, `bearerAuth`). All errors are RFC 7807 Problems (NFR-06).

Example request:

```http
POST /api/v1/books
Authorization: Bearer <librarian JWT>
Content-Type: application/json

{
  "isbn": "978-0134685991",
  "title": "Effective Java",
  "author": "Joshua Bloch",
  "category": "Software Engineering",
  "publisher": "Addison-Wesley",
  "publicationYear": 2018,
  "copies": [
    { "shelfLocation": "Floor 2 - Shelf B6" },
    { "barcode": "EJ-0002", "shelfLocation": "Reserve Desk - R1" }
  ]
}
```

## Definition of Done

- [x] Endpoints implemented and documented in `docs/openapi.yaml`.
- [x] Business rules covered by unit tests (`test/catalogAdminService.test.js`) and API tests (`test/catalogAdminApi.test.js`): 51 tests in total, all passing; ~98 % line coverage (NFR-10).
- [x] Role check (librarian only) and RFC 7807 errors.
- [ ] Connected to the shared JWT authentication (US-01) — see *Integration* below.
- [ ] Peer review by at least one teammate.
- [ ] Merged into `develop`.

## Implementation Notes

| Part | File |
|---|---|
| Business rules and validation | `backend/src/catalog/catalogAdminService.js` |
| Repository write operations | `backend/src/catalog/bookRepository.js` |
| HTTP routes, role check, Problem mapping | `backend/src/http/catalogAdminHttp.js` |
| Wiring | `backend/src/app.js` (`catalogAdmin` option) |
| Tests | `backend/test/catalogAdminService.test.js`, `backend/test/catalogAdminApi.test.js` |

### Integration

- **Authentication.** Standalone callers can use `createApp({ repository, catalogAdmin: { authenticate } })`. The function returns a verified `{ id, role }` or `null`. The integrated server uses the same demo authentication as circulation. With demo mode disabled, catalog mutations return `401`. Catalog search and book details remain public. The university JWT integration in US-01 remains pending.
- **Reservations.** `catalogAdmin.reservations.countActiveForBook(bookId)` is optional for standalone callers. The integrated service counts `PENDING` and `CONFIRMED` reservations against the transaction draft, enforcing BR-04-9.
- **Audit.** `catalogAdmin.audit.record(entry)` receives `{ action, actorId, entity, id, at, details }` for every change. In the integrated runtime, the catalog draft and audit entries publish together after validation. Durable storage in `AUDIT_LOGS` remains pending.
- **Database.** The integrated in-memory catalog hides withdrawn records from public reads, keeps them internally for historical references, and reserves their identifiers for the life of the process. A PostgreSQL implementation should use a **soft delete** (e.g. a `withdrawn_at` column) to preserve those references durably.

## How to Test

```bash
cd backend
npm test
```

The API tests start the server with a test authenticator that reads `Authorization: Bearer <ROLE>:<id>` (for example `Bearer LIBRARIAN:LIB-7`). This authenticator exists only in the tests and is not used by `npm start`.
