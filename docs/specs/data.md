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
- `npm run empty` deletes every record: organizations, contacts, deals, activities, products, quotes, invoices, payments and bills. It sets the company settings and the document style back to their defaults. It asks for the same typed confirmation as `npm run seed`, and anything else stops it and changes nothing. It doesn't touch people's sign-ins. The sample data doesn't come back the next time the app starts.
- `npm run build` builds the frontend, and `npm start` then runs the built app the way Render does, at http://localhost:8000.
- `npm run dev:test` starts the app at http://localhost:5183 for the end-to-end tests and the `ui-check` agent, with sample data of its own and a local stand-in for Supabase's sign-in.
- `npm test` runs every test.

## Tests

- The tests use their own SQLite databases. They never touch Supabase, with or without the settings in `.env`, and they run without an internet connection.
- The end-to-end tests and the `ui-check` agent sign in without anyone's real password and never touch Supabase.
- CI needs no secrets.

## Code areas

- The code is split into business areas. Today there are four: the CRM, in `backend/app/crm/` and `frontend/src/crm/`, products, in `backend/app/products/` and `frontend/src/products/`, company settings, in `backend/app/company/` and `frontend/src/company/`, and money, in `backend/app/money/` and `frontend/src/money/`.
- The money area holds what quotes, invoices and bills share, such as amounts, document numbers and the document drawn as a preview and a PDF. Each of the three has a folder of its own inside it, `quotes/`, `invoices/` and `bills/`, which plugs its routes, menu items, search groups, panels, delete blocks, deal and organization checks and sample data into the area. A feature changes only its own folder, a new migration and its spec files, unless its intent changes another area, as bills did by adding the organization's type to the CRM.
- The code that any area needs stays at the top level of `backend/app/` and `frontend/src/`, outside every area's folder. This includes the API's errors, who added and last changed a record and the check on its version, the checks on what's sent that aren't about one area, the database connection and the migrations, signing in, settings, dates and time zones, the page shell with the top bar and user menu, the search box in the top bar and its route, the data table component, form dialogs and showing a save's errors beside their fields.
- An area may import shared code. Shared code never imports an area, and an area never imports another area. Each area gives the top bar its links, its items in the user menu and its groups of search results, and the files that put the app together hand them to the shared code.
- Areas work together through shared hooks, never by importing each other:
  - The CRM, products and company settings offer the data other areas need: a deal, an organization, an active product and the company settings. The CRM also offers moving a deal by the board's rules, locking a deal while a rule is checked and adding a timeline entry.
  - Another area can stop an organization or a deal from being deleted, hear when a deal closes, and refuse a change to a deal or an organization.
  - Another area can add panels to the deal and organization pages, to the dashboard's Money section and to the Settings page.
- Only the files that put the app together import an area: `backend/app/main.py`, `backend/app/commands.py` (the `seed` and `empty` commands) and `frontend/src/App.tsx`. On the frontend, `test-utils.tsx`, which sets up test data and draws the whole app, may import them too.
- Layout tests, `backend/tests/test_layout.py` and `frontend/src/layout.test.ts`, fail if any other file imports from an area it isn't in. They cover the money area too.

## Deployment

- The app runs on Render's free plan as one web service: the backend serves both the built frontend and the API, at its onrender.com address.
- Database migrations run when it starts.
- `render.yaml` describes the service. The Supabase settings are entered in Render and are not written in the file.
- The built app can also be run on a developer's computer the way Render runs it, with `npm start`.

## Sample data

When the database is new, it is filled with sample data. After that, only `npm run seed` loads it again.

- About 15 organizations across several industries, a few outside US Eastern time. Most are customers. One is both a customer and a supplier.
- About 40 contacts at every status, a few with no organization.
- About 30 deals at every stage: won and lost over the past 12 months, open ones expected to close in the coming months, a few late, and at least one reopened deal.
- About 80 activities of every type, with some follow-ups overdue, some upcoming and some done.
- Between 10 and 14 products with prices that fit the sample deals, such as licenses, support plans and training days, with at least one archived.
- Company settings for a made-up software company that sells those products, with every field filled, the prefixes QT- and INV-, a logo, and the Classic design with its default accent color.
- Five supplier organizations, such as a software vendor, a contractor, an office landlord, a travel agency and a marketing agency, and about 70 bills from them and from the organization that is both, over the past 12 months: regular monthly bills and a few large ones, in every category. Most are paid, about 8 are unpaid and 3 are overdue. A few are due in the next 30 days. No paid date is in the future.
- About 20 quotes built from the sample products. The deals in Proposal and Negotiation have drafts and sent quotes, one or two of them expired, and one declined. Every deal won in the last three months has an accepted quote whose subtotal is exactly the deal's value. Deals lost in that time have a declined quote.
- Invoices for the won deals of the last 12 months, with subtotals that add up to each deal's value, and match its accepted quote where there is one: most paid, some part paid, some overdue by different amounts across the four overdue groups, a few drafts and one void. Some deals are billed in two stages. Payments use every method, and none is dated in the future.
- Dates are set relative to the day the data is loaded, so the dashboard always looks current.
- The areas load in a fixed order: the CRM, products and company settings, then quotes, invoices and bills. Each can read what loaded before it, and works when an earlier one isn't built yet.
- Sample records are added by a few made-up people with example.com emails, who can't sign in.
