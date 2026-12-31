# Finance Tracker AI Context
- Before making code changes, read `AGENTS.md` for mandatory AI coding, data-safety, testing, and review standards.
- Stack: Vanilla JS + ES Modules + Supabase JS v2 (no bundler).
- Cloud Sync: `core/sync.js` (local-first cache + debounced upsert to `public.finance_vaults`). Schema in `supabase/schema.sql`.
- Config: Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `core/config.js` (never use `service_role`).
- Adding a niche feature: Copy `features/_template/index.js` to `features/<id>/index.js`, export `{ id, label, render, getNetWorthContribution }`, register in `core/init.js`.
- Design: Tokens live in `css/tokens.css`. Use `.num` on all numbers/currency for tabular alignment.
- Rules: Keep feature files under ~250 lines. Do not edit `core/sync.js` or `css/tokens.css` for routine feature work.
