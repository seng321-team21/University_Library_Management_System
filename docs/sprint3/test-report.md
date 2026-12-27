# Sprint 3 Test Report

| Field | Value |
|---|---|
| Project | UniLib – University Smart Library & Resource Management System |
| Sprint | Sprint 3 (MVP, CI pipeline, unit tests ≥ 50 % coverage) |
| Author | Türkan Eda Uluçay (QA & Test Automation Engineer) |
| Test plan | [`docs/sprint2/acceptance-test-plan.md`](../sprint2/acceptance-test-plan.md) |
| Quality targets | [`docs/sprint2/nfr-quality-measures.md`](../sprint2/nfr-quality-measures.md) (NFR-10: ≥ 70 % line coverage, ≥ 90 % for fine and eligibility rules; course minimum 50 %) |
| Measured on | 12 December 2026, Node.js 22, `node:test` built-in runner |

## 1. Summary

| Item | Result |
|---|---|
| CI pipeline | GitHub Actions workflow **Backend tests & coverage** ([PR #68](https://github.com/seng321-team21/University_Library_Management_System/pull/68)) runs every backend unit test on each push and pull request to `develop`/`main` and **fails the build if line, branch or function coverage of `backend/src` is below 50 %**. First run on PR #68: passed. |
| Unit tests (QA PRs #68–#71 on top of `develop`) | **86 tests, 86 passed, 0 failed** |
| Coverage of `backend/src` (same set) | **99.07 % lines, 95.92 % branches, 98.92 % functions** |
| Coverage of QA-owned rule modules | `fineCalculator.js`, `fineService.js`, `loanEligibility.js`, `reservationService.js`: **100 % lines** (NFR-10 target ≥ 90 %: met) |
| Teammates' code PRs (measured by QA during review) | PR #64: 57/57 passed, 99.02 % lines · PR #66: 51/51 passed, 96.97 % lines |
| Course requirement (≥ 50 % coverage) | **Met** |

## 2. How to Run

```bash
cd backend
npm test                 # all unit tests
npm run test:coverage    # tests + coverage table + 50 % gate, writes lcov.info
```

In CI, the job summary page of each run shows the test counts and the coverage table, and the `coverage-report` artifact contains `lcov.info` and the full output.

## 3. Results per Pull Request

| PR | Story / item | Author | New tests | Result | Coverage of new module(s) |
|---|---|---|---|---|---|
| [#68](https://github.com/seng321-team21/University_Library_Management_System/pull/68) | CI pipeline + `test:coverage` script | Eda | – | CI run passed | – |
| [#69](https://github.com/seng321-team21/University_Library_Management_System/pull/69) | US-15 Calculate fines (#36) | Eda | 24 | 44/44 passed | 100 % lines |
| [#70](https://github.com/seng321-team21/University_Library_Management_System/pull/70) | US-08 Block ineligible loans (#29) | Eda | 19 | 39/39 passed | 100 % lines |
| [#71](https://github.com/seng321-team21/University_Library_Management_System/pull/71) | US-11 Reserve a book (#32) | Eda | 23 | 43/43 passed | 100 % lines |
| [#64](https://github.com/seng321-team21/University_Library_Management_System/pull/64) | US-07, US-09, US-17 | Ozan | 37 | 57/57 passed | 99.02 % lines (reviewed and approved by QA) |
| [#66](https://github.com/seng321-team21/University_Library_Management_System/pull/66) | US-03, US-04 | Rana | 31 | 51/51 passed | 96.97 % lines (reviewed and approved by QA) |
| merged in Sprint 2 ([#52](https://github.com/seng321-team21/University_Library_Management_System/pull/52)) | US-06 | Rana | 20 | 20/20 passed | 100 % lines |

"Result" counts all tests on that branch (the 20 US-06 tests already on `develop` plus the new ones).

## 4. Coverage Detail (QA PRs #68–#71 combined)

| File | Lines | Branches | Functions |
|---|---|---|---|
| `src/app.js` | 88.41 % | 80.00 % | 100 % |
| `src/catalog/availabilityService.js` | 100 % | 100 % | 100 % |
| `src/catalog/bookRepository.js` | 100 % | 84.00 % | 100 % |
| `src/circulation/loanEligibility.js` | 100 % | 100 % | 100 % |
| `src/fines/fineCalculator.js` | 100 % | 95.83 % | 100 % |
| `src/fines/fineService.js` | 100 % | 100 % | 100 % |
| `src/http/problem.js` | 100 % | 100 % | 100 % |
| `src/reservations/reservationService.js` | 100 % | 98.81 % | 97.30 % |
| **All files** | **99.07 %** | **95.92 %** | **98.92 %** |

Test files are excluded from the coverage figures (`--test-coverage-exclude="test/**"`).

## 5. Acceptance Criteria → Automated Tests

Test names start with the test case IDs from the Sprint 2 story documents, so each result can be traced back to a requirement.

| Story | Test cases automated | Not automated in Sprint 3 (reason) |
|---|---|---|
| US-15 Calculate fines | TC-15-01 … TC-15-11 + time-zone midnight boundary, closed days outside the period, invalid input | TC-15-12 privacy (needs authentication, US-01/02), TC-15-13 audit of fine creation (needs durable audit store) |
| US-08 Block ineligible loans | TC-08-01 … TC-08-09 incl. boundary values 4/5, 9/10 loans and 49.99/50.00/50.01 TRY | TC-08-10 parallel checkouts (runs inside the checkout transaction of PR #64), TC-08-11 UI message |
| US-11 Reserve a book | TC-11-01 … TC-11-09, TC-11-11 … TC-11-13 | TC-11-10 token-based security (needs US-01/02), TC-11-14 usability timing (manual) |
| US-06 Availability | AT-06-01 … AT-06-05 (PR #52) | – |
| US-07, US-09, US-17 | Covered by PR #64 unit and HTTP tests | End-to-end through `server.js` (see F-03) |
| US-03, US-04 | Covered by PR #66 unit and HTTP tests | End-to-end through `server.js` (see F-03) |

Integration between the QA modules and PR #64 was also checked locally: `checkoutCopy` rejects a member with 5 loans and 60 TRY unpaid fines with `MEMBER_INELIGIBLE` and both reasons; a returned copy is held for the first member in the reservation queue (`RESERVED`) and the reservation becomes `FULFILLED` when that member borrows it.

## 6. Non-Functional Requirements Verified

| NFR | Check | Result |
|---|---|---|
| NFR-04 Data integrity | TC-11-09: 20 identical parallel reservation requests | Exactly 1 created, 19 × `DUPLICATE_RESERVATION` – **pass** |
| NFR-05 Auditability | TC-11-13: every reservation state change emits an audit event | **pass** (durable storage pending) |
| NFR-06 Error format | RFC 7807 problem codes in PR #52, #64, #66 HTTP tests | **pass** |
| NFR-09 Turkish support | US-06 tests with Turkish titles (UTF-8); fine rules use Europe/Istanbul time | **pass** |
| NFR-10 Coverage and CI | CI gate at 50 %; measured 99.07 % lines; rule modules 100 % | **pass** |
| NFR-01 Search response time | Not measured: US-05 search is not implemented yet | **open** |
| NFR-03 RBAC, NFR-08 Privacy | Role checks exist in PR #64/#66 handlers; full checks need US-01/02 authentication | **open** |

## 7. Defects and Findings

| ID | Severity | Finding | Found in | Status |
|---|---|---|---|---|
| D-01 | Medium | Shelf location shown for a book whose only copy is lost | QA review of PR #52 | Fixed (Sprint 2) |
| D-02 | Low | "All copies on loan" label shown for reserved copies | QA review of PR #52 | Fixed (Sprint 2) |
| F-03 | High | Checkout, check-in, dashboard (PR #64) and catalog management (PR #66) endpoints are not wired in `server.js`; on the running server they return 404 | QA review of PR #64 and #66 | Open – needs demo authentication and in-memory stores in `server.js` |
| F-04 | Medium | PR #64 and PR #66 both change `backend/src/app.js` and conflict with each other | QA merge check | Open – the second PR to merge must update from `develop` |
| F-05 | High | US-05 catalog search is not implemented, so the search part of the MVP flow is missing | QA status check | Open |
| F-06 | Medium | Differences between `docs/openapi.yaml` and `docs/architecture.md` (base path, status names, endpoints) | Sprint 2 consistency audit | Partly addressed in PR #64 |

## 8. Limitations

- Browser JavaScript under `backend/public/` and `server.js` are not unit-tested.
- Stores are in memory; database transactions, durable audit and authentication (US-01/02) are not part of Sprint 3.
- The figures in sections 1–4 were measured on the pull-request branches before merging. After the PRs are merged, the CI run on `develop` is the reference result; its link is added to the Sprint 3 release notes.

## 9. Local PR #64 runtime follow-up

The results above describe the original QA baseline. The [Sprint 3 runtime acceptance audit](runtime-acceptance.md) records the later integrated verification on the local feature branch. It covers the checkout, check-in, and dashboard wiring in F-03 and the working catalog search in F-05. Catalog administration in F-03 and the PR #66 overlap in F-04 remain separate. Local results include automated HTTP tests through `server.js` and browser checks with live responses.

## 10. Final integration verification — technical evidence addendum (2026-12-14)

Sections 1–9 preserve the QA branch measurements and findings at the time they were recorded. This addendum records later integration evidence; it does not replace QA or Product Owner sign-off.

Final develop: `73d74e90ea558c6751562b5b944b88b5fda7071f`. PRs #64, #65, #66 and #67 are merged. An independent Node.js 22.24.0 c8 rerun on this snapshot passed 201/201 tests (zero failures, skips or cancellations). Statements 97.70%, branches 94.84%, functions 97.57%, lines 97.70%; all 50% CI gates passed. Fine calculation, fine service, eligibility and reservation service each measured 100% line coverage. OpenAPI lint with struct enabled passed with one warning on planned reservation cancellation. The final design merge does not alter the backend, workflows or contract.

| Historical finding | Final technical status |
|---|---|
| F-03 | Resolved for the demo runtime: checkout, check-in, dashboard and catalog administration are wired and exercised through real-server HTTP tests. |
| F-04 | Resolved: the catalog and circulation changes are merged and share the transaction queue. |
| F-05 | Resolved: catalog search is reachable and tested, including live availability. Turkish search normalization and load targets remain unverified. |
| F-06 | Partly addressed: integrated route contracts validate; full production architecture and policy reconciliation remain open. |

The current c8 workflow publishes a text report in test-output.txt; the listed lcov.info artifact is absent. Earlier LCOV statements describe the prior tool configuration, not the current artifact. The final backend includes real-server integration tests; earlier statements about server.js not being unit-tested should not be read as absence of runtime testing. Production SSO, database durability and durable audit storage remain pending. See [runtime acceptance](runtime-acceptance.md).

[Final develop snapshot](https://github.com/seng321-team21/University_Library_Management_System/commit/73d74e90ea558c6751562b5b944b88b5fda7071f) · [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324406) · [Coverage CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324477) · [OpenAPI CI after PR #64](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174250593)
