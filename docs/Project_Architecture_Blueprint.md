# Architecture blueprint: Accountable

Generated on 2026-12-19 from the code at commit `cb46aab`. It describes how the code is built and how to extend it. For what the product does, see `docs/spec.md`. If this file and the code disagree, the code is right: please update this file.

## 1. Summary

| Question | Answer |
|---|---|
| Style | A layered monolith with a single-page frontend, deployed as one web service |
| Frontend | React 19, TypeScript, Vite, TanStack Query, React Router, Radix UI, dnd-kit, Recharts |
| Backend | Python 3.12, FastAPI, SQLAlchemy Core, Pydantic, Alembic |
| Data | Postgres on Supabase. The tests use SQLite. |
| Sign-in | Supabase Auth in the browser. The backend checks the token. |
| Hosting | Render, described in `render.yaml` |

The principles that show in the code:

- **The backend decides.** It holds the business rules and works out the figures. The frontend copies a few rules only to know what to ask the person.
- **Plain functions over classes.** There are no service or repository classes and no ORM models.
- **One transaction per request.** A request saves everything or nothing.
- **One source for each fact**, with a test to keep the copies in step where a copy is needed.
- **Popular libraries over custom code** (`docs/TECH_STACK.md`).

## 2. Diagrams

### System context

```mermaid
flowchart LR
  person([Sales team member])
  subgraph render[Render: one web service]
    app[FastAPI<br/>API and built frontend]
  end
  subgraph supabase[Supabase]
    auth[Auth]
    db[(Postgres)]
  end
  browser[React app in the browser]
  person --> browser
  browser -->|pages and /api, with a token| app
  browser -->|sign in, renew token| auth
  app -->|fetch public keys| auth
  app -->|SQLAlchemy and psycopg| db
```

The browser never reads records from Supabase. It uses Supabase for signing in only.

### Backend modules

An arrow means "imports". The CRM is in `crm/`, and the code any area needs is at the top of `backend/app/`. To keep the diagram readable, it leaves out `timezones.py` and the imports of `main.py` other than the main ones.

```mermaid
flowchart TD
  main[main.py] --> routes[crm/routes/*]
  main --> web[web.py]
  main --> sample[commands.py]
  sample --> crmsample[crm/sample_data.py]
  routes --> auth[auth.py]
  routes --> schemas[crm/schemas.py]
  routes --> crmrecords[crm/records.py]
  routes --> records[records.py]
  routes --> tables[crm/tables.py]
  routes --> rules[crm/rules.py]
  schemas --> checks[checks.py]
  crmrecords --> records
  crmrecords --> tables
  crmrecords --> rules
  tables --> db[db.py]
  auth --> records
  web --> records
  auth --> settings[settings.py]
  sample --> tables
  sample --> settings
  db --> settings
```

### Frontend modules

```mermaid
flowchart TD
  main[main.tsx] --> app[App.tsx]
  app --> pages[crm/pages/*]
  app --> layout[components/Layout]
  app --> search[components/SearchBox]
  pages --> dialogs[crm/components/RecordDialogs]
  pages --> shared[components: tables, record pages, page titles]
  pages --> crmapi[crm/api.ts]
  dialogs --> forms[crm/forms/*]
  dialogs --> save[lib/save.ts]
  dialogs --> crmapi
  forms --> field[components/FormDialog]
  search --> api
  crmapi --> api[api.ts]
  api --> session[lib/session.ts]
  session --> supabase[lib/supabase.ts]
```

### Saving an edit

```mermaid
sequenceDiagram
  participant F as Form
  participant A as api.ts
  participant R as Route
  participant D as Database
  F->>A: save(input, version)
  A->>R: PUT with token and version
  R->>R: check token and fields
  R->>D: read the record
  alt version is old
    R-->>F: 409 with the latest record
    F->>F: offer "Load the latest" or "Save anyway"
  else version is current
    R->>D: UPDATE where id and version match
    R->>D: commit
    R-->>A: 200 with the record
    F->>F: load all data again, close the dialog
  end
```

