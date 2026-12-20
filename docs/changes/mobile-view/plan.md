# Plan: a layout for phones and tablets

This plan builds the change described in `intent.md`. The design is `mockups/mobile.html`. It adds no new dependencies and does not change the backend.

## Approach in short

There are three widths. The desktop layout stays exactly as it is.

| Width | Header | Tables | Pipeline |
|---|---|---|---|
| 1280 px and up: desktop | One row, from `top-nav` | Table | Six columns, with dragging |
| 768 to 1279 px: tablet and small windows | Two rows. The links are in the second row, all with their names. | List | One stage at a time, with the cards side by side |
| Under 768 px: phone | Two rows. The links are icons, and only the current one shows its name. Search is an icon that opens the full box. | List | One stage at a time, with one card per row |

- **Layout changes are done in CSS where possible.** A small `useNarrow` hook (under 1280 px) is used only where the content itself differs: the lists and the pipeline.
- **Lists replace tables.** Each item shows the record's main details, and tapping its name opens the record. A "Sort by" box and a direction button replace the column headings. Edit and Delete are on the record's page.
- **Pipeline:** a grid of six buttons, three per row, shows every stage with its number of deals. The chosen one takes its stage color. The choice is kept in the address, for example `/pipeline?stage=proposal`, so going back from a deal returns to the same stage.
- **Cards** get a "Details" control, which opens what hovering shows on a desktop, and a "Move to" button that opens today's menu. After a move, a message says where the deal went, because its card leaves the screen.
- **The date** has no room in a phone's header, so on phones it shows beside the Dashboard title only.

## Files that change

**Frontend**

| File | Change |
|---|---|
| `frontend/src/lib/narrow.ts` (new) | The `useNarrow` hook, built on `matchMedia` and `useSyncExternalStore`, like `theme.ts`. |
| `frontend/src/components/Layout.tsx` | Every link keeps an accessible name when only its icon shows. Add the search button for phones. |
| `frontend/src/components/SearchBox.tsx` | On phones, the box opens across the header when the search button is tapped, with the focus in it, and closes on Escape or after a choice. |
| `frontend/src/components/DataTable.tsx` | When narrow, show the list and the "Sort by" controls. Search, sorting and the empty states use the same code as the table. |
| `frontend/src/pages/Organizations.tsx`, `Contacts.tsx`, `Deals.tsx` | Say what a list item shows. |
| `frontend/src/pages/Pipeline.tsx` | When narrow, show the stage grid and one stage, with no dragging. Add "Details" and "Move to" to the cards. The details panel's content moves to its own component, so both layouts share it. |
| `frontend/src/pages/Dashboard.tsx` | One column when narrow. The chart uses one-letter month names on phones, and the date shows beside the title. |
| `frontend/src/styles/*.css` | Remove the 1280 px minimum width. Add the rules for the two smaller widths: the header, page padding, record pages in one column, and forms in one column. On phones, dialogs fill the screen. |

**Tests**

| File | Change |
|---|---|
| `frontend/src/lib/narrow.test.ts` (new), `DataTable.test.tsx`, `Pipeline.test.tsx`, `Layout.test.tsx` | The unit tests listed under "Proof". |
| `e2e/playwright.config.ts` | Add a phone project (375 px) and a tablet project (768 px), both with touch. They run only `mobile.spec.ts`. The desktop project leaves it out. |
| `e2e/mobile.spec.ts` (new) | The end-to-end tests listed under "Proof". |

**Docs**

| File | Change |
|---|---|
| `docs/spec.md` | The app works on phones and tablets too. Remove "phone layouts" from "Not built yet". |
| `docs/specs/layout.md` | The three widths, the header, the lists, forms and tap sizes. |
| `docs/specs/pipeline.md`, `dashboard.md`, `search.md`, `dates.md` | What differs on smaller screens. |
| `.claude/agents/ui-check.md` | Check the pages at 375 px and 768 px too. |
| `docs/STATUS.md` | Record the work and the test results, and remove the item from "Requested changes". |

## Order of work

Create the branch `mobile-view` after `stage-chip-colors`, `top-nav` and `dashboard-revenue` are merged. Each phase ends with `npm run check:quick` and a check by eye.

1. **Frame:** remove the minimum width, then build the header, search, page padding, dialogs, forms and the sign-in screen.
2. **Lists:** the three tables, then the three record pages.
3. **Pipeline:** the stage grid, the cards, and moving deals.
4. **Dashboard:** one column, and the chart on phones.
5. **Proof:** the end-to-end tests, a check on a real phone, the docs and `npm run check`.

## Risks

1. **The desktop layout changes by accident.** Compare screenshots of every page at 1280 px and 1440 px before and after the change. The existing end-to-end tests run at 1440 px and must pass unchanged.
2. **Scrolling gets stuck on the pipeline.** The cards turn off touch scrolling today, so that they can be dragged. This must be turned back on when there is no dragging.
3. **iPhones zoom in on small inputs.** Safari does this when the text is under 16 px, so inputs use 16 px on phones.
4. **The header takes 112 px of a phone's height,** and stays in view. If this feels like too much on a real phone, let the first row scroll away and keep the links.
5. **Icons alone can be hard to recognize.** On phones, only the current link shows its name. The others keep their names for screen readers. This was chosen from the mockups.
6. **Long names and large amounts** can push items off the screen. Test with a long organization name and a seven-digit amount.
7. **Tests run in Chrome only.** Chrome copies a phone's size and touch, but not Safari itself, so step 5 includes a real phone.

## Proof

**Unit tests (Vitest)**

- `useNarrow` follows the width, live.
- The list shows the right details, and searching and sorting give the same order as the table.
- The stage grid shows every stage with its count, and choosing one shows only its deals.
- "Details" shows the same facts as the desktop panel.
- Every link in the header has a name when only its icon shows.

**End-to-end tests (Playwright, at 375 px and 768 px)**

- No page scrolls sideways: the sign-in screen, the five sections, the three record pages and an open form.
- Every section can be reached from the header, and search finds and opens a record.
- A deal can be added, edited, moved with "Move to" and deleted.
- Going back from a deal returns to the same pipeline stage.
- A follow-up can be marked done from the Dashboard.
- Buttons, links in the header and the stage grid are at least 44 px high.

**By hand**

- Every page is checked at 375 px, 768 px and 1024 px, in both modes, with no console errors.
- The app is used on a real phone: signing in, scrolling the pipeline, and adding a deal with the on-screen keyboard open.
- `npm run check` passes.
