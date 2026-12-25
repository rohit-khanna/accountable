# Plan: invoices and payments

The intent is in `intent.md`. The spec changes are in `docs/spec.md` and `docs/specs/`: a new `invoices.md`, and `money.md`, `company-settings.md`, `dashboard.md`, `layout.md`, `deals.md`, `organizations.md`, `search.md` and `data.md`. There is no quotes area file yet. The mockup is `mockups/invoices.html`.

## Decisions the intent left open

These are in the spec. They need the person's agreement with this plan.

- **Where the Documents settings live** (chosen by the person): in the money area, since quotes and invoices both use them. The Settings page gets a slot for panels from other areas, and money adds the Documents panel there, with its own Save.
- **Designs** (chosen by the person): Classic, Bold and Minimal, as in the mockup.
- **Editor** (chosen by the person): an invoice has its own page, `/invoices/:id`, with the form beside the preview.
- **Paid bar** (chosen by the person): on the invoice page and its document, not in the list.
- **An issued invoice keeps its text.** Issuing keeps the company's details and the organization's and deal's names, as well as the tax, so the PDF never changes. The design, accent color and logo still follow Settings, since quotes and invoices share them.
- **A deal with invoices can't move to another organization.** The invoice keeps its `organization_id`, which makes the organization's panel, its delete check and the dashboard simple queries, and this rule keeps it true.
- **A deleted draft still blocks a delete**, as "1 deleted draft invoice". It stays in the database and points at the deal, so the database would refuse the delete anyway, with the wrong message.
- **A payment's date** can't be before the issue date or in the future. **Payments can't be edited**, only deleted and recorded again.
- **The Invoices list has a strip** of "Still owed" and "Overdue", using the foundation's `TotalsStrip`.

## Approach

All invoice code is in `money/invoices/`, plugged in through its `feature.py` and `feature.tsx`. The designs, accent color and logo are shared by quotes and invoices, so they go in the money area's shared code.

- **Tables** (`money/invoices/tables.py`, migration `0005_create_invoices.py`):
  - `invoices`: `deal_id` and `organization_id` (both `RESTRICT`), `status` (`draft`, `issued`, `paid`, `void`), `number` and `number_key` (null until issued), `note`, `issue_date`, `due_date`, `subtotal_cents`, and, kept at issue, `tax_label`, `tax_rate_thousandths`, `tax_cents`, `total_cents`, `company_name`, `company_address`, `company_email`, `company_phone`, `organization_name` and `deal_name`. Then the usual `version`, created and people columns, and `deleted_at` and `deleted_by` for the soft delete.
  - `invoice_lines`: the foundation's `line_columns()`, and `invoice_id` with `CASCADE`. A draft's lines are replaced on each save, which is not a delete of a record anyone sees.
  - `invoice_payments`: `invoice_id` (`RESTRICT`), `paid_on`, `amount_cents`, `method`, `reference`, the created and people columns, and `deleted_at` and `deleted_by`.
  - `document_style`, in `money/tables.py`: one row with `design`, `accent`, `logo` (`LargeBinary`), `logo_type`, `version`, `changed_at` and the people columns.
  - Row level security on every new table, as in 0002. The migration may need renumbering before merging if quotes or bills merge first.
- **Statuses.** The stored status is `draft`, `issued`, `paid` or `void`. `display_status(invoice, paid_cents, today)` in `money/invoices/rules.py` gives `part_paid` or `overdue` for an issued invoice, using `timezones.has_passed`. Every list, panel and the dashboard use it.
- **Saving a draft** (`PUT /api/invoices/{id}`): checks the version, refuses anything but a draft, builds each line with `line_from_product`, works out the subtotal with `amounts.totals`, locks the deal with `lookups.lock_deal`, and checks the deal's limit. Drafts don't keep tax, since they use the rate in Settings until they are issued.
- **The deal's limit** (`rules.check_deal_limit`): the subtotals of the deal's invoices that aren't void or deleted, the one being saved counted at its new subtotal, must be no more than `value * 100`. The deal lock makes two saves at once wait for each other.
- **Issuing** (`POST /api/invoices/{id}/issue`): saves the form as above, then refuses no lines or a zero total, locks the deal and checks the limit again, takes `numbers.next_number(conn, INVOICE)` with the prefix now in Settings, sets the issue date to `today_in(organization's zone)` and the due date from the payment terms, and keeps the tax, totals and text. One transaction, so a failure gives no number away.
- **Payments** (`POST /api/invoices/{id}/payments`, `DELETE /api/invoices/{id}/payments/{payment_id}`): each first raises the invoice's `version` with an `UPDATE`, which locks its row until the request ends, so two payments at once can't take it below zero. Then it checks the status and the amount against the balance, saves, and sets the status to `paid` or back to `issued`.
- **Voiding and deleting** (`POST /api/invoices/{id}/void`, `DELETE /api/invoices/{id}`): void needs an issued invoice with no payments that aren't deleted. Delete needs a draft, and sets `deleted_at`. Every query leaves out deleted rows, except the delete blocker.
- **Deal and organization hooks** (`feature.py`):
  - `deal_checks`: refuses lowering a won deal's value below its invoiced total, and moving a deal with invoices to another organization.
  - `delete_blockers`: "invoice" for those not deleted, and "deleted draft invoice" for the deleted ones, for a deal by `deal_id` and for an organization by `organization_id`.