## 3. Backend components

Shared, at the top of `backend/app/`:

| File | Responsibility |
|---|---|
| `main.py` | Creates the app, adds each area's routes, runs migrations at start, turns errors into replies, puts the sign-in check on every `/api` route |
| `records.py` | `ApiError`, `not_found`, and saving a change with its version: `check_version`, `save_change`, `change_marks` |
| `checks.py` | Checks any area's request models use: required fields, blank text, emails, name keys, and the `Edit` model |
| `timezones.py` | The time zones, and dates in them, such as `today_in` and `utc_now` |
| `db.py` | Engine, migrations, the per-request transaction (`DbConn`) and the columns every table has |
| `auth.py` | Checks the Supabase token and gives the person's email (`CurrentUser`) |
| `settings.py` | Reads the settings from the environment |
| `web.py` | Serves `frontend/dist`. It is added last, because it answers any address the other routes don't. |

The CRM, in `backend/app/crm/`:

| File | Responsibility |
|---|---|
| `routes/*.py` | One file per kind of record. Handles the request, checks that need the database, and writes. |
| `records.py` | Reads, with worked-out figures, and `add_entry` for the app's own timeline entries |
| `rules.py` | CRM rules with no database access, such as `move_kind` and `is_late` |
| `schemas.py` | Request models and the messages shown beside the CRM's form fields |
| `tables.py` | The CRM's tables |
| `sample_data.py` | The CRM's sample data. `commands.py` loads it, after the typed confirmation in `sample.py` |

### Layer rules

1. Shared code never imports an area, and an area never imports another. Only `main.py` and `commands.py` import an area. `backend/tests/test_layout.py` checks this.
2. `crm/rules.py` never imports the database or FastAPI.
3. `crm/records.py` never imports from `crm/routes/`.
4. Routes get the connection and the person through `DbConn` and `CurrentUser`. They don't create them.
5. Only `settings.py` reads environment variables.

Apart from the first, no tool enforces these rules. They hold today, and review keeps them.

### Known compromises

- `ApiError` lives in `records.py`, so `auth.py` and `web.py` import that module only to raise an error.
- `crm/routes/organizations.py` imports `unlink_reopened` from `crm/routes/deals.py`. It is the only import between route files.
- Routes contain SQL. There is no separate service layer, which suits the present size.

## 4. Frontend components

| Place | Responsibility |
|---|---|
| `main.tsx` | Starts the theme, the saved session and the query cache before the first draw |
| `App.tsx` | Routes, and gives the page shell each area's links, user menu items and search. Signed out, every address shows the sign-in screen. |
| `api.ts` | The only place that sends requests. Adds the token and turns failures into `ApiError`. |
| `types.ts` | The fields every record has (`Tracked`), and `Zone` |
| `components/` | Shared parts: the page shell, tables, record pages, form dialogs, user menu, icons |
| `lib/` | Logic with no screens: session, theme, saving a form (`save.ts`), formatting, initials |
| `styles/` | Color tokens in `brand.css`, plus a file each for some parts |
| `crm/api.ts` and `crm/types.ts` | The CRM's calls and the shapes of its data, written by hand |
| `crm/pages/` | One component per screen. Loads its data with `useQuery`. |
| `crm/forms/` | Fields and their state. A form gets `save` as a prop and doesn't call the API. |
| `crm/components/RecordDialogs.tsx` | Joins forms to the API, and handles deletes |
| `crm/components/` | The CRM's parts: timeline, chips, pipeline cards and icons. Its search groups are in `crm/search.tsx` |
| `crm/lib/stages.ts` | Stages and statuses |

Only `App.tsx` and the test helper `test-utils.tsx` import an area. `frontend/src/layout.test.ts` checks this.

### State

| Kind | Where it is kept |
|---|---|
| Server data | TanStack Query, with keys such as `['deals']` and `['deal', id]` |
| Session and theme | Small stores in `lib/`, read with `useSyncExternalStore` |
| Forms, dialogs and drags | `useState` and `useRef` in the component |
| Current page | The address, through React Router |

