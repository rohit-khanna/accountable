# Plan: a sales funnel that shows open deals

Builds `intent.md` in this folder. The product detail is in `docs/specs/dashboard.md`, and the design is `mockups/sales-funnel.png`.

## Approach

The dashboard response keeps its `funnel` key, but it now holds the four open stages, worked out from the deals' current stage. The Won and Lost boxes use `revenue_total` and `lost_value_total`, which the response already has. No new packages are needed.

## Files

1. `backend/app/routes/dashboard.py`
   - Build `funnel` from `rules.OPEN_STAGES`, and add each open deal's count and value to its current stage, in the loop that already adds up the open deals.
   - Remove the counting by `furthest_stage` and `created_at`, and those two columns from the query if nothing else uses them.
2. `frontend/src/pages/Dashboard.tsx`
   - `Funnel`: the subtitle is "Open deals by stage". Bars are scaled to the largest value, and no bar is drawn when that value is 0. Remove the "% of value moved on" lines.
   - Add the two boxes under the rows: "Won, 12 months" and "Lost, 12 months", each with a dot and its amount.
3. `frontend/src/styles/brand.css`
   - `.lf-track`: bars start at the left, on a rounded `--bg` track. `.lf-bar`: fully rounded, with no minimum width.
   - Remove `.lf-step`.
   - New `.lf-totals` (two columns, stacked on narrow phones if they do not fit) and `.lf-box` on `--bg`, with dots in `--green` and `--rasp`.
   - Text is `--ink` and `--muted` on `--bg`. Both pairs are already in `TEXT_PAIRS`, so `tokens.test.ts` does not change.
4. `frontend/src/test-utils.tsx`
   - `makeDashboard`: `funnel` holds the four open stages.
5. `frontend/src/types.ts`
   - No change to the shape. The comment on `funnel` says it holds the open stages.

## Tests

- `backend/tests/test_dashboard.py`: replace `test_funnel_by_furthest_stage` with a test that:
  - lists exactly New, Qualified, Proposal and Negotiation;
  - counts each open deal once, in its current stage, whatever its creation date or furthest stage;
  - leaves out won and lost deals;
  - gives 0 and 0 for a stage with no open deals.
- `frontend/src/pages/Dashboard.test.tsx`:
  - the subtitle, four rows, "1 deal" and "N deals", and the amounts;
  - the largest stage's bar is 100% wide and the others are in proportion;
  - a stage with no deals shows "0 deals" and $0, and no bars are drawn when every value is 0;
  - the boxes show the labels and `revenue_total` and `lost_value_total`, and $0 when they are 0.
- `e2e/dashboard.spec.ts`: four rows, no "of value moved on", and each row's count and value match the stage's column on the Pipeline board.
- By eye, with the `ui-check` agent, in light and dark mode, at 375 px and 1280 px, with no console errors.

## Risks

- The New stage color is Sea Green in the app, not the grey in the mockup. The intent keeps the existing stage colors, so the New bar is Sea Green.
- The panel sits beside "Deals won and lost". Removing the step lines makes it shorter, so the two panels may no longer line up at the bottom. This is checked by eye.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`.

## Corrections

- Intent: the first draft did not name the totals for the boxes, the label "Lost, 12 months", the singular "1 deal", what an empty stage shows, or where the mockup lives. The reviewer caught this.
- Build: the end-to-end test compared only each stage's value with the Pipeline board, but the intent says the count must match too. The reviewer caught this, and the test now checks both.