- **Names in lists.** The list, the panels and the dashboard need each invoice's deal and organization names and the organization's time zone. A new lookup, `deal_summaries(conn, ids) -> {id: {name, organization_id, organization_name, time_zone}}`, offered by the CRM in `crm/offer.py`, loads them in one query rather than one per invoice. An issued invoice's document uses its kept names.
- **The document.** `money/invoices/document.py` builds a `MoneyDocument` from an invoice: the dates in words, the mark (PART PAID, PAID, OVERDUE, VOID), and `paid` for an issued or paid invoice. `GET /api/invoices/{id}` returns the invoice with its document. `POST /api/invoices/{id}/preview` takes the unsaved form and returns the document, so the live preview is drawn from what the backend works out. `GET /api/invoices/{id}/pdf` returns `render_pdf(document)` as `INV-0042.pdf`.
- **Designs.** `money/style.py` holds `document_style(conn) -> DocumentStyle`, which replaces `BRAND_STYLE`, and the checks for the accent color and the logo. `DocumentStyle.design` becomes `classic`, `bold` or `minimal`, and `logo` becomes a token, the row's `version`, or None.
  - `pdf.py` takes the accent color from the style and draws the head, the lines' heading and the total in the design's way. The three designs share every other part, so each is a few lines, not a copy of the whole layout. The paid bar is drawn under the totals. The logo is drawn from the bytes with fpdf2's `image`, at most 40 pt high.
  - `DocumentPreview.tsx` gets the same: a `doc-classic`, `doc-bold` or `doc-minimal` class, the accent as a CSS variable, the paid bar, and the logo. The styles are in `document.css`.
  - The logo isn't put in every document, since it can be 1 MB and the preview updates as you type. A `useLogo(token)` hook in `money/components/` loads `GET /api/money/document-style/logo` once per version, with the sign-in token, and gives the preview an object URL.
- **The Documents panel.**
  - `GET /api/money/document-style` returns the design, accent, whether there is a logo, the version and who changed it. `PUT` takes the design, the accent, the version and `logo`: left out to keep it, null to remove it, or the file as base64 to replace it. Base64 in JSON means no multipart parser, so no new dependency, and one save with one version check. `GET /api/money/document-style/sample` returns a sample invoice for the company.
  - The accent must match `#` and six hex digits and have a contrast of at least 4.5:1 against white, worked out with the WCAG formula in `style.contrast_with_white`. The frontend works it out too, in `money/lib/contrast.ts`, for the hint under the box.
  - The logo is decoded, then opened with Pillow: its format must be PNG or JPEG, whatever the name says, and it must load fully. SVG and anything else is refused. Then its size: 1 MB or less, and 4,000 px or less on each side.
  - `Panels.tsx` gets `settingsPanels`, which `SettingsPage.tsx` draws under "Company details". `features.ts` gives it money's `DocumentsPanel`. The panel draws the sample with its unsaved choices, and an unsaved logo from the file the person picked.
