# Intent: money foundation

Status: Agreed by Rohit Khanna, 2026-12-24

## Problem

Quotes, invoices and bills will be built next, by different people at the same time. All three need the same pieces: a Money area, data from the CRM, products and company settings, a way to stop an organization or deal from being deleted, amounts in cents, and status chips. Quotes and invoices also share line items, tax, document numbers, search by number and a PDF with a live preview. If each change builds these on its own, they will be built two or three times, differently, and the changes will clash in the same files.

The code areas make this harder. An area never imports another area (see `docs/specs/data.md`), so a Money area can't read deals or products, and the CRM can't ask the Money area whether a deal has quotes.

## Proposed outcome

The shared pieces are built once, before the three changes start, so each change only adds its own feature, in its own folder. The app looks and works exactly as it does today: nothing new shows until one of the three changes adds a page.

- **A Money area**, in `backend/app/money/` and `frontend/src/money/`, with a folder for each of quotes, invoices and bills. Each folder already holds empty stand-ins for everything a feature plugs in: its routes, its items in the Money menu, its search groups, its panels on deal and organization pages, its panels on the dashboard, its delete blockers, its deal and organization hooks, and its sample data. These are already wired into the app, the commands and the layout tests, so a feature fills in its own folder and doesn't edit the files that put the app together.
- **A Money menu in the top bar**, after Products. It opens a list of the Money pages. It stays hidden until a feature adds a page to it, so it never opens empty. The six links stay as they are. On phones it works the way the other links do.
- **Areas that work together without importing each other:**
  - The CRM, products and company settings offer the data other areas need:
    - a deal's name, stage, value and organization;
    - an organization's name and time zone, and the list of organizations to pick from;
    - an active product's name, description and price;
    - the company's details, tax label and rate, payment terms and prefixes from Settings.
  - The CRM lets another area stop an organization or deal from being deleted, through the page and the API, and the delete dialog says why.
  - The CRM tells other areas when a deal closes, by any route, and lets them refuse a change to a deal or organization. It also offers moving a deal to another stage by the board's rules, adding a timeline entry, and locking a deal so that two changes at the same moment can't break a rule, such as two accepted quotes on one deal.
  - Deal and organization pages show panels that other areas give them.
  - The dashboard has an empty Money section, full width below the sales charts. It stays hidden until a feature adds a panel to it.
- **Shared building blocks for money:**
  - Showing and typing amounts in dollars and cents, used by products today and by every Money page.
  - Working out a line's amount, the tax on a subtotal and the total.
  - Lines that keep a product's name, description and price as they were when added.
  - Document numbers from a prefix and a sequence, with a separate sequence for each kind of document.
  - Search in the top bar by a field other than the name, such as a number.
  - The rule for when a date has passed, in a record's time zone: a date passes the day after it, so something due today is not overdue.
  - Status chips for draft, sent, accepted, declined, expired, issued, part paid, paid, overdue, void and unpaid, and a strip of totals above a list.
  - The 12-month helpers that the dashboard uses today.
- **One document** for quotes and invoices: a PDF made on download, and a live preview, both drawn from the same description of the document, so they show the same text and totals. It has one design, Accountable's brand, and takes a design, accent color and logo as inputs so that the invoices change can add its choices without redrawing quotes. The preview gets its totals from the backend.
- **Sample data** in a fixed order: the CRM, products and company settings first, then quotes, invoices and bills. Each feature's sample data can read what loaded before it, and works when an earlier feature isn't built yet.

## Constraints

- Nothing the app does or shows changes. Existing tests keep their assertions. They may change only to follow code that moved, and the layout tests add the Money area.
- Every rule in `docs/specs/data.md` about areas still holds, and the layout tests still enforce it.
- With no feature plugged in, deletes, deal moves, the deal and organization pages and the dashboard work exactly as they do today.
- Adding a feature means filling in its own folder. The only shared files it changes are a new migration and the spec files about it. A migration made at the same time as another is moved after it before merging, so there is always one line of migrations.
- Amounts are whole cents. Tax is worked out once, on the subtotal, and rounded to the nearest cent, with halves rounding up.
- Document numbers have no gaps or repeats, even when two are given at the same moment. A number keeps the prefix it was given with. The sequence keeps counting when the prefix changes, and goes to five digits after 9999, such as QT-0001 and QT-10000. Quotes and invoices count separately.
- The backend works out every amount. The live preview asks the backend for its totals and never works them out itself.
- Anything typed into a document appears on the PDF and the preview as plain text, never as markup.
- Any PDF library must install with uv and run on Render's native Python runtime with no system packages. The plan makes the case for it.
- Every new text color, and every color that text sits on, is added to `TEXT_PAIRS` in `frontend/src/styles/tokens.test.ts` and meets WCAG AA in light and dark mode.
- Moved code keeps working the same, and every place that names its old path, docs and `e2e/` included, is updated.
- This change updates `docs/spec.md`, `docs/specs/data.md` (the Money area, its folders and the order of the sample data), `docs/specs/layout.md` (the Money menu), `docs/specs/dashboard.md` (the Money section), `docs/specs/search.md`, `docs/specs/deals.md` and `docs/specs/organizations.md` (panels and delete blockers from other areas), and `docs/STATUS.md`.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.

## Not in this change

- Quotes, invoices and bills themselves, with their tables, pages, rules and sample records.
- The organization type field, which belongs to the bills change.
- The Documents settings for designs, accent color and logo, which belong to the invoices change.
- Payments and soft deletes, which belong to the invoices change.

## Success criteria

1. npm run check passes. No existing test's assertions change.
2. The app looks and works as before. The Money menu and the dashboard's Money section are hidden.
3. A test page added to the Money menu shows the menu, which fits at 375 px, 768 px and 1280 px wide.
4. The layout tests fail if any area imports another, and the Money area is covered.
5. A test feature that fills in only its own folder adds a page, a search group, a deal panel, an organization panel and a dashboard panel, without changing `main.py`, `commands.py` or `App.tsx`.
6. A test delete blocker stops an organization or deal from being deleted, through the page and the API, and the dialog says why. With no blocker, deletes work as today.
7. A test hook hears when a deal closes, by the board, the card menu or the form, and can refuse a change to a deal or organization.
8. The Money area can read each piece of data listed above, through the offered functions, and gets an error it can show for a missing or archived record.
9. Three lines of 2 x $3.00, 1 x $2.50 and 1 x $1.60 at 5% give a subtotal of $10.10, tax of $0.51 and a total of $10.61, in the backend and in the preview's totals.
10. A line keeps its product's name, description and price after the product changes.
11. Document numbers come out in order with no gaps or repeats, including two given at the same moment. They keep their prefix after it changes, go to five digits after 9999, and quotes and invoices count separately.
12. A test search by number finds a record. Search for organizations, contacts, deals and products works as before.
13. A date in a record's time zone has passed the day after it, not on the day, including near midnight in a zone far from US Eastern.
14. Every new chip passes the contrast check in light and dark mode, and the totals strip shows the totals it is given.
15. The dashboard's 12-month charts show the same figures as before, using the shared helpers.
16. A sample document's PDF and preview show the same text and totals. Markup typed into it appears as plain text on both.
17. Sample data loads in the fixed order, and works with any of quotes, invoices and bills missing.
18. Products show and accept prices exactly as before, using the shared code for amounts.
