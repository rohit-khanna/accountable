# Plan: A dashboard without a gap beside the charts

Builds `intent.md` in this folder. The product detail is in `docs/specs/dashboard.md`. The mockup is `mockups/dashboard-1440-dark.png`, made by moving the real panels in the test app.

## Approach

Only the layout changes: the order of the panels in `Dashboard.tsx` and a few CSS rules. No panel changes what it shows, and no new packages are needed.

The two columns (`.dash`) go away. The page becomes one `.stack` of rows. Follow-ups and Recent activity move into a new row, `.dash-today`, below the Sales funnel. Grid rows with `align-items: stretch` make two panels in a row the same height.

## Files

1. `frontend/src/crm/pages/Dashboard.tsx`
   - Replace `<div className="dash">` and its two `.stack` columns with one `<div className="stack">`: the headline, the key figures, the chart of won and lost value, the `.two` row, then a `<div className="dash-today">` with Follow-ups and Recent activity.
   - The Money section stays where it is, after the stack.
2. `frontend/src/styles/brand.css`
   - Delete the `.dash` rule.
   - Add `.dash-today`: a grid of two equal columns, `gap: 16px`, `align-items: stretch`.
   - `.money-panels`: `align-items: start` becomes `stretch`. The bills panel already spans the full row, and its own rows already stretch.
3. `frontend/src/styles/narrow.css`
   - Below 1280 px: `.dash-today` is one column. Remove `.dash` from the rules that name it, and put `.dash-today` in the rule that sets the 12 px gap.
4. `e2e/refresh.spec.ts`
   - The test that checks the content does not move measures `.dash`. It measures `.headline` instead, the first panel below the title.

## Tests

- `frontend/src/crm/pages/Dashboard.test.tsx`
  - the panels come in this order: the headline, the key figures, Won and lost by month, Deals won and lost, Sales funnel, Follow-ups, Recent activity, then Money.
- The intent asks for the same bottoms in light and dark mode. The e2e tests run in the default mode only, and the CSS rules do not depend on the mode, so the other mode is checked by eye.
- `e2e/dashboard.spec.ts`, with the sample data:
  - at 1440 px, Deals won and lost and the Sales funnel end within 1 px of each other, and so do Follow-ups and Recent activity, and What customers owe and Payments received;
  - at 1440 px, Follow-ups is left of Recent activity and starts 16 px below the Sales funnel;
  - at 1024 px, Follow-ups is above Recent activity, and both are as wide as the page's content. Deals won and lost and the Sales funnel are still side by side, and end at the same line.
  - Each test waits for the Recent activity list, the chart of deals won and lost, and the Payments received and Bills to pay panels to show before it measures.
- The existing tests of follow-ups and recent activity cover marking done and the links. They must still pass.
- By eye, in the test app, in light and dark mode, at 375 px, 1024 px, 1280 px and 1440 px, with no console errors.

## Risks

- Other e2e tests may find a panel by the old layout. A search of `e2e/` for `.dash` and `.stack` found only the one in `refresh.spec.ts`, but the full e2e run checks it.
- At 1280 px each of Follow-ups and Recent activity is about 600 px wide. Long record names and time zones must still fit. This is checked by eye.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`. Then close issue #15 with the pull request.

## Corrections

- Intent: the first draft did not say whether row 4 keeps its widths, had checks with no tolerance, did not say what happens to a Money panel alone in its row, and did not accept the blank space inside a stretched panel. The reviewer caught this.
- Intent: the agreed intent said every panel is one to a row below 1280 px. Today Deals won and lost and the Sales funnel are side by side on tablets, and the intent should keep that. The plan caught this, and the intent went back to Draft.
- Design: the first plan said no e2e test used the `.dash` class, before a search was done. `e2e/refresh.spec.ts` measures it. A search caught this before the plan was committed.
- Finish: the order test left out the key figures, the plan did not name all the panels the e2e tests wait for, and no test checked that the funnel row stays side by side on tablets. The reviewer caught this.