- **Search.** `money/invoices/search.py` adds an Invoices group with `find_by_name(..., column=invoices.c.number_key)`, leaving out drafts and deleted invoices.
- **Dashboard.** `GET /api/invoices/dashboard` returns what's owed, what's overdue and on how many invoices, the five groups by days past due in each organization's zone, and the payments of each of the last 12 months, using `timezones.last_months` and `month_key`. `OwedPanel.tsx` draws the bar and its legend. `PaymentsPanel.tsx` draws the columns with Recharts, as the chart of won and lost value does, with the same hover, keyboard and "so far" hatching.
- **Sample data** (`money/invoices/sample_data.py`), run after company settings:
  - For each won deal of the last 12 months, one invoice, or two for a few deals billed in stages, with subtotals that add up to the deal's value. Lines come from the sample products, with the last line's quantity and price set so the subtotal matches exactly. If quotes is merged first, a deal with an accepted quote copies its lines instead. Otherwise the quotes change makes them match, as its intent asks.
  - Issued on the close date, numbered in date order. Most are paid in one or two payments, some part paid, some overdue, spread across the four overdue groups, a few drafts and one void. No payment is in the future.
  - `document_style` gets the Classic design, the default accent and a sample logo, `backend/app/money/sample_logo.png`, a small made-up mark for the made-up company. `npm run empty` sets it back to the defaults with no logo.
- **New dependency: none new to install.** Pillow is already installed, as fpdf2 needs it. It is added to `pyproject.toml` with `uv add pillow`, because our code now imports it. It is the usual way to check an image in Python, and the only safe way to know a file is really a PNG or JPEG. No new frontend dependency.

## Files

### Backend

- `backend/app/hooks.py`: the `deal_summaries` lookup.
- `backend/app/crm/offer.py`: offers `deal_summaries`.
- `backend/app/money/document.py`: `DocumentStyle` with the three designs, the logo token, `BRAND_STYLE` removed.
- `backend/app/money/style.py`: new. `document_style`, `contrast_with_white`, the logo checks, and `logo_bytes`.
- `backend/app/money/tables.py`: `document_style`.
- `backend/app/money/routes.py` and `schemas.py`: the Documents routes and their model.
- `backend/app/money/pdf.py`: the designs, the accent, the logo and the paid bar.
- `backend/app/money/sample_data.py`: resets `document_style` with the counters. `backend/app/money/sample_logo.png`: new.
- `backend/app/money/invoices/`: `feature.py` filled in, and new `tables.py`, `rules.py`, `routes.py`, `schemas.py`, `document.py`, `search.py`, `dashboard.py` and `sample_data.py`.
- `backend/migrations/versions/0005_create_invoices.py`: new.
- `backend/app/commands.py`: `npm run empty` resets `document_style`, if it is not already done through `money/sample_data.clear`.
- `pyproject.toml` and `uv.lock`: `pillow`.

### Frontend

- `frontend/src/components/Panels.tsx`: `settingsPanels`.
- `frontend/src/company/pages/SettingsPage.tsx`: draws them.
- `frontend/src/api.ts`: a `download` helper that fetches a file with the sign-in token, for the PDF and the logo.
- `frontend/src/money/types.ts`: the style's designs and logo token.
- `frontend/src/money/features.ts`: the settings panel.
- `frontend/src/money/components/DocumentPreview.tsx`, `useLogo.ts` and `DocumentsPanel.tsx`; `frontend/src/money/lib/contrast.ts`; `frontend/src/money/api.ts`: the Documents routes.
- `frontend/src/styles/document.css`: the three designs, the paid bar and the logo.
- `frontend/src/money/invoices/`: `feature.tsx` filled in (the Invoices link, two routes, the search group, the deal, organization and dashboard panels), and new `api.ts`, `types.ts`, `search.tsx`, `pages/Invoices.tsx`, `pages/InvoicePage.tsx`, `forms/InvoiceForm.tsx`, `forms/PaymentDialog.tsx`, `components/PaymentsTable.tsx`, `components/PaidBar.tsx`, `components/DealInvoicesPanel.tsx`, `components/OrganizationInvoicesPanel.tsx`, `components/OwedPanel.tsx` and `components/PaymentsPanel.tsx`.
- `frontend/src/styles/brand.css`: the invoice page's split, the paid bar and the dashboard's two-column Money section. The aging colors use existing chart tokens. Any new text color pair goes in `tokens.test.ts`.

### Tests

