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


## Follow-up whole-site review — 1 January 2027

### Verified release state
- The merged UI quality pass is on `main` at commit `018ed90c26677e4d9f64188af9442198682cce17`.
- The post-merge Tests workflow completed successfully.
- The post-merge Browser quality workflow completed successfully on desktop and mobile Chromium. Its suite covers startup exceptions, navigation, auth-modal dismissal, viewport overflow across all 14 pages, and serious/critical axe findings.

### Findings and next work

1. **Money-field formatting regex regression.** The delegated formatter used doubled backslashes in two regular expressions. Word-boundary detection therefore did not recognise ordinary labels such as “Amount” or “Balance”, and fallback whitespace cleanup did not match whitespace as intended. The formatter has been corrected on a follow-up branch with regression assertions.
2. **Large classic-script modules remain the main maintainability/performance cost.** Current largest files are `investments.js` (~164 KB), `properties.js` (~114 KB), `overview.js` (~88 KB), `bills.js` (~76 KB), and `salary.js` (~75 KB). These are not automatically runtime bottlenecks, but they increase parse/maintenance surface and AI context cost. Extract pure domain logic incrementally, retaining global adapters and persisted record shapes.
3. **Stylesheet cascade is substantial.** `quality-pass.css` is ~172 KB and `main.css` ~85 KB. Measure actual unused rules and cascade overlaps in browser coverage before broad cleanup; remove CSS in small tested batches.
4. **Market prices rely on an unofficial third-party Yahoo Finance proxy.** Treat quotes as optional external data: retain manual/last-known prices, show source freshness, and make proxy failures/rate limits visible without blocking portfolio use.
5. **Sync and local persistence are high-impact areas.** The current design includes RLS, local-first storage, backup confirmation, conflict preservation and version compare-and-swap. Keep these contracts protected; add stronger multi-tab and offline/reconnect browser scenarios before changing sync internals.
6. **Financial correctness needs a dedicated invariant suite.** Add representative fixtures for net worth, property equity, mortgage amortisation/affordability, tax-year boundaries, recurring bill normalisation, portfolio cost basis/returns, and pension compounding. Assert reconciliations across overview and source pages, including zero, negative, fractional and date-boundary cases.
7. **Performance should be measured before refactoring.** Add repeatable budgets for JS transfer/parse, long tasks, layout shifts and external quote latency; defer non-critical charts and quote refreshes until their page is active.

### Recommended sequence
- Correct and test the money-formatting regex boundaries.
- Expand browser scenarios to create/edit/delete representative records and verify persistence after reload, offline use and reconnect.
- Add deterministic financial invariants and cross-page reconciliation fixtures.
- Measure bundle and rendering costs; then extract investment market-data parsing/cache and pure calculations from the largest modules.
- Review Supabase RLS and account isolation with authenticated test users before any schema or sync change.

This review is source- and CI-based. It is not a penetration test, live Supabase account-isolation test, or full manual usability test with populated personal data.
