# Plan: money foundation

The intent is in `intent.md`. The spec changes are in `docs/spec.md` and `docs/specs/` (a new `money.md`, and `data.md`, `layout.md`, `dashboard.md`, `deals.md`, `organizations.md`, `search.md`). The mockup is `mockups/foundation.html`.

## Approach

The money area is one code area, `money`, with a folder for each feature. What only money needs stays inside `money/`. What another area needs too, such as amounts in cents or the 12-month helpers, goes to the shared code. Areas talk through a small set of hooks in the shared code, filled in by the files that put the app together, in the same way search groups are today.

- **Hooks, backend.** A new shared `backend/app/hooks.py` holds one `hooks` object, which starts empty:
  - `lookups`: functions the CRM, products and company settings fill in. `deal(conn, id)`, `organization(conn, id)`, `active_product(conn, id)`, `company(conn)`, `lock_deal(conn, id)`, `move_deal(conn, id, stage, person, edits)` and `add_deal_entry(conn, id, text, person)`. Each returns a plain dict or raises the usual `ApiError`, such as "Pick a product from the list." for a missing or archived product.
  - `delete_blockers`: each is a label in the singular and the plural, and a function `(conn, kind, id) -> count` for `organization` or `deal`.
  - `deal_closed`: functions `(conn, deal, person)`, called after a deal moves to Won or Lost.
  - `deal_checks` and `organization_checks`: functions `(conn, before, after)` that raise `ApiError` to refuse a save.
  - `main.py` calls `crm.offer(hooks)`, `products.offer(hooks)`, `company.offer(hooks)` and `money.plug_in(hooks)` once, at start.
- **CRM uses the hooks.**
  - `delete-preview` for an organization or deal adds `blocked`, a list of texts such as `"2 quotes"`. The delete route refuses with a 409 and "Acme Corp can't be deleted, because it has 2 quotes." when the list isn't empty.
  - `_move` calls `deal_closed` when the new stage is Won or Lost. Every route that closes a deal goes through `_move`: the board, the card menu and the form.
  - `update_deal` and `update_organization` call the checks after the version check and before saving.
  - With nothing plugged in, each list is empty and every route does what it does today.