- `backend/tests/money/test_style.py`: contrast at, under and over 4.5:1, a bad color, a PNG and a JPEG taken, a text file renamed `.png`, an SVG, a GIF, a broken PNG, 1 MB and one byte over, 4,001 px. The images are made in memory, a few pixels each, so the tests stay fast.
- `backend/tests/money/test_document.py`: each design, with an accent and a logo, gives a PDF whose text matches the document, read back with pypdf. The marks and the paid bar's text are in the PDF. One PDF per design, made once per test session.
- `backend/tests/money/invoices/`:
  - `test_rules.py`: `display_status` for each case, near midnight in Sydney and Honolulu. The $10.61 example.
  - `test_drafts.py`: create on a won deal only, save, the deal's limit on save and on issue, the backend ignoring totals sent from the browser, an archived product refused, delete hides the draft.
  - `test_issue.py`: number, dates and tax kept, no lines or a zero total refused, an issued invoice can't be changed or deleted through the API, a later change to the tax or the company in Settings changes nothing, a prefix change, and two issues at once on a file SQLite database getting different numbers with no gap.
  - `test_payments.py`: part paid then paid, an amount over the balance, zero, a date before the issue date or in the future, a payment on a draft or void invoice, deleting a payment brings back the balance and the issued status, and two payments at once can't overpay.
  - `test_void.py`: keeps the number and marks VOID, refused with payments, refused on a draft.
  - `test_hooks.py`: a deal or organization with invoices, or only a deleted draft, can't be deleted, with the message. Lowering a won deal's value below its invoices and changing its organization are refused.
  - `test_lists.py`: the list, the deal and organization panels' data and the strip leave out deleted drafts and payments, and void invoices from what's owed.
  - `test_dashboard.py`: owed, overdue, the five groups at their edges (due today, 1, 30, 31, 60, 61, 90 and 91 days late), and payments by month, deleted payments left out.
  - `test_search.py`: found by part of its number, drafts and deleted ones not found.
  - `test_sample_data.py`: each deal's invoices add up to its value, every status and overdue group is there, no payment is in the future, the logo is set.
- `backend/tests/test_routes.py`: the new routes.
- `frontend/src/money/components/DocumentPreview.test.tsx`: each design's class, the accent, the paid bar, the logo.
- `frontend/src/money/components/DocumentsPanel.test.tsx`: the sample changes before saving, a low-contrast color shows the message, a refused logo shows the backend's message.
- `frontend/src/money/lib/contrast.test.ts`.
- `frontend/src/money/invoices/`: `InvoicePage.test.tsx` (draft form and preview, issued page with payments, Void hidden with payments, Record payment hidden when paid), `Invoices.test.tsx`, `DealInvoicesPanel.test.tsx` (no panel on an open deal, no button when fully invoiced), `OwedPanel.test.tsx` and `PaymentsPanel.test.tsx`.
- `frontend/src/company/pages/SettingsPage.test.tsx`: a settings panel is drawn.
- `e2e/invoices.spec.ts`: from a won deal, make an invoice, add lines, see the preview's total, issue it, record a part payment then the rest and see Paid, download the PDF, find it by number, and see the Documents panel change the preview. Each step waits for the data it needs.
- `e2e/settings.spec.ts`: the Documents panel saves a design and an accent.

### Docs

- `docs/specs/` and `docs/spec.md`: done in this phase.
- `docs/Project_Architecture_Blueprint.md`: the invoices feature, the settings panels slot and the document style, in the Build phase.
- `docs/STATUS.md`: a line when the work is done.

## Order of work

1. Migration, tables, `deal_summaries`, and `display_status`, with their tests.
2. Drafts, the deal's limit, issuing and numbers, with their tests.
3. Payments, void and delete, the deal and organization hooks, with their tests.
4. The document and the PDF: designs, accent, logo, marks and paid bar, and the Documents routes and checks, with their tests.
5. Lists, search and the dashboard route, with their tests.
6. Frontend: the settings slot and the Documents panel, the preview's designs, then the invoice page, list and panels, then the dashboard panels, with their tests.
7. Sample data and the sample logo.
8. The end-to-end tests, the docs, `npm run check`, then a look in a real browser in light and dark mode at 375, 768 and 1280 px, and the `ui-check` agent.

## Risks