After any change, `useRefresh` marks every query as out of date. This is simple and always right, at the cost of some extra requests. Data does not reload when the window gets focus, and other people's changes appear on the next load.

`Pipeline.tsx` keeps a local card order during a drag or a save, and goes back to the server's order when new data arrives.

## 5. Data

```mermaid
erDiagram
  organizations |o--o{ contacts : "has (SET NULL)"
  organizations ||--o{ deals : "has (CASCADE)"
  contacts |o--o{ deals : "main contact (SET NULL)"
  deals |o--o{ deals : "reopened from (SET NULL)"
  contacts |o--o{ activities : "has (CASCADE)"
  deals |o--o{ activities : "has (CASCADE)"
```

The words in brackets say what the database does to the linked rows when the record is deleted.

- **Every table** has `created_at`, `added_by`, `changed_by` and `version`.
- **An activity** belongs to one contact or one deal, never both. `routes/activities.py` checks this, not the database. Entries the app adds itself have the kind `system` and can't be edited.
- **`name_key` and `email_key`** hold lower-case copies for search, sorting and duplicate checks. `checks.normalize_key` makes them. Any code that writes a name must write its key too.
- **Times** are stored as UTC with no offset. "Today" is worked out in the time zone of the record's organization.
- **Money** is whole US dollars in a big integer.
- **Worked-out figures**, such as `late` and `expected_revenue`, are added in `crm/records.py` and are not stored.
- **Caching:** the backend caches only Supabase's public keys. The frontend caches server data in TanStack Query.

Validation happens in three places: Pydantic checks one field at a time, routes check anything that needs the database, and unique constraints catch two saves at the same moment.

## 6. Cross-cutting concerns

### Sign-in and permissions

- `main.py` puts `current_user` on the whole `/api` router, so a new route is protected by default. A test reads the routes from the app and checks each one.
- The token must be signed with ES256 and have the right issuer, audience and expiry.
- If the public keys can't be fetched, the answer is 503, not 401, so a network problem doesn't sign people out.
- There are no roles. Anyone with an account in the Supabase project can change everything, so sign-ups must stay off in Supabase.
- Row level security is on with no policies. This closes Supabase's own web API to the publishable key.

**`frontend/src/lib/session.ts`** is the only frontend code that handles signing in and out. It wraps the Supabase client, so pages never use Supabase directly.

- `startSession` reads the saved sign-in before the first draw, then follows changes, in other tabs too.
- `useSession` gives components the person's email, or `null` when signed out.
- `signIn` signs in with an email and a password, and throws an error with a message for the person if it fails.
- `accessToken` gives `api.ts` the token for each request, renewed first if it has run out. If renewal fails, it throws an error and keeps the person signed in.
- `signOut` signs out of this browser only, and works even if Supabase can't be reached.
- `onSignedOut` lets `main.tsx` clear the loaded data, so the next person doesn't see it.

### Errors

| Status | Meaning |
|---|---|
| 401 | Not signed in. The frontend returns to the sign-in screen. |
| 403 | An entry the app added can't be changed |
| 404 | The record or address doesn't exist |
| 409 | A conflict: an old version, a duplicate, a stage rule or two saves at once |
| 422 | A field is wrong |
| 503 | The sign-in could not be checked |

Error replies have `detail` and, in most cases, `field`. Some add `errors` (one message per field) or `latest` (the record as it is now). Messages are written for the person using the app. There are no automatic retries in the backend and no circuit breakers.

### Working at the same time

- **Edits** use optimistic locking. `save_change` checks `version` in the same `UPDATE` that saves. A `null` version means "Save anyway".
- **Stage changes** use row locks. `_lock` in `crm/routes/deals.py` always locks in id order, so two moves can't block each other forever.
- **Deletes, card moves and ticking a follow-up** don't check the version. They apply to the record as it is now.
- **On SQLite**, used on a developer's computer and in the tests, each transaction starts with `BEGIN IMMEDIATE` (`db.py`), so two requests wait in turn instead of one failing at once. Postgres uses the row locks above.

