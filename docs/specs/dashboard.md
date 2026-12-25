# Spec: Dashboard

Part of the spec: see `docs/spec.md` for the summary and the index.

Figures are worked out from the current data each time the dashboard loads.

The layout is a stack of rows, each across the full width. It started from mockup option G (`docs/mockups/option-g.html`); the headline panel, the strip of three and the stacked chart came later (`docs/changes/dashboard-revenue/mockups/dashboard.html`), and the rows came last (`docs/changes/dashboard-layout/mockups/dashboard-1440-dark.png`). In a row of two panels, both are as tall as the taller one, so they end at the same line. A panel shorter than its neighbor has blank space at its bottom.

- **Sales, top to bottom:**
  - **Revenue won this month:** a Midnight panel with the title "Revenue won in December so far" and the amount, which is the largest text in the app. Beside it, a bar shows how far this month has got towards the whole of last month, with the text "45% of November's total, $63,800" below it.
    - If this month is level with or ahead of last month, the bar is full and the text shows the real share, for example "120% of November's total, $63,800".
    - If nothing was won last month, there is no bar, and the text is "Nothing was won in November".
  - **Key figures** (one strip of three, in smaller text): deals won this month, with last month's number; open pipeline value; and expected revenue of open deals.
  - **Won and lost by month:** a stacked column chart over the last 12 months, including this one, across the full width. The value of the deals won is at the bottom in Sea Green, and the value of the deals lost is on top in grey. The panel header is the legend, with the 12-month total of each. The current month's won part is hatched and labeled "so far" with the amount won, so it doesn't read as a drop. The best month, the one with the most won, has a label such as "$91,600 won". Hovering a month highlights it and shows its won and lost amounts. With the keyboard, the chart is one stop, and the left and right arrow keys move between the months.
  - **Deals won and lost** and the **Sales funnel**, side by side:
    - **Deals won and lost:** won deals as columns above a center line and lost deals below it in grey, per month, with the count on each column and the totals ("21 won", "7 lost") at the end of the line.
    - **Sales funnel:** the subtitle is "Open deals by stage". One row for each open stage: New, Qualified, Proposal and Negotiation. Each row has the stage name with the number of deals under it ("1 deal", "4 deals"), a bar in the stage color on a light track, and the total value on the right. Bars start at the left, and the stage with the most value fills the track. A stage with no open deals keeps its row, with "0 deals", no bar and $0. Under the rows, two boxes side by side: "Won, 12 months" with a Sea Green dot and "Lost, 12 months" with a Raspberry dot, each with its value. They cover the same 12 months as the chart of won and lost value. The design is in `docs/changes/sales-funnel-redesign/mockups/sales-funnel.png`.
- **Follow-ups and Recent activity,** side by side below the charts, in two columns of the same width:
  - **Follow-ups:** two lists, Overdue (follow-up date before today) and Next 10 days (today or in the next 10 days), each with a count, in the record's time zone and only for follow-ups not yet done. Each item shows the description, the related record as a link, and the date with time zone, with a checkbox to mark it done. Overdue items also have an "Overdue" chip.
  - **Recent activity:** the 10 newest timeline entries across all records, both logged activities and entries the app adds itself, each with its type icon in a colored circle (see `docs/specs/look-and-feel.md`), a link to its record and who added it.
- **Money,** below Follow-ups and Recent activity: the panels that the Money area's pages add, two to a row from 1280 px and one to a row below. Two panels in a row are as tall as each other. The section is hidden while no Money panel is built.
  - **Invoices** add two panels: What customers owe and Payments received (see "Dashboard" in `docs/specs/invoices.md`).
  - **Bills** add three panels: Bills to pay, Due in the next 30 days and Spending by category (see "Dashboard" in `docs/specs/bills.md`). Bills to pay and the 30-day timeline sit side by side, with Spending by category across the full width below them. They come after any invoices panels.
- **Smaller screens:** below 1280 px the order stays the same. Follow-ups and Recent activity are one to a row, Follow-ups first. Deals won and lost and the Sales funnel stay side by side on tablets. On phones:
  - Deals won and lost and the Sales funnel are one to a row.
  - Today's date is beside the Dashboard title.
  - Each key figure is on its own row, and the headline amount is 42 px.
  - The chart of won and lost value uses one-letter month names and has no amounts on its columns. Tapping a month shows them.
- Each won or lost deal falls in a month by its actual close date, in its organization's time zone.
