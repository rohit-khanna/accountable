# Intent: Put the CRM in an area of its own

Status: Agreed by Rohit Khanna, 2026-12-23

## Problem

The next features add business areas beside the CRM, such as products, settings and invoices. Today all the code sits together in `backend/app/` and `frontend/src/`, with no line between what only the CRM needs and what any area needs. Many files mix both. For example, `backend/app/records.py` holds who added and last changed a record next to the CRM's lists of deals, `backend/app/db.py` holds the shared database connection next to the CRM's tables, and `frontend/src/components/Layout.tsx` holds the top bar next to the CRM's navigation links. A new area would have to import CRM code to get the parts it shares, and nothing stops that.

## Outcome

The CRM's own code is in a `crm/` folder in the backend (`backend/app/crm/`) and in the frontend (`frontend/src/crm/`). The code that any area needs stays at the top level of each, outside `crm/`. Code in `crm/` may import shared code. Shared code never imports `crm/`, so a new area can be built next to `crm/` without importing anything from it.

Shared code:

- Backend: the API's errors, including "not found"; who added and last changed a record, and the check that stops one person's save from overwriting another's; the checks on what's sent that aren't about one area, such as required fields, blank text and email addresses; the database connection and the migrations; the columns every table has for who added and changed it; signing in; settings; dates and time zones; serving the built frontend.
- Frontend: the API client and the errors it raises; the fields every record has; the page shell with the top bar, user menu and theme; tables; the parts of a record page that aren't about the CRM; form dialogs and showing a save's errors beside their fields; the confirm dialog; formatting; signing in and the session; the icons that aren't about the CRM.

CRM code: organizations, contacts, deals and activities, with their tables, checks, routes, forms, pages and types; timelines; the pipeline; the dashboard; search; stages and statuses; the CRM's icons and chips; the CRM's sample data.

`plan.md` lists every file and says which side each part of it goes to.

Some code needs a small change, not only a move, so that shared code doesn't reach into the CRM:

- The page shell takes its navigation links and the content of the top bar's search from `App.tsx`, instead of naming the CRM's own.
- The backend's start-up takes the sample data and the check for an empty database from the CRM, instead of naming the CRM's tables itself.
- The friendly names of fields in error messages come from the area that owns the fields.

Layout tests, in the backend and the frontend, fail if code outside `crm/` imports from `crm/`.

The app does exactly what it does today. No screen, API address, field or message changes.

This changes the spec: `docs/specs/data.md` gets a new section that says how the code is split into areas, what is shared, and what the layout tests check. The line for `data.md` in the index of `docs/spec.md` mentions it.

## Success criteria

- No file outside `crm/` imports from `crm/`. The only exceptions are the two files that put the app together: `backend/app/main.py`, which adds the CRM's routes and start-up, and `frontend/src/App.tsx`, which adds the CRM's pages, navigation and search. The layout tests name these two files.
- The layout tests check every import, including relative ones, `import()` and the paths given to `vi.mock`.
- Tests follow the same rule: a test of CRM code moves into `crm/` or beside it, and a test of shared code doesn't import `crm/`. Test helpers that set up CRM data, such as the test data and `test-utils.tsx`, may import `crm/` and the layout tests name them.
- A test shows each layout test fails on a new import from `crm/` in shared code, using a small example file made inside the test.
- A test checks that the list of API addresses and methods is the same as before.
- All the existing tests pass, with only their imports, file locations and the small changes above.
- `npm run check` passes.
- The `ui-check` agent and a person both check the app in a real browser, in light and dark mode, and find it looks and works the same, with no console errors.

## Not in this change

- Any new area, such as products, settings or invoices.
- Changes to the database tables or the migrations.
- Renaming functions or changing how code works, beyond the moves and the small changes above.
- Changes to what the app does or how it looks.
