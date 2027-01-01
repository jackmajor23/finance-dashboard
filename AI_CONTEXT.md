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