- **Plugging in a feature.** Each feature folder, backend and frontend, has a `feature.py` or `feature.tsx` that lists what it adds. The foundation creates all three, empty. `money/plug_in.py` and `money/features.ts` gather the three, so a feature fills in only its own file. A test feature proves a feature can add every kind of piece.
- **The Money menu.** `Layout` takes a list of `menus` beside `links`: a label, an icon and its links. It draws each as a Radix dropdown, the library the user menu already uses, after the links. A menu with no links isn't drawn. `App.tsx` passes the Money menu with the links from `money/features.ts`.
- **Panels.** A new shared `frontend/src/components/Panels.tsx` gives a React context with `dealPanels`, `organizationPanels` and `dashboardPanels`. `App.tsx` provides money's panels. `DealPage` and `OrganizationPage` draw theirs, passing `{ id, name }` and, for deals, `stage`, `value` and `organization_id`. The dashboard draws a full-width Money section below its two columns, only when it has a panel. Each panel loads its own data from its own route, so the deal and organization routes don't change.
- **Delete dialog.** `ConfirmDialog` gets `blocked`: when it is set, the dialog shows the reason and a single Close button. `DeleteDialog` passes it from `preview.blocked`.
- **Amounts.** `money/amounts.py` holds `line_amount(quantity, unit_price_cents)`, `tax_cents(subtotal, rate_thousandths)` and `totals(lines, rate_thousandths)`. Tax is `(subtotal * rate + 50_000) // 100_000`: the rate is in thousandths of a percent, and adding half before the whole-number division rounds halves up. Quantity is a whole number from 1 up.
- **Lines.** `money/lines.py` holds `line_columns()`, the columns every line table has (position, product id, name, description, unit price in cents, quantity), and `line_from_product(conn, product_id, quantity, name, description, unit_price_cents)`. It reads the product through `lookups.active_product`, so an archived product is refused. Unchanged fields come from the product and are kept on the line.
- **Document numbers.** A new `document_counters` table has one row per kind, `quote` and `invoice`, each starting at 0. `next_number(conn, kind)` runs `UPDATE ... SET last_number = last_number + 1 ... RETURNING last_number` in the request's transaction. On Postgres the row stays locked until the request ends, so two requests can't get the same number. A failed request rolls back the update, so no number is lost. `format_number(prefix, n)` is `f"{prefix}{n:04d}"`, which goes to five digits after 9999 by itself. A feature keeps the formatted number and a lower-case `number_key` on its record.
- **Search by number.** `find_by_name` in `backend/app/search.py` takes an optional `column`, which defaults to `table.c.name_key`. Search for the existing groups doesn't change.
- **Dates.** `timezones.py` gets `has_passed(day, zone, now=None)`, which is `day < today_in(zone, now)`, and the 12-month helpers `month_key` and `last_months`, moved from `crm/rules.py`.
- **Amounts in the browser.** `frontend/src/products/lib/price.ts` and its test move to `frontend/src/lib/cents.ts` and `cents.test.ts`, unchanged. Products imports them from the new place.
- **Live totals.** `POST /api/money/totals` takes lines (quantity and unit price) and an optional tax rate, and returns each line's amount, the subtotal, the tax and the total. With no rate, it uses the one in Settings. The preview calls it as the form changes, waiting 300 ms after the last change.
- **The document.** `money/document.py` describes a document as one dict: kind, number, dates, company, customer, lines, totals, an optional mark and paid bar, and `style` (design, accent, logo, which today has one value, `brand`). `render_pdf(document) -> bytes` draws it. On the frontend, `money/components/DocumentPreview.tsx` draws the same dict as HTML. Both follow the mockup.
- **PDF library: fpdf2.** It is pure Python, so it installs with uv and runs on Render's native runtime with no system packages. Its other dependencies (Pillow, fontTools and defusedxml) ship as wheels. It writes text as text, so typed markup comes out as plain text. It can embed TrueType fonts, so the PDF uses the brand's fonts. It is lighter than reportlab for one simple layout. WeasyPrint needs system packages, so it is ruled out.
- **Fonts for the PDF.** The frontend's fonts come as web fonts only. The TrueType files for Instrument Sans (Regular and SemiBold) and JetBrains Mono (Regular) are added to `backend/app/money/fonts/` from Google Fonts, with their Open Font License.
- **Chips.** Money's chips are in `money/components/Chips.tsx`, using the existing chip classes. The new colors (draft, sent, accepted, declined, expired, issued, part paid, paid, void and unpaid) go in `brand.css`, with their pairs in `tokens.test.ts`. `OverdueChip` stays in the CRM: money has its own, with the same class.
- **Totals strip.** `money/components/TotalsStrip.tsx` shows a row of labeled amounts it is given, above a list.
- **Sample data.** `money/sample_data.py` runs each feature's `seed` in the order quotes, invoices and bills. A feature with no seed is skipped. `commands.seed` runs it after company settings.
- **New dependencies:** fpdf2, as above, and pypdf as a dev dependency only. fpdf2 embeds the fonts as subsets, so the PDF's text can't be checked by searching its bytes. pypdf is pure Python and reads the text back, so the tests can compare it with the preview. No new frontend dependency.

## Files

### Backend

