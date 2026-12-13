# Plan: the Accountable MVP

This plan builds what `docs/changes/mvp/intent.md` and `docs/spec.md` describe, with the stack in `docs/TECH_STACK.md`. The spec leaves the data model, the API and the libraries to this plan, so they are decided here, inside "Files that change".

## 1. Files that change

### Root

| File | What it holds |
|---|---|
| `package.json` | npm workspace (`frontend`), dev dependencies `concurrently` and `@playwright/test`. Scripts: `dev` (backend and frontend together), `seed` (`uv run python -m backend.app.seed`), `test` (pytest, then Vitest, then Playwright; stops at the first failure). |
| `pyproject.toml`, `uv.lock` | Python 3.12 project. Dependencies: `fastapi`, `uvicorn`, `sqlalchemy`, `tzdata` (time zones on Windows). Dev: `pytest`, `httpx`. Added with `uv add`. |
| `.gitignore` | Add `data/*.db`, `test-results/`, `playwright-report/`, `frontend/dist/`. |

### Backend: `backend/`

| File | What it holds |
|---|---|
| `app/main.py` | FastAPI app, routers under `/api`, creates tables and seeds when the database is new. |
| `app/db.py` | SQLAlchemy Core engine and tables. Database path from the `ACCOUNTABLE_DB` env var, default `data/accountable.db`. Foreign keys switched on. |
| `app/rules.py` | Pure business rules, no database: stage list and usual probabilities, open/closed, allowed moves, status order, name/email normalizing, "today" in a time zone, late and overdue checks. |
| `app/timezones.py` | The 13 allowed zones (IANA names) and the default, `America/New_York`. |
| `app/schemas.py` | Pydantic models for requests and responses, with field validation. |
| `app/routes/organizations.py` | List (with contact and open-deal counts), get (with contacts, deals, combined timeline), create, update, delete (with delete preview counts). |
| `app/routes/contacts.py` | Same shape. Status can only move forward on update. Timeline: own activities, logged activities on deals where they are main contact, and app entries about them. |
| `app/routes/deals.py` | Same shape, plus `POST /deals/{id}/move` (stage and place in column) and `POST /deals/{id}/reopen` (stage, optional form values). All stage changes go through one function. |
| `app/routes/activities.py` | Create, update, delete logged activities; mark a follow-up done. App entries are refused for edit and delete. |
| `app/routes/dashboard.py` | One `GET /dashboard` with key figures, revenue by month, won/lost by month, funnel, follow-ups (overdue, next 10 days) and the 10 newest timeline entries. |
| `app/seed.py` | Builds the sample data relative to today, with a fixed random seed. Runs on a new database and from `npm run seed`. |
| `tests/` | pytest files (see Proof). `conftest.py` gives each test a fresh temp database and a fixed "today". |

**Tables** (all with integer ids and `created_at`):

- `organizations`: name, name_key (lower-cased, trimmed, unique), website, industry, notes, time_zone.
- `contacts`: name, email, email_key (unique when not null), phone, job_title, organization_id (null on org delete), status.
- `deals`: name, organization_id (cascade delete), stage, value, probability, planned_close_date, actual_close_date, main_contact_id (null on contact delete), reopened_from_id (null on deal delete), position (order within its column), stage_changed_at, furthest_stage (for the funnel).
- `activities`: kind (`note`, `call`, `email`, `system`), contact_id or deal_id (exactly one), description, happened_at (UTC), follow_up_date, done. `system` rows are the read-only entries the app adds.

Late, overdue, expected revenue and days in stage are worked out by the backend and returned with each record, so the frontend never computes "today" itself.

### Frontend: `frontend/`

Libraries: `react-router` (pages and addresses), `@tanstack/react-query` (loading and refreshing data), `@tanstack/react-table` (tables), `recharts` (charts), `@dnd-kit/core` and `@dnd-kit/sortable` (pipeline, with keyboard support), `@radix-ui/react-dialog` and `@radix-ui/react-dropdown-menu` (accessible dialogs and menus), `@fontsource` packages for the three brand fonts (works offline). Dev: `vitest`, `@testing-library/react`, `jsdom`.

