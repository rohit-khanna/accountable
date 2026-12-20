# Plan: a dashboard that puts this month's revenue first

This plan builds the change described in `intent.md`. The design is `mockups/dashboard.html`. It adds no new dependencies.

## Approach in short

- A new Midnight panel goes at the top of the left column. It shows "Revenue won in December so far" and the amount at 56 px, the largest text in the app.
- Beside the amount, a bar shows how far this month has got towards the whole of last month, with the text "45% of November's total, $63,800" below it.
- The other three figures move to a smaller strip below: deals won this month, open pipeline and expected revenue. Open pipeline loses its highlight.
- The "Revenue won by month" chart becomes "Won and lost by month", a stacked bar chart. The value won is at the bottom in Sea Green, and the value of the deals lost that month is on top in grey (`--faint`). The grey used in the "Deals won and lost" chart is as light as Sea Green in light mode, so color-blind people could not tell the two parts apart. The panel header is the legend, with the 12-month total of each.
- Text in the chart stays 11 to 12 px on every screen width. Columns are 24 to 36 px wide, with rounded tops and a flat base, and a 2 px gap between the two parts.
- The current month keeps its hatching and its "so far" label. The best month is still the one with the most won, and its label says so, for example "$91,600 won". Hovering a month, or moving the keyboard focus to it, highlights the column and shows both amounts in a small panel.
- `/dashboard` only counts lost deals per month today, so it also returns their value.
- The other panels do not change. "Deals won and lost" stays, because it shows how many deals, not how much they were worth.

The comparison with last month has two special cases:

| Case | What it shows |
|---|---|
| Nothing was won last month | No bar, and the text "Nothing was won in November" |
| This month is level with or ahead of last month | A full bar, and the real share, for example "120% of November's total, $63,800" |

## Files that change

**Backend**

| File | Change |
|---|---|
| `backend/app/routes/dashboard.py` | Add `lost_value` to each month, and `lost_value_total`. They use the same close date and time zone rules as the revenue. |

**Frontend**

| File | Change |
|---|---|
| `frontend/src/pages/Dashboard.tsx` | Add a `RevenueHeadline` component above the key figures, and keep `kpi-won-revenue` as the test id of the amount. Remove that figure from the strip and put the other three in the new order. Stack the lost value in `RevenueChart`, and update its title, header, tooltip, labels and screen reader text. |
| `frontend/src/types.ts` | Add the two new fields. |
| `frontend/src/styles/brand.css` | Add the headline panel styles. The strip gets three columns and smaller figures. Add tokens for the panel's softer text (`#CDD8DB`) and its bar track (`#1C4D5D`). The panel looks the same in both modes. |

**Tests**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.test.ts` | Add the softer text on Midnight to `TEXT_PAIRS`. White on Midnight is already there. |
| `backend/tests/test_dashboard.py` | Check the lost value per month and in total, and update the checks of whole months. |
| `frontend/src/test-utils.tsx` | Add the new fields to the fake dashboard data. |
| `frontend/src/pages/Dashboard.test.tsx` | The unit tests listed under "Proof". |
| `e2e/dashboard.spec.ts` | The end-to-end tests listed under "Proof". |

**Docs**

| File | Change |
|---|---|
| `docs/specs/dashboard.md` | Describe the headline panel, its special cases, the strip of three and the stacked chart. The layout no longer follows mockup option G exactly. |
| `docs/specs/look-and-feel.md` | Add the headline panel and its colors. |
| `docs/STATUS.md` | Record the work and the test results, and remove the item from "Requested changes". |

## Order of work

1. Create the branch `dashboard-revenue`, after `top-nav` is merged, because both change `Dashboard.tsx` and `brand.css`.
2. Add the headline panel with its special cases and unit tests.
3. Change the strip to three figures.
4. Add the lost value to the backend with its tests, then stack it in the chart.
5. Add the end-to-end tests.
6. Check by eye at 1280 px and 1440 px, in both modes.
7. Update the docs and run `npm run check`.

## Risks

1. **Early in a month, the figure is small or $0.** It can look like bad news. The words "so far" and the comparison with last month explain it.
2. **Large amounts may not fit** beside the comparison at 1280 px. Check with a seven-digit amount, such as $1,144,350, and let the comparison get narrower first.
3. **The panel may blend into the page in dark mode,** because Midnight on `#04232E` is a small step. Check it by eye.
4. **The bar is only seen, not read.** The text below it says the same thing, so the bar is hidden from screen readers.
5. **A full column can be read as revenue.** Its height is won plus lost. The grey, the gap between the two parts, the legend and the word "won" on the label keep them apart.
6. **A deal can count twice.** A lost deal that is reopened becomes a new deal, so if that one is won, its value shows as lost in one month and won in another. This matches how the app counts deals today.

## Proof

**Backend tests (pytest)**

- The lost value falls in the month the deal was closed, in its organization's time zone, and deals older than 12 months are left out.
- Lost deals do not change the revenue or the best month.

**Unit tests (Vitest)**

- The headline shows the month's name, "so far", the amount, and the share of last month's total.
- With nothing won last month, there is no bar and no percentage.
- With more won than last month, the bar is full and the text shows the real share.
- The strip has the other three figures and not the revenue.

**End-to-end tests (Playwright)**

- The headline amount matches the current month's amount in the revenue chart.
- The headline amount has the largest text on the page.
- Moving the keyboard focus to a month shows its won and lost amounts.
- The chart shows the won and lost totals from the API, and losing a deal adds its value to this month.
- The existing dashboard tests still pass, with the number of bars updated, including the one that wins a deal and sees the revenue go up.

**By hand**

- The dashboard is checked in both modes, with no console errors.
- `npm run check` passes.
