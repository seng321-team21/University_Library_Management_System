# Sprint 4 — EN-03: Turkish/English localization

Issue: [#21](https://github.com/seng321-team21/University_Library_Management_System/issues/21)
Related quality requirement: NFR-09 (TR/EN interface and Turkish character support); related search story: US-05.
Baseline: integrated Sprint 3 develop snapshot `f1dcf035`.

## Implementation

The existing catalog, circulation desk, member dashboard and demo sign-in pages
use two language catalogs (`backend/public/locales/en.js` and `tr.js`). Each
catalog contains the same 124 keys. The language selector updates headings,
navigation, labels, accessible names, placeholders and dynamic results in place;
it does not reload the page or repeat a checkout, return, reservation or sign-in.
The default is English. The selected language is saved in local storage when
storage is available and reused across pages/reloads. Storage contains only the
language code; no credentials, member details or loan data are written there.

The UI translates known API problem codes into clear messages and retains all
recognized borrowing-eligibility reasons. Unknown errors receive a localized
generic message; backend HTTP status codes, problem details and API shapes
remain unchanged. Dates retain the Europe/Istanbul time zone and change display
locale. Money is formatted directly from integer kuruş, without floating-point
conversion. Titles, authors, shelf identifiers, IDs and other actual catalog
data are preserved rather than machine-translated.

Catalog search now checks Unicode NFC-normalized text with both default and
Turkish case rules, preserving the existing English/ISBN behavior. For example,
`ÇALIKUŞU` matches `Çalıkuşu` and `İSTANBUL` matches `İstanbul`. Broad
accent-insensitive transliteration (such as `Calikusu`) is not enabled:
the Product Owner's SRS decision D-5 remains open. The search adjustment should
be reviewed with the US-05 owner.

## Verification

```sh
cd backend
npm test
npm run test:coverage
```

The Node test suite includes translation key and placeholder parity, invalid
storage fallback, localization of all four HTML pages, Turkish uppercase/NFC
search and preserved English matching, currency/date formatting, problem code
mapping, static module delivery, and simulated live language switching.
The existing server/runtime tests also run unchanged.

Optional focused browser regression (from the repository root):

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
python backend/e2e/localization_smoke.py
```

A separate GitHub Actions PR workflow runs this smoke test on Node 22 and
Chromium; its output is attached as an artifact. It starts an isolated local demo
server with generated synthetic credentials in a temporary directory. It checks
language switch/persistence, search, missing book, reservation and duplicate
rejection, checkout and duplicate rejection, member dashboard, returns/fine
display, sign-out/back navigation, and narrow-screen layout. It also checks that
switching languages does not re-submit any write request.

## Boundaries and acceptance

- EN-03 acceptance: language catalogs exist and both languages can be switched
  in all existing UI pages. Product Owner/QA review and the browser CI result
  remain the acceptance gate.
- Verified on 22 December 2026: 209/209 Node tests passed on Node.js 24.24.0 in the local review environment and on Node.js 26.15.0 on the CachyOS development machine. The latter also passed the existing c8 coverage gates (97.70% statements, 94.79% branches, 97.60% functions, 97.70% lines, backend only).
- The full focused browser smoke passed on the CachyOS development machine with Playwright 1.62.0 and Google Chrome 159.0.8154.112: all nine checkpoints passed, including locale persistence, mutation replay prevention, HTTP rejections, checkout, return, dashboard privacy and 320 px page widths. No page errors were observed. The first local browser attempt could not start Chromium because its installation was missing the binary; the second environment supplied a working Chrome.
- GitHub Actions uses Node 22; the PR CI result and teammate acceptance are still pending at the time of writing.
- No database, production authentication, Docker, notifications, or backlog
  story outside this scope is implemented by this change. Demo behavior and
  service contracts remain intact.
- The browser smoke is focused on EN-03 and related regression, not a replacement
  for the team's final E2E, database, NFR or SonarQube reports.
