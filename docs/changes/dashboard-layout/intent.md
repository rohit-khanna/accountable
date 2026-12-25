# Intent: A dashboard without a gap beside the charts

Status: Agreed by Rohit Khanna, 2026-12-25

Issue: #15

## Problem

On a wide screen the dashboard has two columns: the charts on the left, and a 380 px column with Follow-ups and Recent activity on the right. Recent activity always shows 10 entries, so the right column is often much taller than the left one. At 1440 px wide, with the sample data, about 390 px of empty space is left under the Sales funnel.

The Money section has the same problem on a smaller scale. Two panels share a row, but each is only as tall as its own content. So "What customers owe" ends about 100 px above "Payments received", and the row looks uneven.

The page has also grown since the layout was made. Money now adds five panels below the charts, and the charts are squeezed by the narrow right column.

## Outcome

The dashboard is a stack of rows, each across the full width, so the panels in a row always end at the same line.

On screens 1280 px wide and wider, top to bottom:

1. Revenue won this month, across the full width.
2. The key figures, across the full width.
3. Won and lost by month, across the full width.
4. Deals won and lost, and the Sales funnel, side by side, with the same widths as today (the funnel is a little wider).
5. Follow-ups and Recent activity, side by side, in two columns of the same width.
6. Money, as today.

In every row of two panels, both panels are as tall as the taller one. This applies to rows 4 and 5 and to the rows of two in the Money section. A panel alone in its row, such as Spending by category, is not changed. The Money panels keep the order they have today.

What each panel shows does not change. Below 1280 px the order stays the same, and Follow-ups and Recent activity are one to a row, with Follow-ups first. Deals won and lost and the Sales funnel stay as they are today: side by side on tablets, and one to a row on phones.

This changes the spec: `docs/specs/dashboard.md` describes the new layout.

## Success criteria

- At 1440 px wide, with the sample data, each row starts right below the one above it, with only the usual 16 px gap.
- In each row of two panels, the bottoms of both panels are within 1 px of each other, in light and dark mode.
- Follow-ups and Recent activity work as before: marking a follow-up done, the links to records, and the empty messages.
- Below 1280 px, the panels come in the order above, with Follow-ups above Recent activity.
- `npm run check` passes.

## Not in this change

- New figures or panels, and personal figures for the signed-in person. These are in issue #16.
- Fewer entries in Recent activity, or a "Show more" button.
- Tabs or a separate page for Money.
- Changes inside a panel. A panel stretched to match its neighbor keeps blank space at its bottom. For example, Follow-ups is often shorter than Recent activity, which always shows 10 entries. This is accepted: the space stays inside the panel, and the page no longer has a gap beside the charts.
