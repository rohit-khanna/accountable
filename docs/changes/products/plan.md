# Plan: products

This plan builds the change in `intent.md`. The spec for it is in `docs/specs/products.md`, with small updates to `docs/spec.md`, `layout.md`, `search.md`, `sign-in.md`, `look-and-feel.md` and `data.md`. The screens are in `mockups/products.html`.

## Decisions

- **Products are an area of their own**, in `backend/app/products/` and `frontend/src/products/`. They never import the CRM, and the CRM never imports them.
- **Search moves to shared code.** Each area gives the search its groups of results, and `main.py` and `App.tsx` hand them over. That way the CRM doesn't have to know about products. (Chosen by Rohit.)
- **A product page shows "Last changed by".** Products are the only record that shows it. `sign-in.md` says so. (Chosen by Rohit.)
- **Sample products load only with the rest of the sample data**: into a new database, or with `npm run seed`. The live database gets the products table, but no made-up products. (Chosen by Rohit.)
- **Archive and Restore happen at once, without a confirmation**, because each undoes the other. They don't show the warning for a record changed by someone else, like moving a deal on the pipeline.
- **The price is stored as `price_cents`**, a whole number, from 0 to 100,000,000. The API takes cents. The form takes dollars and turns them into cents.
- **"Show archived" is a toggle button** in the table's tools, reusing the `segmented` style of the contacts filter.
- **The "Archived" chip uses the existing `chip neutral` style.** There are no new colors, so `tokens.test.ts` doesn't change.
- **No new dependencies.**

## Backend

New files:

- `backend/migrations/versions/0002_create_products.py`: the `products` table. It has `id`, `name`, `name_key` (unique), `description`, `price_cents` (BigInteger), `archived` (Boolean, false by default), `created_at`, `added_by`, `changed_by` and `version`.
- `backend/app/products/tables.py`: the same table in SQLAlchemy Core.
- `backend/app/products/schemas.py`: `ProductIn` and `ProductEdit`. The name is required and the description optional. `price_cents` must be a whole number from 0 to 100,000,000, with the messages in the spec.
- `backend/app/products/records.py`: `product_list` and `get_product`.
- `backend/app/products/routes.py`, under `/api/products`:
  - `GET /` lists all products, archived ones too. The browser hides archived ones, as all rows load at once.
  - `GET /{id}`, `POST /` and `PUT /{id}`. The edit checks the version. It refuses an archived product with "Restore this product before you edit it." It refuses a duplicate name with "A product called ... already exists."
  - `POST /{id}/archive` and `POST /{id}/restore` set `archived`, `changed_by` and the version.
- `backend/app/products/search.py`: the Products search group. Each result has its name, `price_cents` and `archived`.
- `backend/app/products/sample_data.py`: 12 products that fit the sample deals, such as licenses, support plans, training days, an implementation package and an add-on. Two of them are archived. They are added by the sample people.
- `backend/app/search.py` (shared):
  - `find_by_name` does the part every group shares: names that hold the text, in name order, the first 5, and the total.
  - `search_router(groups)` builds the `/api/search` route from the groups each area gives it.
- `backend/app/sample.py` (shared): the sample people, and the typed confirmation moved from `crm/sample_data.py`. Its message says what the command will do.
- `backend/app/commands.py`: `python -m backend.app.commands seed` and `python -m backend.app.commands empty`.
  - `seed` resets the CRM's sample data and the products.
  - `empty` deletes the rows of every area's tables, children before parents. It keeps the migrations table, and it never touches Supabase's sign-ins.
  - Both ask for the typed confirmation first. Neither asks on SQLite, as `seed` doesn't today.

Changed files:

- `backend/app/main.py`:
  - Adds the products routes, and the search route built from the CRM's and the products' groups.
  - Adds the products' friendly messages.
  - A new database gets the sample products too.
- `backend/app/crm/routes/search.py` becomes `backend/app/crm/search.py`, which keeps the CRM's three groups and uses `find_by_name`.
- `backend/app/crm/sample_data.py` loses `main` and `confirm_reset`, and imports the sample people from `backend/app/sample.py`.
- `backend/tests/test_layout.py`: the check covers every area. A file in an area imports only shared code and its own area. Only `main.py` and `commands.py` may import any area.
- `package.json`: `seed` runs `commands seed`, and a new `empty` script runs `commands empty`.
- `e2e/test-app.mts` runs `commands seed`.

## Frontend

New files:

- `frontend/src/components/SearchBox.tsx`, moved from `crm/components/`, with its test.
  - It takes `groups`. Each group gives its kind, its label, the address of a result's page, and what to show beside a result's name.
  - It builds its screen-reader label from the group labels: "Search organizations, contacts, deals and products". Its behavior doesn't change.
