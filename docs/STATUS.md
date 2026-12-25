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

- Spec updated for the multi-user change (`docs/changes/multi-user/intent.md`), ahead of the code: sign-in, who added each record, search, the user menu, Supabase and Render. New area files: `docs/specs/sign-in.md` and `docs/specs/search.md`.

- Plan written for the multi-user change (see `docs/changes/multi-user/plan.md`): files grouped in eight parts, three phases, risks and proof.

- Multi-user change built, all three phases of the plan. Everyone signs in with Supabase Auth and works on the same records in Supabase Postgres. Each record and entry shows who added it, and saving over someone else's change gives a warning with "Load the latest" and "Save anyway". Search in the top bar finds records by part of a name. A user menu holds the theme (now with System, the default) and signing out. Migrations run at start, `render.yaml` describes the Render service, and `npm run dev:test` runs the app with test data and a stand-in for Supabase Auth.

- Harness improved after the multi-user change (`docs/IMPROVE.md`). `AGENTS.md` now says that end-to-end tests must wait for what the next step needs, because this has caused flaky tests twice. `docs/IMPROVE.md` now names the `main` branch and the `ui-check` report. `ui-check` uses the test app and signs in as a test person.

- Harness improved again after the review of the multi-user change (`docs/IMPROVE.md`). The base branch is `master`, not `main`, so the `reviewer` agent and `docs/IMPROVE.md` now say so. `docs/REVIEW.md` has a new pass for settings outside the repo, because two were assumed and not checked: the Supabase region in `render.yaml`, which was wrong, and sign-ups being turned off in Supabase. `docs/IMPROVE.md` now says what to do when it has already been run for a change.

- Architecture blueprint written (`docs/Project_Architecture_Blueprint.md`): how the code is built, the layer rules, the decisions and how to extend it. No code changed.

- Open items from `docs/INDEPENDENT_REVIEW.md` fixed: `README.md` now says to turn off sign-ups and use ES256 signing keys in Supabase, `docs/specs/layout.md` says the user menu shows the person's email, and `.vscode/settings.json` is no longer in git.

- Intents, mockups and plans written for the four requested changes: `stage-chip-colors`, `top-nav`, `dashboard-revenue` and `mobile-view`, each in `docs/changes/<name>/`. All four are built (see below).

- Stage chips match the pipeline, following `docs/changes/stage-chip-colors/plan.md`. A stage's chip now has the same fill and text color as its pipeline column header, in both modes, and both take their colors from one block per stage in `brand.css`. The dot is gone, and Won and Lost keep their icons.

- Navigation moved to the top, following `docs/changes/top-nav/plan.md`. One bar replaces the left menu bar and the old top bar: the logo, the five links, the search box, today's full date and the initials button. It stays in view while the page scrolls, and the pages use the full width. The date moved there from the Dashboard title. Corners are slightly tighter across the app, from three tokens in `brand.css`.

- Dashboard puts this month's revenue first, following `docs/changes/dashboard-revenue/plan.md`. A Midnight panel at the top shows the revenue won so far this month at 56 px, compared with the whole of last month. The other three key figures are in a smaller strip. The revenue chart is now "Won and lost by month", with the value of lost deals stacked on the revenue; `/dashboard` returns that value per month and in total. The arrow keys move between the months of the chart.

- Mobile view built, following `docs/changes/mobile-view/plan.md`. The app works from 375 px wide, on phones and tablets. Below 1280 px, the header has two rows, lists replace the tables, and the pipeline shows one stage at a time, where deals move with "Move to". The rules for small screens are in `frontend/src/styles/narrow.css`, with the same widths in `frontend/src/lib/narrow.ts`. The desktop layout did not change.

- Harness improved after the four requested changes (`docs/IMPROVE.md`). `AGENTS.md` and the `reviewer` agent now say which plans to read when one branch collects several changes, because they expected one folder per branch. `docs/IMPROVE.md` now says to list the known corrections when asking the person. Long text broke a record page for the second time (an email before, a very long name now), so `e2e/mobile.spec.ts` checks every page with long names on a phone and a tablet.

