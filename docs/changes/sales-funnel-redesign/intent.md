# Intent: a sales funnel that shows open deals

Status: Agreed by Rohit Khanna, 2026-12-23

## Problem

The Sales funnel on the dashboard is hard to read and does not answer the question people bring to it: "what is in the pipeline right now?"

- It counts deals created in the last 12 months by the furthest stage each one reached, so a deal that is now won or lost still adds to New, Qualified and the rest.
- Every bar is centered and scaled to the New bar, and the lines between bars ("83% of value moved on") add noise.
- Won sits in the funnel as a fifth bar, and lost value is not shown at all.

## Proposed outcome

The Sales funnel shows open deals by their current stage, with won and lost value below. It follows the mockup the person shared:

- Title "Sales funnel", subtitle "Open deals by stage".
- One row per open stage: New, Qualified, Proposal and Negotiation. Each row has the stage name, the number of deals under it, a bar in the stage color on a light track, and the total value on the right.
- Bars start at the left. The stage with the most value fills the track, and the others are drawn in proportion.
- No "% of value moved on" lines and no Won bar.
- Under the bars, two boxes side by side: "Won, 12 months" with a green dot and the won value, and "Lost, 12 months" with a red dot and the lost value. The mockup says only "Lost". The person chose "Lost, 12 months" so both boxes read the same way.
- Both boxes use the dashboard's existing 12-month totals (`revenue_total` and `lost_value_total`). These cover the 12 calendar months up to and including this one, with each deal placed by its close date in its organization's time zone.
- Counts read "1 deal" or "N deals".
- A stage with no open deals still has its row, with "0 deals", an empty bar and $0. If no stage has any value, no bar is drawn. A box with nothing in it shows $0.

## Constraints

- Text and its background meet WCAG AA contrast in light and dark mode, and any new pair is added to `tokens.test.ts`.
- The stage name and amounts are always written, so color is never the only signal.
- Colors come from the existing stage and brand tokens.
- It fits screens from 375 px wide.
- The mockup shows light mode only. Dark mode is made from the same tokens.

## Not in this change

- The other dashboard panels and key figures.
- The stage colors themselves.
- The `furthest_stage` field on deals, which stays as it is. The dashboard's response may change shape to carry the open-stage figures.

## Success criteria

1. `npm run check` passes.
2. For each open stage, the funnel's deal count and total value match that stage's column on the Pipeline board.
3. The Won and Lost boxes show `revenue_total` and `lost_value_total`.
4. The labels and edge cases above are covered by tests.
5. The panel matches `mockups/sales-funnel.png` (added in the Design phase) on desktop and phone, and reads well in dark mode.
6. `docs/specs/dashboard.md` describes the new funnel.
