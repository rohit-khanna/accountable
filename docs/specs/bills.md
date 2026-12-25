# Spec: Bills

Part of the spec: see `docs/spec.md` for the summary and the index. What all tables, record pages and forms share is in `docs/specs/layout.md`. Amounts and status chips are in `docs/specs/money.md`. The organization's type is in `docs/specs/organizations.md`, and the dashboard panels are in `docs/specs/dashboard.md`. The mockup is `docs/changes/bills/mockups/bills.html`.

Bills are the money the business owes: the bills it receives from its suppliers. The Bills page is in the Money menu.

## Fields

| Field | Rules |
|---|---|
| Supplier | Required. An organization of type Supplier or Both. Any other shows: "Pick a supplier from the list." |
| Bill number | Required. The supplier's own number for the bill, up to 50 characters. The same supplier can't have two bills with the same number, ignoring case and spaces at either end, as for names. |
| Bill date | Required. |
| Due date | Required. Starts as 30 days after the bill date, and can be changed, but not to before the bill date. |
| Amount | Required. The amount before tax, from $0.01 to $1,000,000.00. Stored as whole cents. |
| Tax | Required, $0.00 by default. As it appears on the bill, from $0.00 to $1,000,000.00. Stored as whole cents. |
| Total | The amount plus the tax, worked out by the backend. Not in the form. |
| Category | Required, with no default: Software, Contractors, Travel, Office, Marketing or Other. |
| Notes | Optional, multi-line. |
| Paid date | Set with Mark paid, not in the form. Empty while the bill is unpaid. |

- Amounts are typed in dollars, as for a product's price (see `docs/specs/products.md`), and the API takes whole cents. The messages are "Enter an amount in dollars and cents, such as 49.50." and "Enter an amount of $1,000,000.00 or less." An amount of zero shows "Enter an amount of more than $0.00."
- A duplicate number shows: "Northwind Software already has a bill numbered NW-2041."
- A due date before the bill date shows: "The due date can't be before the bill date."
- Dates are worked out in the supplier's time zone, and show it (see `docs/specs/dates.md`).
- Each bill records who added it and who last changed it.

## Status

A bill is unpaid or paid. It shows one of three chips (see `docs/specs/money.md`):

- **Unpaid** (Marigold): no paid date, and the due date is today or later.
- **Overdue** (Raspberry): no paid date, and the due date has passed in the supplier's time zone. A bill due today is not overdue.
- **Paid** (Sea Green): it has a paid date.

## Marking paid and unpaid

- **Mark paid** opens a small dialog that asks for the paid date. It starts as today in the supplier's time zone. It can't be in the future or before the bill date. The messages are "The paid date can't be in the future." and "The paid date can't be before the bill date."
- **Mark unpaid** clears the paid date at once, with no confirmation, since Mark paid undoes it.
- Each counts as a change by the person who did it, and checks the version like any edit (see "Working at the same time" in `docs/specs/sign-in.md`).
- A paid bill can't be edited until it is marked unpaid again, by the page or by the API. The API refuses with: "Mark this bill unpaid before you edit it."

## Table

| Table | Columns |
|---|---|
| Bills | Supplier, Bill number, Category, Bill date, Due date, Total, Status |

- Above the table, a strip of totals (see `docs/specs/money.md`): Unpaid, Overdue and Paid in the last 12 months, each in dollars and cents with its count, such as "$4,280.00, 6 bills". Unpaid includes the overdue bills.
- A filter beside the search box: All, Unpaid, Overdue, Paid. Unpaid includes the overdue bills. It works together with the search.
- The category shows as a dot in the category's color beside its name (see `docs/specs/look-and-feel.md`).
- Rows are sorted by due date, newest first, until a heading is clicked.
- Each unpaid row has Edit and Mark paid buttons. Each paid row has Mark unpaid only. There is no Delete.
- Below 1280 px, each item shows the supplier, the total, the bill number, the due date and the status chip. Tapping it opens the bill's page, which has the buttons.

## Page

- **Bill:** the supplier and bill number in the header, with the status chip. Details: supplier (a link), bill number, category, bill date, due date, paid date if paid, amount, tax, total, who added it, who last changed it, and notes.
- An unpaid bill has Edit and Mark paid buttons in its header. A paid bill has only Mark unpaid.

## Supplier's page

- An organization of type Supplier or Both shows a Bills panel after its deals, listing its bills, newest bill date first, each with its number, due date, total and status chip, and an "Add bill" button with the supplier filled in.

## Deleting

- A bill can't be deleted, by the page or by the API. There is no delete route.
- An organization with bills can't be deleted. The dialog says why, such as "Northwind Software can't be deleted, because it has 12 bills."

## Dashboard

The dashboard's Money section has three bills panels. Every figure uses the bill's total, tax included.

- **Bills to pay:** the total of unpaid bills, and below it how much of that is overdue, with the count of each, such as "$1,250.00 overdue, 2 bills". Under that, the overdue bills are listed under "Overdue", each with its supplier, total and how many days late.
- **Due in the next 30 days:** a timeline from today to 30 days from today, each bill a marker on its due date, labeled with its supplier and total. Labels that would overlap stack above each other. Under the timeline, the same bills are listed, soonest first, one row each: the supplier as a link to the bill, the due date, and the total. The overdue bills are not on the timeline: they are listed in Bills to pay. The timeline fills the panel's width, and its text keeps its size: supplier names 12 px, amounts and day labels 11 px. Each bill's dates are in its supplier's time zone. With nothing due, it says "Nothing due in the next 30 days."
- **Spending by category:** a stacked column chart over the last 12 months, including this one, with one color per category. The subtitle is "Paid bills, by the month they were paid". Each bill counts in the month of its paid date. The panel header is the legend, with each category's 12-month total. Hovering a month shows each category's amount. With the keyboard, the chart is one stop, and the left and right arrow keys move between the months, as for the won and lost chart.

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "Add bill", Edit, "Mark paid" and "Mark unpaid", in the table, on the bill page and in a supplier's bills.
