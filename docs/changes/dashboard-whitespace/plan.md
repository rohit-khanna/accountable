# Plan: A dashboard without blank space in its panels

Builds `intent.md` in this folder. The product detail is in `docs/specs/dashboard.md`, and in the Dashboard sections of `docs/specs/invoices.md` and `docs/specs/bills.md`. The mockups in `mockups/` were made by changing the real panels in the test app.

## Approach

Mostly layout: a few wrappers in the JSX and CSS rules. No new packages, and no backend changes.

- **Hero row:** a new `.hero` grid holds the headline and the key figures. The headline becomes one column (amount, then the bar). Both panels center their content with `align-content: center`.
- **Fixed height:** each panel in `.dash-today` is a 500 px flex column. Everything under its title goes into a `.dash-scroll` box with `overflow-y: scroll` and an 8 px `::-webkit-scrollbar` track and thumb in `--line` and `--muted`.
- **What customers owe:** CSS only. `.aging-legend` becomes one column, and each `.aging-group` a row with the amount on the right.
- **Bills to pay:** the Overdue block moves from `DueSoon` into `BillsToPay`. Under its timeline, `DueSoon` lists the same bills (`due_soon`, already soonest first from the API) as `.due-bills` rows like the overdue ones: the supplier as a link, the due date with `formatDate(due_date, time_zone)`, and the total. The timeline measures its box with a `ResizeObserver` and uses that width for its `viewBox`, so it fills the panel while its text keeps its size. Where there is no `ResizeObserver`, as in unit tests, it keeps today's widths.
- **Cue to scroll down:** a small `MoneyCue` component in `Dashboard.tsx`, shown only with the Money section. An `IntersectionObserver` on the Money section, which starts with its heading and runs to the end of the page, hides it as soon as any part of the heading is on screen, even after a jump down the page. Where there is no `IntersectionObserver`, it is not shown. The chip is a `<button>` that calls `scrollIntoView` (smooth, or `auto` under reduced motion) and then focuses the heading, which gets `tabIndex={-1}`. The fade is `pointer-events: none`; only the chip catches clicks. The chip uses the existing `--inverse` and `--on-inverse` tokens, which are Sea Mist and Midnight in dark mode and Midnight and white in light mode.

## Files

1. `frontend/src/crm/pages/Dashboard.tsx`
   - Wrap `RevenueHeadline` and the key figures in `<div className="hero">`.
   - In `FollowUps` and Recent activity, put everything under the `.ph` title (the error, the groups and the lists) in `<div className="dash-scroll">`.
   - Add `MoneyCue`, and render it after the Money section when `dashboardPanels.length > 0`. Give the `money-h` heading `tabIndex={-1}`.
2. `frontend/src/money/bills/components/BillsDashboard.tsx`
   - Move the Overdue block (`.due-soon-h` heading and `.overdue-bills` list) from `DueSoon` to the end of `BillsToPay`.
   - `DueSoon` no longer needs the `.due-soon` two-column wrapper: it shows the empty message, or the timeline with the list of bills due under it (`aria-label="Bills due"`).
   - `Timeline` takes its width from a `ResizeObserver` on its box, with `PHONE_WIDE` or `WIDE` as before when there is none.
3. `frontend/src/styles/brand.css`
   - Add `.hero` (two columns, `1fr 1.5fr`, `gap: 16px`, `align-items: stretch`), and the hero rules for `.headline` and `.kpis` (`.kpi .l` 15 px semi-bold in `--ink`, `.kpi .v` 34 px, `.kpi .s` 13 px).
   - `.dash-today > .panel`: `height: 500px`, flex column. Add `.dash-scroll` and its `::-webkit-scrollbar` rules.
   - `.aging-legend`: one column; `.aging-group`: a row with the amount on the right and a `--line` divider between rows.
   - Remove the `.due-soon` grid; add a top margin for the Overdue block in Bills to pay and for the list of bills due. The list reuses the `.overdue-bills` and `.overdue-bill` row styles. From 1280 px `.due-bills` is two columns; below, one (`narrow.css`).
   - Add `.money-cue` (fixed, bottom 96 px, a fade from transparent to `--bg`, `pointer-events: none`) and `.money-cue-chip` (`--inverse` and `--on-inverse`, rounded, a shadow, `pointer-events: auto`).
4. `frontend/src/styles/narrow.css`
   - Below 1280 px: `.hero` is one column. Remove `.due-soon` from the bills rule, and remove the `.aging-legend` rule, which the list layout no longer needs.
   - Phones keep each key figure on its own row and the 42 px amount: those rules stay, and the hero's 34 px figure size does not override the phone's 17 px.
   - `.money-cue-chip` joins the controls with the 44 px tap height.
5. `e2e/playwright.config.ts`
   - A `layout` project runs `layout.spec.ts` right after sign-in, on the sample data, and the other projects depend on it.
6. `e2e/helpers.ts`
   - `openDashboard` and `spaceAround` move here from `dashboard.spec.ts`, so `layout.spec.ts` can use them too.

## Tests

- `frontend/src/crm/pages/Dashboard.test.tsx`
  - the headline and the key figures are in one `.hero` row, headline first;
  - with Money panels and a stubbed `IntersectionObserver`, the "Money below" button shows; clicking it focuses the Money heading; when the observer reports the heading on screen, the button goes;