- Change process enforced, following `docs/changes/change-process/plan.md`. Every change goes through four phases, Intent, Design, Build and Finish, each committed before the next (see "How a change is made" in `AGENTS.md`). `scripts/check_changes.py` checks the order as part of `npm run check`, and CI now fetches the full history for it. Corrections are noted in each `plan.md` as they happen, and `docs/IMPROVE.md` starts from them in the Finish phase. The intents of the seven earlier changes got a status line.

- Harness improved after the change process (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added. Seen once: the secrets scan fails if it runs during the end-to-end tests, because it also reads the sign-in tokens in `test-results/`. If it happens again, leave that folder out of the scan.

- Search shortcut built, following `docs/changes/search-shortcut/plan.md` (issue #8). `Command + K` on a Mac or iPad, or `Ctrl + K` elsewhere, puts the cursor in the search box in the top bar. The box shows the keys, and its placeholder is now "Search all records". The review found nothing blocking.

- Harness checked after the search shortcut (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added.

- Refresh icon built, following `docs/changes/refresh-icon/plan.md` (issue #9). A small icon turns beside the page title while that page's data is being fetched, once the fetch has taken 300 ms. The title and the icon are in `frontend/src/components/PageTitle.tsx`, which every section and record page uses. The review found nothing blocking.

- Harness checked after the refresh icon (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added.

- Sales funnel redesign built, following `docs/changes/sales-funnel-redesign/plan.md`. The dashboard's Sales funnel now shows open deals by their current stage (New, Qualified, Proposal, Negotiation), with bars scaled to the largest stage, and two boxes below for the value won and lost in the last 12 months. The review found nothing blocking.

- Harness checked after the sales funnel redesign (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added.

- CRM put in an area of its own, following `docs/changes/crm-area/plan.md`. The CRM's code is now in `backend/app/crm/` and `frontend/src/crm/`, and the code that any area needs stays at the top level, so new areas such as products, settings and invoices never import the CRM. Layout tests (`backend/tests/test_layout.py` and `frontend/src/layout.test.ts`) fail if shared code imports `crm/`, and `backend/tests/test_routes.py` checks that the API's addresses stay the same. The app does the same as before. `npm run seed` now runs `backend.app.crm.sample_data`.

- Harness improved after the CRM area (`docs/IMPROVE.md`). Moved code was still named twice in `e2e/`, which no check type-checked, so `npm run check:types` now runs `tsc -p e2e` too. `docs/Project_Architecture_Blueprint.md` now shows the CRM in `crm/`, the shared code beside it, and how to add a new area. The review found nothing blocking.

- Company settings built, following `docs/changes/company-settings/plan.md`. A Settings page, opened from the user menu, holds the company's details for its future quotes and invoices: name, address, email, phone, tax label and rate, payment terms and the quote and invoice number prefixes. There is one set for the team, in one database row that always exists. The page shows who last changed it and when, and warns before saving over someone else's change. The code is a new area, `company/`. `npm run empty` puts the defaults back.

- Harness checked after company settings (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added. The review found nothing important; its nits and the `ui-check` agent's one finding (the Settings title had no space under it) were fixed.

- Dashboard layout built for issue #15, following `docs/changes/dashboard-layout/plan.md`. The right column is gone: the dashboard is a stack of full-width rows, with Follow-ups and Recent activity side by side below the charts and above Money. The panels in each row of two are as tall as each other, in the Money section too. A long Recent activity list no longer leaves a gap beside the charts.

- Dashboard without blank space built, following `docs/changes/dashboard-whitespace/plan.md`. Revenue won this month and the key figures share the first row. Follow-ups and Recent activity are 500 px tall, and their lists scroll under an always-shown scroll bar. What customers owe lists its age groups. Bills to pay lists the overdue bills, and "Due in the next 30 days" lists the bills due under its timeline. While the Money section is below the screen, a "Money below" chip over a fade takes you there. The layout e2e test runs first, on the sample data, in its own Playwright project.

- Harness checked after the dashboard without blank space (`docs/IMPROVE.md`). One correction had happened before: an e2e test that measured before the page had settled. `AGENTS.md` already says to wait for what the next step needs, so it is unchanged. The others were new.

- Harness improved after the dashboard layout (`docs/IMPROVE.md`). A removed CSS class was nearly left in `e2e/`, as old file paths were in earlier changes, so `AGENTS.md` now says to search the repo for a removed or renamed CSS class or test id too.

## How to run

- `npm install` and `uv sync` once, and the three settings in `.env` (see `README.md`).
- `npm run dev` starts the backend (port 8000) and the frontend at http://localhost:5173. The first start loads sample data.
- `npm run seed` wipes the shared Supabase database and loads fresh sample data, after you type the project ref.
- `npm run build`, then `npm start`, runs the built app at http://localhost:8000, the way Render does.
- `npm run dev:test` runs the app with test data at http://localhost:5183, without Supabase.
- `npm run check` runs every check and test; `npm run check:quick` skips the end-to-end tests; `npm run format` fixes formatting.
- `npm test` runs every test. Or run one set: `npm run test:backend`, `npm run test:frontend`, `npm run test:e2e`.
- The end-to-end tests use installed Chrome. To use Edge instead: `E2E_CHANNEL=msedge npm run test:e2e`. They use their own database (`data/test.db`) and free ports that the computer picks for each run, so they can run while `npm run dev` is running, and in several worktrees at once.

- Read-only role built for issue #25 (part of #14), following `docs/changes/readonly-role/plan.md`. A person with `{"role": "readonly"}` in their Supabase `app_metadata` sees every page and value but can't change any data. The backend refuses every request that changes data from them with a 403, except the three POSTs that only read (the totals and the two previews), and a new route is closed to them by default. The screens hide every button, menu and form that changes data, Settings shows plain values, drafts open as their documents, and a "Read-only" note sits in the top bar. The README has the SQL to set the role. The review found no way around the backend check.

- Harness checked after the read-only role (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added. The plan's file list was out of step with the code once more, but `AGENTS.md` already says to update it before the review; one line was missed because an edit to the plan did not apply.

- Dark mode snapshots of every page added in `docs/snapshots/` and shown in the README. `npm run snapshots` takes them again from the test app's sample data, with `e2e/snapshots.ts`.

## Test results

- Backend and scripts (pytest): 247 passed.
- Frontend (Vitest): 191 passed. The slowest unit test on either side takes about half a second. Unit test coverage is about 91% (the pages are tested with a fake API in `src/test-utils.tsx`). Backend unit test coverage is 97%.
- End-to-end (Playwright): 107 passed in Chrome, 18 of them from `e2e/mobile.spec.ts`, which runs at a phone and a tablet size. All are signed in through the stand-in. Edge was last used before dark mode.
- Running the end-to-end tests three times in a row showed some rare flaky tests. Tests that read the page before the data loaded were fixed. One flake was a real bug: a card dropped very quickly could lose its move. The pipeline now reads the latest column order on drop. After this fix, running every test three times in a row (`npm run test:e2e -- --repeat-each=3`) passed all 138 runs in Chrome, with no flaky tests. That was for the MVP, with 46 tests. It has not been recorded again with today's 106.

## Checks by hand

- Every section and action used in Chrome: tables, forms, record pages, timelines, pipeline drag and drop, card menu, details panel, dashboard. No console errors.
- Dashboard and pipeline compared with mockup option G: they match.
- Contrast: all text pairs reach WCAG AA (4.5:1). The column count pill, input borders and search hint text were fixed to get there.
- Keyboard: every action works with the keyboard (also covered by `e2e/keyboard.spec.ts`).
- Production build works, and fonts are bundled (no requests to Google).
- C1 restart: ran `npm run dev` on a fresh database, added an organization and moved a deal from New to Qualified, then stopped and started the app again. Both changes were still there, and sample data was not loaded again.

- Dark mode: light mode compared pixel by pixel with screenshots taken before the change, on every section and an open dialog. The only differences are the new toggle, and activity times that depend on when the data was loaded. Every section, dialog, menu, form error, date input, drag overlay, focus outline, details panel and chart tooltip was checked by eye in dark mode in Chrome, with no console errors.

- Multi-user, on Supabase: the first start created the tables and loaded the sample data. The publishable key alone was refused on every table. The security advisor shows no errors: it notes that the tables have row level security with no policies, which is on purpose, and it suggests turning on leaked password protection. `npm run seed` named the right project, and a wrong answer and no keyboard both changed nothing. `npm run build` and `npm start` served the pages and refused the API without a sign-in.
- Multi-user, in the test app: the `ui-check` agent checked every page and the sign-in screen in both modes, with no unexpected console errors. An email that wrapped in the record details was fixed.
- Multi-user, sign-ups: Rohit confirmed on 2026-12-19 that they are turned off in the Supabase project. They must stay off: the backend accepts anyone with an account there.

- Stage chips, in the test app at 1280 px: the Deals table, a deal, a contact and an organization page, the search results and the pipeline were checked by eye in both modes, with no console errors. Late chips still stand out beside the stage chips.

- Top bar, in the test app at 1280 px and 1440 px, with each page seen in at least one mode and the dashboard and pipeline in both: the bar, the search results, the user menu, a dialog, the card details panel and the scrolled dashboard were checked by eye. There were no console errors, apart from two refused requests from a sign-in left over from an earlier run of the test app.

- Dashboard revenue, in the test app: checked by eye in light mode at 1280 px and in dark mode at 1280 px and 1440 px, with a seven-digit amount and the chart used by keyboard. The only console error was a refused request from a sign-in left over from an earlier run of the test app.

- Mobile view, in the test app in Chrome: every page at 375 px, 768 px and 1024 px in light mode, and the main pages at 375 px and 768 px in dark mode, with no console errors and no sideways scrolling. Search, the user menu, a card's details, "Move to", a delete question and a tap on the chart were checked at 375 px.
- Mobile view, desktop: every page, the sign-in screen and a form were compared with screenshots taken before the change, at 1280 px and 1440 px in both modes. They match, apart from a few faint pixels at text edges that differ between runs.

- Change process: run on `origin/feat/further-changes`, whose intents had no status line, the check named all six commits that change the app and all four intents.

- Search shortcut, in the test app in Chrome on a Mac: the header was checked by eye at 768 px and 1280 px, in light and dark mode. The placeholder and the keys both fit, with no console errors.

- Refresh icon, in the test app in Chrome: the Dashboard, the Pipeline, a deal and an organization with a long name were checked by eye at 375 px and 1280 px, in light and dark mode, with no console errors. The Dashboard's date stays beside its title at 375 px.
- Sales funnel, in the test app in Chrome by the `ui-check` agent: the Dashboard at 375 px and 1280 px, in light and dark mode, with no console errors. The funnel lines up with "Deals won and lost" on desktop, and nothing scrolls sideways on a phone. 768 px was not checked.
- CRM area, in the test app in Chrome by the `ui-check` agent: every page and the sign-in screen in light and dark mode at 1440 px, most pages at 375 px, and an organization at 768 px and 1280 px. The top bar, search, the user menu, an edit form and a delete dialog looked and worked as before, with no console errors and no sideways scrolling. Once, a page opened scrolled down after typing in the search box; it could not be repeated, and the change does not touch scrolling.
- Read-only role, in the test app in Chrome by the `ui-check` agent, signed in as `readonly@example.com`: every section and one record page of each kind, in light and dark mode, at 1440 px, 1280 px and 375 px, and the main pages at 768 px. No buttons that change data were left, the top bar stays on one line at 1280 px, and there was no sideways scrolling. The only console error was a stale refresh token before signing in. Signed in as Jane again, the buttons were back. The "Last changed by" line on the read-only Settings page was given space above it after this check.

## Not done

- Change process, on GitHub: require the CI job `check` on `master`, turn off squash merging, and check by hand that a pull request with a failing check can't merge.

- Mobile view, still to check by a person on a real phone, ideally an iPhone: signing in, scrolling the pipeline, and adding a deal with the on-screen keyboard open.

- Multi-user, still to check by a person, because it needs a real password or `.env`: signing in on Supabase with `npm run dev` and `npm start`, two browsers moving and editing the same deal, searching for accented names, and `npm run check` with `.env` moved away.
- Before creating the Render service: check that the Supabase project is in the region that matches `virginia` in `render.yaml`, and that Render's Python service has Node for the build command. Record both results here.
- Creating the Render service and entering its three settings.
- Found by `ui-check`, older than this change and left as they are: the "Pipeline" title uses the serif font, and at 1280 px the "Late" chip can drop below "days in stage".

- Search shortcut, still to check by a person: the keys and the hint on a Windows computer and on an iPad with a keyboard. Only unit tests cover Windows.

- Firefox and Safari: skipped by choice.
- B8 (5,000 records stay fast): skipped by choice.
- Read-only role, still to check by a person, because it needs the real Supabase project: run the README's SQL for a test login, sign in, and check that the "Read-only" note shows and that a change is refused. Then check that the role is gone after running the SQL that undoes it and signing in again.

## Notes on the plan

- Files added beyond the plan's list: `backend/app/records.py` (shared record loading for the routes), `frontend/src/components/Icons.tsx`, `RecordDialogs.tsx`, `RecordPage.tsx`, `e2e/helpers.ts`, and `.python-version` (pins Python 3.12).
- The `.gitignore` change in the plan was not needed: the existing rules already cover the database, test results and build output.

- Dark mode, beyond the plan: two dark column tints changed after the check by eye (Qualified `#3D3417`, Proposal `#3F2A23`), and `docs/spec.md` was updated. Four color tokens were added that the plan did not list: `--raised` and `--raised-ring` for the details panel and card menu (in dark mode they blended into the black cards and column tints, so they get a lighter surface and a thin edge), `--tooltip-text` (the revenue tooltip value was black on black), and a Midnight `--overlay` behind dialogs so they stand out from the black panels. `theme.ts` was written in phase 2, because the dashboard charts needed its `readToken` and `useTheme` to move to tokens.

- Multi-user, beyond the plan: `frontend/src/test-session.ts` is a fake Supabase session shared by the frontend tests. `test_deletes.py` did not need to change, because `test_people.py` proves that deletes mark the linked records. The tests run only on SQLite, so Postgres behavior such as row locks is not tested automatically.

- CRM area, beyond the plan: the end-to-end tests import the CRM's types and run the sample data module, so `e2e/` changed too. `test_routes.py` reads the addresses from `app.openapi()`, because FastAPI 0.167 no longer lists included routers' routes in `app.routes`.

- Products built, following `docs/changes/products/plan.md`. A sixth section, Products, is the price list: a name, a description and a unit price in dollars and cents, stored as whole cents. Products are archived and restored, never deleted, and archived ones are hidden until "Show archived" is switched on. A product page shows who added it and who last changed it. Products are an area of their own, in `backend/app/products/` and `frontend/src/products/`. The search box in the top bar is now shared code, and each area gives it its groups of results, so products show there too. `npm run seed` and the new `npm run empty` run `backend.app.commands`, and the layout tests now stop any area importing another.

- Harness improved after products (`docs/IMPROVE.md`). Old paths of moved code were left in the docs for the second time (the blueprint, after the CRM area left them in `e2e/`), so `AGENTS.md` now says to search the whole repo for a moved file's old path. The review found nothing blocking. ui-check found the products spec asking for buttons in the phone list, which no list has, and prices not in JetBrains Mono there and in search; both are fixed.

- Money foundation built, following `docs/changes/money-foundation/plan.md`, so quotes, invoices and bills can be built at the same time, each in its own folder. The app looks the same: the Money menu and the dashboard's Money section stay hidden until a feature adds a page or a panel. Areas now work together through shared hooks (`backend/app/hooks.py` and `frontend/src/components/Panels.tsx`), and the new `money` area holds amounts, document numbers, lines, the totals route and one document drawn as a preview and a PDF (fpdf2). The cents helpers moved to `frontend/src/lib/cents.ts`, and the 12-month helpers to `backend/app/timezones.py`.

- Harness checked after the money foundation (`docs/IMPROVE.md`). No mistake had happened twice, so no new rule or check was added. The review found the spec leaving out the shared money pieces and the stack leaving out fpdf2; both are fixed. `ui-check` found nothing broken or off-brand, and the app looks as before. It noted that a deal with no logged activities says "Its 0 activities are deleted.", which comes from before this change.

- Bills built, following `docs/changes/bills/plan.md`. Organizations now have a type (customer, supplier or both): a deal needs a customer, and a bill a supplier. The Money menu shows Bills, with a list, a page per bill, marking paid and unpaid, a panel on each supplier's page, and three panels in the dashboard's Money section. The sample data has five suppliers and about 70 bills. The top bar's spacing is a little tighter so the Money menu fits at 1280 px and on tablets.

- Harness checked after bills (`docs/IMPROVE.md`). The review found the plan's file list out of step with the code, as it did after the money foundation, so `AGENTS.md` now says to update the plan before asking for the review. The review's other findings (a new bill's date not in the supplier's zone, magic numbers) are fixed. `ui-check` found the phone top bar too full with the Money menu; with the person's agreement, phones now show the links as icons only. It also found the timeline hard to read on a phone and a wrong sort label, both fixed.
- Quotes built, following `docs/changes/quotes/plan.md`. On an open deal you can make a quote from products, see a live preview drawn by the backend, mark it sent, download it as a PDF, and mark it accepted, which moves the deal to Won with the quote's value rounded up to the dollar. A Quotes page in the Money menu shows the totals in each status, and deals, organizations and search show quotes. Sample data includes about 20 quotes. Shared changes on the way: two new lookups and a third for many deals at once, field errors in a list named by their path (such as `lines.2.quantity`), `DataTable` without Add or row buttons, a data router for the frontend, and `BEGIN IMMEDIATE` on SQLite.

- Harness improved after quotes (`docs/IMPROVE.md`). For the second time, code went beyond the plan's list of files without a note (the MVP was the first), so `AGENTS.md` now says to add a line to Corrections as soon as the code adds, merges or skips a file or route the plan names. The review found decline locking the quote before the deal, which could deadlock with a deal move in Postgres; it is fixed. `ui-check` found the quote document wrapping on phones and its stamp covering the dates, and the current link's name not fitting on phones; all are fixed. Left as they are: the PDF wraps a long contact line after the "·", the phone quotes list shows an up arrow while it is newest first, and quotes are filtered by organization in Python.

- Invoices and payments built, following `docs/changes/invoices/plan.md`. A won deal can have invoices, made from its page, in parts that together stay within its value. A draft has a form and a live preview, and issuing gives it its number, its dates and today's tax, which never change after that. Payments are recorded until it is paid, an unpaid invoice can be voided, and each invoice downloads as a PDF. The Money menu now shows Invoices, the dashboard's Money section shows what customers owe and the payments received, and search finds an invoice by its number. The Settings page has a Documents panel to choose the design, accent color and logo of every money document. On phones and tablets the top bar's links have less space between them, so the Money menu fits.

- Harness improved after invoices (`docs/IMPROVE.md`). A test the plan listed was left out for the second time (the money foundation's review found the same), so `AGENTS.md` now says to check every planned test file before the Finish phase. The review found nothing else Important. Its nits are fixed, except that the live preview loads the whole invoice on each change, which is left as it is for now.

## Next

- Multi-user and the four changes on `feat/further-changes` are merged into `master`. So is the change process. So is the search shortcut. The refresh icon is built and reviewed on `refresh-icon`. The sales funnel redesign is built and reviewed on `sales-funnel-redesign`. The CRM area is built on `crm-area`. Next: merge them into `master`, change the GitHub settings, do the checks by hand under "Not done", then create the service on Render.

## Requested changes

None.

