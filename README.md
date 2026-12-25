# Accountable

Accountable is a business management system for a small team, shared on the web. Everyone signs in and works on the same records. It is a complete sales CRM: Dashboard, Organizations, Contacts, Deals, Pipeline and Products, plus Money for Quotes, Invoices and Bills. It will grow into a full Business OS, including ERP.

## Screenshots

Every page in dark mode, with the sample data. Click to open.

<details>
<summary>Show all pages</summary>

### Dashboard
![Dashboard](docs/snapshots/dashboard.png)

### Organizations
![Organizations](docs/snapshots/organizations.png)

### Organization
![Organization](docs/snapshots/organization.png)

### Contacts
![Contacts](docs/snapshots/contacts.png)

### Contact
![Contact](docs/snapshots/contact.png)

### Deals
![Deals](docs/snapshots/deals.png)

### Deal
![Deal](docs/snapshots/deal.png)

### Pipeline
![Pipeline](docs/snapshots/pipeline.png)

### Products
![Products](docs/snapshots/products.png)

### Product
![Product](docs/snapshots/product.png)

### Quotes
![Quotes](docs/snapshots/quotes.png)

### Quote, draft
![Draft quote](docs/snapshots/quote-draft.png)

### Quote, sent
![Sent quote](docs/snapshots/quote-sent.png)

### Invoices
![Invoices](docs/snapshots/invoices.png)

### Invoice, draft
![Draft invoice](docs/snapshots/invoice-draft.png)

### Invoice, sent
![Sent invoice](docs/snapshots/invoice-sent.png)

### Bills
![Bills](docs/snapshots/bills.png)

### Bill
![Bill](docs/snapshots/bill.png)

### Settings
![Settings](docs/snapshots/settings.png)

</details>

## Stack

- Frontend: React, TypeScript and Vite, in `frontend/`
- Backend: Python 3.12, FastAPI and SQLAlchemy Core, in `backend/`
- Database and sign-in: Supabase (Postgres and Supabase Auth)
- Hosting: Render
- Tests: pytest, Vitest and Playwright

## Setup

You need Node.js 24 or later, uv and Google Chrome.

```bash
npm install
uv sync
```

Then put three settings from your Supabase project in a file named `.env` in this folder. Git ignores it.

| Setting | Where to find it in Supabase |
|---|---|
| `DATABASE_URL` | Connect, then Session pooler. It holds the database password, so keep it secret. |
| `SUPABASE_URL` | Project Settings, then Data API |
| `SUPABASE_PUBLISHABLE_KEY` | Project Settings, then API Keys |

Then check two settings in Supabase:

- **Turn off new user sign-ups**, under Authentication, then Sign In / Providers. The app lets in anyone who has an account in the project, so leaving sign-ups on would open it to strangers.
- **Use an ES256 (ECC P-256) signing key**, under Project Settings, then JWT Keys. The app refuses sign-ins signed any other way.

Add each person in Supabase, under Authentication, then Users.

To give someone a read-only login, which can see everything but change nothing, add them as above, then run this in Supabase's SQL Editor with their email:

```sql
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role": "readonly"}' where email = 'viewer@example.com';
```

To give them full access again, run it with `raw_app_meta_data - 'role'` in place of `raw_app_meta_data || '{"role": "readonly"}'`. The change takes effect when they sign in again, or when Supabase next renews their sign-in token.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the backend (port 8000) and the frontend at http://localhost:5173. The first start creates the tables and loads sample data. |
| `npm run seed` | Wipes the shared database and loads fresh sample data. It asks you to type the project ref first. |
| `npm run empty` | Deletes every record in the shared database and leaves it empty. It asks for the same typed confirmation as `npm run seed`. |
| `npm run build`, then `npm start` | Builds the app and runs it the way Render does, at http://localhost:8000. |
| `npm run dev:test` | Starts the app at http://localhost:5183 with its own sample data and a stand-in for Supabase. Sign in as `jane.doe@example.com` with `test-password`, or as `readonly@example.com` to see the read-only view. |
| `npm test` | Runs all the tests. |
| `npm run test:backend` | Runs the backend tests (pytest). |
| `npm run test:frontend` | Runs the frontend tests (Vitest). |
| `npm run test:e2e` | Runs the end-to-end tests (Playwright, with Chrome). |
| `npm run snapshots` | Takes the dark mode pictures of every page in `docs/snapshots/` again, from the test app's sample data. |

`npm run dev` works on the same records as the deployed app.

The tests never touch Supabase and don't need `.env`. The end-to-end tests use their own database (`data/test.db`) and free ports that the computer picks for each run, so they can run while `npm run dev` is running, and in several worktrees at once. To use Edge instead of Chrome: `E2E_CHANNEL=msedge npm run test:e2e`.

## Deploy

`render.yaml` describes the service. In Render, choose New, then Blueprint, pick this repository and enter the three settings when it asks. Migrations run each time the app starts.

## Docs

- `docs/spec.md`: the whole product as it stands today
- `docs/changes/<change name>/`: the intent, plan and mockups for each change. `AGENTS.md` says how a change is made.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what is done so far
