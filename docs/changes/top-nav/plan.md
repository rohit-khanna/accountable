# Plan: navigation at the top

This plan builds the change described in `intent.md`. The design is `mockups/top-nav.html`. It adds no new dependencies and does not change the backend.

## Approach in short

- `Layout.tsx` becomes one header above the page: the logo and name, the five links, the search box, today's date and the initials button. The left menu bar goes.
- The header stays in view with `position: sticky`. It has the page background, so content scrolls behind it, and no line under it.
- The link labels are 14 px, and the search hint keeps its full text at 13 px.
- The date moves from the Dashboard title to the header, so it shows once, on every page. It is in bold at 15 px, without the weekday, for example "December 19, 2026".
- The date stays in US Eastern, as it is today. The header takes that time zone from the `/time-zones` data, which the forms already load.
- Corners get a little tighter across the app, as in mockup option H: panels 16 px, links and rows 10 px, controls 8 px.

## Files that change

**Frontend**

| File | Change |
|---|---|
| `frontend/src/components/Layout.tsx` | Replace the `rail` and `content` structure with one `<header>` and `<main>`. Each link shows its icon beside its label. Add the date as a `<time>` element. |
| `frontend/src/lib/format.ts` | Replace `longDate` with one function that gives today's full date in a time zone, without the weekday. |
| `frontend/src/pages/Dashboard.tsx` | Remove the date beside the title, and the inline styles that placed it. |
| `frontend/src/styles/brand.css` | Replace the menu bar and top bar styles. Make the page padding equal on both sides. Remove `.sub-t`. Adjust the height of the pipeline columns to the new header. Keep focused items clear of the header with `scroll-padding-top`. Apply the corner sizes. |
| `frontend/src/styles/search.css` | The box takes the space that is left, up to 340 px. The results panel lines up with the right edge of the box and stays 420 px wide. |

`SearchBox.tsx` and `UserMenu.tsx` work as they do today.

**Tests**

| File | Change |
|---|---|
| `frontend/src/lib/format.test.ts` | Replace the `longDate` test with tests for the new function. |
| `frontend/src/components/Layout.test.tsx` (new) | The unit tests listed under "Proof". |
| `e2e/navigation.spec.ts` (new) | The end-to-end tests listed under "Proof". |

**Docs**

| File | Change |
|---|---|
| `docs/specs/layout.md` | One top bar in place of the sidebar and the old top bar, with the date. |
| `docs/specs/look-and-feel.md` | Replace "Menu bar" and "Top bar", and add the corner sizes. |
| `docs/specs/search.md` | The results panel opens from the right. |
| `docs/specs/dates.md` | The date in the top bar is today in US Eastern, and is the one date shown without its time zone. |
| `docs/STATUS.md` | Record the work and the test results, and remove the item from "Requested changes". |

## Order of work

1. Create the branch `top-nav`.
2. Build the header in `Layout.tsx` and its styles, then move the date.
3. Fit the pages to the full width: the page padding, the pipeline column height and the search results panel.
4. Apply the corner sizes as a separate commit, so they are easy to review or undo.
5. Add the unit and end-to-end tests.
6. Check every page by eye at 1280 px and 1440 px, in both modes.
7. Update the docs and run `npm run check`.

## Risks

1. **The header does not fit at 1280 px.** Measured with the app's font, the links, logo, longest date and full search hint fit, with only a few pixels to spare, and a scroll bar that takes up width could use those. An end-to-end test checks it at 1280 px. If it fails, reduce the space between the links first.
2. **The header covers something, or is covered.** Dialogs and menus must open above it, and the pipeline's card details panel must stay below it. Set its `z-index` between them and check each one.
3. **Keyboard focus hides behind the header** when the page scrolls to a focused item. `scroll-padding-top` prevents this.
4. **The date is out of date** if the app stays open past midnight. It is worked out again each time someone changes page, which is enough for this app.
5. **Tighter corners change every page.** They are in their own commit and are checked by eye.

## Proof

**Unit tests (Vitest)**

- Today's date is right in US Eastern when it is already tomorrow in UTC.
- The header has the five links, the search box, the date and the initials button.
- The current page's link is marked with `aria-current`.

**End-to-end tests (Playwright)**

- At 1280 px, on every section: the page does not scroll sideways, the header items are on one line and do not overlap, and the search hint is not cut off.
- After scrolling down the Dashboard, the links can still be seen and used.
- The search results panel is fully on screen.
- The Dashboard title no longer has a date beside it.
- The existing navigation, search, keyboard and user menu tests still pass.

**By hand**

- Every page is checked in both modes, with no console errors.
- `npm run check` passes.
