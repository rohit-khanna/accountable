# Spec: Data, commands, code areas, deployment and sample data

Part of the spec: see `docs/spec.md` for the summary and the index.

## Data

- Data is kept in a Postgres database on Supabase, shared by everyone. Every change is saved at once and is still there after a refresh and a restart.
- The app needs an internet connection, for Supabase. Fonts are bundled with the app rather than loaded from Google.
- The theme choice and the sign-in are kept in the browser instead of the database. Clearing the browser's data sets the theme back to System and signs the person out.

## Settings

- These settings tell the app how to reach its database and Supabase. They are not the company settings, which are kept in the database (see `docs/specs/company-settings.md`).
- The settings are in `.env`: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- `DATABASE_URL` holds the database password, so it stays on the backend and is never sent to the browser.

## Commands

- `npm run dev` starts the app.
- `npm run seed` resets the data to the sample data. Before it resets Supabase, it names the database it will wipe, with enough detail to tell one Supabase project from another and never the password. It continues only after a typed confirmation. Anything else stops it and changes nothing. It doesn't touch people's sign-ins.
- `npm run empty` deletes every record: organizations, contacts, deals, activities and products. It sets the company settings back to their defaults. It asks for the same typed confirmation as `npm run seed`, and anything else stops it and changes nothing. It doesn't touch people's sign-ins. The sample data doesn't come back the next time the app starts.
- `npm run build` builds the frontend, and `npm start` then runs the built app the way Render does, at http://localhost:8000.
- `npm run dev:test` starts the app at http://localhost:5183 for the end-to-end tests and the `ui-check` agent, with sample data of its own and a local stand-in for Supabase's sign-in.
- `npm test` runs every test.

## Tests

- The tests use their own SQLite databases. They never touch Supabase, with or without the settings in `.env`, and they run without an internet connection.
- The end-to-end tests and the `ui-check` agent sign in without anyone's real password and never touch Supabase.
- CI needs no secrets.

## Code areas

- The code is split into business areas. Today there are three: the CRM, in `backend/app/crm/` and `frontend/src/crm/`, products, in `backend/app/products/` and `frontend/src/products/`, and company settings, in `backend/app/company/` and `frontend/src/company/`. Later areas, such as invoices, each get a folder of their own beside them.
- The code that any area needs stays at the top level of `backend/app/` and `frontend/src/`, outside every area's folder. This includes the API's errors, who added and last changed a record and the check on its version, the checks on what's sent that aren't about one area, the database connection and the migrations, signing in, settings, dates and time zones, the page shell with the top bar and user menu, the search box in the top bar and its route, the data table component, form dialogs and showing a save's errors beside their fields.
- An area may import shared code. Shared code never imports an area, and an area never imports another area. Each area gives the top bar its links, its items in the user menu and its groups of search results, and the files that put the app together hand them to the shared code.
- Only the files that put the app together import an area: `backend/app/main.py`, `backend/app/commands.py` (the `seed` and `empty` commands) and `frontend/src/App.tsx`. On the frontend, `test-utils.tsx`, which sets up test data and draws the whole app, may import them too.
- Layout tests, `backend/tests/test_layout.py` and `frontend/src/layout.test.ts`, fail if any other file imports from an area it isn't in.

## Deployment

- The app runs on Render's free plan as one web service: the backend serves both the built frontend and the API, at its onrender.com address.
- Database migrations run when it starts.
- `render.yaml` describes the service. The Supabase settings are entered in Render and are not written in the file.
- The built app can also be run on a developer's computer the way Render runs it, with `npm start`.

## Sample data

When the database is new, it is filled with sample data. After that, only `npm run seed` loads it again.

- About 15 organizations across several industries, a few outside US Eastern time.
- About 40 contacts at every status, a few with no organization.
- About 30 deals at every stage: won and lost over the past 12 months, open ones expected to close in the coming months, a few late, and at least one reopened deal.
- About 80 activities of every type, with some follow-ups overdue, some upcoming and some done.
- Between 10 and 14 products with prices that fit the sample deals, such as licenses, support plans and training days, with at least one archived.
- Company settings for a made-up software company that sells those products, with every field filled and the prefixes QT- and INV-.
- Dates are set relative to the day the data is loaded, so the dashboard always looks current.
- Sample records are added by a few made-up people with example.com emails, who can't sign in.