### Settings

| Setting | Used by |
|---|---|
| `DATABASE_URL` | Backend only. It holds a password. |
| `SUPABASE_URL` | Backend, and the frontend build |
| `SUPABASE_PUBLISHABLE_KEY` | Frontend build only |

A missing backend setting stops the app at start. `vite.config.ts` lists by name the settings the browser may see. The two frontend settings are fixed at build time, so changing one needs a new build. There are no feature flags.

### Logging and monitoring

The app has no logging of its own, metrics or error tracking. It relies on uvicorn's output and the `/health` check. `/health` doesn't test the database, so it can pass while the database is down.

## 7. API style

- JSON over HTTP, all synchronous. There are no queues, events or background jobs.
- Lists, records, creates, edits and deletes use the usual `GET`, `POST`, `PUT` and `DELETE`.
- Actions that are more than an edit have their own address: `/deals/{id}/move`, `/deals/{id}/reopen` and `/activities/{id}/done`.
- `/delete-preview` gives the counts shown before a delete.
- There is no API version, because the frontend and backend deploy together. A tab left open over a deploy may need a refresh.
- Lists are not split into pages. The target is about 5,000 records in total.

## 8. Patterns to copy

### A protected write

From `crm/routes/organizations.py`. The version check comes first, so the person sees the real reason for a refusal.

```python
@router.put("/{org_id}")
def update_organization(org_id: int, body: OrganizationEdit, conn: DbConn, person: CurrentUser):
    check_version(conn, get_organization(conn, org_id), body.version, get_organization)
    _check_unique(conn, body.name, org_id)
    values = {**body.model_dump(exclude={"version"}), "name_key": checks.normalize_key(body.name)}
    save_change(conn, organizations, org_id, person, values, get_organization, body.version)
    return get_organization(conn, org_id)
```

### A rule with no database

From `crm/rules.py`. It can be tested without any setup.

```python
def move_kind(from_stage: str, to_stage: str) -> str:
    """How a move is handled: same, move, reopen or refused."""
    if from_stage == to_stage:
        return "same"
    if is_open(from_stage):
        return "move"
    if is_open(to_stage):
        return "reopen"
    return "refused"
```

### One transaction per request

From `db.py`. The transaction is saved before the reply is sent, so the next request always sees the change.

```python
def get_conn():
    """FastAPI dependency: one transaction per request."""
    with get_engine().begin() as conn:
        yield conn


DbConn = Annotated[Connection, Depends(get_conn, scope="function")]
```

### A dialog that saves

From `crm/components/RecordDialogs.tsx`. The form knows nothing about the API or versions: `useSave`, in `lib/save.ts`, handles both.

```tsx
save={(input) =>
  save((version) => (record ? api.updateContact(record.id, input, version) : api.createContact(input)))
}
```

## 9. Tests

| Level | Tool | Boundary |
|---|---|---|
| Backend unit | pytest | Mostly the real API on a fresh SQLite file per test, with a fixed clock and a test signing key |
| Frontend unit | Vitest, Testing Library | Real components with a fake API (`src/test-utils.tsx`) |
| End to end | Playwright in Chrome | The whole app, with a stand-in for Supabase Auth (`backend/tests/fake_supabase.py`) |

Some tests guard the architecture itself:

- Every `/api` route needs a sign-in (`test_auth.py`).
- The migrations match the tables in the code, and every table has row level security (`test_migrations.py`).
- Text colors have enough contrast in both modes (`tokens.test.ts`).

**Blind spot:** no automatic test runs on Postgres. Row locks, and any other Postgres-only behavior, need a check by hand.

## 10. Deployment