| File | What it holds |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html` | Vite + React + TypeScript. Dev server proxies `/api` to the backend. |
| `src/main.tsx`, `src/App.tsx` | Routes for the five sections and three record pages, inside the layout. |
| `src/api.ts`, `src/types.ts` | Typed calls to the backend and the shared record types. |
| `src/lib/format.ts` | Money ("$12,500"), dates and date-times with the zone's short name, using `Intl`. |
| `src/lib/stages.ts` | Stage order, colors, usual probabilities and allowed moves (mirrors `rules.py` for the UI). |
| `src/styles/brand.css` | Brand colors, fonts, chips, focus outline. |
| `src/components/Layout.tsx` | Left menu bar. |
| `src/components/DataTable.tsx` | Shared table: search, sort, add, edit, delete, empty state. |
| `src/components/ConfirmDialog.tsx`, `FormDialog.tsx` | Delete, reopen and form dialogs. |
| `src/components/Chips.tsx` | Stage, status, late, overdue and days-in-stage chips. |
| `src/components/Timeline.tsx` | Timeline list with icons, follow-ups, edit/delete for logged activities only. |
| `src/forms/OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx`, `ActivityForm.tsx` | The four forms, with the rules from spec section 8. |
| `src/pages/Dashboard.tsx` | Layout from mockup option G, with Recharts charts and the funnel. |
| `src/pages/Organizations.tsx`, `Contacts.tsx`, `Deals.tsx` | Tables. |
| `src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | Record pages. |
| `src/pages/Pipeline.tsx` | Board, columns, cards, details panel, card menu, add in column. |
| `src/**/*.test.ts(x)` | Vitest files (see Proof). |

### End-to-end: `e2e/`

| File | What it holds |
|---|---|
| `playwright.config.ts` | Uses installed Chrome (`channel: 'chrome'`). `webServer` starts the backend on its own port with `ACCOUNTABLE_DB=data/test.db`, and the frontend pointing at it. |
| `global-setup.ts` | Resets the test database to the sample data before the run. |
| `*.spec.ts` | One file per area (see Proof). |

### Docs

- `docs/STATUS.md`: how to run, seed and test the app; what is done.

`README.md` is not touched.

## 2. Order of work

Each step ends with its tests passing and a short entry in `docs/STATUS.md`.

1. **Scaffold.** Root `package.json`, `pyproject.toml`, empty FastAPI app with `/api/health`, Vite app showing a page, `npm run dev` and `npm test` working with one trivial test in each of pytest, Vitest and Playwright.
2. **Database and rules.** Tables in `db.py`, `rules.py`, `timezones.py`, with their unit tests.
3. **Sample data.** `seed.py` and `npm run seed`. Check the counts and spread match spec section 13.
4. **API for records.** Organizations, contacts, deals, activities: create, read, update, delete, duplicates, status rule, delete rules with their timeline entries.
5. **Stage changes.** One stage-change function for move, card menu and edit form; reopening; Won to Lost refused; positions in columns.
6. **Dashboard API.** All figures from spec section 10, using each record's time zone.
7. **Frontend base.** Layout, brand styles, fonts, routing, API client, formatters.
8. **Tables and forms.** The three tables and four forms, then the three record pages with timelines.
9. **Pipeline.** Board, totals, drag and drop, card menu, details panel, add in column, reopen dialog.
10. **Dashboard.** Key figures, charts, funnel, follow-ups, recent activity, matched against mockup option G.
11. **End-to-end tests.** Fill in the Playwright specs for every success criterion.
12. **Polish and check.** Keyboard pass, contrast pass, the four browsers, then a full walkthrough by hand as a salesperson would (success criterion 11).

## 3. Risks

