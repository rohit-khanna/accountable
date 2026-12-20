# Plan: sign-in, search and a user menu

This plan builds the change described in `intent.md`, following `docs/spec.md` and its area files, mainly `sign-in.md`, `search.md`, `layout.md` and `data.md`.

## Files that change

The files are in eight parts. **No file is in two parts**, so a different agent can build each part. When a part needs a line in another part's file, the owner of that file adds it. "Order of work" says when.

### What the parts agree on

Every part builds against these names, so nobody has to wait to see another part's code.

| Item | Agreement |
|---|---|
| Sign-in token | The browser sends `Authorization: Bearer <token>` on every `/api` request. A missing or bad token gets 401. |
| Record fields | Organizations, contacts, deals and timeline entries all return `added_by` (an email) and `version` (a whole number). `changed_by` is stored but not returned. |
| Edits | Each PUT body must include `version`. It is the version the form opened with, or `null` for "Save anyway". |
| Changed record | 409 with `{detail: "This record has changed since you opened it.", field: null, latest: <the record now>}` |
| Search | `GET /api/search?q=` returns `{organizations, contacts, deals}`. Each is `{total, results}`, and each result is `{id, name, organization_name}`. |
| Health check | `GET /health`, with no sign-in. It moves out of `/api`, because every API route refuses without a sign-in. |
| Test app ports | Web 5183, API 8010, stand-in for Supabase Auth 8020. |

### New dependencies

| Package | Why |
|---|---|
| `psycopg[binary]` | SQLAlchemy needs a driver to talk to Postgres. |
| `alembic` | Migrations, from the makers of SQLAlchemy. Hand-written migrations would need raw SQL and our own version tracking. |
| `pyjwt[crypto]` | Checks token signatures. The alternative is a call to Supabase on every request, which is slower. |
| `@supabase/supabase-js` | Supabase's own browser library. It handles signing in, keeping the session and renewing tokens. |

Search and the user menu need nothing new. The menu uses `@radix-ui/react-dropdown-menu`, which the app already has.

### Part A: setup and deployment

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add the three Python packages, and a `[tool.alembic]` section that points to `backend/migrations`. |
| `frontend/package.json`, `package-lock.json` | Add `@supabase/supabase-js`. |
| `package.json` | `dev` and `seed` read `.env` through `uv run --env-file .env`. New `build` builds the frontend, `start` runs the built app the way Render does, and `dev:test` runs `e2e/test-app.mts`. |
| `frontend/vite.config.ts` | Read only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, by their exact names, from the repo's `.env`. Under Vitest, read no `.env` and use made-up values. A build fails with a clear message if either is missing. Proxy `/health` as well as `/api`. |
| `render.yaml` (new) | One free web service with its build and start commands, `/health` as the health check, and the three settings marked `sync: false`, so Render asks for their values. |
| `.gitignore` | Ignore `e2e/.auth/`, where the end-to-end tests keep their signed-in state. |
| `.gitleaks.toml` | Skip `e2e/.auth/` and `frontend/dist/`. Both are git-ignored, and they hold a test token and the publishable key, which could fail the scan. |

The app's code never opens `.env`. Only the npm scripts read it, so the tests can't pick it up. `.github/workflows/ci.yml` doesn't change.

### Part B: backend