- **Clashes with quotes and bills.** Both may add `0005` and edit `pdf.py`, `document.py` or `Panels.tsx`. Each feature moves its migration after the last one on `master` before merging. If quotes merges first with `BRAND_STYLE`, this change switches quotes to `document_style(conn)`, a one-line change in its folder that the intent asks for.
- **Two people at once.** Two saves or issues on one deal are kept in order by the deal lock. Two payments on one invoice by the invoice row lock. Two issues at once by the counter's row lock. The tests run on SQLite, which locks the whole database, so the threads tests prove no gaps or repeats there, and Postgres's row locks give the same result.
- **PDF tests and the one-second rule.** Three designs with a logo mean more PDFs. Each is made once per test session and kept, with a tiny logo.
- **The logo in the database.** Up to 1 MB in one row is fine for Postgres. It is never sent with a document, only fetched once per version.
- **Overdue near midnight.** Overdue and the groups depend on today in each organization's zone. The rules take `now` as an argument, so the tests fix the time.
- **Deal value is in whole dollars, amounts in cents.** Every comparison is in cents, `value * 100`.

## Proof

- `npm run check` passes.
- Success criteria:
  - 1: `npm run check`.
  - 2: `test_rules.py` and `test_document.py`, the $10.61 example in the app and the PDF.
  - 3: `test_issue.py`.
  - 4: `test_payments.py`.
  - 5: `test_rules.py`, `test_lists.py`, `test_dashboard.py` and `InvoicePage.test.tsx`.
  - 6: `test_issue.py`'s threads test.
  - 7: `test_document.py` for each design with a logo, for an invoice and a quote-like document, and by eye.
  - 8: `test_style.py` and `DocumentsPanel.test.tsx`.
  - 9: `test_drafts.py` and `test_hooks.py`.
  - 10: `test_void.py` and `test_hooks.py`.
  - 11: `test_drafts.py`, `test_payments.py`, `test_lists.py` and `test_dashboard.py`.
  - 12: `test_document.py`, `DocumentPreview.test.tsx` and `test_dashboard.py`.
  - 13: `test_sample_data.py`, and a look at a fresh copy.
- Someone opens the app in a real browser, in light and dark mode, at desktop and phone widths, and sees no console errors. The `ui-check` agent checks it against the spec and the brand.

## Corrections

- Intent phase: no corrections were recorded for this intent.
- Design: the mockup's Bold design first had the PAID mark over the due date. It is moved lower.
- Design: the PAID mark was first in the accent color. It is now dark Sea Green in every design, so a red or blue accent never makes "paid" look like a warning.
- Design: the spec first put the Invoices search group after Deals. The code puts money's groups after Products, so the spec now says so.
- Design: the spec first asked before leaving a draft with unsaved changes. It was dropped as not asked for.
- Build: sample data needed the won deals and the active products, so `hooks.lookups` gained `won_deals` and `active_products`, and `deal_summaries` for the lists.
- Build: `PaidBar` is in `money/components/`, not in `invoices/`, because the shared preview draws it. The style function is `document_style_for`, and `get_style` also returns `id` and `added_by`, as the company settings do.
- Build: `DataTable` had to have an Add button. It is now optional, with an `emptyHint`, because invoices are made from a deal's page.
- Build: the spec's contrast example said 6.6 to 1 for #036B50. It is 6.52, so the spec and the mockup now say 6.5 to 1.
- Build: two issues at once failed on SQLite with "database is locked". A route that changes an invoice now first holds its row with an update that changes nothing.
- Build: an invoice's search result also has `name`, the number, and its detail also has `deal_value`, `other_invoiced_cents`, `payment_terms_days` and `due_if_issued_today` for the form.
- Build: with the Money menu shown, the end-to-end tests found the search box's placeholder cut off at 1280 px and the tablet header wider than the screen. The top bar has less space between its links from 1280 px to 1439 px and on tablets.
- Build: the logo's address was revoked by React's double effect in development, so the browser could not load it. It is now made and revoked in the same effect.
- Build: the payments table and the hidden logo input made phone pages scroll sideways. The table now scrolls in its panel, and the logo row holds the input.
- Build: on phones, the seven links left no room for the current page's name, which spilled over the next icon. Agreed by Rohit Khanna: on phones the links are icons only, and the current one is highlighted. `docs/specs/layout.md` now says so.
- Finish: the review found the planned SettingsPage test missing; it is added. Also fixed from the review: a payment that changes the invoice's status now marks who changed it, a slow older preview can no longer replace a newer one, and the sample invoice's dates use the app's default zone.
