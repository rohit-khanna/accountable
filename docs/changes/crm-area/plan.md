# Plan: Put the CRM in an area of its own

Builds `intent.md` in this folder. The spec is in `docs/specs/data.md`, under "Code areas".

## Approach

Move the CRM's files into `backend/app/crm/` and `frontend/src/crm/`. Inside `crm/`, keep the folder names the code has today (`routes/`, `components/`, `forms/`, `pages/`, `lib/`). Split each file that mixes shared and CRM code into two files, one on each side. Change code only where shared code names the CRM today. No new packages are needed.

## Backend

Shared, at the top of `backend/app/`:

1. `records.py` keeps `ApiError`, `not_found`, `now_naive`, `change_marks`, `check_version`, `save_change` and `_has_changed`.
   - Today `_has_changed` picks the CRM loader that matches the table's name. Instead, `check_version` and `save_change` take a `load` argument: the function that loads the record as it is now, such as `get_deal`. Each call in the CRM's routes passes its loader. The reply stays the same.
2. `db.py` keeps the engine, `metadata`, `NameKey`, `migrate`, `get_conn` and `DbConn`. `_id`, `_created` and `_people` become `id_column`, `created_column` and `people_columns`, so the CRM can import them. The four tables move to `crm/tables.py`, on the same `metadata`.
3. `checks.py` (new) holds what any area's request models use: `blank_to_none` and `required` (from `schemas.py`), `is_valid_email` and `normalize_key` (from `rules.py`), the `Edit` model, and a `FRIENDLY` dict with the message for `version` only.
4. `timezones.py` gets the date helpers from `rules.py`: `utc_now`, `zone_or_default`, `today_in`, `to_utc_naive`, `utc_iso` and `local_date`. Callers use `timezones.utc_now()`, not `from ... import utc_now`, so the tests can still replace it to fix "today".
5. `auth.py`, `settings.py` and `web.py` stay as they are.
6. `main.py` is one of the two files that may import `crm/`:
   - It adds the routers from `crm/routes/`.
   - Start-up calls `is_new_database(conn)` and `seed(conn)` from `crm/sample_data.py` instead of naming `db.organizations` itself.
   - `validation_error` uses `{**checks.FRIENDLY, **crm.schemas.FRIENDLY}`.
7. `backend/migrations/env.py` imports `backend.app.main`, so every area's tables are on `metadata` when the `alembic` command runs on its own. It doesn't import `crm/` directly.

CRM, in `backend/app/crm/`:

8. `__init__.py` (empty) and `routes/__init__.py` (empty).
9. `routes/`: `activities.py`, `contacts.py`, `dashboard.py`, `deals.py`, `organizations.py` and `search.py`, moved from `routes/`. Only their imports change, plus the `load` argument in point 1.
10. `records.py`: `add_entry`, `_iso` and the loaders (`organization_list` to `organization_timeline`) from the old `records.py`.
11. `rules.py`: everything left in the old `rules.py`: stages, statuses, activity kinds, `is_open`, `move_kind`, `refused_message`, `furthest`, `allowed_statuses`, `status_can_change`, `is_late`, `follow_up_state`, `expected_revenue`, `month_key` and `last_months`.
12. `schemas.py`: the `Stage`, `Status` and `Kind` types, `FRIENDLY` without `version`, and every `*In` and `*Edit` model, `MoveIn`, `ReopenIn` and `DoneIn`.
13. `tables.py`: the four tables from `db.py`.
14. `sample_data.py`: the old `seed.py`, plus `is_new_database(conn)`, which holds the check that is in `main.py` today. `npm run seed` runs `python -m backend.app.crm.sample_data`. The command and what it does stay the same.

Removed: `backend/app/rules.py`, `backend/app/schemas.py`, `backend/app/seed.py` and `backend/app/routes/`.

## Frontend

Shared, at the top of `frontend/src/`:

1. `api.ts` keeps `ApiError` and `request`. It exports `get` and `edit` too, and keeps `api` with `timeZones` only.
2. `types.ts` keeps `Tracked` and `Zone`.
3. `components/Icons.tsx` keeps `Icon` (now exported), `IconProps`, `Logo`, `CheckIcon`, `CrossIcon`, `PlusIcon`, `MoreIcon`, `SearchIcon`, `RefreshIcon`, `SunIcon`, `MoonIcon`, `SystemIcon` and `WarningIcon`.
4. `components/Layout.tsx` takes `links` (each with `to`, `label`, `Icon` and `end`) and `search` (a React node) as props, in place of its own `LINKS` and `<SearchBox />`. It still draws `Today` and `UserMenu`. The page looks the same.
5. `components/RecordPage.tsx` keeps `RecordHeader`, `Detail` and `NotFound`.
6. `lib/save.ts` (new) holds `useSave` and `useRefresh` from `RecordDialogs.tsx`: saving a form with its version, and the choice to load the latest or save anyway.
7. These stay as they are: `ConfirmDialog`, `DataTable`, `FormDialog`, `PageTitle`, `Today`, `UserMenu`, `pages/SignIn`, and `lib/format`, `narrow`, `people`, `session`, `shortcut`, `supabase` and `theme`. So do `styles/` and `main.tsx`.
8. `App.tsx` is the other file that may import `crm/`. It imports the CRM's pages, `LINKS` and `SearchBox`, and passes `links={LINKS}` and `search={<SearchBox />}` to `Layout`.

