# Plan: bills

The intent is in `intent.md`. The spec changes are a new `docs/specs/bills.md`, and `docs/spec.md`, `organizations.md`, `deals.md`, `dashboard.md`, `layout.md`, `look-and-feel.md` and `data.md`. The mockup is `mockups/bills.html`.

## Approach

Bills live in the money area's `bills/` folders, backend and frontend, and plug in through the feature files the money foundation made. The organization's type belongs to the CRM, since organizations do, so this change also edits the CRM. `data.md` now says a feature may change another area when its intent does.

- **Organization type, in the CRM.**
  - A new `type` column on `organizations`: `customer`, `supplier` or `both`, not null. The migration fills existing rows with `customer`.
  - `OrganizationIn` gets `type`, `customer` by default, checked against the list with "Pick a type from the list."
  - `update_organization` refuses a change to `supplier` while the organization has deals: "Acme Corp has deals, so it must stay a customer." This is a CRM rule, beside the version check, before the hooks' checks.
  - Creating or editing a deal refuses an organization of type `supplier` with "Pick a customer from the list." on `organization_id`, in the existing `_check` in `crm/routes/deals.py`.
  - `organization_list` and `get_organization` return `type`. The lookup `organization` returns it too.
- **A new lookup, `organizations(conn)`.** It returns every organization as `{id, name, time_zone, type}`. Bills can't join the CRM's table, so the list and the dashboard read it once per request and match bills to it by id. With up to about 5,000 records in all this is one quick query. The sample data uses it to find the suppliers.
- **The bills table** (`money/bills/tables.py`): `id`, `organization_id` (foreign key with `RESTRICT`), `number`, `number_key`, `bill_date`, `due_date`, `amount_cents`, `tax_cents`, `category`, `notes`, `paid_date`, `created_at`, the people columns and `version`. `number_key` is `checks.normalize_key(number)`, unique together with `organization_id`. The total isn't stored: it is `amount_cents + tax_cents`, worked out when a bill is read.
- **Rules** (`money/bills/rules.py`), plain functions with no database:
  - `CATEGORIES`, `DUE_DAYS = 30`, `MAX_CENTS = 100_000_000`.
  - `status(bill, zone, now)`: `paid` with a paid date, `overdue` when `has_passed(due_date, zone, now)`, otherwise `unpaid`.
  - `due_within(bill, zone, now, days=30)`: unpaid, not overdue, and due no later than today + 30 days.
  - `spending(bills, months)`: totals by month key of `paid_date` and category.
- **Routes** (`money/bills/routes.py`, prefix `/bills`):
  - `GET /bills`: every bill with its supplier's name and time zone, total and status, plus the strip's totals. `?organization_id=` limits it to one supplier, for the supplier's page.
  - `GET /bills/{id}`, `POST /bills`, `PUT /bills/{id}`. Saving checks that the supplier is a `supplier` or `both` ("Pick a supplier from the list."), that the number is free for that supplier, and that the due date isn't before the bill date. `PUT` refuses a paid bill with "Mark this bill unpaid before you edit it.", before the version check, as an archived product is refused: if someone marked it paid meanwhile, that is the real reason. Otherwise the version is checked first, as for other records.
  - `POST /bills/{id}/paid` with `{paid_date, version}`, and `POST /bills/{id}/unpaid` with `{version}`. The paid date can't be in the future or before the bill date, in the supplier's time zone.
  - `GET /bills/suppliers`: the organizations a bill can use, for the form. The frontend money area can't import the CRM's API.
  - `GET /bills/dashboard`: unpaid and overdue totals and counts, the bills due in the next 30 days, the overdue bills with days late, and spending by month and category. The 12 months end with this month in US Eastern, as for the CRM's dashboard.
  - There is no delete route, so a `DELETE` gets 405.
