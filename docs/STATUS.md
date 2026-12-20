# Status

## Done

- Initial setup: project settings, MCP config, Node version, brand skill.
- MVP intent clarified after the interview (see `docs/changes/mvp/intent.md`).
- MVP spec written (see `docs/spec.md`): requirements, screens, stage rules, and chip colors checked for WCAG AA.
- Dashboard and pipeline design chosen: mockup option G (`docs/mockups/option-g.html`, with screenshots beside it). It came after two rounds of mockups (A to F), which were removed.
- Spec sections 9, 10 and 11 updated to match option G: card details panel and days in stage, the new dashboard layout and charts, the funnel by furthest stage reached, the menu bar, pipeline header colors and activity icon circles.

- Plan written (see `docs/changes/mvp/plan.md`): files that change, order of work, risks and proof.
- MVP built, following steps 1 to 12 of the plan: backend (FastAPI, SQLite), frontend (React), sample data, and all the tests in the plan's Proof section.

- Review fixes (see `docs/REVIEW.md`): marking a follow-up done now shows an error if it fails; a deal created at Won makes its main contact a customer; dashboard months are counted in each deal's own time zone.

- README rewritten for the project: what it is, the stack, setup, commands and docs.

- Docs reorganized for future changes: `docs/spec.md` now describes the whole product as it stands today, and each change keeps its intent and plan in `docs/changes/<branch name>/`. The MVP's are in `docs/changes/mvp/`.