1. Render installs the Python and Node packages, then builds the frontend into `frontend/dist`.
2. uvicorn starts the app.
3. At start, the app runs the migrations and loads sample data if the database is new. Both are in one transaction.
4. Render checks `/health`.

There is no container file. Each running copy keeps at most 5 database connections, because Supabase's session pooler allows only a few.

| Environment | Database | Sign-in |
|---|---|---|
| Render | Supabase | Supabase |
| `npm run dev`, `npm start` | Supabase, from `.env` | Supabase |
| `npm run dev:test` and end-to-end tests | SQLite, `data/test.db` | Stand-in |
| Unit tests | SQLite, one file per test | Test key |

**Please take care:** if `.env` and Render hold the same settings, as the README describes, `npm run dev` works on the team's real records. A new migration reaches them as soon as it is run.

## 11. Decisions

The reasons come from `docs/changes/multi-user/plan.md`, `docs/TECH_STACK.md` and code comments. Where no reason is written down, the table says so.

| Decision | Why | Cost |
|---|---|---|
| One web service for the API and frontend | The reason is not written down. It means one address and one deploy. | The two can't be scaled or deployed apart |
| SQLAlchemy Core, not the ORM | The reason is not written down | Reads build their dictionaries by hand |
| Supabase for sign-in only, with records behind the backend | One place for the rules; the publishable key opens nothing | Every read goes through the backend |
| Check tokens in the backend with public keys | Faster than calling Supabase on every request | A removed person keeps access until their token expires |
| Migrations run at app start | The reason is not written down. No separate deploy step is needed. | A bad migration stops the app from starting |
| SQLite in tests | Tests never touch Supabase and need no setup | Postgres differences are not tested |
| Version numbers for edits | Nobody overwrites a change without knowing | Every edit must carry a version |
| Load everything again after a change | The reason is not written down. There is no list of what each change affects. | Extra requests |

For new decisions, the `adr` skill can write a record in `docs/architecture/decisions/`.

## 12. How to extend

### Add a field to a record

1. Update the area file in `docs/specs/`.
2. Add the column in the area's `tables.py`, such as `crm/tables.py`, and a new migration in `backend/migrations/versions/`. Please don't edit `0001`: it has already run.
3. Add it to the model in the area's `schemas.py`, with a message in its `FRIENDLY` if Pydantic checks it.
4. Return it from the list function in the area's `records.py`.
5. If the route lists its values by name, as `crm/routes/deals.py` does on create, add it there.
6. Add it to the area's `types.ts`, the form and the page.
7. Update the area's `sample_data.py`, such as `crm/sample_data.py`, and the tests.

The second migration needs one test changed: `test_postgres_tables_match_the_ones_in_the_code` compares whole `CREATE TABLE` statements, as its own comment explains.

### Add a new kind of record

1. Do the steps above for a new table. Include `people_columns()`, and turn on row level security in the migration.
2. Add list and get functions in the area's `records.py`. Pass the get function as `load` to `check_version` and `save_change`.
3. Add a file in the area's `routes/`, and its router to the list in `main.py`. The sign-in check then applies by itself.
4. Add the calls to the area's `api.ts`, then a form, a dialog using `useSave`, the pages, and the routes in `App.tsx`.
5. Add it to the area's links, to `DeleteDialog`, and to the area's search groups if people should find it.

A new business area gets a folder of its own beside `crm/`, `products/`, `company/` and `money/` in `backend/app/` and `frontend/src/`. It imports shared code and never another area. Only `main.py`, `commands.py` and `App.tsx` import it: they add its routes, its search groups, its links, its user menu items and its sample data.

`company/` holds the company settings: one row that always exists, created by its migration. It has only `GET` and `PUT` routes, and `npm run empty` puts its defaults back instead of leaving it empty.