| File | Change |
|---|---|
| `backend/app/settings.py` (new) | Reads `DATABASE_URL` and `SUPABASE_URL` from the environment. If one is missing, the app stops and names it. |
| `backend/app/auth.py` (new) | `CurrentUser`: checks the token's signature against Supabase's public keys, and its expiry, issuer and audience, then returns the email. Allows only the ES256 algorithm. If the public keys can't be fetched it answers 503, not 401, so a network problem doesn't sign people out. |
| `backend/app/db.py` | Connect to `DATABASE_URL`. Turn on SQLite's foreign keys only for SQLite. Keep the connection pool small and check connections before use. Add `added_by`, `changed_by` and `version` to all four tables. Add `name_key` to contacts and deals, sorted the same way on both databases. Make the deal value a big integer, because Postgres integers are smaller than SQLite's. `create_tables` goes, as migrations replace it. |
| `backend/migrations/env.py`, `script.py.mako`, `versions/0001_create_tables.py` (new) | Create the tables. On Postgres, also turn on row level security with no policies, for our tables and Alembic's own. This one statement has to be raw SQL. |
| `backend/app/main.py` | Run the migrations at start, and load the sample data only if the tables weren't there before. Require a sign-in on every `/api` route, including `/api/time-zones`. Move the health check. Turn off FastAPI's public docs pages. Answer 409 "Someone else changed this at the same time. Try again." when two saves collide in the database. Add the search router in phase 2. |
| `backend/app/web.py` (new) | Serve `frontend/dist`: the files in `/assets`, and `index.html` for any other address. An unknown `/api` address is still a 404 in JSON. |
| `backend/app/records.py` | Return the new fields. Every timeline entry the app adds takes the person. One shared function saves an edit, sets `changed_by`, raises `version` and refuses an old version, all in one UPDATE. Lists are ordered by `name_key`. |
| `backend/app/schemas.py` | Edit models with a required `version` that may be `null`. |
| `backend/app/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Pass the person to every write. Check the version before any other rule, so the person sees "has changed" and not a confusing stage error. Deleting a record counts as a change to the records that lose their link to it. In `deals.py`, lock the rows a stage change touches, always in id order, and renumber a column in one batch. |
| `backend/app/seed.py` | Made-up people with example.com emails. Insert activities in one batch. Before wiping anything but SQLite, show the host, project ref and database name, never the password, and go on only if the project ref is typed. |
| `backend/tests/conftest.py` | Build one migrated SQLite file per run and copy it for each test. Sign in with a token signed by a key made for that run. |
| `backend/tests/tokens.py` (new) | Makes the key and the tokens, for `conftest.py` and for part G's stand-in. |
| `backend/tests/test_auth.py`, `test_settings.py`, `test_startup.py`, `test_migrations.py`, `test_web.py`, `test_people.py`, `test_conflicts.py` (new) | See "Proof". |
| `backend/tests/test_health.py`, `test_records.py`, `test_stage_changes.py`, `test_timelines.py`, `test_deletes.py`, `test_seed.py` | The new health address, `version` on edits, and the new checks in "Proof". |

### Part C: sign-in screen and app shell

| File | Change |
|---|---|
| `frontend/src/types.ts` | The new record fields and the search results. |
| `frontend/src/api.ts` | Send the token. On a 401, end the session. Carry `latest` on `ApiError`. Edits take a `version`. Add `search`. |
| `frontend/src/lib/supabase.ts` (new) | The one Supabase client. |
| `frontend/src/lib/session.ts` (new) | `startSession`, `useSession`, `signIn`, `signOut`. Signing out uses `scope: 'local'`, because Supabase's default signs the person out of every browser. |
| `frontend/src/pages/SignIn.tsx`, `frontend/src/styles/sign-in.css` (new) | The sign-in screen and its two messages. |
| `frontend/src/App.tsx` | Signed out, show the sign-in screen at every address and keep the address. |
| `frontend/src/main.tsx` | Read the saved session before the first draw. Clear loaded data on sign-out. In phase 3, start following the device's theme. |
| `frontend/src/components/Layout.tsx` | Phase 2: the top bar with the search box. Phase 3: the user menu, and the old toggle goes. |
| `frontend/src/styles/brand.css` | The top bar. Remove the toggle's styles in phase 3. The initials button and floating panels use color tokens that already exist. |
| `frontend/src/styles/tokens.test.ts` | Add any new text color pair. |
| `frontend/src/test-utils.tsx`, `frontend/src/test-setup.ts` | Tests start signed in. Sample records get the new fields. Add a stand-in for `matchMedia`, which jsdom lacks. |
| `frontend/src/lib/session.test.ts`, `frontend/src/api.test.ts`, `frontend/src/pages/SignIn.test.tsx` (new), `frontend/src/App.test.tsx` | See "Proof". |

### Part D: record screens

| File | Change |
|---|---|
| `frontend/src/components/RecordDialogs.tsx` | Send the version. When the record has changed, show the message with "Load the latest" and "Save anyway". |
| `frontend/src/components/FormDialog.tsx` | The message and its two buttons, shared by all four forms. |
| `frontend/src/components/Timeline.tsx` | "Added by ..." on every entry. |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | "Added by" in the details. |
| `frontend/src/pages/Dashboard.tsx` | "Added by ..." on each recent activity entry. |
| `frontend/src/components/RecordDialogs.test.tsx` (new), `frontend/src/components/Timeline.test.tsx`, and the page tests for the four pages above | See "Proof". |

The four form files should not need to change: the dialog around them handles the version.

### Part E: search

| File | Change |
|---|---|
| `backend/app/routes/search.py` (new) | Match on `name_key`, with `%` and `_` treated as plain characters. Return 5 per group and the total. |
| `backend/tests/test_search.py` (new) | See "Proof". |
| `frontend/src/components/SearchBox.tsx`, `SearchBox.test.tsx`, `frontend/src/styles/search.css` (new) | The box and its results panel. It waits 200 ms after the last key before it asks the backend. |
| `e2e/search.spec.ts` (new) | See "Proof". |

### Part F: user menu and theme

| File | Change |
|---|---|
| `frontend/src/components/UserMenu.tsx`, `UserMenu.test.tsx`, `frontend/src/styles/user-menu.css` (new) | The initials button, the three theme choices and "Sign out". |
| `frontend/src/lib/people.ts`, `people.test.ts` (new) | Initials from an email. |
| `frontend/src/lib/theme.ts`, `theme.test.ts` | Add System, the new default. Follow the device while the app is open. The storage key stays the same, so saved choices are kept. |
| `frontend/index.html` | The inline script follows the device when nothing, or System, is saved. |
| `frontend/src/components/Icons.tsx` | An icon for System. |
| `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.test.tsx` | Deleted. |
| `e2e/theme.spec.ts`, `e2e/user-menu.spec.ts` (new) | `theme.spec.ts` uses the menu instead of the toggle. See "Proof". |

### Part G: test app and end-to-end tests

| File | Change |
|---|---|
| `backend/tests/fake_supabase.py` (new) | A small local stand-in for Supabase Auth. It signs in any example.com email with one test password, and signs tokens with a key made each time it starts. |
| `e2e/test-app.mts` (new) | Loads sample data into `data/test.db`, then starts the stand-in, the backend and the frontend with fixed test settings. The end-to-end tests and `ui-check` both use it. |
| `e2e/playwright.config.ts` | Start the test app. Sign in once before the other tests. |
| `e2e/global-setup.ts` | Deleted. The test app loads the data. |
| `e2e/auth.setup.ts` (new) | Signs in through the real screen and saves the signed-in state. |
| `e2e/helpers.ts` | Its own `test`, with API calls that send the token, and which fails if a page asks for anything outside this computer. |
| `e2e/sign-in.spec.ts`, `e2e/people.spec.ts` (new) | See "Proof". |
| `e2e/dashboard.spec.ts`, `keyboard.spec.ts`, `pipeline.spec.ts`, `records.spec.ts`, `start.spec.ts`, `timeline.spec.ts`, `timezones.spec.ts` | Import `test` from `helpers.ts`. |
| `.claude/agents/ui-check.md` | Use `npm run dev:test` at http://localhost:5183, sign in as the test person, use the user menu for the theme, and check the sign-in screen too. |

The stand-in means the app has no secret test door. The deployed app trusts only the real Supabase project's keys, so test tokens don't work there.

### Part H: docs

| File | Change |
|---|---|
| `README.md`, `docs/TECH_STACK.md` | Supabase, Render, the settings and the new commands. |
| `docs/STATUS.md` | What was done, how to run it and the test results. |
| `docs/specs/dashboard.md` | Recent activity shows who added each entry. |
| `docs/specs/data.md` | `npm start` and `npm run dev:test`. |

## Order of work

`npm run check:quick` passes at the end of every step from step 4 on, and `npm run check` at the end of every phase. Each phase ends with a commit, after you confirm its message.

### Phase 1: sign-in and the database

1. **Baseline.** Run `npm run check` and time the unit tests, so any existing test over a second is known now.
2. **Part A**, alone, because every other part needs the packages and scripts. `render.yaml` can wait until step 7.
3. **Shared shapes.** Part C updates `types.ts`, `api.ts`, `test-utils.tsx` and `test-setup.ts`. Part B writes `tokens.py`.
4. **Four parts at the same time:**
   - **Part B**, in this order: settings, tables and migration; startup and seed; the token check; who added and changed; the version check; locks and batches; serving the built frontend.
   - **Part C:** the session, the sign-in screen and `App.tsx`.
   - **Part D:** "Added by" and the changed-record message.
   - **Part G:** the stand-in, the test app and the sign-in setup, then the existing tests.
5. **Join up.** Get every old end-to-end test passing while signed in, then add `sign-in.spec.ts` and `people.spec.ts`.
6. **First run on Supabase.** Run `npm run dev`. It creates the tables and loads the sample data. The project's public tables are empty today, so nothing is lost. You sign in with your own password, which no agent sees. Check that the publishable key can't read any table.
7. **Run it like Render.** Write `render.yaml`, then run `npm run build` and `npm start`, and sign in.

There is no sign-out button until phase 3. The theme toggle stays until then.

### Phase 2: search

8. **Part E** builds the route and the search box at the same time, against the agreed response.
9. **Part B** adds the search router to `main.py`. **Part C** adds the top bar with the search box to `Layout.tsx`.
10. **Part E** adds `search.spec.ts`. Try search once on Supabase, with accented letters.

### Phase 3: user menu

11. **Part F** builds the theme, the initials and the menu.
12. **Part C** puts the menu in the top bar, removes the toggle from `Layout.tsx` and `brand.css`, and starts the theme in `main.tsx`. Then **Part F** deletes the toggle's files.
13. **Part F** updates `theme.spec.ts` and adds `user-menu.spec.ts`.

### Wrap-up

14. Run the `ui-check` agent on every page and the sign-in screen, in both modes. Fix what it finds.
15. **Part H**, then `npm run check`, then the `reviewer` agent.
16. After the review fixes, follow `docs/IMPROVE.md`. You then create the service on Render and enter the three settings.

## Risks

1. **The tests run on SQLite but the app runs on Postgres.** A difference could pass every test and fail in use. Known ones are handled: upper and lower case, sort order, large numbers and foreign keys. The migration's Postgres SQL is also checked as text. Steps 6 and 10 check the rest by hand.
2. **The publishable key could open the records.** Supabase can expose tables in the public schema through its own web API. Row level security with no policies closes that. A unit test fails if a table is missing it, so a new table can't be forgotten. Step 6 checks it for real.
3. **Wiping the shared data.** `npm run seed` now points at everyone's records. It asks for the project ref to be typed. With no one there to type, it stops. The delete and the reload are one transaction, so a failure leaves the old data in place.
4. **Development and the deployed app share one database.** `.env` and Render will hold the same settings, so `npm run dev` works on the team's real records, and a new migration reaches them as soon as it is run. This is fine while the data is sample data. A second Supabase project for development would fix it later.
5. **Tests reaching Supabase.** The tests never read `.env`, and set their own values even if the shell has real ones. The end-to-end tests fail if a page asks for anything outside this computer.
6. **Slower database.** Each query now crosses the internet. The worst case is moving a card, which today runs one update for every card in the column, so it becomes one batch. Render's region should match Supabase's.
7. **Two people at once.** Two moves could use an old stage or block each other. Locking the rows in id order prevents both. SQLite ignores these locks, so this is checked by hand with two browsers on Supabase.
8. **Running out of connections.** Supabase's session pooler allows only a small number. Each running app keeps at most 5, so a laptop and Render fit together.
9. **A removed person keeps access for a while.** Supabase tokens can't be cancelled, so a person removed in the dashboard can go on until their token expires, an hour by default. Accepted for a small team.
10. **Signing keys.** The project signs with ES256 today, which was checked for this plan. Supabase's older shared-secret tokens are not supported, so don't switch the project back to them.
11. **Render's free plan.** The service sleeps when idle, so the first visit can take about a minute. The build needs both Python and Node: confirm in Render's docs that its Python service has Node before writing `render.yaml`. If not, use a Dockerfile and add it to part A.
12. **Old edit forms in open tabs.** After a deploy, a tab with the old code sends no `version` and gets an error until it is refreshed. Better than silently overwriting.
13. **The theme script is in two places,** `index.html` and `theme.ts`. An end-to-end test blocks the app's code and checks that the script alone gets it right, for a saved choice and for System.
14. **The local SQLite data stops being used.** `data/accountable.db` stays on disk and nothing reads it.

## Proof

### Unit tests: backend (pytest)

`test_auth.py`
- Every `/api` route answers 401 without a token. The test reads the routes from the app, so a new route can't be missed.
- 401 for a token that is expired, signed by another key, for another issuer or audience, without an email, or using the `none` or HS256 algorithm.
- A good token gives the person's email. An email in the body or a header is ignored.
- 503 when the public keys can't be fetched.

`test_settings.py`
- A missing setting is named in the error. A `postgresql://` address uses the new driver.

