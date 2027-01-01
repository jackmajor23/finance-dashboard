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


## Production-readiness execution — 1 January 2027

### Live Supabase verification
- Project `Finance Tracker` is active and healthy, running PostgreSQL 17.
- The public schema currently contains only `finance_vaults`; RLS is enabled.
- Its only policy is `Users manage own finance vault`, scoped to `authenticated`, with `auth.uid() = user_id` in both USING and WITH CHECK.
- Table grants observed: authenticated SELECT/INSERT/UPDATE/DELETE; no anon grant. The FK cascades from `auth.users`.
- The project security advisor reports one warning: **Leaked Password Protection Disabled**. This requires enabling the Auth password-security setting in the Supabase Dashboard (Authentication → Settings / Password Security). The available project/database connector exposes database operations and advisors but not this Auth configuration toggle, so it has not been changed automatically.
- No live data or account records were modified during this audit. The production vault contains one account row; only row metadata/size was queried, not the finance JSON payload.

### Phase 1 code safeguards
- Added deterministic financial invariant tests for property equity/LTV/yield, SDLT bands, mortgage repayment, recurring-bill conversions, bill split penny totals, pension projection and UK tax-year realised P/L.
- Added schema regression tests for RLS, least-privilege grants and owner checks.
- Added a Playwright budget limiting decoded initial JavaScript + CSS resources to 1.5 MiB. Current repository JS/CSS source total is approximately 1.21 MiB before compression; this is a guardrail, not a claim about real-world transfer time.
- Expanded AI coding guidance with financial, sync, RLS and performance guardrails.

### Remaining work that must be verified in CI or an isolated environment
- Run the complete unit/syntax and desktop/mobile Playwright workflows for these new tests.
- Add browser-level create/edit/delete/reload/offline/reconnect flows using disposable fixtures and no production data.
- Perform a two-user RLS integration test against an isolated Supabase preview database. Do not simulate this by weakening production policies.
- Enable leaked-password protection in the Auth dashboard and rerun the Supabase security advisor.
- Profile long tasks, CLS and actual mobile network transfer on representative devices before splitting large classic-script modules or removing CSS.
- Break large modules into small pure-function modules only after tests lock down the current public globals and persisted data contracts.

This work is incremental by design: no production schema change, no finance data migration, no broad module rewrite, and no CSS deletion was made.


## Follow-up audit — 1 January 2027

### Confirmed issues and fixes in this tranche
- Mortgage affordability income previously summed every salary record, including expired employment records. It now uses a shared selector that chooses the latest currently-active salary per person, aligned with the salary page's date semantics.
- Mortgage affordability planner now formats programmatically-prefilled income and savings values immediately, including the GBP marker and thousands separators; formatting no longer waits for blur.
- Bills payment writer now stores both legacy `date` and canonical `paidDate` fields. The paid-this-month card now reads either date field and excludes reopened events.
- Bills history now reads both date shapes and keeps legacy currently-paid bills visible even if the old record has no event date. Such rows explicitly show that the date was not recorded and are not assigned to a month.
- Stock quick-entry invested/current fields now have visible labels and an in-field GBP marker; the holding value hierarchy and expand control are kept on one row with stronger value weight.
- Added unit tests for payment event date compatibility, reopened-event exclusion, legacy paid status and current salary selection.
- Added a browser startup profile for DOMContentLoaded, load event, LCP (when supported), CLS, long tasks and decoded JS/CSS. It enforces broad CLS/long-task guards and records the profile as a CI test annotation.

### Reconciliation scope
- The mortgage planner / salary history mismatch was confirmed and corrected.
- Bills event ledger and paid-this-month aggregation mismatch was confirmed and corrected.
- Remaining reconciliation should compare account balances, investment holding values and transaction ledger flows, property equity/mortgage balances, and debt balances against Overview totals using representative fixtures and a disposable test account. Do not read or rewrite production finance JSON to perform this work.

### Performance profiling scope
- The browser test now records load and rendering metrics on desktop and mobile. The resource-size guard remains at 1.5 MiB decoded JS/CSS.
- Use these baselines to target the heaviest startup scripts and layout shifts; do not split classic-script globals or change persistence formats without compatibility tests.


### Additional cross-page valuation mismatch found
- Overview previously applied a live quote to a holding with no recorded share/unit quantity by assuming one unit. The Investments page correctly fell back to the manually recorded current value when units were absent. Overview now follows the same rule: live quote × recorded units only when units are greater than zero; otherwise it uses the stored current value.
- Added a regression test to keep Overview and Investments aligned for holdings both with and without a unit count.
