# Spec: Invoices and payments

Part of the spec: see `docs/spec.md` for the summary and the index. What quotes, invoices and bills share, such as amounts, numbers and the document, is in `docs/specs/money.md`. The designs, accent color and logo are in "The Documents panel" in `docs/specs/company-settings.md`. The mockup is `docs/changes/invoices/mockups/invoices.html`.

An invoice bills a won deal. Payments are recorded against it as they arrive, until nothing is owed.

## Fields

| Field | Rules |
|---|---|
| Deal | Required, and set when the invoice is made. Must be Won. Can't be changed. |
| Number | Given when the invoice is issued, never as a draft: the invoice prefix from Settings followed by a sequence, such as INV-0001 (see "Document numbers" in `docs/specs/money.md`). It never changes. |
| Lines | One or more to issue. Each has a product, a name, an optional description, a quantity and a unit price (see "Lines" in `docs/specs/money.md`). |
| Note | Optional. Free text over several lines, up to 1,000 characters, shown at the foot of the invoice. |
| Issue date | Set to today, in the organization's time zone, when the invoice is issued. |
| Due date | The issue date plus the payment terms in Settings. |
| Tax | A draft uses the tax label and rate in Settings as they are now. Issuing keeps them, so a later change in Settings doesn't change the invoice. |
| Company and customer | Issuing keeps the company's name, address, email and phone from Settings, and the organization's and deal's names, so the issued invoice shows the same text for ever. |

- The organization is the deal's. A deal with invoices can't move to another organization: "Acme renewal has invoices, so its organization can't change."
- Each invoice and payment records who added it and who last changed it, like every other record.

## Statuses

An invoice is **draft**, **issued**, **paid** or **void**. On top of that, an issued invoice shows as:

- **Part paid** when some of it is paid.
- **Overdue** when money is still owed after its due date, in the organization's time zone. An invoice due today is not overdue. Overdue shows instead of Part paid.

The chips are in "Statuses and totals" in `docs/specs/money.md`.

## Rules

- **Only a won deal** can have invoices. It can have more than one, for example to bill in stages.
- **The deal's value is the limit.** The subtotals, before tax, of a deal's invoices that aren't void or deleted can't add up to more than the deal's value. This is checked when a draft is saved and again when it's issued: "This would take Acme renewal's invoices to $12,500.00, which is more than its value of $12,000. $3,000.00 is left to invoice."
- **A won deal's value can't be lowered** below the total of its invoices: "Acme renewal has $12,000.00 of invoices, so its value can't be less than $12,000."
- **Only a draft** can be changed or deleted. An issued, paid or void invoice can't, through the page or the API: "Only a draft invoice can be changed." Recording or deleting a payment is not a change.
- **Issuing** is refused for a draft with no lines ("Add at least one line before issuing.") or a total of zero ("An invoice of $0.00 can't be issued.").
- **Voiding** is how a mistake on an issued invoice is fixed. It keeps the number and marks the invoice VOID. Only an issued invoice with no payments can be voided: "INV-0042 has payments, so it can't be voided. Delete its payments first." A void invoice can't be changed back.
- **Deleting** a draft hides it and leaves it out of every figure. It stays in the database.
- Two people saving the same draft at once are warned, as edit forms do (see "Working at the same time" in `docs/specs/sign-in.md`).

## Payments

| Field | Rules |
|---|---|
| Date | Required. Not before the invoice's issue date, and not in the future, in the organization's time zone. Starts as today. |
| Amount | Required. More than $0.00 and no more than what's still owed. Starts as what's still owed. |
| Method | Required: Bank transfer, Card, Check, Cash or Other. |
| Reference | Optional. Up to 100 characters, such as a transfer or check number. |

- A payment can only be added to an issued invoice: "Payments can only be added to an issued invoice." An amount over the balance is refused: "Enter an amount from $0.01 to $7,650.00, what's still owed."
- When the payments add up to the total, the invoice becomes paid.
- A payment entered by mistake can be deleted, after a confirmation: "Delete the payment of $100.00 from Dec 15, 2026? INV-0042 will owe $7,750.00 again." The balance goes back up, and a paid invoice goes back to issued. The payment is hidden and left out of every figure, and stays in the database.
- Payments can't be edited. A wrong one is deleted and recorded again.
- Every amount and balance is worked out by the backend.

## The document

The invoice is shown as a preview and downloaded as a PDF, both drawn from the same description (see "The document" in `docs/specs/money.md`), in the design, accent color and logo chosen in Settings.