- `backend/app/hooks.py`: new. The `hooks` object and its types.
- `backend/app/timezones.py`: `has_passed`, `month_key` and `last_months`.
- `backend/app/search.py`: `find_by_name` takes `column`.
- `backend/app/crm/rules.py`: `month_key` and `last_months` move out. `backend/app/crm/routes/dashboard.py` imports them from `timezones`.
- `backend/app/crm/offer.py`: new. Fills in the deal and organization lookups, `lock_deal`, `move_deal` and `add_deal_entry`, using the existing `_lock`, `_row`, `_move` and `add_entry`. `move_deal` refuses a closed deal with the usual message.
- `backend/app/crm/routes/deals.py` and `organizations.py`: blockers in the previews and deletes, `deal_closed` in `_move`, and the checks before a save.
- `backend/app/products/offer.py` and `backend/app/company/offer.py`: new. `active_product` and `company`.
- `backend/app/money/`: new.
  - `__init__.py`, `plug_in.py`, `routes.py` (`/money/totals`), `schemas.py`, `amounts.py`, `lines.py`, `numbers.py`, `tables.py` (`document_counters`), `document.py`, `pdf.py`, `sample_data.py` and `fonts/`.
  - `quotes/`, `invoices/` and `bills/`, each with `__init__.py` and an empty `feature.py`: routers, search groups, friendly messages, delete blockers, deal and organization checks, `deal_closed` and `seed`.
- `backend/migrations/versions/0004_create_document_counters.py`: new. The table, with row level security as in 0002, and the two rows.
- `backend/app/main.py`: the `offer` and `plug_in` calls, money's routers, search groups and friendly messages.
- `backend/app/commands.py`: money's sample data after company settings. The warning stays the same, since there are no money records yet.
- `pyproject.toml` and `uv.lock`: `fpdf2`, added with `uv add fpdf2`, and `pypdf`, added with `uv add --dev pypdf`.

### Frontend

- `frontend/src/lib/cents.ts` and `cents.test.ts`: moved from `products/lib/price.ts` and `price.test.ts`. `products/search.tsx`, `pages/ProductPage.tsx`, `pages/Products.tsx` and `forms/ProductForm.tsx` import from the new place.
- `frontend/src/components/Layout.tsx`: `menus`, drawn as dropdowns after the links. Its styles go in `brand.css` and `narrow.css`, next to the links'.
- `frontend/src/components/Panels.tsx`: new. The context, its provider and `usePanels`.
- `frontend/src/components/ConfirmDialog.tsx`: `blocked`.
- `frontend/src/crm/components/RecordDialogs.tsx`: passes `blocked`. The preview's type gets `blocked: string[]`.
- `frontend/src/crm/pages/DealPage.tsx`, `OrganizationPage.tsx` and `Dashboard.tsx`: draw the panels.
- `frontend/src/money/`: new. `features.ts`, `api.ts`, `types.ts`, `components/Icons.tsx` (the Money icon), `components/Chips.tsx`, `components/TotalsStrip.tsx`, `components/DocumentPreview.tsx`, and `quotes/`, `invoices/` and `bills/`, each with an empty `feature.tsx`.
- `frontend/src/App.tsx`: the Money menu, money's routes and search groups, and the panels provider.
- `frontend/src/styles/brand.css`: the Money menu, the new chip colors, the totals strip and the document.

### Tests

- `backend/tests/test_layout.py` and `frontend/src/layout.test.ts`: add `money` to `AREAS`. The example path in `layout.test.ts` changes to `../lib/cents`.
- `backend/tests/test_dates_and_checks.py`: `has_passed`, near midnight in Sydney and Honolulu. The tests of `month_key` and `last_months` move here from `backend/tests/crm/test_rules.py`, unchanged. `backend/tests/crm/test_seed.py` imports `month_key` from `timezones`.
- `backend/tests/test_hooks.py`: new. With a test blocker, check and listener plugged in: the deal and organization deletes are refused through the API and the previews list the reason. Closing a deal by the board, the card menu and the form calls the listener once each. A check refuses a deal edit and an organization edit. With nothing plugged in, today's tests already prove nothing changed. A fixture empties the hooks after each test.
- `backend/tests/money/`: new.
  - `test_amounts.py`: the $10.61 example, a half cent rounding up, a rate of 8.875%, and 0%.
  - `test_lines.py`: a line keeps the product's name, description and price after the product changes, and an archived or missing product is refused.
  - `test_numbers.py`: numbers in order, a rolled-back number reused, a prefix change, 9999 then 10000, quotes and invoices counting separately, and two threads asking at once on a file SQLite database getting different numbers with no gap.
  - `test_lookups.py`: each lookup returns its data and refuses a missing record.
  - `test_totals.py`: the totals route, with and without a rate, and a signed-out request is refused.
  - `test_document.py`: a sample document's PDF holds the same text and totals as the dict the preview draws, read back with pypdf. Markup in a line shows as plain text.
  - `test_feature.py`: a test feature with one of each piece shows up in the routes, the search groups, the hooks and the sample data, without changing `main.py` or `commands.py`.
  - `test_sample_data.py`: clearing every feature's tables and restarting the counters. The order of the seeds, and a missing feature being skipped, are in `test_feature.py`.
