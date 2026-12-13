# Sprint 3 runtime acceptance audit

The local PR #64 candidate builds on accepted checkpoint `e7e043f930bc1457d4e13139d5bceda423814649`. This report records local technical verification of the integrated checkout, check-in, and dashboard. Formal story acceptance and GitHub CI for the candidate are pending.

## Live browser and HTTP verification

Tests used Node.js 22.24.0 and headless Chromium 158.0.8127.107 against the actual `server.js` entry point in explicit loopback demo mode. The browser used its normal sign-in form and live API responses.

| Journey | Verified result |
|---|---|
| Sign-in, sign-out, and history | Invalid credentials rejected. Keyboard sign-in focused the role-appropriate link. Refresh retained the session. Keyboard sign-out restored focus to the account input. Back restored the cached page and rechecked authentication. Private dashboard content stayed hidden after sign-out. |
| Catalog and details | A Software Engineering search returned two books. Available-only reduced it to one. The no-results and unknown-book states displayed correctly. Available copies went from two to one on checkout and returned to two after check-in. |
| Checkout | A librarian created a loan with an Istanbul due date. An already lent copy was rejected with `409`. The ineligible member was rejected with `403` and the overdue reason was displayed. Keyboard submission returned focus to the barcode field. |
| Dashboard | The member saw a current loan and due date after checkout, empty sections after return, and a separately labelled preview on the overdue account. The overdue row showed a text status as well as color. |
| Reservations | The two members received positions one and two. A duplicate request showed a conflict. Returning the overdue copy moved it to the first member's hold. The second member could not pick it up. Successful pickup cleared the hold and displayed the new loan. |
| Check-in and fine | The on-time return assessed no fine and restored availability. The duplicate return was rejected. The overdue return assessed 6,000 kuruş for 12 chargeable days at 500 kuruş per day and showed the copy held for pickup. |
| Settlement and reporting | Fine listing, settlement, and overdue reporting were exercised through HTTP. The browser dashboard showed 6,000 kuruş assessed before settlement and zero after settlement and refresh. These staff actions have API coverage and currently lack dedicated browser pages. |

Sanitized desktop (1440 × 900), mobile (390 × 844), and narrow mobile (320 × 720) captures accompany the local review. The final run found no horizontal overflow or clipped controls on the captured screens, zero unhandled JavaScript errors or network failures, and ten expected HTTP rejections. Keyboard spot checks covered Tab, Enter, labels, and focus restoration. This provides functional and viewport evidence. Screen-reader, broader browser, and formal accessibility checks remain pending.

## Defects reproduced and fixed

| Severity | Finding and resolution |
|---|---|
| High | Browser Back restored an authenticated dashboard after sign-out. Dashboard data now clears when leaving the page, ongoing dashboard reads are cancelled, and restored pages recheck the session before showing data. |
| Medium | A credential directory could be placed within the repository, including through an aliased parent path. The demo resolves the parent path and rejects credential directories inside the repository before writing files. |
| Medium | At 320 px, a book detail page had a 375 px document width and clipped the lookup control. The lookup form and detail title stack on small screens. Table text keeps readable headings and status labels. |
| Medium | Catalog search offered no browser control for the supported available-only query. The catalog now exposes the filter with a labelled checkbox. |
| Low | Demo sign-in and circulation forms dropped keyboard focus after disabling their buttons. Sign-in now focuses the next action when available, circulation returns focus to the first input, and sign-out returns focus to the account input. |
| Low | Checkout confirmation omitted the copy state, and an overdue return showed only the total. The UI now shows the copy state and a chargeable-day rate breakdown. |
| Low | Default mode built synthetic demo member and loan records even though protected routes returned `401`. Synthetic runtime records now initialize only in demo mode. The public sample catalog and its initial copy statuses are shared seed data. |

## Design comparison

Fourteen PR #65 exports were reviewed, covering catalog and filtering, book availability, checkout, check-in, dashboard, and reservations. The implementation supports the design's primary actions and live feedback. It uses a compact light layout with text navigation, inline form messages, and tables. The prototype uses an immersive dark layout, a role-specific sidebar, book covers, summary cards, and separate outcome screens. Reservations stay inline on the live book page. Prototype artwork, motion, and dedicated scenario screens remain design work. The PR #65 exports and branch were unchanged.

## Runtime, contract, and release scope

The 158 accepted tests remain, and four tests were added for an expired hold owner's pickup before the timer fires, repository-path rejection for a credential directory, session replacement and the one-hour boundary, and real server restart. The suite covers serialized checkouts, member loan limits, duplicate returns and fines, read isolation, audit failure rollback, FIFO holds, Istanbul dates and currency limits, member privacy, forged credentials, origin and host checks, and default-mode fail-closed behavior. Restart restores the catalog seed and invalidates earlier credentials and sessions.

On Node.js 22.24.0 and npm 10.9.9, `npm test` and `npm run test:coverage` each passed 162 tests with zero failures or skips. Baseline and current test counts were compared by test name. Coverage was 98.34% lines, 95.75% branches, and 97.05% functions using the existing thresholds and scope. The repository OpenAPI validation and validation with `struct` enabled passed with the same warning for the planned cancellation operation. All operation IDs remain unique. The complete patch passed `git diff --check`.

The [Sprint 2 acceptance plan](../sprint2/acceptance-test-plan.md) and [Sprint 3 test report](test-report.md) retain their historical results. This audit adds live evidence for [US-07](https://github.com/seng321-team21/University_Library_Management_System/issues/28), [US-09](https://github.com/seng321-team21/University_Library_Management_System/issues/30), and [US-17](https://github.com/seng321-team21/University_Library_Management_System/issues/38). The 14-day loan duration is provisional. The team still needs to confirm the rule against the earlier 15-day proposal, the future member limits, and due-date treatment on closed days. The demo uses process-local state and audits. University SSO, durable storage, notification delivery, catalog administration in PR #66, and team release coordination are outside this audit.

## Final post-merge verification (2026-12-14)

The preceding sections are historical evidence of the 162-test local audit. PR #64 was subsequently integrated with the catalog administration service from PR #66 and merged at `b9737d6`. PR #65 was then merged at `73d74e9`. The final runtime retains the existing catalog service and routes its writes through the shared draft transaction queue, with audit rollback, removal guards and identifier uniqueness.

An independent rerun on the exact final develop snapshot `73d74e90ea558c6751562b5b944b88b5fda7071f` using Node.js 22.24.0 and the locked c8 tool from the integration audit passed **201/201 tests**, with zero failures, skips or cancellations. Coverage: **97.70% statements, 94.84% branches, 97.57% functions, 97.70% lines**. All four 50% gates passed. OpenAPI lint including the struct rule passed with the existing cancellation security warning. Git diff checks passed. The backend, workflow and OpenAPI trees are identical to the accepted PR #64 head. The final design merge contains only 24 documentation and design files; 21 PNGs are distinct, all 1440 × 900, with no missing local design links.

[Final develop snapshot](https://github.com/seng321-team21/University_Library_Management_System/commit/73d74e90ea558c6751562b5b944b88b5fda7071f) · [Backend CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324406) · [Coverage CI](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174324477) · [OpenAPI CI after PR #64](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/49174250593)

The browser walkthrough in the earlier sections was not repeated on this final snapshot; real-server integration tests were rerun. The text coverage artifact is available; LCOV is not emitted by the current reporter. The original human approvals of PR #64 predate the final integrated revision; PR #65 was approved on its merged head. Formal story acceptance, policy confirmation, interactive Figma walkthrough, production authentication, durable storage and the team release remain pending. Catalog administration, fine settlement and overdue reporting are API-only.
