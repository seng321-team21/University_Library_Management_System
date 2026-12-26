# UniLib — UI/UX prototypes and user flows

**Owner:** Ozan Kenan Güngör — Implementation & Integration Engineer
**Issue:** [#59](https://github.com/seng321-team21/University_Library_Management_System/issues/59)
**Scope:** UI/UX design package for Issue #59, informed by the circulation and dashboard requirements.

## Interactive Figma design

[Final Immersive prototype — selected design](https://www.figma.com/design/H5C5FaLxKkoxEPIIUdqzv9?node-id=28-851)

Open the page named **FINAL — UniLib Immersive** and use Present mode. Four prototype entry points are provided: walkthrough, university entry, member experience, and circulation desk. The other design concepts are exploratory alternatives, not the submission baseline.

The prototype contains 17 application states, one walkthrough board, and three user-flow boards at 1440 × 900. Reusable components, editable layers, six-face book models and 220 ms dissolve navigation demonstrate the intended interaction design. The cinematic hero is illustrative AI-generated artwork; it is not a screenshot of the application.

![Selected design overview](exports/overview.png)

## Screens and traceability

| Screen / state | Story | Export |
|---|---|---|
| University entry | US-01 | [Login](exports/login.png) |
| Catalog search | US-05 | [Catalog](exports/catalog.png), [filtered](exports/catalog-filtered.png), [empty](exports/catalog-empty.png) |
| Copy availability | US-06 | [Available](exports/book-available.png), [unavailable](exports/book-unavailable.png) |
| Reservation | US-11 | [Confirmation](exports/reservation-success.png), [duplicate request](exports/reservation-error.png) |
| Member dashboard | US-17, US-15 | [Dashboard](exports/dashboard.png) |
| Checkout | US-07, US-08 | [Form](exports/checkout.png), [success](exports/checkout-success.png), [blocked](exports/checkout-blocked.png) |
| Check-in | US-09, US-15 | [Form](exports/checkin.png), [success](exports/return-success.png), [overdue](exports/return-overdue.png), [reserved](exports/return-reserved.png), [error](exports/return-error.png) |

## User flows

See [User-flow diagrams and walkthrough](user-flows.md) for the reservation, checkout and check-in journeys and their failure paths.

## Scope and validation

- The prototype uses prepared scenarios and illustrative identities, dates, balances and policy results. The displayed Clean Code and Design Patterns copy records match the catalog seed data.
- Controls are clickable Figma navigation targets, not live search, authentication, database writes or API calls. The demo session buttons do not grant application roles.
- Checkout and check-in use the barcode/borrower ID and loan ID contracts delivered in [PR #64](https://github.com/seng321-team21/University_Library_Management_System/pull/64), now merged into develop. The prototype remains illustrative and is not connected to the runtime.
- The blocked checkout screen now shows the illustrative overdue count, open-loan limit, and unpaid-fine threshold, and explicitly states that no loan or copy status changed. The individual blocked screen export matches the updated Figma frame.
- The design distinguishes actual assessed unpaid fines from accrued estimates and shows status labels alongside color. Reservation is offered in the illustrated unavailable-copy scenario. The integrated runtime also requires a copy in circulation (ON_LOAN or RESERVED); a title whose copies are all LOST or MAINTENANCE cannot be reserved.
- Structural verification found 97 valid in-page prototype transitions and all application frames reachable from the starting points. Selected screens were visually reviewed; formal usability testing with students, WCAG conformance, a human Figma walkthrough and formal design acceptance remain unverified. PR #65 received two distinct teammate approvals and was merged.
- Figma access must be confirmed by the reviewer; exported PNGs are available directly in the repository even if the interactive link requires access.

This package documents the design prototype, not a working MVP.