- `frontend/src/crm/search.tsx`: the CRM's three groups, with the organization and the stage chip as today.
- `frontend/src/products/`:
  - `types.ts` and `api.ts`.
  - `links.ts`: the Products link, and an icon in `components/Icons.tsx`.
  - `search.tsx`: the Products group. It shows the price, and the "Archived" chip when the product is archived.
  - `lib/price.ts`: `formatPrice(cents)` gives "$1,200.00". `parsePrice(text)` gives cents, or the error message from the spec.
  - `pages/Products.tsx`: the table, with the "Show archived" toggle, and the list below 1280 px.
  - `pages/ProductPage.tsx`: the product's details, with Edit and Archive, or with the chip and Restore.
  - `forms/ProductForm.tsx`: name, unit price and description, with the warning for a record changed by someone else.

Changed files:

- `frontend/src/components/DataTable.tsx`:
  - A new optional `actions(row)` draws a row's buttons in place of Edit and Delete.
  - `onEdit` and `onDelete` become optional. The CRM tables don't change.
- `frontend/src/components/RecordPage.tsx`: `RecordHeader` gets the same optional `actions`.
- `frontend/src/App.tsx`: adds the products routes and the Products link after Pipeline, and gives the search box both areas' groups.
- `frontend/src/api.ts`: the search call moves here from `crm/api.ts`, with the shared result types.
- `frontend/src/layout.test.ts`: the same rule as the backend for every area. The allowed files are `App.tsx` and `test-utils.tsx`.
- `frontend/src/test-utils.tsx`: product test data, if the page tests need it.

## Tests

Each new unit test runs in under a second. Old tests that change are timed again.

- **Backend**, in `backend/tests/products/`:
  - Adding and editing.
  - Duplicate names: any case, spaces at either end, and accents ("Café" and "CAFÉ" clash, "Cafe" and "Café" don't).
  - Price limits, and refusing a price that isn't a whole number.
  - Refusing an edit to an archived product.
  - Archive and restore set `changed_by` and the version.
  - The version check on an edit.
- **Backend, shared:**
  - The search route with groups from two areas, and the Products group with archived products.
  - `commands empty` clears every table and keeps the migrations table, and a refused confirmation changes nothing.
  - The sample data has 10 to 14 products, with at least one archived.
  - The layout test catches one area importing another.
- **Frontend:**
  - `price.test.ts`.
  - The products table: the toggle hides and shows archived products, the table search follows the toggle, and the buttons on each row.
  - The product page: no Edit on an archived product, and "Last changed by" shown.
  - The form's price errors.
  - The moved search box tests, and a Products result.
- **End-to-end**, in `e2e/products.spec.ts`:
  - Add, edit, find with the top-bar search, archive, show archived, and restore.
  - A duplicate name is refused.
  - Each step waits for the data or the focus it needs.
  - `navigation.spec.ts` already checks that the top bar fits on one line at 1280 px on every section. The new link is covered once it is in the list.

## Order of the build

1. Shared search and the layout tests, with the CRM using them, and the old tests passing.
2. The shared `sample.py` and `commands.py`, `npm run empty`, and the scripts pointed at them.
3. The products backend: the migration, routes, search group and sample data, with their tests.
4. The products frontend: price helpers, pages, form, link and search group, with their tests.
5. The end-to-end tests, the `ui-check` agent in light and dark mode, `docs/STATUS.md`, then `npm run check`.

## Risks

- **A sixth link may not fit at 1280 px.** The navigation test will show it. If it doesn't fit, the links' padding gets smaller, and the result is checked in the browser.
- **Moving the search box touches files the CRM already uses.** Its tests move with it unchanged, apart from the props, so they show if its behavior changed.

## Corrections

- Intent: success criterion 5 named `npm run empty`, but no such command existed. It is now part of this change.
- Intent: the first draft didn't say how it changed the spec: prices with cents, active versus archived, and five links becoming six. The reviewer agent found these.
- Design: the agreed intent asks for "Last changed by" on the product page, but `sign-in.md` said it is never shown. Rohit chose to show it on products only, so the intent stays as agreed.
- Build: adding Products to the sections in `e2e/mobile.spec.ts` broke a check that ran after the loop and assumed Pipeline was the last section. `npm run check` caught it, and the check now runs inside the loop, on the Pipeline.
- Finish: `products.md` said each list item below 1280 px has the same buttons as a table row, but no list in the app has buttons: tapping an item opens its page. ui-check found it. The spec now matches the other lists.
- Finish: prices in the phone list and in search results weren't in JetBrains Mono, as money must be. ui-check found it.
- Finish: the reviewer found `docs/Project_Architecture_Blueprint.md` still naming the old place of the moved search and seed code, the `docs/STATUS.md` entry under the wrong heading, an edit to a product archived meanwhile saying "This record has changed" before the real reason, and the API taking `"4950"` and `true` as a price. All four are fixed.
