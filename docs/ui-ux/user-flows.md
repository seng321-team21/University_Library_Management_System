# UniLib — user-flow diagrams

The diagrams describe intended behavior; the Figma prototype navigates between prepared sample states. The integrated backend is now implemented and tested separately; the diagrams remain an illustrative design baseline.

## 1. Search and reservation (US-05, US-06, US-11, US-17)

![Search and reservation flow](exports/flow-search-reservation.png)

```mermaid
flowchart TD
    A[University member session] --> B[Search catalog]
    B --> C{Matching titles?}
    C -->|No| D[Empty result - revise search]
    D --> B
    C -->|Yes| E[Open book details]
    E --> F{Available copy?}
    F -->|Yes| G[View shelf location and borrow in person]
    F -->|No| H[Request reservation]
    H --> I{Eligible and no duplicate?}
    I -->|No| J[Explain rejection - no reservation created]
    I -->|Yes| K[Show PENDING reservation and queue position]
    K --> L[View member dashboard]
    J --> E
```

Prototype walkthrough: Login → Member demo → Catalog → Design Patterns → Place reservation → View my library. The available-copy and duplicate-reservation examples demonstrate alternatives. Runtime constraint not shown in the historical flow artwork: a reservation additionally requires a copy in circulation (ON_LOAN or RESERVED); a title with only LOST or MAINTENANCE copies is rejected.

## 2. Checkout (US-07, US-08)

![Checkout flow](exports/flow-checkout.png)

```mermaid
flowchart TD
    A[Librarian session] --> B[Enter barcode and borrower ID]
    B --> C{Valid copy, eligible member and permitted reservation?}
    C -->|No| D[Show blocking reason - no loan created]
    D --> B
    C -->|Yes| E[Determine due date from policy]
    E --> F[Create loan and set copy ON_LOAN]
    F --> G[Show loan ID and due date]
```

Prototype walkthrough: Login → Librarian demo → Check out. Use Blocked member example to view the rejection state. Actual writes, reservation fulfillment and audit recording belong to the transactional service.

## 3. Check-in (US-09, US-15)

![Check-in flow](exports/flow-checkin.png)

```mermaid
flowchart TD
    A[Librarian session] --> B[Enter loan ID]
    B --> C{Open loan exists?}
    C -->|No| D[Show error - no duplicate return or fine]
    D --> B
    C -->|Yes| E[Assess fine if applicable]
    E --> F[Close loan]
    F --> G{Waiting reservation?}
    G -->|Yes| H[Allocate first waiting member - RESERVED]
    G -->|No| I[Set AVAILABLE]
    H --> J[Show confirmation and assessed fine if any]
    I --> J
```

Prototype walkthrough: Checkout → Go to check-in → Check in. Use the overdue, reservation queue and already-returned examples to inspect alternative outcomes. The displayed fine arithmetic is illustrative, not a policy decision.
