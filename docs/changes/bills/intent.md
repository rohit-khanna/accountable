# Intent: bills

Status: Agreed by Rohit Khanna, 2026-12-24

## Problem

Accountable will track the money customers owe us once invoices are built, but not the money we owe. Nobody can see which supplier bills are unpaid or when they're due.

## Proposed outcome

A Bills section, in the Money area, records the bills the business receives: the supplier, the supplier's own bill number, the bill date, the due date, the amount before tax, the tax, a category and notes. You mark a bill paid when you pay it. The list shows what's unpaid, what's overdue and what's been paid, with each category in its own color. Each organization of type supplier or both shows its bills.

The dashboard's Money section, shared with the invoices change, also shows the total of unpaid bills and how much of it is overdue, a timeline of the bills due in the next 30 days, and spending by category for each of the last 12 months. Spending counts each bill in the month it was paid, and the chart says so.

## Constraints

- This change builds on the money foundation change, and can be built at the same time as quotes and invoices. It uses the foundation's shared pieces instead of building its own. Its panels go in the dashboard's Money section that the money foundation adds, beside the invoices change's panels.
- Organizations get a new type field: customer, supplier or both. Existing and new organizations start as customer, and the person changes real suppliers by hand. The organizations table, form and filter show the type.
- A bill's supplier must be an organization of type supplier or both. An organization with bills can't change to customer.
- A deal needs an organization of type customer or both. A contact can belong to an organization of any type.
- An organization with bills can't be deleted, and the delete dialog says why.
- Amounts are stored as whole cents. The amount must be more than zero, and the tax zero or more. The tax is entered as it appears on the bill, since a supplier's tax can differ from ours. The total is the amount plus the tax, worked out by the backend.
- The due date starts as 30 days after the bill date, and can be changed, but not to before the bill date.
- Categories are a fixed list: Software, Contractors, Travel, Office, Marketing and Other.
- A bill is unpaid or paid. When you mark it paid, you enter the paid date, which starts as today. It can't be in the future or before the bill date. Marking a bill paid can be undone. A paid bill can't be edited until it is marked unpaid again.
- Dates are worked out in the supplier's time zone. An unpaid bill shows as overdue once its due date has passed. A bill due today is not overdue.
- Overdue bills don't count in "due in the next 30 days". They show on their own.
- The same supplier can't have two bills with the same bill number. The check ignores case and spaces.
- A bill can't be deleted.
- Each bill records who added it and who last changed it, like every other record.
- This change updates `docs/specs/organizations.md`, `docs/specs/dashboard.md` and `docs/spec.md`, and adds an area file for bills.
- The sample data includes bills over the last 12 months from a handful of supplier organizations added for the purpose, such as a software vendor, a contractor and an office landlord, with regular monthly bills and occasional large ones: most paid, some unpaid and a few overdue, so every panel and chart looks full from the first visit. No sample paid date is in the future.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Purchase orders, receipts, or approving bills before they're paid.
- Paying part of a bill.
- Attaching a scan of the bill.
- Recurring bills.
- Accounting entries.

## Success criteria

1. npm run check passes.
2. A bill can be added, edited, marked paid and marked unpaid again.
3. The dashboard's figures for the total of unpaid bills, what's overdue and what's due in the next 30 days match the unpaid bills, and the spending chart matches the paid bills by month paid and category.
4. A bill number used twice for the same supplier is refused, through the page or the API.
5. An unpaid bill past its due date shows as overdue in the list and on the dashboard.
6. Existing organizations become customers. A bill for an organization of type customer is refused, through the page or the API.
7. The spending chart says that it counts bills by the date they were paid.
8. A bill can't be deleted, through the page or the API, and an organization with bills can't be deleted.
9. Each supplier organization shows its bills.
10. Each category has its own color in the list and the chart, and the 30-day timeline shows the bills due in that time.
11. On a fresh copy with the sample data, the Bills section and the dashboard's Money section are full of realistic figures.
