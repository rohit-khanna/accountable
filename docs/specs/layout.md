# Spec: Layout, tables, forms and accessibility

Part of the spec: see `docs/spec.md` for the summary and the index. This file holds what the screens share.

## Screen sizes

The app works at any width from 375 px, at the same addresses, and no page scrolls sideways. There are three layouts:

| Width | Header | Tables | Pipeline |
|---|---|---|---|
| 1280 px and up: desktop | One row | Table | Six columns, with dragging |
| 768 to 1279 px: tablets and small windows | Two rows, with the links in the second | List | One stage at a time, with the cards side by side |
| Under 768 px: phones | Two rows. The links are icons only, and the current one is highlighted. Screen readers still hear each name. | List | One stage at a time, with one card per row |

Below 1280 px:

- Record pages and the dashboard are in one column.
- Buttons, header links and the pipeline's stage buttons are at least 44 px high, so they are easy to tap.
- Everything can be done by touch. Nothing needs hovering or dragging.

On phones, forms are in one column and fill the screen, and text in inputs is 16 px, so that iPhones do not zoom in.

## Layout and navigation

- One bar across the top of every page. This section describes it on a desktop; "Screen sizes" says what changes on smaller screens. It stays in view while the page scrolls.
- On its left are the logo and the Accountable name, then six links: Dashboard, Organizations, Contacts, Deals, Pipeline, Products. The current page is highlighted.
- After Products, a Money menu opens a list of the Money pages. Today it has Quotes, Invoices and Bills. It is highlighted while one of its pages is open, including a quote's, invoice's or bill's page. It is hidden while no Money page is built. Below 1440 px it shows its icon only, with its name as a tooltip, to leave room in the bar. On phones it shows its icon only, like the links.
- On its right are the search box (see `docs/specs/search.md`), then today's full date (see `docs/specs/dates.md`), such as "September 30, 2026", then a button with the signed-in person's initials that opens the user menu.
- For a read-only person (see `docs/specs/sign-in.md`), a small "Read-only" note sits just before the initials, on every screen size. It is text, not a button. Every button, menu and form that changes data is hidden from them: Add, Edit and Delete in tables and on record pages, and the actions each area file names.
- Everything in the bar fits on one line from 1280 px wide. To make room, below 1440 px the date is short, such as "Sep 30, 2026", the search box is narrower, and its hint says "Search" instead of "Search all records".
- On phones, search is a button that opens the box across the header (see `docs/specs/search.md`), and the date is on the Dashboard instead.
- Signed in, the app opens on the Dashboard. Signed out, it shows the sign-in screen (see `docs/specs/sign-in.md`).
- Each record has its own page with its own address, so the browser's back button and refresh work as expected.
- Names of linked records are links to their pages, everywhere.

## Refresh icon

- A small refresh icon shows beside the page title while that page's data is being fetched, including when older data is already on the page. It is on the six sections, the Quotes section, record pages, quote pages and the Settings page. It is not a button.
- It shows once a fetch has been running for 300 ms, and goes away when the fetch ends, whether it worked or failed. If a failed fetch is tried again by itself, the icon stays until the last try ends.
- Only the page's own data counts. Search in the top bar does not show it. A form shows it only if it loads the same list as the page.
- The Dashboard, the Pipeline, record pages and the Settings page show only a "Loading..." message until their data first arrives, without a title or the icon.
- Nothing on the page moves when it appears or goes away.
- It turns, unless the person has asked their device for reduced motion.

## User menu

- The menu opens under the initials in the top bar, on every page. It shows the signed-in person's email, then the theme, "Settings" and "Sign out".
- **Settings** opens the Settings page, with the company details and the Documents panel (see `docs/specs/company-settings.md`).
- **Theme:** Light, Dark or System, with the current choice marked. System follows the device's setting, and changes with it while the app is open.
- System is the default until someone chooses a theme. A light or dark choice already saved in the browser is kept.
- The choice takes effect at once. It is saved in the browser, so it is kept after a refresh, a restart or signing out. It belongs to the browser, not to the person.
- The theme is applied before the page draws, so a reload never shows the other mode first.
- The sign-in screen follows the same choice, or the device's setting if nobody has chosen. It has no menu to change it.
- Every section, dialog, message and chart follows the theme.

## Tables (Organizations, Contacts, Deals, Products, Quotes, Invoices, Bills)

Every table has:

- A search box that filters as you type, across the text columns, ignoring case.
- Column headings that sort when clicked: ascending, then descending. The current sort shows an arrow.
- An "Add" button that opens the form in a dialog.
- Edit and Delete buttons on each row. Products have Archive or Restore instead of Delete (see `docs/specs/products.md`), and bills have Mark paid or Mark unpaid (see `docs/specs/bills.md`). Quotes have no Add, Edit or Delete buttons (see `docs/specs/quotes.md`), and invoices have no Add or row buttons either (see `docs/specs/invoices.md`).
- Clicking a row's name opens the record's page.
- A friendly empty state when nothing matches the search.

Below 1280 px, a list takes the place of the table:

- Each item shows the record's main details, and tapping it opens the record's page. Edit and Delete are there.
- A "Sort by" box and a direction button take the place of the column headings.

All rows load at once. Search and sort run in the browser, with up to about 5,000 records in total.

Each table's columns are in its area file.

## Record pages

Each page has a header with the record's name, its key details and Edit and Delete buttons. A product has Archive or Restore instead of Delete. Its details include who added the record (see `docs/specs/sign-in.md`).

## Forms

- Forms open in a dialog, which fills the screen on phones. Required fields are marked. Errors show beside the field, in plain words.
- Saving an edit warns if someone else has changed the record since the form was opened (see "Working at the same time" in `docs/specs/sign-in.md`).
- Duplicates are refused with a clear message, for example: "An organization called Acme Corp already exists."

## Deletes

Every delete asks for confirmation first. The dialog names the record and says what will happen to the records linked to it, with counts. The wording for each record is in its area file.

Another area can stop an organization or a deal from being deleted, for example while it has quotes. The dialog then says why, such as "Acme Corp can't be deleted, because it has 2 quotes and 1 invoice.", and offers only Close. A delete sent through the API is refused with the same message.

## Accessibility and browsers

- Everything can be done with the keyboard alone, with a visible focus outline.
- Every control has a label that screen readers can read. Icons have text alternatives.
- Dialogs trap focus, close on Escape, and return focus to where it was.
- Text and controls meet WCAG AA color contrast, in light and dark mode.
- The initials button has a label that says what it opens and whose it is, for example "Menu for jane.doe@acme.com".
- The user menu works with the arrow keys and Enter, closes on Escape and returns focus to the initials button. Screen readers are told which theme is chosen.
- Screen readers are told how many search results there are and which one is highlighted.
- Screen readers are told when the refresh icon shows, without being interrupted.
- Sign-in errors are read out by screen readers.
- Works in the latest Chrome, Edge, Firefox and Safari, with no errors in the browser console.