`test_startup.py`
- A new database gets its tables and the sample data. A second start adds nothing, even when every record was deleted.
- A start that fails while loading the sample data leaves no tables behind on the next try.

`test_migrations.py`
- The migrated tables match the ones in `db.py`.
- The Postgres SQL turns on row level security for every table.

`test_web.py`
- `/` and `/deals/5` give `index.html`. An unknown `/api` address gives a JSON 404. `/docs` and `/openapi.json` show nothing. An address with `..` can't reach other files.

`test_people.py`
- Each kind of record is added by the signed-in person, and a second person's edit changes `changed_by` but not `added_by`.
- Winning a deal marks the main contact as changed by that person. A reopened deal and every entry the app adds carry the person who caused them.
- Moving a card within its column doesn't count as a change.
- Deleting an organization, a contact or a deal marks the records that lose their link.

`test_conflicts.py`
- For each kind of record: an old version is refused with the latest record and nothing is saved, the current version saves, and `null` overwrites.
- A missing version is refused.
- An old form on a deal that someone else has won gets "This record has changed", not a stage error.
- Moving a deal and ticking a follow-up work without a version.

`test_search.py`
- Finds an organization, a contact and a deal by part of a name, in any case, including `É` and `é`. Spaces at either end are ignored.
- `%` and `_` match only themselves. An empty search gives nothing.
- Gives 5 results in name order with the right total, and the organization's name for contacts and deals.