- **What bills plug in** (`money/bills/feature.py`): the router, the friendly messages, a delete blocker that counts an organization's bills (0 for a deal), an organization check that refuses a change to `customer` while it has bills ("Northwind Software has bills, so it must stay a supplier."), the table and the seed.
- **Amounts in the form.** The form types dollars and sends cents with `lib/cents.ts`, as products do. Pydantic checks the cents: amount from 1 to `MAX_CENTS`, tax from 0 to `MAX_CENTS`.
- **The due date in the form** follows the bill date, 30 days later, until the person changes it. The backend doesn't fill it in. The API needs both dates.
- **Frontend bills** (`frontend/src/money/bills/`):
  - `feature.tsx`: the "Bills" menu link, the routes `/bills` and `/bills/:id`, the supplier's panel and the dashboard panel.
  - `pages/Bills.tsx`: the totals strip (the foundation's `TotalsStrip`), the status filter as a segmented control like the Contacts filter, passed to `DataTable` as `tools`, and the table. Its row actions are Edit and Mark paid, or Mark unpaid.
  - `pages/BillPage.tsx`, `forms/BillForm.tsx`, `components/BillDialogs.tsx` (the bill form's dialog, the paid dialog and marking unpaid), `components/BillButtons.tsx` (Edit and Mark paid, or Mark unpaid), `components/CategoryDot.tsx`, `components/SupplierBills.tsx` and `components/Icons.tsx` (the Bills icon).
  - `components/BillsDashboard.tsx`: one panel component holding the three panels in their own grid, so the section looks whole without the invoices panels.
- **Row buttons and order.** `DataTable` already takes `actions(row)` in place of Edit and Delete, as products use for Archive and Restore, so bills pass Edit and Mark paid, or Mark unpaid. It shows rows in the order it gets them until a heading is clicked, so `GET /bills` sends them by due date, newest first.
- **Charts.** Spending is a Recharts stacked `BarChart`, like the won and lost chart, with the keyboard behavior that chart has. The 30-day timeline is a small SVG drawn by hand: no Recharts chart places labeled markers on a date line and stacks labels that would overlap, and the drawing is about 40 lines.
- **Category colors.** New tokens `--cat-software` to `--cat-other` in `brand.css`, light and dark, as in `look-and-feel.md`. The chart reads them with `readToken`. No text sits on them, so `tokens.test.ts` gets no new pairs.
- **The organization page.** `OrganizationPanelProps` gets `type`, so the supplier's panel draws only for `supplier` and `both`. `OrganizationPage` shows the type and hides the Deals panel and "Add deal" for a `supplier`.
- **Organizations page.** A Type column, the type in each list item below 1280 px, and a segmented filter All, Customer, Supplier, Both, as on Contacts.
- **Deal form.** Lists only organizations of type `customer` or `both`.
- **Sample data.**
  - The CRM's sample data adds five suppliers (software, contractors, office landlord, travel, marketing) and makes one existing organization `both`.
  - `money/bills/sample_data.py` finds the suppliers through `organizations(conn)` and adds about 70 bills over the last 12 months, set relative to `now`, from a fixed list, with no randomness. Monthly bills come from the software vendor, landlord and contractor, plus a few large ones. Every bill dated more than 45 days ago is paid, 3 are overdue, and about 5 are due in the next 30 days. Paid dates are never after `now`.
- **`npm run seed` and `npm run empty`.** Both already clear every table. The warning in `commands.py` now names bills too.
- **New dependencies:** none.

## Files

### Backend

- `backend/migrations/versions/0005_add_bills.py`: new. Adds `organizations.type` with existing rows set to `customer`, and creates `bills`, with row level security as in 0002. Before merging, its number moves after the last migration on `main`, as the foundation plan says.
- `backend/app/crm/tables.py`, `schemas.py`, `records.py`: the `type` column, field, and its place in the list and the record.
- `backend/app/crm/routes/organizations.py`: the deals rule on a change to `supplier`.
- `backend/app/crm/routes/deals.py`: the organization's type in `_check`.
- `backend/app/crm/offer.py`: `type` in `ORGANIZATION_FIELDS`, and `all_organizations`, offered as the `organizations` lookup.
- `backend/app/crm/sample_data.py`: the five suppliers and the one `both`.
- `backend/app/hooks.py`: the `organizations` lookup, and `type` in the comment on `organization`.
- `backend/app/money/bills/`: `feature.py` filled in, and new `tables.py`, `schemas.py`, `rules.py`, `records.py` (loading bills with their supplier's name and zone, and the strip's totals), `routes.py`, `sample_data.py`.
- `backend/app/commands.py`: bills in `WHAT_IS_DELETED`.

### Frontend

- `frontend/src/components/Panels.tsx`: `type` in `OrganizationPanelProps`.
- `frontend/src/crm/types.ts`, `forms/OrganizationForm.tsx`, `pages/Organizations.tsx`, `pages/OrganizationPage.tsx`, `forms/DealForm.tsx`: the type.
- `frontend/src/money/bills/`: `feature.tsx` filled in, and new `api.ts`, `types.ts`, `lib/rules.ts` (the due date default, the filter), `pages/`, `forms/` and `components/` as above.
- `frontend/src/styles/brand.css`: the category tokens, the category dot, the timeline and the bills dashboard grid. `narrow.css`: one column below 1280 px.

### Tests

- `backend/tests/crm/`: type defaults to customer and is checked; a deal for a supplier is refused on create and edit; a change to supplier with deals is refused; the list and record carry the type; the migration leaves existing organizations as customers.
- `backend/tests/money/bills/`: new.
  - `test_rules.py`: status around midnight in Sydney and Honolulu, due today not overdue, the 30-day window's ends, spending by paid month and category.
  - `test_routes.py`: add, edit, mark paid and unpaid; a duplicate number refused, ignoring case and spaces at either end, but allowed for another supplier; a customer as supplier refused; due before bill date refused; zero amount, negative tax and over the limit refused; a paid date in the future or before the bill date refused; editing a paid bill refused; old versions refused; `DELETE` refused; signed out refused.
  - `test_hooks.py`: an organization with bills can't be deleted and the preview says why; it can't change to customer; it can change to both.
  - `test_dashboard.py`: the totals, the due list and the overdue list match a small set of bills, and spending matches the paid bills by month paid and category.
  - `test_sample_data.py`: every panel has data, about 70 bills, 3 overdue, none paid in the future, from suppliers only.
- `backend/tests/test_routes.py`: the new routes. `backend/tests/test_commands.py`, if it checks the warning's text.
- `frontend/src/money/bills/`: tests for the form (due date follows the bill date until changed, dollars to cents, errors beside fields), the page (filter, strip, row actions by status, no Delete), the paid dialog, the supplier's panel (shown only for supplier and both) and the dashboard panel (figures, overdue list, the chart's subtitle).
- `frontend/src/crm/`: the type in the organization form, table, filter and page; no Deals panel for a supplier; the deal form lists only customers and both.
- `e2e/bills.spec.ts`: add a bill, edit it, mark it paid and unpaid, and see it on the supplier's page and the dashboard. `e2e/test-app.mts` gets a supplier and a few bills if its sample data needs them. Each step waits for the data it needs first.

### Docs

- `docs/specs/` and `docs/spec.md`: done in this phase.
- `docs/Project_Architecture_Blueprint.md`: bills and the `organizations` lookup, in the Build phase.
- `docs/STATUS.md`: a line when the work is done.

## Order of work

1. Organization type: migration column, CRM backend and its tests.
2. CRM frontend: form, table, filter, page, deal form, with their tests.
3. Bills backend: table, rules, routes, feature, with their tests.
4. Bills frontend: list, form, paid dialog, page, supplier's panel, with their tests.
5. Dashboard: the route, then the panel, with their tests.
6. Sample data, the e2e test, docs, `npm run check`, then a look in a real browser in light and dark mode at desktop and phone widths, and the `ui-check` agent.

## Risks

- **Built alongside quotes and invoices.** They may also edit `OrganizationPage.tsx`, `hooks.py`, the CRM's sample data and the migration number. Whichever merges second rebases and renumbers its migration. The bills dashboard panel is one self-contained component, so the order of panels follows `FEATURES`.
- **Time zones.** Overdue, the 30-day window and the paid date's limits all use the supplier's zone, and the 12 months use US Eastern. The rule tests fix `now` near midnight in zones on both sides of UTC.
- **One-second tests.** The dashboard and sample data tests use small fixed sets of bills, and the sample data test loads the data once per module.
- **The `organizations` lookup** reads every organization for each bills request. That is fine at about 5,000 records. If it ever isn't, it can take a list of ids.

## Proof

- `npm run check` passes.
- Success criteria:
  - 1: `npm run check`.
  - 2: `test_routes.py`, the page and form tests, and `e2e/bills.spec.ts`.
  - 3: `test_dashboard.py` and the dashboard panel test.
  - 4: `test_routes.py` and the form test.
  - 5: `test_rules.py`, the page test and the dashboard panel test.
  - 6: the CRM tests and `test_routes.py`.
  - 7: the dashboard panel test.
  - 8: `test_routes.py`, `test_hooks.py` and the page test.
  - 9: the supplier's panel test and `e2e/bills.spec.ts`.
  - 10: the page and dashboard panel tests, and by eye.
  - 11: `test_sample_data.py`, and by eye on a fresh copy.
- Someone opens the app in a real browser, in light and dark mode, at desktop and phone widths, and sees no console errors. The `ui-check` agent checks it against the spec and the brand.

## Corrections

- Design, from the person: the bill figures on the dashboard and in the strip use the total with tax. The intent left this open.
- Design, from the person: the bill number and the category are required, and the category has no default.
- Design, from the person: an organization with deals can't change to supplier. The intent only covered the other direction.
- Design: the intent's list of spec files missed `deals.md`, `layout.md`, `look-and-feel.md` and `data.md`, which the organization's type, the Money menu, the category colors and the sample data change.
- Design: the brand skill puts Raspberry fifth in chart series, but `look-and-feel.md` keeps it for alerts, so the six categories use the other five brand colors and grey.
- Design: the mockup's first timeline overlapped labels that were close together, not only those on the same day. The spec now stacks any labels that would overlap.
- Design: the first draft of this plan added row actions to `DataTable`, which it already has.
- Design: a one-off sum was run with `python3` instead of `uv run`.
- Build: `test_migrations.py` compared each table's `CREATE TABLE` with the migrations' SQL, which fails once a later migration adds a column. Columns added later are now listed in `ADDED_LATER` and checked through their `ALTER TABLE`. This is an existing test that changed.
- Build: `test_startup.py` deleted organizations directly, which bills now block. It now clears every table, children first, as `npm run empty` does. The seed and startup tests count 20 organizations, and the lookup test expects `type`.
- Build: the "nothing built" tests in `Layout.test.tsx` and `Dashboard.test.tsx` stopped being true. The layout check forbids those files from mocking the money area, so they moved to `frontend/src/money/no-features.test.tsx`, which mocks bills as empty.
- Build: an edit refused on an old version sends the bill back, and the error reply couldn't write its dates as JSON. The bills routes pass `latest_bill`, which encodes it first.
- Build: the form worked out the starting due date on every render, which broke while a date was being typed. It is now worked out once, and the due date only follows a whole date.
- Build: the Money menu showing for the first time pushed the top bar past one line at 1280 px and past the screen at 768 px. The bar's padding and gaps and the links' padding are a little smaller. `navigation.spec.ts` and `records.spec.ts` now expect the Money menu and the Type column.
- Build: the mockup showed the total in the form, but the spec leaves it out. The mockup now matches the spec.
- Finish, from the `reviewer` agent: the plan said a bill's version is checked first, but a paid bill is refused before it, as an archived product is. The plan now says so. Its file list left out `records.py`, `BillDialogs.tsx`, `BillButtons.tsx` and `Icons.tsx`, named a `PaidDialog.tsx` that is inside `BillDialogs.tsx`, and didn't name `all_organizations`.
- Finish, from `ui-check`: with the Money menu, seven links didn't fit on a phone, and the current page's name was cut off. The person chose icons only on phones, so `layout.md` changed. The timeline's text was too small on a phone and its labels ran past the end or under other stems; the drawing is narrower on a phone, a label goes left of its line when it would run past the end, and labels sit over the stems. The phone sort box said "Sort by supplier" while bills are sorted by due date, so `DataTable` takes the column it starts sorted by. The row buttons' names now start with their visible text ("Mark paid KC-1026"). In the organization form, Type sits beside the time zone, so Industry isn't alone on a row.
- Finish, from the `reviewer` agent: a new bill's date started as today in US Eastern and didn't follow the supplier picked. It now starts in the supplier's zone, until the person changes it. Magic numbers in the form, the dashboard panel and the sample data are now named constants.