- The title is INVOICE. A draft shows "Draft" where the number goes, "On issue" as its issue date and "30 days after" as its due date, using the payment terms in Settings.
- Under "For": the organization's name, with the deal's name below it.
- An issued or paid invoice shows a bar of how much is paid, with "Paid $5,100.00" and "Still owed $7,650.00" under it. A draft or void invoice has no bar.
- Marks: PART PAID (grey), PAID (dark Sea Green), OVERDUE and VOID (Raspberry). An issued invoice with nothing paid that isn't overdue has none.
- "Download PDF" makes the PDF when it is clicked. Its file name is the number, such as `INV-0042.pdf`, or `draft-invoice.pdf` for a draft.

## Invoices section

"Invoices" in the Money menu opens the list at `/invoices`.

- Above it, a strip of totals: "Still owed", the balance of every issued invoice, and "Overdue", the part of it that is overdue.
- The table follows "Tables" in `docs/specs/layout.md`, with no Add, Edit or Delete on its rows, since invoices start from a deal:

| Table | Columns |
|---|---|
| Invoices | Number, Organization, Deal, Status, Issued, Due, Total, Still owed |

- A draft shows "Draft" in the Number column, links to its page and has no dates or balance. A void invoice has no balance.
- It sorts by issue date, newest first, with drafts at the top. The search box matches the number, the organization and the deal.

## Invoice page

At `/invoices/:id`. The page title is the number, or "Draft invoice", with the status chip.

- **Draft:** the form on the left and the live preview on the right, which updates 300 ms after the last change. Below 1280 px the preview goes under the form.
  - Each line has a product picker (active products only), a description, a quantity, a unit price, its amount and Remove. "Add a line" adds one.
  - Under the lines: "This invoice: $6,000.00 before tax. Left to invoice on this deal: $6,000.00 of $12,000.00."
  - The Note box, and a line that says what issuing will do: "Issuing gives the invoice its number, sets today as the issue date and Jan 23, 2027 as the due date (30 days), and keeps today's tax. After that it can't be changed."
  - Buttons: Delete, Save and Issue. Issue saves the form first. Delete asks first: "Delete this draft invoice? It is hidden and left out of every figure."
- **Issued, paid or void:** the deal and organization as links, the issue and due dates with the time zone, the paid bar (not for void), and the payments, with the preview on the right.
  - Buttons: "Download PDF", "Record payment" while something is owed, and "Void" while there are no payments.
  - Voiding asks first: "Void INV-0042? It keeps its number and is marked VOID. This can't be undone."
  - "Record payment" opens a dialog with the payment's fields.

## On deals and organizations

- **Deal page:** an Invoices panel, for a won deal, with "Invoiced $12,000.00 of $18,000 · $6,000.00 left", a table of Number, Status, Total and Still owed, and "New invoice" while some of the value is left to invoice. "New invoice" makes an empty draft and opens its page. An open or lost deal has no panel.
- **Organization page:** an Invoices panel with the invoices of all its deals, with a Deal column and no button. It is hidden while there are none.
- A deal or organization with invoices, drafts and void ones included, can't be deleted (see "Deletes" in `docs/specs/layout.md`). A deleted draft still counts, as "1 deleted draft invoice", since it stays in the database.

## Search

The search box in the top bar finds an invoice by part of its number, such as "0042" or "inv-00", in an Invoices group after the Quotes group. Each result shows its number, its organization and its status chip. Drafts have no number, so they aren't found.

## Dashboard

The dashboard's Money section (see `docs/specs/dashboard.md`) gets two panels, side by side from 1280 px:

- **What customers owe:** the balance of every issued invoice, and "$9,180.00 of it is overdue, on 4 invoices". A bar splits the balance into five groups, by days past the due date in the organization's time zone: Not yet due (due today included), 1 to 30 days, 31 to 60 days, 61 to 90 days and Over 90 days, in Sea Green, Marigold, Coral, Raspberry and deep Raspberry. Under the bar, the groups are a list, one row each, with the dot and the label on the left and the amount on the right. With nothing owed, the panel says "Nothing is owed." and has no bar.
- **Payments received:** a column chart of the payments in each of the last 12 months, including this one, by payment date, with the 12-month total in the header. The current month is hatched and labeled "so far". The best month has its amount. Hovering a month shows its amount, and with the keyboard the chart is one stop, with the left and right arrow keys moving between the months, as in the chart of won and lost value.

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "New invoice" on a deal, Edit, Delete, Issue, Void, "Record payment" and deleting a payment. A draft opens as its preview, not as the form. The preview and "Download PDF" still show.