Areas work together through `backend/app/hooks.py`, never by importing each other. Each area's `offer.py` fills in `hooks.lookups` with the data and actions it offers: a deal (with its main contact), an organization (with its type), every organization (for an area that can't join the CRM's table), a contact, the summaries of many deals at once, the won deals, an organization's open deals, an active product and every active product, the company settings, moving and locking a deal, and adding a timeline entry. Other areas can block an organization's or deal's delete, hear when a deal closes, and refuse a deal or organization save. On the frontend, `components/Panels.tsx` lets them add panels to the deal and organization pages, to the dashboard's Money section and to the Settings page.

`money/` holds what quotes, invoices and bills share: amounts (`amounts.py`), lines that keep a product as it was (`lines.py`), document numbers (`numbers.py`), the totals route, and the document drawn as a preview (`DocumentPreview.tsx`) and as a PDF (`pdf.py`, with fpdf2 and the brand fonts in `money/fonts/`). Each feature fills in only its own `quotes/`, `invoices/` or `bills/` folder: a `feature.py` and a `feature.tsx` list its routes, Money menu pages, search groups, panels, hooks, tables and sample data, and `money/plug_in.py` and `money/features.ts` hand them to the app. The Money menu and the dashboard's Money section stay hidden until a feature adds a page or a panel.

`money/style.py` holds the document style that every money document uses: a design (classic, bold or minimal), an accent color with enough contrast against white, and an optional logo. It is one row, like the company settings, edited in the Documents panel on the Settings page (`money/components/DocumentsPanel.tsx`).

`money/bills/` holds the bills table, its rules (`rules.py`, with no database), the routes, and the sample bills from the CRM's sample suppliers. A bill's supplier is an organization of type `supplier` or `both`; the type itself lives in the CRM, beside the rules that tie deals to customers.

`money/quotes/` keeps its small rules in `rules.py`, with no database, and expired is worked out when a quote is read, never stored. A sent quote keeps the tax, the company and who it is for in its `kept` JSON column, so its document never changes. Accepting a quote moves the deal through `hooks.lookups.move_deal`, and its `deal_closed` listener declines the deal's other open quotes. On the frontend, a draft's page asks before it is left with changes not saved, with React Router's `useBlocker`, so the app runs under a data router (`createBrowserRouter` in `main.tsx`).

`money/invoices/` holds its tables `invoices`, `invoice_lines` and `invoice_payments`. `rules.py` holds the statuses and the checks against the deal's value, `records.py` the lists and the invoice with its lines and payments, `document.py` turns an invoice into the shared document, and `dashboard.py` the figures for the two dashboard panels. A route that changes an invoice first holds its row with an update that changes nothing, so two saves at once wait for each other on Postgres and on SQLite.

### Add an outside service

Please put it in one backend module, as `auth.py` does for Supabase. Read its settings in `settings.py`, set a timeout, raise `ApiError` with a clear message, and give the tests a stand-in. Add the setting to `render.yaml` with `sync: false`.

### Common mistakes

- Writing a name without its `name_key`.
- Updating a row without `save_change` or `change_marks`, so `version` doesn't go up.
- Using the server's date instead of `timezones.today_in(zone)`.
- Changing a rule in only one place. These have copies:
  - stages and usual probabilities: `crm/rules.py`, `crm/schemas.py` and `crm/lib/stages.ts`
  - contact statuses: `crm/rules.py`, `crm/schemas.py` and `crm/lib/stages.ts`
  - the theme key and rules: `index.html` and `lib/theme.ts`
- Adding a route after `add_frontend(app)`, which would hide it.
- Giving the browser a new setting without checking that it is safe to make public.

## 13. Keeping it consistent

- **On commit:** lefthook formats, lints, checks types and scans for secrets.
- **On push:** CI runs `npm run check`, which adds all the tests and at least 80% unit test coverage.
- **On review:** `docs/REVIEW.md` sets the passes, and the `reviewer` agent follows them.
- **On each change:** `docs/changes/<change name>/` holds the intent, the plan and any mockups. The intent is agreed and committed first, then the plan, then the code. A review and `docs/IMPROVE.md` finish it.

Please update this file when a change adds a module, a table, an outside service or a setting, or when it changes a layer rule. Small features don't need an update.