- `frontend/src/money/no-features.test.tsx`
  - with no Money panels, there is no "Money below" button, even when the observer reports the page below the screen.
- `frontend/src/money/bills/components/BillsDashboard.test.tsx`
  - the "Overdue bills" list is inside the Bills to pay panel, and not inside "Due in the next 30 days";
  - the "Bills due" list in "Due in the next 30 days" shows each bill with its supplier, due date and total, soonest first, and each supplier links to its bill.
- `e2e/dashboard.spec.ts`, with the sample data, waiting for the Recent activity list, the charts, and the Payments received and Bills to pay panels before measuring:
  - at 1440 px, Revenue and the key figures are side by side, their bottoms within 1 px, and in each the space above and below the content within 1 px;
  - Follow-ups and Recent activity are 500 px tall at 1440 px and at 375 px, their list areas have `overflow-y: scroll`, and scrolling a list leaves its title where it was;
  - the "Money below" button shows on the first screen; pressing Enter on it brings the Money heading on screen with the focus on it, and the button hides;
  - at 1024 px, Revenue and the key figures are one to a row.
- `e2e/layout.spec.ts`, run before any other test changes the data: at 1440 px, What customers owe, Payments received, Bills to pay and Due in the next 30 days each have no more than 40 px of blank space under their content, in light and dark mode.
- `frontend/src/styles/tokens.test.ts`: `['--on-inverse', '--inverse']` is already in `TEXT_PAIRS`, so the chip's pair is covered in both modes.
- The existing tests of follow-ups, recent activity, the owed panel and the bills panels must still pass.
- By eye, in the test app, in light and dark mode, at 375 px, 1024 px, 1280 px and 1440 px, with no console errors. Take the light-mode mockup and a new whole-page dark mockup then, and put them in `mockups/` (`dashboard-1440-light-full.png` and `dashboard-1440-dark-full.png`).

## Risks

- With its text at its real size, the wider timeline may need fewer label levels, and "Due in the next 30 days" may end up more than 40 px shorter than Bills to pay. The e2e test measures it. If it fails, I will stop and ask before changing the design.
- The always-shown scroll bar is styled for Chrome and Safari only. Firefox shows its own. Headless test browsers hide scroll bars, so the test checks `overflow-y`, and the look is checked by eye.
- The fade covers the bottom of the screen on first load, which may hide part of a panel. That is by design. Only the chip catches clicks, so nothing under the fade is blocked from the mouse.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`.

## Corrections

- Intent: the first draft checked only two of the four Money panels, gave no test for the always-shown scroll bar or the centering, did not name the key figure sizes, did not say where the cue is specified or what keyboard and reduced-motion users get, and did not say whether phones keep a key figure to a row. The reviewer caught this.
- Intent: the person found the "Jump to" links in the page header easy to miss, and the Sea Green pill looked like part of the charts. The cue became a fade with a neutral chip.
- Intent: the person asked for the hero content to be centered from top to bottom, and for the hero fonts to match.
- Intent: the person asked for the scroll bars of Follow-ups and Recent activity to be shown always, not only while scrolling.
- Design: the intent says the chip's colors are added to `TEXT_PAIRS`. The chip uses the existing `--inverse` and `--on-inverse` tokens, whose pair is already there, so nothing is added.
- Build: the test for "no cue without a Money section" needs the money features mocked away, so it went in `frontend/src/money/no-features.test.tsx`, not in `Dashboard.test.tsx`.
- Build: `MoneyCue` first watched the Money heading. A jump down the page skips the heading, so the observer never reported and the chip stayed. It watches the whole Money section instead, which runs to the end of the page. A check by eye caught this, and the e2e test now jumps to the end of the page.
- Build: the e2e test found 162 px of blank space under "Due in the next 30 days" at 1440 px, more than the intent's 40 px. This was a risk in the plan. The person chose to list the bills due under the timeline; the intent went back to Draft and was agreed again.
- Build: with the list of bills due in one column, "Due in the next 30 days" became 96 px taller than Bills to pay. The e2e test caught this, and the list became two columns from 1280 px.
- Build: the blank-space test passed alone but failed in the full run, because `bills.spec.ts` runs first and adds bills. It moved to a new `e2e/layout.spec.ts`, in a `layout` project that runs right after sign-in (`e2e/playwright.config.ts`), with its helpers moved to `e2e/helpers.ts`. `npm run check` caught this.
- Build: the "Money below" chip was shorter than the 44 px tap height on phones and tablets. `e2e/mobile.spec.ts` caught this, and the chip joined the tap-height rule in `narrow.css`.
- Finish: the plan said the existing "panels in each row end at the same line" test would also check Revenue and the key figures. The new hero row test checks their bottoms instead, so the line was removed. The check of the planned tests before the review caught this.
- Finish: the fade and the chip could cover a control reached with the Tab key near the bottom of the screen, and the plan named `.money-cue button` after the code had changed to `.money-cue-chip`. The reviewer caught this. While the cue shows, the page has `scroll-padding-bottom: 96px`.
- Finish: the blank-space test failed once in light mode, because it measured before the timeline was drawn again at its measured width. It now measures until the layout settles (`expect.poll`). A run of the e2e tests caught this.