`test_seed.py`
- Sample people have example.com emails.
- SQLite doesn't ask. For a Postgres address, the question shows the project ref and never the password. A wrong answer, an empty one or no keyboard stops it before it connects.

### Unit tests: frontend (Vitest)

- `session.test.ts`: signing in and out updates the app, and signing out is for this browser only.
- `api.test.ts`: the token is sent, a 401 ends the session, and a 503 doesn't.
- `SignIn.test.tsx`: a wrong password and a lost connection show their own messages, read out by screen readers. The button can't be pressed twice.
- `App.test.tsx`: signed out, any address shows only the sign-in screen. After signing in, that address's page opens.
- `RecordDialogs.test.tsx`: for all four forms, "Load the latest" replaces the fields, and "Save anyway" sends what is in the form now.
- `Timeline.test.tsx` and the page tests: "Added by" with the full email.
- `SearchBox.test.tsx`: groups, empty groups left out, "Showing 5 of 12", nothing found, a failed search, the arrow keys, Enter and Escape, and the count for screen readers. A slow old answer never replaces a newer one.
- `people.test.ts`: JD, J, and names with three parts or capitals.
- `theme.test.ts`: System is the default, follows the device as it changes, and stops following once Light or Dark is chosen. A saved light or dark is kept.
- `UserMenu.test.tsx`: the button's label, the marked choice, the keyboard, and signing out.

