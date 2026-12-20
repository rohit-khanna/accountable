# Spec: Dashboard

Part of the spec: see `docs/spec.md` for the summary and the index.

Figures are worked out from the current data each time the dashboard loads.

The layout follows mockup option G (`docs/mockups/option-g.html`): a wide left column and a 380 px right column.

- **Left column, top to bottom:**
  - **Key figures** (one strip of four): open pipeline value, expected revenue of open deals, revenue won this month, and deals won this month. Each of the last two also shows last month's figure.
  - **Revenue won by month:** a column chart over the last 12 months, including this one, across the full width. The current month is hatched and labeled "so far" with its amount, so it doesn't read as a drop. The best month has one label with its amount. The 12-month total is in the panel header. Hovering a column shows its exact amount.
  - **Deals won and lost** and the **Sales funnel**, side by side:
    - **Deals won and lost:** won deals as columns above a center line and lost deals below it in grey, per month, with the count on each column and the totals ("21 won", "7 lost") at the end of the line.
    - **Sales funnel:** deals created in the last 12 months, by the furthest stage each one reached: New, Qualified, Proposal, Negotiation, Won. One centered bar per stage in its stage color, with the stage name, number of deals and total value. Between bars, the share of value that moved on, for example "83% of value moved on".
- **Right column, top to bottom:**
  - **Follow-ups:** two lists, Overdue (follow-up date before today) and Next 10 days (today or in the next 10 days), each with a count, in the record's time zone and only for follow-ups not yet done. Each item shows the description, the related record as a link, and the date with time zone, with a checkbox to mark it done. Overdue items also have an "Overdue" chip.
  - **Recent activity:** the 10 newest timeline entries across all records, both logged activities and entries the app adds itself, each with its type icon in a colored circle (see `docs/specs/look-and-feel.md`), a link to its record and who added it.
- Each won or lost deal falls in a month by its actual close date, in its organization's time zone.