- Checks added: `npm run check` runs Biome (frontend), ruff format and ruff check (backend), a complexity limit of 15 per function (Biome's cognitive complexity rule, ruff's C901), tsc and ty, a gitleaks scan, and all the tests with at least 80% unit test coverage. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting. gitleaks must be installed on the machine (for example `brew install gitleaks`). Code was fixed to pass the checks, with no rules weakened.
- Hooks added: a lefthook pre-commit hook (`lefthook.yml`, set up by `npm install`) formats the staged files, then runs lint, types and gitleaks, without the tests. Two Claude Code hooks in `.claude/settings.json`: one runs `npm run check:quick` when Claude finishes a turn and sends any failure back to it, blocking only once so it cannot loop; the other blocks any edit to `.env`.
- CI added: `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It runs gitleaks first, then installs Node and uv and runs `npm run check` with the runner's Google Chrome. If it fails, it uploads the Playwright HTML report and test results. It uses no secrets.
- Harness improvement step added: `docs/IMPROVE.md` says how to improve the harness at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it.

- Dark mode built, following `docs/changes/dark-mode/plan.md`. Every color is now a token in `brand.css`, with the dark values in one `:root[data-theme="dark"]` block. A toggle at the bottom of the menu bar switches the mode. The choice is saved in local storage and applied by an inline script in `index.html` before the page draws. The dashboard charts read the token values and update when the mode changes. Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

- Harness improved after dark mode (`docs/IMPROVE.md`). Contrast problems were found by hand in both the MVP and dark mode, so `AGENTS.md` now says to add every new text color pair to `frontend/src/styles/tokens.test.ts`. `docs/IMPROVE.md` now says where to look for what went wrong, says to ask the person what they corrected, and says to record the changes here.

- Two project subagents added in `.claude/agents/`, both on Sonnet. `reviewer` reviews a branch's changes against `docs/REVIEW.md` and reports findings by severity, using only commands that read: the hook `.claude/hooks/reviewer-read-only.py` blocks any other. `ui-check` opens each page of the running app with the Playwright MCP server, saves screenshots in `.playwright-mcp/` (ignored by git), and reports anything off-brand or broken against the brand skill and `docs/spec.md`. Neither changes code.

- A third project subagent, `session-stats`, on Haiku. It runs `.claude/scripts/session_stats.py` and shows the token savings from snip and caveman, the tokens used and their cost for the current session. Model prices are in a table in the script, so update it when they change.

- Spec split by product area: `docs/spec.md` is now a short summary with an index, and the detail is in one file per area in `docs/specs/`. The rules did not change, only where they live. `AGENTS.md`, `docs/REVIEW.md` and the `reviewer` and `ui-check` subagents now cover the area files.

- Spec updated for the multi-user change (`docs/changes/multi-user/intent.md`), ahead of the code: sign-in, who added each record, search, the user menu, Supabase and Render. New area files: `docs/specs/sign-in.md` and `docs/specs/search.md`. The code is not built yet.

- Plan written for the multi-user change (see `docs/changes/multi-user/plan.md`): files grouped in eight parts, three phases, risks and proof. Not built yet.

## How to run

- `npm install` and `uv sync` once.
- `npm run dev` starts the backend (port 8000) and the frontend at http://localhost:5173. The first start loads sample data.
- `npm run seed` loads fresh sample data into `data/accountable.db`.
- `npm run check` runs every check and test; `npm run check:quick` skips the end-to-end tests; `npm run format` fixes formatting.
- `npm test` runs every test. Or run one set: `npm run test:backend`, `npm run test:frontend`, `npm run test:e2e`.
- The end-to-end tests use installed Chrome. To use Edge instead: `E2E_CHANNEL=msedge npm run test:e2e`. They use their own database (`data/test.db`) and ports 8010 and 5183, so they can run while `npm run dev` is running.

## Test results

- Backend (pytest): 128 passed.
- Frontend (Vitest): 109 passed. Unit test coverage is about 89% (the pages are tested with a fake API in `src/test-utils.tsx`). Backend unit test coverage is 97%.
- End-to-end (Playwright): 53 passed in Chrome (46 before dark mode, plus 7 in `e2e/theme.spec.ts`). The earlier 46 also passed in Edge.
- Running the end-to-end tests three times in a row showed some rare flaky tests. Tests that read the page before the data loaded were fixed. One flake was a real bug: a card dropped very quickly could lose its move. The pipeline now reads the latest column order on drop. After this fix, running every test three times in a row (`npm run test:e2e -- --repeat-each=3`) passed all 138 runs in Chrome, with no flaky tests.

## Checks by hand

- Every section and action used in Chrome: tables, forms, record pages, timelines, pipeline drag and drop, card menu, details panel, dashboard. No console errors.
- Dashboard and pipeline compared with mockup option G: they match.
- Contrast: all text pairs reach WCAG AA (4.5:1). The column count pill, input borders and search hint text were fixed to get there.
- Keyboard: every action works with the keyboard (also covered by `e2e/keyboard.spec.ts`).
- Production build works, and fonts are bundled (no requests to Google).
- C1 restart: ran `npm run dev` on a fresh database, added an organization and moved a deal from New to Qualified, then stopped and started the app again. Both changes were still there, and sample data was not loaded again.

- Dark mode: light mode compared pixel by pixel with screenshots taken before the change, on every section and an open dialog. The only differences are the new toggle, and activity times that depend on when the data was loaded. Every section, dialog, menu, form error, date input, drag overlay, focus outline, details panel and chart tooltip was checked by eye in dark mode in Chrome, with no console errors.

## Not done

- Firefox and Safari: skipped by choice.
- B8 (5,000 records stay fast): skipped by choice.

## Notes on the plan

- Files added beyond the plan's list: `backend/app/records.py` (shared record loading for the routes), `frontend/src/components/Icons.tsx`, `RecordDialogs.tsx`, `RecordPage.tsx`, `e2e/helpers.ts`, and `.python-version` (pins Python 3.12).
- The `.gitignore` change in the plan was not needed: the existing rules already cover the database, test results and build output.

- Dark mode, beyond the plan: two dark column tints changed after the check by eye (Qualified `#3D3417`, Proposal `#3F2A23`), and `docs/spec.md` was updated. Four color tokens were added that the plan did not list: `--raised` and `--raised-ring` for the details panel and card menu (in dark mode they blended into the black cards and column tints, so they get a lighter surface and a thin edge), `--tooltip-text` (the revenue tooltip value was black on black), and a Midnight `--overlay` behind dialogs so they stand out from the black panels. `theme.ts` was written in phase 2, because the dashboard charts needed its `readToken` and `useTheme` to move to tokens.

## Next

- Dark mode is done and `npm run check` passes. Next: commit it.
