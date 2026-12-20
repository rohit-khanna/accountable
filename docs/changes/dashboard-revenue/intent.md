# Intent: a dashboard that puts this month's revenue first

Status: Agreed by Rohit Khanna, 2026-12-20 (added later)

## Problem

The total revenue of the month is the figure that matters most, but it is hard to spot. It is the third of four key figures, all the same size, and the first one, open pipeline, is the only one highlighted.

## Proposed outcome

This month's total revenue is the first and largest thing on the dashboard, and it can be read at a glance.

- It shows the revenue won so far this month, compared with the whole of last month.
- The chart of revenue by month also shows the value of the deals lost each month, stacked on the revenue won.
- The other key figures stay, but are clearly secondary.

## Constraints

- Revenue keeps its meaning: the value of the deals won in the month, by actual close date, in each organization's time zone.
- The month is labeled "so far", so a month that is still running does not read as a drop.
- Money is shown in full, in JetBrains Mono, as the spec says.

## Not in this change

- Revenue expected from open deals due to close this month, as part of this figure.
- Revenue targets or goals, which would need new data.
- New reports or a way to choose another month.

## Success criteria

1. `npm run check` passes.
2. This month's revenue is the most prominent figure on the page, in light and dark mode.
3. It matches the amount won in the current month on the chart, and the chart shows won and lost value for each of the last 12 months.
4. `docs/specs/dashboard.md` describes the new layout.
