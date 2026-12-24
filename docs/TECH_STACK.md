This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a Postgres database on Supabase, using SQLAlchemy Core and psycopg. There is no raw SQL, except the statement in the migrations that turns on row level security. Alembic migrations, in `backend/migrations/`, create and change the tables. They run when the app starts, and a new database is then filled with the sample data.

Supabase Auth signs people in. The frontend uses `@supabase/supabase-js` for this only, and sends the token with every API request. The backend checks the token with PyJWT against Supabase's public keys.

PDFs, such as quotes and invoices, are made with fpdf2, which is pure Python, so it installs with uv and runs on Render with no system packages. The tests read a PDF's text back with pypdf, a dev dependency only.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The app is deployed to Render as one web service, described in `render.yaml`: the backend serves the API and the built frontend.

The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. On a developer's computer they are in `.env`, which only the npm scripts read.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data, after a typed confirmation
- `npm run empty` deletes every record, after the same typed confirmation
- `npm run build` builds the frontend, and `npm start` runs the built app the way Render does
- `npm run dev:test` starts the app with test data and a local stand-in for Supabase Auth

`docs/STATUS.md` says how to run the app.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use SQLite databases of their own and a stand-in for Supabase Auth (`backend/tests/fake_supabase.py`), so they never touch Supabase.