- `backend/tests/test_search.py` or the existing search tests: a test group found by a number column.
- `frontend/src/components/Layout.test.tsx`: a menu with no links isn't drawn. A menu with links opens and shows them, and is highlighted on one of its pages.
- `frontend/src/crm/pages/DealPage.test.tsx` and `OrganizationPage.test.tsx`: a blocked delete shows the reason and only Close, and sends no delete.
- `frontend/src/money/feature.test.tsx`: a test feature's panels show on the deal and organization pages and in the dashboard's Money section. `crm/pages/Dashboard.test.tsx`: with none, the dashboard has no Money section.
- `frontend/src/money/components/DocumentPreview.test.tsx` and `TotalsStrip.test.tsx`: new. The preview draws the lines, totals and mark it is given, and markup as text.
- `frontend/src/styles/tokens.test.ts`: the new chip pairs.

### Docs

- `docs/specs/` and `docs/spec.md`: done in this phase.
- `docs/Project_Architecture_Blueprint.md`: the money area and the hooks, in the Build phase.
- `docs/STATUS.md`: a line when the work is done.

## Order of work

1. Move `price.ts` to `lib/cents.ts`, and the 12-month helpers to `timezones.py`, with every test still passing.
2. The hooks, the CRM, products and company `offer` files, and the CRM's use of them, with `test_hooks.py`.
3. The money area's skeleton, the three empty feature files, `plug_in`, the layout tests and `test_feature.py`.
4. Amounts, lines, numbers and the migration, with their tests.
5. Search by number, `has_passed`, the totals route.
6. The frontend: the Money menu, panels, the blocked delete dialog, chips and the totals strip, with their tests.
7. The document: fpdf2, the fonts, the PDF, the preview, and their tests.
8. Sample data order, the end-to-end test, docs, `npm run check`, then a look in a real browser in light and dark mode at desktop and phone widths.

## Risks

- **Hooks as shared state.** One object filled at start is simple, but a test that plugs something in could leak into the next test. A fixture empties the hooks after each test, and the frontend tests pass their panels through the provider, not a global.
- **Two numbers at the same moment.** The tests run on SQLite, which locks the whole database for a write rather than one row. The threads test proves there are no repeats or gaps there. On Postgres the `UPDATE ... RETURNING` row lock gives the same result, and the plan doesn't rely on anything SQLite does that Postgres doesn't.
- **Deletes refused by the database.** Money's tables will point at deals and organizations with `RESTRICT`. If a blocker were missing, the database would refuse the delete with "Someone else changed this at the same time.", which is wrong. Each feature's blocker for an organization counts the records on its deals too. That rule goes in the comments on `hooks.py`.
- **PDF tests and the one-second rule.** Making a PDF with embedded fonts takes some time. The document test makes one small PDF and reuses it. If it is still slow, the fonts load once per test session.
- **Migrations from features built at the same time.** All three may add `0005`. Each feature moves its migration after the last one on `main` before merging, as the intent says.
- **SQLite and Postgres.** `RETURNING` works on both: SQLite has had it since 3.35.

## Proof

