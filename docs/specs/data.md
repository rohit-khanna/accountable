# Spec: Data, commands, code areas, deployment and sample data

Part of the spec: see `docs/spec.md` for the summary and the index.

## Data

- Data is kept in a Postgres database on Supabase, shared by everyone. Every change is saved at once and is still there after a refresh and a restart.
- The app needs an internet connection, for Supabase. Fonts are bundled with the app rather than loaded from Google.
- The theme choice and the sign-in are kept in the browser instead of the database. Clearing the browser's data sets the theme back to System and signs the person out.

## Settings

- The settings are in `.env`: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- `DATABASE_URL` holds the database password, so it stays on the backend and is never sent to the browser.

## Commands

- `npm run dev` starts the app.
- `npm run seed` resets the data to the sample data. Before it resets Supabase, it names the database it will wipe, with enough detail to tell one Supabase project from another and never the password. It continues only after a typed confirmation. Anything else stops it and changes nothing. It doesn't touch people's sign-ins.
- `npm run build` builds the frontend, and `npm start` then runs the built app the way Render does, at http://localhost:8000.
- `npm run dev:test` starts the app at http://localhost:5183 for the end-to-end tests and the `ui-check` agent, with sample data of its own and a local stand-in for Supabase's sign-in.
- `npm test` runs every test.

## Tests

- The tests use their own SQLite databases. They never touch Supabase, with or without the settings in `.env`, and they run without an internet connection.
- The end-to-end tests and the `ui-check` agent sign in without anyone's real password and never touch Supabase.
- CI needs no secrets.

## Code areas

- The code is split into business areas. Today there is one, the CRM, in `backend/app/crm/` and `frontend/src/crm/`. Later areas, such as products, settings and invoices, each get a folder of their own beside it.
- The code that any area needs stays at the top level of `backend/app/` and `frontend/src/`, outside every area's folder. This includes the API's errors, who added and last changed a record and the check on its version, the checks on what's sent that aren't about one area, the database connection and the migrations, signing in, settings, dates and time zones, the page shell with the top bar and user menu, the data table component, form dialogs and showing a save's errors beside their fields.
- An area may import shared code. Shared code never imports an area. Only the two files that put the app together import the CRM: `backend/app/main.py` and `frontend/src/App.tsx`. On the frontend, `test-utils.tsx`, which sets up CRM test data, may import it too.
- Layout tests, `backend/tests/test_layout.py` and `frontend/src/layout.test.ts`, fail if any other file outside `crm/` imports from it.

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
- Dates are set relative to the day the data is loaded, so the dashboard always looks current.
- Sample records are added by a few made-up people with example.com emails, who can't sign in.