| Risk | How we handle it |
|---|---|
| Time zones: "today", overdue, late and month buckets are wrong near midnight or daylight saving changes. | All "today" logic lives in `rules.py`, takes the time zone and a clock as inputs, and is unit tested at the edges (just before and after midnight, DST start and end, Kolkata's half-hour offset). |
| Time zones missing on Windows. | Add `tzdata` so `zoneinfo` works everywhere. |
| Short zone names differ by browser (for example "GMT+5:30" vs "GMT+05:30"). | Use `Intl` `timeZoneName: 'short'` as the spec says; tests check that a zone name is present, not its exact text for non-US zones. |
| Stage rules drift between the pipeline, card menu and edit form. | One backend function does every stage change. The frontend only asks; it never applies rules itself. |
| Card order after drag is lost or jumps. | Store `position` per deal; the move endpoint renumbers the column in one transaction. The board updates at once and refetches after. |
| Cancelled reopen leaves the card in the wrong column. | The board keeps the old order until the user confirms; cancel restores it. Covered by an e2e test. |
| Sample data looks stale or breaks tests on some days. | Dates are relative to the load day. Unit tests fix "today"; e2e tests compare against the API, not hard-coded numbers. |
| Tests touch the user's data. | Tests always set `ACCOUNTABLE_DB` to their own file; the backend refuses to start tests without it. |
| E2E tests flaky because they share one database. | Each test creates records with unique names and only checks those, apart from read-only checks on the sample data. |
| Drag and drop is hard to test and to use by keyboard. | Card menu covers keyboard use (spec requirement). dnd-kit's keyboard sensor is a bonus. E2E tests use both drag and the menu. |
| Dashboard charts are hard to style to the mockup (hatched month, center line). | Recharts supports SVG patterns and custom shapes. The funnel is plain HTML bars, not a chart. |
| Fonts need the internet. | Bundle them with `@fontsource`. |
| Scope creep. | Only what the spec lists. Anything else goes to "Next" in `docs/STATUS.md`. |

## 4. Proof

### Unit tests: backend (pytest)

- `test_rules.py`: usual probability per stage; open and closed; allowed moves (Won to Lost refused, closed to open means reopen); status only moves forward; name and email normalizing; late (open and planned date before today, never late with no date); overdue and the 10-day window; "today" in each zone around midnight and DST.
- `test_records.py`: create, read, update, delete for each kind, including editing and deleting a logged activity and marking a follow-up done; required fields; duplicate org names and contact emails refused with a clear message, ignoring case and spaces; invalid email refused; value must be a whole number, zero or more; probability 0 to 100; org time zone must be in the list, US Eastern by default; activity's contact or deal can't be changed after.
- `test_stage_changes.py`: probability resets on stage change and a hand-set one is kept until then; "Moved from X to Y" entry added; Won/Lost sets actual close date to today in the org's zone; Won makes the main contact a customer with an entry; reopen creates a linked deal with copied fields, usual probability, no close dates, "Reopened from" entry, at the top of its column, old deal unchanged; reopen from the form uses the form's values; positions after moving within and between columns; new deals from "Add deal" and the card menu go to the top; days in stage counted from the last stage change, or from creation; column and board totals (Won and Lost not counted in the board's).
- `test_deletes.py`: organization (contacts kept without org and get an entry; deals and their activities gone); contact (deals kept without main contact and get an entry; own activities gone; activities on their deals kept); deal (activities gone; reopened deals lose the link and get an entry); delete preview counts match.
- `test_timelines.py`: newest first; contact timeline includes logged activities on deals where they are main contact and follows a change of main contact; organization timeline combines contacts and deals; app entries can't be edited or deleted.
- `test_dashboard.py`: with a small fixed data set and fixed "today": key figures, 12 months of revenue and won/lost by actual close date in each org's zone, funnel by furthest stage, overdue and upcoming follow-ups, 10 newest entries.
- `test_seed.py`: counts near the spec's numbers; every status, stage and activity type present; at least one late deal, one reopened deal, overdue and upcoming follow-ups, and non-US zones.

### Unit tests: frontend (Vitest)

- `format.test.ts`: money in full with "$" and commas; dates and date-times include a zone name.
- `stages.test.ts`: move options offered for open, Won and Lost deals.
- `DataTable.test.tsx`: search filters across text columns ignoring case; clicking a heading sorts ascending then descending, with an arrow; empty state.
- `ContactForm.test.tsx`: status list offers only the current and later statuses; any status allowed for a new contact; required name; invalid email message.
- `DealForm.test.tsx`: picking a stage fills in its probability; the organization's contacts are listed first; a contact from another organization shows the warning; actual close date hidden for open deals; a closed deal offers its own stage and the open stages only.
- `ActivityForm.test.tsx`: "when it happened" defaults to now; Done shown only with a follow-up date.
- `Timeline.test.tsx`: app entries have no Edit or Delete; overdue follow-ups show the "Overdue" chip; the source record is shown on another record's timeline.
- `Chips.test.tsx`: each chip has its text, not only a color (stage, status dots, late, overdue).

### End-to-end tests (Playwright, installed Chrome)

Each file maps to the success criteria in `docs/changes/mvp/intent.md`:

- `start.spec.ts` (1): app opens on the dashboard with sample data on every section; menu bar highlights the current page; each record page has its own address, and back and refresh work; linked names open their records; no console errors on any page.
- `records.spec.ts` (2, 3, 8): add, search, sort, edit, delete for organizations, contacts and deals; changes stay after reload; delete dialogs show the right counts and the linked entries appear; contact status filter; record pages show linked records and the combined org timeline; duplicates refused; status can't move back; main contact warning; late deals show the "Late" tag in the Deals table and on the deal page.
- `pipeline.spec.ts` (4): drag between columns changes stage and probability, shown in the deals table; drop within a column keeps its place after reload; board and column totals update at once; add in a column; late chip; card menu move; reopen a Won deal asks first, cancel changes nothing, confirm creates a linked deal; Won to Lost refused with a message and the card goes back; days-in-stage chip; hovering or focusing a card opens the details panel (to the left in Won and Lost).
- `timeline.spec.ts` (5): log an activity with a follow-up on a contact and a deal; newest first; edit and delete a logged activity (delete dialog names it); stage-change entries from drag, menu and form; app entries have no edit or delete; deal activity shows on its main contact; winning makes the contact a customer; follow-up shows on the dashboard and can be marked done there.
- `dashboard.spec.ts` (6, 7): figures match the API; winning a deal and adding a follow-up change the dashboard; line chart, bar chart and pipeline visual present; current month labeled "so far" and the best month labeled; recent activity shows 10 entries that link to their records.
- `timezones.spec.ts` (9): dates show a zone name; a record in a non-US org uses that org's "today".
- `keyboard.spec.ts` (10): main flows done with keyboard only (add a record, move a deal by the card menu, confirm a dialog, mark a follow-up done); dialogs trap focus and close on Escape.
- `npm run seed` is checked by the reset step in `global-setup.ts`.

### By hand (criteria 7, 10, 11)

Run `npm run dev`, then use every section and action as a salesperson would in Chrome, Edge, Firefox and Safari, compare the dashboard and pipeline with mockup option G, check contrast, and confirm no console errors. Record the result in `docs/STATUS.md`.

### Spec coverage

Every rule in `docs/spec.md`, and where it is checked. Tick each row when its test passes. Backend test files are in `backend/tests/`, frontend ones beside their source in `frontend/src/`, and end-to-end ones in `e2e/`. "Hand" means the check by hand above.

**Decisions made after reading the intent**

| # | Rule | Checked in |
|---|---|---|
| D1 | No direct move between Won and Lost | `test_rules.py`, `test_stage_changes.py`, `stages.test.ts`, `pipeline.spec.ts` |
| D2 | Reopen from the edit form uses the form's values | `test_stage_changes.py`, `timeline.spec.ts` |
| D3 | Won and Lost column totals don't count toward the board's | `test_stage_changes.py`, `pipeline.spec.ts` |
| D4 | Deleting a deal unlinks deals reopened from it, with an entry | `test_deletes.py` |
| D5 | A contact's timeline follows a change of main contact | `test_timelines.py` |
| D6 | 13 time zones in the list | `test_records.py` |
| D7 | Follow-up and close dates are dates; "when it happened" is a date and time, now by default | `test_records.py`, `ActivityForm.test.tsx` |
| D8 | Recent activity shows the 10 newest entries, linked to their records | `test_dashboard.py`, `dashboard.spec.ts` |
| D9 | No planned close date means never late | `test_rules.py` |
| D10 | Zones show the browser's short name | `format.test.ts`, `timezones.spec.ts` |
| D11 | Late card marked by its chip only | `pipeline.spec.ts`, Hand |
| D12 | A deal reopened by dragging goes to the top of the column | `test_stage_changes.py`, `pipeline.spec.ts` |

**1. Records and rules**

| # | Rule | Checked in |
|---|---|---|
| R1 | Organization name required and unique, ignoring case and spaces | `test_records.py`, `records.spec.ts` |
| R2 | Organization time zone from the list, US Eastern by default | `test_records.py` |
| R3 | Contact name required; email valid and unique when given | `test_records.py`, `ContactForm.test.tsx`, `records.spec.ts` |
| R4 | Contact status only moves forward; a new contact can start at any status | `test_rules.py`, `test_records.py`, `ContactForm.test.tsx`, `records.spec.ts` |
| R5 | Contact time zone is its organization's, or US Eastern | `test_rules.py` |
| R6 | Deal name, organization, stage and value required; value whole dollars, zero or more | `test_records.py` |
| R7 | Probability 0 to 100, set from the stage, can be changed by hand | `test_records.py`, `DealForm.test.tsx` |
| R8 | Actual close date only for Won and Lost, hidden for open deals | `test_stage_changes.py`, `DealForm.test.tsx` |
| R9 | "Reopened from" set by the app, not editable | `test_stage_changes.py` |
| R10 | Expected revenue is value times probability | `test_rules.py` |
| R11 | Late: open and planned close date before today in the org's zone | `test_rules.py` |
| R12 | Activity type, related record, description and time required; related record can't change | `test_records.py` |
| R13 | Activity time zone is its contact's or deal's | `test_rules.py` |
| R14 | App entries are read-only | `test_timelines.py`, `Timeline.test.tsx`, `timeline.spec.ts` |

**2. Stage changes**

| # | Rule | Checked in |
|---|---|---|
| S1 | Same rules on the pipeline, card menu and edit form | `test_stage_changes.py`, `timeline.spec.ts` |
| S2 | Probability reset to the new stage's usual value | `test_stage_changes.py`, `pipeline.spec.ts` |
| S3 | "Moved from X to Y" entry added | `test_stage_changes.py`, `timeline.spec.ts` |
| S4 | Won or Lost sets the actual close date to today | `test_stage_changes.py` |
| S5 | Won makes the main contact a customer, with an entry | `test_stage_changes.py`, `timeline.spec.ts` |
| S6 | Reopening asks first; cancel changes nothing and the card goes back | `pipeline.spec.ts` |
| S7 | Reopened deal copies fields, usual probability, no close dates, linked, with an entry, old deal unchanged | `test_stage_changes.py`, `pipeline.spec.ts` |
| S8 | Won to Lost refused with a short message | `pipeline.spec.ts` |

**3. Deletes**

| # | Rule | Checked in |
|---|---|---|
| X1 | Every delete asks first and names what happens, with counts | `test_deletes.py` (counts), `records.spec.ts` |
| X2 | Organization: contacts kept and get an entry; deals and activities deleted | `test_deletes.py`, `records.spec.ts` |
| X3 | Contact: deals kept and get an entry; own activities deleted; deal activities kept | `test_deletes.py`, `records.spec.ts` |
| X4 | Deal: activities deleted | `test_deletes.py` |
| X5 | Activity delete dialog names the activity | `timeline.spec.ts` |
| X6 | App entries are deleted with their record | `test_deletes.py` |

**4. Dates and time zones**

| # | Rule | Checked in |
|---|---|---|
| T1 | "Today", overdue, late and actual close date use the record's zone, with DST | `test_rules.py`, `test_stage_changes.py`, `timezones.spec.ts` |
| T2 | Every date and time on screen shows its zone | `format.test.ts`, `timezones.spec.ts` |
| T3 | Changing an org's zone changes how dates are worked out, not stored dates | `test_rules.py` |

**5. Layout and navigation**

| # | Rule | Checked in |
|---|---|---|
| N1 | Menu bar with five links; current page highlighted | `start.spec.ts`, Hand |
| N2 | Opens on the dashboard | `start.spec.ts` |
| N3 | Each record has its own address; back and refresh work | `start.spec.ts` |
| N4 | Linked record names are links everywhere | `start.spec.ts` |
| N5 | From 1280 px wide, light mode | Hand |

**6. Tables**

| # | Rule | Checked in |
|---|---|---|
| B1 | Search as you type across text columns, ignoring case | `DataTable.test.tsx`, `records.spec.ts` |
| B2 | Sort by heading, ascending then descending, with an arrow | `DataTable.test.tsx`, `records.spec.ts` |
| B3 | Add, Edit and Delete on each table | `records.spec.ts` |
| B4 | Empty state when nothing matches | `DataTable.test.tsx` |
| B5 | Columns as listed for each table | `records.spec.ts` |
| B6 | Contacts status filter works with search | `records.spec.ts` |
| B7 | Late deals show a "Late" tag in the Deals table | `records.spec.ts` |
| B8 | 5,000 records stay fast | Hand (with a temporary large data set) |

**7. Record pages and timelines**

| # | Rule | Checked in |
|---|---|---|
| P1 | Organization page: details, contacts, deals, combined timeline | `test_timelines.py`, `records.spec.ts` |
| P2 | Contact page: details, deals as main contact, timeline, "Log activity" | `test_timelines.py`, `records.spec.ts`, `timeline.spec.ts` |
| P3 | Deal page: details, "Reopened from" link, "Late" tag, timeline, "Log activity" | `records.spec.ts`, `timeline.spec.ts` |
| P4 | Timeline newest first, by when it happened | `test_timelines.py`, `timeline.spec.ts` |
| P5 | Entry shows type icon, description, time with zone, and source record | `Timeline.test.tsx` |
| P6 | Follow-up shows date, Done checkbox, "Overdue" tag | `Timeline.test.tsx`, `timeline.spec.ts` |
| P7 | Logged activities can be edited and deleted | `test_records.py`, `timeline.spec.ts` |

**8. Forms**

| # | Rule | Checked in |
|---|---|---|
| F1 | Forms in a dialog; required fields marked; errors beside the field | `ContactForm.test.tsx`, Hand |
| F2 | Duplicate message, such as "An organization called Acme Corp already exists." | `test_records.py`, `records.spec.ts` |
| F3 | Deal form: stage fills probability; org's contacts first; other-org warning; closed deal stage options | `DealForm.test.tsx`, `records.spec.ts` |
| F4 | Contact form: current and later statuses only | `ContactForm.test.tsx` |
| F5 | Activity form fields; Done only with a follow-up date | `ActivityForm.test.tsx` |

**9. Pipeline**

| # | Rule | Checked in |
|---|---|---|
| L1 | Six columns in order, each scrolls on its own | `pipeline.spec.ts`, Hand |
| L2 | Board totals of open deals; column count, total and expected revenue | `test_stage_changes.py`, `pipeline.spec.ts` |
| L3 | Card shows name, org, value, probability, close date with zone, main contact | `pipeline.spec.ts` |
| L4 | Days-in-stage chip on open cards; "Late" chip on late cards | `test_stage_changes.py`, `pipeline.spec.ts` |
| L5 | Details panel on hover or focus, to the left in Won and Lost | `pipeline.spec.ts` |
| L6 | Drop anywhere, stays after refresh; totals update at once | `test_stage_changes.py`, `pipeline.spec.ts` |
| L7 | Card menu "Move to"; moved deal goes to the top | `test_stage_changes.py`, `pipeline.spec.ts`, `keyboard.spec.ts` |
| L8 | "Add deal" in a column at that stage, at the top | `test_stage_changes.py`, `pipeline.spec.ts` |
| L9 | Cards reachable with Tab | `keyboard.spec.ts` |

**10. Dashboard**

| # | Rule | Checked in |
|---|---|---|
| G1 | Key figures: open pipeline, expected revenue, won this month and last month | `test_dashboard.py`, `dashboard.spec.ts` |
| G2 | Revenue by month, last 12 months; "so far" and best-month labels; 12-month total | `test_dashboard.py`, `dashboard.spec.ts`, Hand |
| G3 | Deals won and lost by month, with totals | `test_dashboard.py`, `dashboard.spec.ts` |
| G4 | Funnel by furthest stage reached, with share of value moved on | `test_dashboard.py`, `dashboard.spec.ts` |
| G5 | Follow-ups: overdue and next 10 days, not done, in the record's zone; mark done | `test_dashboard.py`, `timeline.spec.ts` |
| G6 | Months by actual close date in the org's zone | `test_dashboard.py` |
| G7 | Figures update after a win or a new follow-up | `dashboard.spec.ts` |
| G8 | Layout matches mockup option G | Hand |

**11. Look and feel**

| # | Rule | Checked in |
|---|---|---|
| V1 | Fonts, surfaces, colors, menu bar, pipeline headers, as in the brand | Hand |
| V2 | Money shown in full with "$", in JetBrains Mono | `format.test.ts`, Hand |
| V3 | Chips say their meaning in text, not only color | `Chips.test.tsx` |
| V4 | Chip and text colors meet the contrast table | Hand |

**12. Accessibility and browsers**

| # | Rule | Checked in |
|---|---|---|
| A1 | Everything works with the keyboard, with a visible focus outline | `keyboard.spec.ts`, Hand |
| A2 | Every control has a label; icons have text alternatives | `keyboard.spec.ts` (finds controls by label), Hand |
| A3 | Dialogs trap focus, close on Escape, return focus | `keyboard.spec.ts` |
| A4 | Chrome, Edge, Firefox and Safari, no console errors | `start.spec.ts` (Chrome), Hand (all four) |

**13. Data, commands and sample data**

| # | Rule | Checked in |
|---|---|---|
| C1 | Every change saved, still there after refresh and restart | `records.spec.ts`, `pipeline.spec.ts`, Hand (restart) |
| C2 | `npm run dev`, `npm run seed`, `npm test` work | `global-setup.ts`, Hand |
| C3 | Tests use their own database | `conftest.py`, `playwright.config.ts` |
| C4 | Sample data counts, spread and relative dates | `test_seed.py` |
| C5 | Works offline; fonts bundled | Hand |
