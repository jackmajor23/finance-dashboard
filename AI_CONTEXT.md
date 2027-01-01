# Finance Tracker AI Context
- Before making code changes, read `AGENTS.md` for mandatory AI coding, data-safety, testing, and review standards.
- Stack: Vanilla JS + ES Modules + Supabase JS v2 (no bundler).
- Cloud Sync: `core/sync.js` (local-first cache + debounced upsert to `public.finance_vaults`). Schema in `supabase/schema.sql`.
- Config: Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `core/config.js` (never use `service_role`).
- Adding a niche feature: Copy `features/_template/index.js` to `features/<id>/index.js`, export `{ id, label, render, getNetWorthContribution }`, register in `core/init.js`.
- Design: Tokens live in `css/tokens.css`. Use `.num` on all numbers/currency for tabular alignment.
- Rules: Keep feature files under ~250 lines. Do not edit `core/sync.js` or `css/tokens.css` for routine feature work.


## Efficient AI-assisted changes
- Read `AGENTS.md` first, then inspect only the implementation, callers, stylesheets and tests touched by the task; use targeted searches and line ranges instead of dumping large files.
- Reuse established helpers (`fmt`, `parseMoney`, `escHtml`, shared state and validation patterns) before adding new abstractions. Keep feature modules focused and under the existing ~250-line target when adding new modules.
- Prefer small, atomic changes with regression tests that assert user-visible behavior and data flow. Avoid broad search/replace, duplicate utilities, generated boilerplate and speculative refactors.
- Keep `index.html` load order and cache keys aligned with changed assets. Keep first paint behind a real application-ready signal and use accessible skeletons for async content.
- Run `npm run verify` and the Playwright desktop/mobile suite; report exact outcomes and never claim checks that were not run.


## Financial correctness and security guardrails
- For calculation changes, add deterministic fixtures for boundary values, zero/negative values, pennies, and tax-year/date transitions. Assert reconciliations between source-page totals and Overview totals where the same concept is displayed twice.
- Keep currency in integer pennies or apply explicit penny rounding at money-allocation boundaries; do not use binary floating-point equality for split totals.
- Property and mortgage calculations must retain explicit handling for zero interest, invalid inputs, negative equity, no-mortgage properties, and high deposits.
- Preserve local-first storage, account ownership, explicit backup confirmation, compare-and-swap sync, and conflict preservation. Never add automatic cloud overwrite/upsert to "fix" a sync conflict.
- Schema tests must assert RLS is enabled, grants are minimal, and ownership predicates exist in both USING and WITH CHECK. Test live RLS with two disposable authenticated users only in an isolated preview/test project; never use production user data as test fixtures.
- Keep browser performance budgets explicit. Measure decoded JS/CSS resources and page responsiveness before refactoring; do not raise a budget merely to make CI green.


## Cross-page reconciliation guardrails
- A value shown on more than one page must use the same canonical source and selection rules. In particular, mortgage affordability must use the latest active salary record per person, not sum historical jobs.
- Bill payment history is an event ledger. Accept legacy `date` and canonical `paidDate`, count only paid events in monthly paid totals, and never count reopened events as paid.
- Preserve legacy paid-state visibility without fabricating a payment date. Only include a legacy paid-state amount in a month when a trustworthy payment date exists.
- When changing event schemas, support existing saved records and add migration/compatibility tests before changing writers.
- For prefilled money inputs, run the shared formatter immediately after assigning the value; do not rely on blur or a later user interaction.
- Profile startup DCL/load timing, decoded JS/CSS, CLS and main-thread long tasks in browser CI before optimising modules or CSS.