- `npm run check` passes.
- Success criteria:
  - 1, 2 and 4: the existing tests and the layout tests.
  - 3: `Layout.test.tsx` and `money/feature.test.tsx`, and by eye for the widths.
  - 5: `test_feature.py` and `money/feature.test.tsx`.
  - 6 and 7: `test_hooks.py` and the delete dialog tests.
  - 8: `test_lookups.py`.
  - 9: `test_amounts.py` and `test_totals.py`.
  - 10: `test_lines.py`.
  - 11: `test_numbers.py`.
  - 12: the search tests.
  - 13: `test_dates_and_checks.py`.
  - 14: `tokens.test.ts` and `TotalsStrip.test.tsx`.
  - 15: the dashboard tests.
  - 16: `test_document.py` and `DocumentPreview.test.tsx`.
  - 17: `test_sample_data.py` and `test_feature.py`.
  - 18: the products tests.
- Someone opens the app in a real browser, in light and dark mode, at desktop and phone widths, and sees no console errors. The `ui-check` agent checks it against the spec and the brand.

## Corrections

- Intent phase, from the person: the top bar was first going to get a Money menu or grouped CRM and Money menus. The person chose a Money dropdown, with the six links as they are.
- Intent phase, from the `reviewer` agent:
  - The constraints said no existing test would change, but also that moved code's paths would be updated everywhere. Existing tests may now change only to follow moved code.
  - Nothing stopped the three features from clashing in shared files. Each feature now has a folder, wired in beforehand.
  - The dashboard's Money section had no owner. The foundation now adds it, hidden until a panel is added.
  - The menu's behavior with no pages was left open. It is now hidden.
  - The order of the sample data was not set.
  - The success criteria didn't cover every shared piece, didn't say quotes and invoices count separately, and "looks like its preview" couldn't be tested.
  - A few constraints were vague, and the list of spec files was incomplete.
- Build: the delete preview first always carried `blocked`, which would have changed the existing preview tests. It now carries it only when something blocks, and as the whole message, so the backend and the dialog share one wording.
- Build: `npm run seed` would have failed once money had records, since the CRM and products replace theirs first and money's records point at them. Each feature now lists its tables, and money clears them before the others load. `npm run empty` deletes the counters too, and the first number after it starts the counter again, so `test_commands.py` didn't change.
- Build: `test_routes.py` lists every route the app answers, so it gained `POST /api/money/totals`. This is an existing test that changed for a reason other than moved code.
- Build: the example path in `layout.test.ts` stays `../lib/price`. It is a made-up file in the products area, not the moved one.
- Build: the person chose to drop `e2e/money.spec.ts`, since it would need test-only code in the frontend build. `money/feature.test.tsx` covers the menu with a test feature, and whether the menu fits at 375, 768 and 1280 px is checked by eye and by `ui-check` once quotes adds a real page.
- Build: the chips use color pairs that the contrast check already covers, so no new tokens or pairs were needed.
- Build: Biome found the document's table styles less specific than `table.data` in `brand.css`. The document's styles are now in `frontend/src/styles/document.css`, which `DocumentPreview.tsx` imports.
- Build: the PDF fonts were converted from the `@fontsource` files already installed, using fontTools, rather than downloaded.
- Build: `money/features.ts` and the feature files imported each other. The `MoneyFeature` type moved to `money/feature.ts`.
- Build: a `vi.mock` factory can't use JSX, since it runs before the file's imports. The test feature uses `createElement`.
- Build: ty refused keyword arguments passed through `**` to fpdf2's `multi_cell`. `_text` now names them.
- Build: the backend and frontend document tests each keep their own sample with the same values, as the frontend can't read the backend's test files.
- Finish, from the `reviewer` agent: the spec didn't describe the totals route, the rounding, the limits, document numbers, the document or the chips. A new `docs/specs/money.md` does, linked from the index. `docs/TECH_STACK.md` didn't name fpdf2 or pypdf.
- Finish, from the `reviewer` agent: the plan still listed `e2e/money.spec.ts`, and its panel and delete dialog tests for the organization page and the dashboard. The plan is tidied, and those tests are added. `money/sample_data.clear` had no test.
