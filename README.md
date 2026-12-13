# Accountable

A sales CRM for one person, running on their own computer. It has five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Later it will grow into a full Business OS, including ERP.

## Stack

- Frontend: React, TypeScript and Vite, in `frontend/`
- Backend: Python 3.12, FastAPI and SQLAlchemy Core, in `backend/`
- Database: SQLite, in `data/accountable.db`
- Tests: pytest, Vitest and Playwright

## Setup

You need Node.js 24 or later, uv and Google Chrome.

```bash
npm install
uv sync
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the backend (port 8000) and the frontend at http://localhost:5173. The first start loads sample data. |
| `npm run seed` | Resets the database to fresh sample data. |
| `npm test` | Runs all the tests. |
| `npm run test:backend` | Runs the backend tests (pytest). |
| `npm run test:frontend` | Runs the frontend tests (Vitest). |
| `npm run test:e2e` | Runs the end-to-end tests (Playwright, with Chrome). |

The end-to-end tests use their own database (`data/test.db`) and ports 8010 and 5183, so they can run while `npm run dev` is running. To use Edge instead of Chrome: `E2E_CHANNEL=msedge npm run test:e2e`.

## Docs

- `docs/spec.md`: the whole product as it stands today
- `docs/changes/<branch name>/`: the intent and plan for each change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what is done so far
