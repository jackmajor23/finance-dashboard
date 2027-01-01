# Architecture audit — January 2027

## Scope and method

Reviewed the large classic-script modules, their responsibilities, function boundaries, HTML load order, existing Node regression tests, and the recent extractions of bill recurrence and property calculations. The app remains a vanilla JavaScript application: `index.html` loads ordered classic scripts that expose global functions, while `core/` contains ES modules for sync and newer enhancements. That global-script boundary is an important compatibility constraint: splitting a file does not automatically make its functions importable, and script order must remain explicit.

## Current large modules

| Module | Approx. size | Primary responsibilities | Audit finding / safe next seam |
|---|---:|---|---|
| `properties.js` | 102 KB / 1,863 lines | Owned property cards, rentals, mortgage/tenant ledgers, moving tracker, edit/add forms, sorting | Mortgage/tenant timeline and ledger state transitions are distinct from card rendering. Extract a pure property-ledger domain module first; keep DOM renderers and form orchestration together initially. Pure SDLT/mortgage/property calculations have already moved to `property-calculations.js`. |
| `investments.js` | 93 KB / 1,698 lines | Market quote fetching, portfolio/holding CRUD, alerts, dividends, CSV, charts and renderers | Strongest seams: (1) market-data adapter/cache lifecycle (fetch, validation, refresh); (2) dividend and price-alert domain logic; (3) portfolio calculations. Keep CRUD/UI handlers in the existing file until callers and persisted record shapes are covered by tests. |
| `bills.js` | 76 KB / 1,417 lines | Bill form lifecycle, rendering, recurring totals, history, payment state, templates and quick-add | Recurrence/date arithmetic is already isolated in `bill-schedule.js`. Next safe seam is pure bill normalization, split-share and monthly-amount calculations; avoid moving form markup or payment mutations without state-transition tests. |
| `overview.js` | 74 KB / 1,258 lines | Dashboard composition, financial aggregation, 12-month forecast, modals and chart renderers | Forecast logic is now tax-year-aware but remains coupled to global state. Next seam is a pure forecast calculator with explicit input snapshots; chart and modal renderers should remain presentation-only. |
| `salary.js` | 73 KB / 1,379 lines | PAYE/NI, salary records, bonuses, employer/perks, freelance income and invoices | PAYE and freelance tax domains are separate. Extract tax-year-aware PAYE calculation and freelance invoice domain logic separately, preserving the existing UI-facing global functions as adapters. |
| `debts.js` | 53 KB / 1,070 lines | Debt CRUD, student-loan estimates, credit scores, contribution history and UI | Credit-score tracking is independent of debt lifecycle and can be extracted with focused CRUD tests. Student-loan calculations should share the central tax-year rules rather than duplicate constants. |
| `accounts.js` | 43 KB | Account/ISA CRUD, balance cards, allowance views | Moderate size; avoid extraction until the larger modules' pure-domain seams are covered. |

## Cross-cutting findings

- Script order is a runtime API: new classic scripts must load before their consumers and preserve global names used by inline HTML handlers.
- Classic scripts share a global lexical scope. A duplicate top-level `let` declaration in `salary.js` conflicted with `state.js` and prevented the entire salary module from executing; the editor state now has one owner in `state.js`.
- Cloud authentication is optional for the local-first app. The auth modal is now opened only by an explicit sign-in action and can be dismissed; initialising sync must not block local navigation.
- Persisted records are user data. Do not rewrite or normalize the full store during a structural refactor; normalize at read/calculation boundaries and preserve unknown fields.
- The market quote integration is an unofficial Yahoo Finance endpoint via a third-party CORS proxy. Treat it as optional, rate-limited external data; saved manual/last-known prices must remain available when it fails.
- Existing tests are primarily Node `node:test` + `vm` behavior/regression checks. They are useful for deterministic domain logic but do not replace a browser run.
- Chromium browser checks found and drove fixes for the duplicate global declaration, forced sign-in modal, low-contrast muted text, and nested interactive debt card. Desktop/mobile smoke coverage now exercises these paths.
- `core/sync.js` remains high-risk and should not be changed for UI/module decomposition.

## Sequencing

1. Keep this tax-year forecast correction isolated and fully regression-tested.
2. Add and run browser-based desktop/mobile smoke tests and an accessibility/performance gate.
3. Extract pure bill split/normalization functions.
4. Extract investment quote parsing/validation and alert/dividend domain functions.
5. Extract property tenant-ledger transitions, then make forecast inputs explicit.
6. Only then consider converting classic-script modules to ES modules; doing so requires replacing inline handlers and global call sites deliberately.

This is an audit and implementation plan, not a mandate to split files by line count. Each extraction should be justified by a stable domain boundary and tests for its callers and persisted data contracts.