### End-to-end tests (Playwright)

- **All 53 existing tests pass signed in.** Only the theme tests are rewritten, to use the menu.
- `sign-in.spec.ts`: signed out, every page shows the sign-in screen and the API refuses. A wrong password shows the message. Signing in opens the address asked for, and a reload stays signed in. A token that stops working brings the sign-in screen back.
- `people.spec.ts`: two people in two browsers. Each record and entry shows who added it. When both edit the same record, the second gets the warning, and both choices work.
- `search.spec.ts`: from any page, find an organization, a contact and a deal by part of a name in any case, with the mouse and with the keyboard only.
- `user-menu.spec.ts`: the menu is on every page, the initials are right, it works with the keyboard alone, and signing out returns to the sign-in screen.
- `theme.spec.ts`: System follows the device, live. A choice is kept after a reload and after signing out, and the sign-in screen follows it. There is no flash of the other mode.

### By hand

| Check | Success criterion |
|---|---|
| `npm run check` passes with `.env` in place and with it moved away (you move it, as agents may not touch it) | 1 |
| Every unit test takes under a second on this computer (`pytest --durations` and Vitest's report) | Constraint |
| On Supabase: every section works, two browsers move and edit the same deal, and search finds accented names | 2, 3, 4 |
| On Supabase: the publishable key alone can't read any table, and Supabase's security advisor shows nothing serious | 2 |
| `npm run seed` names the right project, and a wrong answer changes nothing | Constraint |
| `npm run build` and `npm start`, signed in against Supabase | 6 |
| `ui-check` on every page, in both modes, with no console errors | 5 |
