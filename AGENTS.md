# AI Coding Standards — Finance Dashboard

This repository is a production personal-finance dashboard. Treat correctness, data integrity, security, and continuity as higher priorities than speed or code volume. These instructions apply to every AI coding agent and every change, including "small" CSS or copy edits.

## Non-negotiable workflow

1. **Inspect before editing.** Read the relevant implementation, its callers, shared helpers, related styles, tests, script/style load order, and recent history. Search for existing utilities before introducing new ones.
2. **Establish a baseline.** Identify the current branch and working state, run the existing test suite before changes when possible, and note pre-existing failures. Never attribute old failures to new work without evidence.
3. **Make the smallest complete change.** Avoid opportunistic refactors, broad replacements, formatting churn, and unrelated edits. Preserve existing UX and behavior unless the task explicitly requests a change.
4. **Protect financial data.** Never clear, migrate, overwrite, reset, or rename local storage, IndexedDB, Supabase records, or user data as a debugging shortcut. Preserve local-first behavior and sync semantics. Any data migration must be explicit, backwards-compatible where possible, and tested with representative existing data.
5. **Verify the actual path.** Test the affected feature, not merely a helper or static string. Run `npm test` (or the repository's documented equivalent) after changes. Add regression tests for every fixed defect.
6. **Inspect the final diff.** Confirm only intended files changed, review the complete diff for accidental deletions or altered selectors, and check for syntax errors, unresolved identifiers, missing imports, and stale references.
7. **Report honestly.** State the exact commit, tests and outcomes. Distinguish automated tests from a real browser smoke test. Never claim a visual/browser check unless one was actually performed.

## JavaScript reliability

- Use the repository's existing architecture and shared helpers. Do not invent helper names or assume a function is globally available. Verify its definition and scope before use.
- Before calling a helper, confirm it is defined, imported, or otherwise available in the exact execution scope. Avoid implicit globals.
- For template literals that render stored/user-entered content, use the established HTML escaping helper (currently `escHtml` where defined). Check the helper's scope in each module; do not copy a helper call such as `safe()` from another file without verifying it exists.
- Escape text and attribute values appropriately. Do not use string concatenation or raw interpolation for untrusted values in HTML.
- Preserve null/empty handling, numeric zero, currency formatting, and existing identifiers. Do not use truthiness where zero is a valid value.
- Check event handlers, navigation entry points, asynchronous loading order, and render timing. A page must not depend on data being loaded synchronously if the architecture loads it asynchronously.
- Avoid swallowing errors. Surface actionable errors and keep rendering failures isolated where practical.
- For changes to data loading/rendering, add tests for empty, populated, malformed/optional, and delayed data states as appropriate.

## CSS and design-system discipline

- **One source of truth:** design tokens have one owner. Current active theme/layout token ownership is `css/experience.css`; `css/tokens.css` is the base token layer. Do not reintroduce duplicate theme declarations in `css/main.css`.
- Before changing CSS, inspect all stylesheet links and their order in `index.html`, the relevant selectors in every loaded stylesheet, media queries, and specificity. Later stylesheets and more-specific selectors may intentionally override earlier rules.
- Do not remove or weaken a selector, declaration, or `!important` merely because it looks duplicated. Prove that the declaration is redundant at the same breakpoint/state and does not participate in an intentional cascade.
- Do not add `!important` as a quick fix. Prefer component-scoped selectors, correct cascade order, and appropriate specificity. When an existing `!important` is necessary, document why and keep its scope narrow.
- Preserve responsive behavior at mobile, tablet, and desktop widths. Check hover, focus, active, disabled, open, and hidden states affected by the change.
- Do not perform broad CSS cleanup in the same change as a functional fix. Make small batches with before/after tests.
- When changing CSS that is cache-busted in HTML, update the relevant version key deliberately and keep tests aligned with the actual expected version. Never leave a stale cache assertion.
- Keep account, balance, navigation, modal, and quick-add selectors especially protected: regressions here can make financial data appear missing even when it remains stored.

## Security and privacy

- Treat all user-entered, imported, synced, and persisted content as untrusted.
- Never introduce `eval`, unsafe HTML insertion, hard-coded credentials, Supabase service-role keys, or client-side secrets.
- Keep Supabase access under the existing least-privilege model and preserve Row Level Security assumptions.
- Do not log financial details, tokens, credentials, or personal data to the console.

## Testing expectations

- Add a regression test that fails on the old bug and passes on the fix; avoid tests that only assert a comment or a copied implementation detail.
- Prefer behavior/data-flow tests for renderers and state transitions. Static source assertions are supplementary, not a substitute for exercising behavior.
- Validate helper scope and generated markup, including malicious text escaping and values containing quotes, ampersands, angle brackets, and apostrophes.
- For CSS changes, assert token ownership, stylesheet cache keys, and critical component visibility/layout invariants. Run a browser smoke test at relevant breakpoints when browser tooling is available.
- If a test is brittle or encodes an obsolete implementation detail, update it to test the intended contract, not simply delete the assertion.
- Never report "all tests pass" unless the full suite completed successfully; include exact pass/fail counts.

## Definition of done

A change is complete only when:
- the intended behavior is implemented with a minimal diff;
- no known data-loss, security, or rendering regression is introduced;
- regression coverage is added or updated;
- the full test suite passes, or remaining failures are clearly identified as pre-existing and independently verified;
- the final diff and commit are inspected; and
- the handoff states what changed, what was tested, and what was not tested.

## Mandatory pre-commit and release gate

These checks are required for every code change; a small diff is not an exemption.

1. Run `npm run verify` as the standard local gate. It runs the repository-wide JavaScript syntax check and the complete automated test suite in sequence; a failure blocks the change. This single command replaces manually remembering and invoking both checks separately.
2. Add or update regression coverage for the defect being fixed; do not weaken or skip tests to make the gate green.
3. For UI, navigation, rendering, async-loading, or responsive changes, run the Playwright browser suite (`npx playwright test`) and inspect its report. Exercise the affected page in desktop and mobile viewports.
4. For script-order or cache-busting changes, verify the final `index.html` script order and query versions against the files actually changed. Search for stale references and duplicate/conflicting globals.
5. Review the final diff and run the checks again against the exact final tree. Do not push a knowingly failing or unverified change as complete.
6. If a required check cannot be run, state that explicitly and leave the work marked unverified. Never substitute source inspection for runtime/browser verification.

For fast local feedback, run the focused test file while iterating, then run `npm run verify` before committing. The Tests workflow runs the repository-wide JavaScript syntax check and unit tests as independent parallel jobs on pushes to `main` and pull requests, reducing CI turnaround without removing either gate. The Browser quality workflow runs the Playwright desktop/mobile checks. Treat failures as release blockers; do not dismiss or bypass them without documenting a verified reason.
