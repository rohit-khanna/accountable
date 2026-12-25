# Plan: quotes

The intent is in `intent.md`. The spec changes are a new `docs/specs/quotes.md`, and `docs/spec.md`, `money.md`, `layout.md`, `deals.md`, `organizations.md`, `company-settings.md`, `search.md` and `data.md`. The mockup is `mockups/quotes.html`.

## Approach

Quotes fill in the empty quotes feature the money foundation made: `backend/app/money/quotes/` and `frontend/src/money/quotes/`. They use the foundation's amounts, lines, numbers, document, PDF, chips, totals strip and hooks, and build none of their own.

### Data

- **`quotes` table:** `id`, `number`, `number_key` (lower case, unique, for search), `deal_id` (`RESTRICT`), `status` (`draft`, `sent`, `accepted` or `declined`), `created_on` (a date in the organization's time zone), `valid_until`, `note`, `subtotal_cents`, `sent_at`, `sent_by`, `decided_at`, `decided_by`, `kept` (JSON, empty while a draft), and the usual `created_at`, `added_by`, `changed_by` and `version`.
- **`kept`** holds what a quote keeps when it is sent: the tax label and rate, the company's name, address, email and phone, the organization's name, and the main contact's name and email. One JSON column is simpler than ten nullable ones, and nothing searches or sorts by them. SQLAlchemy's `JSON` type works on SQLite and Postgres.
- **`subtotal_cents`** is worked out by the backend on every save, from the lines. Only a draft can change, so it never goes stale. It lets the totals strip add up the statuses without reading every line.
- **Expired is not stored.** The backend works it out when it reads a quote: a sent quote whose `valid_until` has passed in its organization's time zone (`timezones.has_passed`). Each quote in a reply has a `shown_status`, which is `expired` or its status.
- **`quote_lines` table:** `id`, `quote_id` (`CASCADE`) and the foundation's `line_columns()`.
- **One accepted quote per deal:** a unique index on `deal_id` where `status = 'accepted'`, written with `postgresql_where` and `sqlite_where`. The route also locks the deal first, so the second person gets a clear message, not a database error.
- **Migration:** `backend/migrations/versions/0006_create_quotes.py`, with row level security as in 0002 and 0004. Bills merged a 0005 first, so this one moves after it.

### Hooks

The foundation's lookups don't give a deal's main contact, or an organization's open deals. Two small additions, in `backend/app/hooks.py` and `backend/app/crm/offer.py`:

- `deal` also returns `main_contact_id`.
- `contact(conn, id) -> {id, name, email}`.
- `open_deals(conn, org_id) -> [{id, name, stage}]`, for the copy dialog.

`data.md` says a feature changes only its own folder. This is the first time a feature needs data the foundation didn't offer, and a lookup is the way the spec gives areas to share data. The plan names it here so the reviewer can check it.

### Backend: `backend/app/money/quotes/`

- `tables.py`: the two tables and the index.
- `schemas.py`: `QuoteIn` (deal id, valid until, note, lines) and `QuoteEdit` (the same without the deal, plus version), `LineIn` (optional `id` of a saved line, product id, quantity, name, description, unit price), `CopyIn` (optional deal id), `VersionIn`. Up to 100 lines, a note up to 1,000 characters. Friendly messages for these fields.
- `rules.py`: the small pure rules, each with its own test:
  - `shown_status(quote, zone, now)`.
  - `deal_value_dollars(subtotal_cents)`: `(subtotal_cents + 99) // 100`, which rounds up to the next whole dollar.
  - `default_valid_until(created_on)`: 30 days later.
  - `send_refusal(quote, line_count, zone, now)`, `accept_refusal(...)`: the message, or `None`.
- `records.py`: reading quotes. `get_quote(conn, id)` with its lines and `shown_status`, `quote_list(conn, deal_id=None, organization_id=None)`, `strip_totals(quotes)`, and `build_document(conn, quote, lines)`: the foundation's document dict, from `kept` for a quote that has been sent and from the live lookups for a draft. The mark is `DRAFT` for a draft and `EXPIRED` for an expired quote.
- `routes.py`, under `/quotes`:
  - `GET /quotes` (optional `deal_id` or `organization_id`): the quotes and, without a filter, the strip's totals.
  - `GET /quotes/{id}`: the quote, its lines and its document.
  - `POST /quotes`: creates a draft on an open deal, with the next number (`numbers.next_number`) and the prefix from Settings. Each line goes through `lines.line_from_product`, so an archived product is refused.
  - `PUT /quotes/{id}`: saves a draft, after the version check. A line with the `id` of one already saved keeps its product, checked or not, and takes the edited name, description, quantity and price. A line with no `id` goes through `line_from_product`. Then the lines are replaced and `subtotal_cents` worked out again.
  - `POST /quotes/preview`: the document for a form that hasn't been saved, for the live preview. It saves nothing, and checks the lines as a save would.
  - `POST /quotes/{id}/send`, `/accept`, `/decline`: each takes the version and locks the quote. Send fills `kept`. Accept locks the deal, checks it is open and the quote hasn't expired, marks the quote accepted, then calls `lookups.move_deal(conn, deal_id, "won", person, {"value": deal_value_dollars(subtotal)})`. Marking the quote accepted first means the deal-closed listener declines only the others.
  - `POST /quotes/{id}/copy`: a new draft with a new number, the original's lines (including their `product_id`, even if archived), its note and a valid-until date 30 days from today. It goes on the original's deal if that is open, or on the deal given, which must be an open deal of the same organization. With neither, it is refused with "Acme Corp has no open deal to copy this quote to."
  - `GET /quotes/{id}/copy-targets`: the organization's open deals.
  - `GET /quotes/{id}/pdf`: `pdf.render_pdf(build_document(...))`, as `QT-0004.pdf`.
- `listeners.py`: `decline_open_quotes(conn, deal, person)`, plugged into `deal_closed`. It declines the deal's draft and sent quotes and adds "QT-0003 declined because the deal was won" (or lost) to the deal's timeline with `lookups.add_deal_entry`. And `count_quotes(conn, kind, id)` for the delete blocker, which counts an organization's quotes across its deals.
- `search.py`: the Quotes group, with `find_by_name(..., column=quotes.c.number_key)`, newest number first.
- `sample_data.py`: the quotes `seed`.
- `feature.py`: fills in `FEATURE` with the router, search group, friendly messages, blocker, listener, tables and seed.

### Frontend: `frontend/src/money/quotes/`

- `types.ts`, `api.ts`: the quote, the list with its totals, and calls for each route. The PDF is fetched with the session's token and saved through a link, since a plain link can't send the token.
- `pages/Quotes.tsx`: the totals strip and the shared `DataTable`, with no Add, Edit or Delete. Columns and list items as in the spec.
- `pages/QuotePage.tsx`: the header with the buttons the status allows, `ConfirmDialog` for each status change, the draft form beside `DocumentPreview`, or the preview alone once sent.
- `pages/NewQuotePage.tsx`: the same form for `/deals/:id/quotes/new`. The first Save creates the quote and goes to its page.
- `forms/QuoteForm.tsx`: Valid until, the lines and the note. Each line keeps the `id` it was saved with. The product list comes from `GET /api/products`, active ones only. This calls the products area's route, not its code, so the layout rule holds.
- `components/LivePreview.tsx`: calls `POST /quotes/preview` 300 ms after the last change, with React Query, and keeps showing the last good document while a line has an error.
- `components/CopyDialog.tsx`: copies at once when the deal is open, or lets the person pick an open deal, or says there is none.
- `components/DealQuotes.tsx` and `OrganizationQuotes.tsx`: the panels.
- `search.tsx`: the Quotes search group.
- `feature.tsx`: the Quotes link, the three routes, the search group and the two panels.
- Leaving a draft with unsaved changes asks first, with React Router's `useBlocker`.
- After a status change, the quote, the quote lists and the deal (`['deals', id]` and the pipeline) are fetched again, so the deal page shows Won and the new value.

### Sample data

`sample_data.seed` runs after the CRM, products and company settings, which it reads through the database: deals by stage, and the products. It builds:

- 1 to 2 quotes on each deal in Proposal and Negotiation: drafts and sent quotes, with two sent quotes past their date and one declined.
- An accepted quote on each deal won in the last three months. Its lines come from products, and its last line's price is set so the subtotal is exactly the deal's value in cents. If the products alone add up to more, it has one line priced at the value.
- A declined quote on a few deals lost in that time.
- Dates relative to `now`, so expired quotes stay expired. Numbers from the counters, in date order.

### Choices

- **No new dependencies.** fpdf2, pypdf, React Query, React Router and Radix are already there.
- **A quote is created on first save,** not when "New quote" is clicked, so a click that goes nowhere doesn't use a number. A quote is never deleted.
- **The preview asks the backend for the whole document,** not only the totals, so the draft's preview, the sent quote's page and the PDF all come from `build_document`.
- **Status changes take the version,** like edits, so nobody sends or accepts a quote they haven't seen.

## Files

### Backend

- `backend/app/hooks.py`: `contact` and `open_deals` lookups, and `main_contact_id` in the comment on `deal`.
- `backend/app/crm/offer.py`: fills them in. `DEAL_FIELDS` gets `main_contact_id`.
- `backend/app/money/quotes/`: `tables.py`, `schemas.py`, `rules.py`, `records.py`, `routes.py`, `listeners.py`, `search.py`, `sample_data.py`, and `feature.py` filled in.
- `backend/migrations/versions/0006_create_quotes.py`: new.

### Frontend

- `frontend/src/money/quotes/`: `types.ts`, `api.ts`, `search.tsx`, `pages/Quotes.tsx`, `pages/QuotePage.tsx`, `pages/NewQuotePage.tsx`, `forms/QuoteForm.tsx`, `components/LivePreview.tsx`, `components/CopyDialog.tsx`, `components/DealQuotes.tsx`, `components/OrganizationQuotes.tsx`, and `feature.tsx` filled in.
- `frontend/src/styles/brand.css` and `narrow.css`: the editor's two columns, the lines and the phone layout. No new colors: the chips use pairs the contrast check already covers.

### Tests

- `backend/tests/money/quotes/`: new.
  - `test_rules.py`: expired near midnight in Sydney and Honolulu, rounding up to the dollar ($12,399.01 to $12,400, $12,400.00 stays), 30 days by default, each send and accept refusal.
  - `test_quotes.py`: create, save and read. Three lines add up exactly with tax (criterion 2). A sent quote can't be changed (3). An archived product is refused on a new line, and a saved line keeps it (7). A valid-until date before the created date is refused (15). 30 days by default (8).
  - `test_statuses.py`: send with no lines or a past date is refused (13). Decline by hand from draft, sent and expired, with its timeline entry (14). Accept moves the deal to Won with the value, adds the stage entry with who moved it, and declines the deal's other open quotes (4). An expired quote and a quote on a closed deal can't be accepted (5, 8). A stale version is refused.
  - `test_deal_closed.py`: closing by the board, the card menu and the form declines draft, sent and expired quotes, each with an entry (5). Reopening leaves quotes on the old deal.
  - `test_kept.py`: after sending, a change to Settings, the organization, the contact or a product doesn't change the quote, its document or its PDF text (7).
  - `test_copy.py`: same deal when open, a picked open deal when closed, refused with no open deal, refused for a deal of another organization, archived lines kept, a new valid-until date (16, 17).
  - `test_numbers_and_races.py`: two quotes created at once on a file SQLite database get different numbers with no gap. Two accepts at once on one deal leave one accepted quote (6). Each runs in under a second, as the foundation's thread test does.
  - `test_list_and_search.py`: the strip's totals before tax, with expired on its own (9). The deal and organization filters (9). Search by part of the number.
  - `test_deletes.py`: a deal and an organization with quotes can't be deleted, through the API and the preview (10).
  - `test_pdf.py`: the PDF's text, read back with pypdf, holds the document's company, lines and totals, and markup as typed (11). One small PDF, made once.
  - `test_sample_data.py`: the seed makes quotes of every status, and each recent won deal's accepted subtotal rounds up to its value (12).
- `backend/tests/money/test_lookups.py`: the two new lookups.
- `backend/tests/test_routes.py`: the new routes.
- `frontend/src/money/quotes/`: `pages/Quotes.test.tsx` (strip, table, empty state), `pages/QuotePage.test.tsx` (buttons for each status, the confirm dialogs, a refused change shows its message), `forms/QuoteForm.test.tsx` (adding and removing lines, picking a product fills the line, errors beside fields), `components/CopyDialog.test.tsx`, `components/DealQuotes.test.tsx` (New quote only on an open deal).
- `e2e/quotes.spec.ts`: create a quote on a deal, add three lines and see the preview's total, mark it sent, download the PDF, accept it and see the deal at Won with the new value. Each step waits for what the next needs, such as the preview's total.

### Docs

- `docs/specs/` and `docs/spec.md`: done in this phase.
- `docs/Project_Architecture_Blueprint.md`: the quotes feature and the two lookups, in the Build phase.
- `docs/STATUS.md`: a line when the work is done.

## Order of work

1. The lookups, with their tests.
2. Tables, the migration, rules and their tests.
3. Create, save, read and the list, with their tests.
4. Send, accept, decline, the deal-closed listener and the delete blocker, with their tests.
5. Copy, kept details, the document, the PDF and the preview route, with their tests.
6. Search and sample data.
7. The frontend: the list, the quote page, the form, the live preview, the dialogs and the panels, with their tests.
8. The end-to-end test, docs, `npm run check`, then a look in a real browser in light and dark mode at desktop and phone widths, and the `ui-check` agent.

## Risks

- **Building alongside invoices and bills.** All three add to `docs/spec.md`, `layout.md`, `data.md`, `search.md`, the routes test and the migrations. Each keeps to its own lines and folder. The one in conflict moves its migration after the other's when it merges.
- **The accept order.** Accept marks the quote accepted before it moves the deal, so the listener doesn't decline it. If `move_deal` refuses, the whole request rolls back. `test_statuses.py` covers both.
- **Two accepts at once.** The second waits on the deal's lock, then finds it Won and gets "Acme renewal is Won, so this quote can't be accepted." The unique index is the last guard. On SQLite the whole database locks, so the test proves the message, and Postgres's row lock gives the same result.
- **Expired at the day's edge.** Worked out at read time in the organization's time zone, with a fixed clock in the tests.
- **Saved lines with archived products.** The `id` sent from the browser must belong to the same quote, or a line could be copied from another quote. The save checks it.
- **The one-second rule.** The PDF test makes one PDF. The race tests use two threads only.
- **The PDF download.** It needs the sign-in token, so it is fetched, not linked. The end-to-end test checks the download.

## Proof

- `npm run check` passes (criterion 1).
- Each success criterion has its test, as listed under "Tests". Criterion 12 also needs a look at a fresh copy with the sample data.
- Someone opens the app in a real browser, in light and dark mode, at desktop and phone widths, and sees no console errors. The `ui-check` agent checks it against the spec and the brand.

## Corrections

- Intent phase, from the person: the intent left gaps that would have blocked the design: copying a quote on a closed deal, declining by hand, what a sent quote keeps, and what stops a quote being sent. The person agreed fixes for all four.
- Intent phase, from the `reviewer` agent: draft and sent details weren't told apart; copying when the organization has no open deal, the copy's valid-until date and its archived lines weren't covered; reopening and expired quotes on closing weren't said; and two success criteria mixed two behaviors.
- Design: the intent said a sent quote keeps the organization's address, but organizations have no address. The person chose the organization's name and the main contact's name and email instead.
- Build, from the race test: on SQLite, two requests that read and then write refused one another at once ("database is locked"), so the two-accepts test failed. SQLite transactions now start with `BEGIN IMMEDIATE` in `db.py`, so requests wait in turn.
- Build, from the race test: a second accept on the same deal got "This record has changed" instead of "Acme renewal is Won", because the first accept had declined its quote. Status changes now check the status, and accept checks the deal first, before the version.
- Build: the plan's lookups gave one deal at a time, which would mean one query for each quote in a list. A `deal_summaries` lookup gives many at once, and the organization filter and its delete blocker use it.
- Build: `useBlocker` needs a data router, and the app used `BrowserRouter`. `main.tsx` and `renderApp` in the tests now use a data router that draws the same routes.
- Build: the shared `DataTable` always had an Add button and Edit and Delete on each row, which the Quotes table must not have. They are now optional, with an empty-state text of the page's own.
- Build: a line's field errors were named only by the field, such as `quantity`, so the form couldn't tell which line. Errors in a list are now named by their path, such as `lines.2.quantity`.
- Build, from the end-to-end tests: the Money menu showed for the first time and the top bar no longer fit at 1280 px or on tablets. The person chose: below 1440 px the date is short, the Money menu is an icon only, the search hint says "Search", and the search box is narrower.
- Build, from `ui-check`: the quote document wrapped on phones and in the 470 px preview, and its stamp covered the dates. It now keeps its paper width and is scaled down to fit, and the stamp sits beside the totals, in the PDF too. With the Money menu, the current link's name no longer fit on phones, so phone links are icons only.
- Review: decline locked the quote before the deal, the other way round from a deal move, so the two could deadlock in Postgres. Decline now locks the deal first, as accept does.
- Review: `db.py` changed more than the plan said. The driver starts no transaction of its own (`isolation_level=None`), the foreign-keys setting runs on connect, outside any transaction, and every SQLite transaction, reads too, starts with `BEGIN IMMEDIATE`.
- Review: the files differ from the plan. Both panels are in `components/QuotePanel.tsx` with one test file, and the page uses `StatusButtons.tsx`, `useDraft.tsx`, `FitDocument.tsx` and `dates.ts`. The preview takes a `quote_id` or a `deal_id`, `GET /quotes` always returns totals, and the rules take what each check needs, with four more refusal rules.
- Review: the warning of `npm run empty` didn't name quotes.
- After merge: bills merged its own `0005` first, so the quotes migration became `0006_create_quotes.py`, after it.