CRM, in `frontend/src/crm/`:

9. `api.ts`: `export const api = { ...shared api, dashboard, search, organizations, ... }`, built on `request`, `get` and `edit`. CRM files import `api` from here, so their calls don't change.
10. `types.ts`: every type in today's `types.ts` except `Tracked` and `Zone`.
11. `links.ts`: the navigation links, moved from `Layout.tsx`.
12. `components/`: `Chips`, `DealCard`, `SearchBox`, `StageView` and `Timeline`, moved. `Icons.tsx` with `DashboardIcon`, `OrganizationIcon`, `PersonIcon`, `DealIcon`, `PipelineIcon`, `CallIcon`, `EmailIcon`, `NoteIcon`, `AppEntryIcon`, `kindLabel` and `KindIcon`, built on the shared `Icon`. `RecordDialogs.tsx` without `useSave` and `useRefresh`, which it imports from `lib/save.ts`. `EditableTimeline.tsx`, moved out of `RecordPage.tsx`.
13. `forms/`: all four forms, moved.
14. `pages/`: every page except `SignIn`, moved.
15. `lib/stages.ts`, moved.

## Tests

Tests move with the code they test. Only their imports and locations change, plus the new tests below.

Backend:

- Move to `backend/tests/crm/`, with an empty `__init__.py`: `test_conflicts`, `test_dashboard`, `test_deletes`, `test_people`, `test_records`, `test_search`, `test_seed`, `test_stage_changes`, `test_startup` and `test_timelines`. They import `conftest` with `from ..conftest import ...`.
- `test_rules.py` is split: the tests of the date helpers, emails and keys go to `test_dates_and_checks.py`, and the rest to `crm/test_rules.py`.
- `conftest.py` replaces `rules.utc_now` with `timezones.utc_now`. It needs no CRM import, as it makes records through the API.
- `test_migrations.py` imports `backend.app.main`, so the CRM's tables are on `metadata` even when it runs alone.
- `test_layout.py` (new) reads every `.py` file under `backend/` outside `backend/app/crm/` and `backend/tests/crm/`, with `ast`. It finds every `import` and `from ... import`, turns relative ones into full names, and fails on any that starts with `backend.app.crm`, outside `backend/app/main.py`. A second test gives the same function the text of a small example file that imports `crm/`, and checks that it is caught, both as a full and as a relative import.
- `test_routes.py` (new) checks that the app's list of methods and paths equals a list written out in the test, taken from the app before the move.

Frontend:

- Each CRM test moves with its file into `crm/`. `api.test.ts` moves to `crm/api.test.ts`, as it tests through the CRM's calls. `components/RecordDialogs.test.tsx` moves too.
- `test-utils.tsx` stays where it is. It makes CRM test data and renders `App`, so it is named in the layout test as allowed.
- `layout.test.ts` (new) reads every `.ts` and `.tsx` file under `src/` outside `src/crm/`. It finds the paths in `from '...'`, `import('...')` and `vi.mock('...')`, works out where each relative path points, and fails on any that points into `src/crm/`, outside `App.tsx` and `test-utils.tsx`. A second test gives the same function the text of a small example file, with each of the three kinds of import, and checks that all three are caught.
- `App.test.tsx`, `Layout.test.tsx` and the other shared tests stay where they are.

Checks:

- `npm run check` passes.
- The `ui-check` agent checks every page in light and dark mode. Then I ask you to check them in a real browser.

## Order of the work

1. Backend: shared files first (`checks.py`, `timezones.py`, `records.py`, `db.py`), then `crm/`, then `main.py`, `env.py` and `package.json`. Run the backend tests.
2. Backend tests: move, split, and add `test_layout.py` and `test_routes.py`. Write `test_routes.py`'s list from the app before moving anything.
3. Frontend: shared files first, then `crm/`, then `App.tsx`. Run the frontend tests and the type check.
4. Frontend tests: move, and add `layout.test.ts`.
5. `npm run format`, then `npm run check`.

## Risks

- A moved file that the tests don't load could keep a broken import. The type checkers (`tsc` and `ty`) catch these, as `npm run check` runs both.
- `npm run seed` changes its module path. A test runs `sample_data.main` the same way `test_seed` runs `seed.main` today.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`.

## Corrections

- Intent: I first looked for a `crm/` folder to move code out of. `master` has none: it is only on the course branches. You chose to make the split on `master`.
- Intent: the first draft listed the layout and top bar as shared, but `Layout.tsx` draws the CRM's links and search box. It also didn't say where the tables, the sample data and the friendly field names go, which mixed files there are, how the layout tests treat tests, or how to check that no API address changes. The reviewer caught this.
- Build: `layout.test.ts` first exported its helper, and Biome refuses exports from a test file. `npm run check` caught it.
- Build: the plan missed that the end-to-end tests in `e2e/` import the CRM's types from `frontend/src/types`. `npm run check` doesn't type-check `e2e/`, so I found it by reading the files.
- Build: `e2e/test-app.mts` still ran `python -m backend.app.seed`. The end-to-end tests caught it.
- Intent: the intent was committed on `master`, not on a branch. I had put `git switch -c crm-area` in the commands, but didn't say clearly that it mattered when the commit landed on `master`. You noticed it.
- Finish: the reviewer found that the "Code areas" section called the data table component "tables", which reads like the database tables, and said test helpers may import the CRM when only the frontend allows it. It also asked for a note that the layout tests read only import statements and relative paths.
