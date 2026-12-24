# Intent: invoices and payments

Status: Agreed by Rohit Khanna, 2026-12-24

## Problem

Once a deal is won, billing happens outside Accountable. Nobody can see what customers owe, which invoices are overdue or who has paid.

## Proposed outcome

For a won deal, you can create an invoice: pick products, set quantities, and adjust each line's description or price. The invoice adds up its lines and applies the tax from Settings. While you edit, a live preview beside the form shows the invoice exactly as the customer will see it. When it's ready, you issue it: it gets its number, its due date comes from the payment terms in Settings, and you can download it as a PDF that looks like the preview. You record payments against an issued invoice as they arrive, in full or in part, and the invoice shows a bar of how much is paid and what's still owed. Part paid, paid, overdue and void invoices carry a clear mark on the preview and the PDF.

The invoices look the way the business wants. In Settings, a new Documents section lets you choose one of three invoice designs, pick an accent color and upload the company's logo, with a preview of a sample invoice that updates as you choose. Quote PDFs and previews use the same design, accent color and logo, through the shared document from the money foundation.

An Invoices section, in the Money area that the money foundation adds, lists every invoice with its status and balance, and each deal and organization shows its invoices. Search in the top bar finds an invoice by its number.

The dashboard's Money section, full width below the sales charts, shows:

- what customers owe;
- how much of it is overdue, and how late: not yet due, 1 to 30, 31 to 60, 61 to 90 and over 90 days;
- the payments received each month over the last 12 months.

## Constraints

- This change builds on the money foundation change, and can be built at the same time as quotes and bills. It uses the foundation's shared pieces instead of building its own. Its panels go in the dashboard's Money section that the money foundation adds, beside the bills change's panels.
- A won deal can have more than one invoice, for example to bill in stages. The subtotals of a deal's invoices that aren't void, before tax, can't add up to more than the deal's value. This is checked when a draft is saved and again when it's issued. A won deal's value can't be lowered below that total.
- A deal or organization that has invoices can't be deleted, and the delete dialog says why.
- Dates are worked out in the organization's time zone.
- Amounts are stored as whole cents. A line's amount is its quantity times its unit price. Tax is worked out once, on the subtotal, and rounded to the nearest cent, with halves rounding up.
- An invoice gets its number when it's issued, never as a draft: the invoice prefix from Settings followed by a sequence, such as INV-0001, with no gaps or repeats, even when two people issue invoices at the same moment. The invoice keeps the prefix it was issued with. The sequence keeps counting when the prefix changes, and goes to five digits after 9999.
- A draft with no lines, or with a total of zero, can't be issued.
- The due date is the issue date plus the payment terms in Settings.
- An invoice is draft, issued, paid or void. An issued invoice shows as part paid when some of it is paid, and as overdue when money is still owed after its due date.
- Only a draft can be changed or deleted. An issued invoice never changes; recording a payment is not a change. A mistake is fixed by voiding the invoice, which keeps its number and marks the PDF VOID. An invoice with payments can't be voided.
- A line keeps the product's name and price as they were when it was added. The invoice keeps the tax label and rate as they were when it was issued.
- A payment can only be added to an issued invoice. It has a date, an amount, a method (bank transfer, card, check, cash or other) and an optional reference. It must be more than zero and no more than what's still owed. A payment entered by mistake can be deleted: the balance goes back up, and a paid invoice goes back to issued.
- Every delete is a soft delete: a deleted draft invoice or payment is hidden and left out of every figure, but stays in the database.
- The backend works out every amount and balance. It never trusts totals sent from the browser.
- The PDF is made when you download it. Anything typed into the invoice appears on the PDF as plain text, never as markup.
- Any PDF library must install with uv and run on Render's native Python runtime with no system packages.
- The three designs are distinct, professional and readable in print. The accent color must have a contrast of at least 4.5:1 against white, and the page refuses one that doesn't.
- The logo is a PNG or JPEG of up to 1 MB and no more than 4,000 px on either side, kept in the database, since Render's disk doesn't keep files. The backend checks that the file really is an image of that type, whatever its name says, and refuses anything else, including SVG. Anyone can change the logo.
- This change updates `docs/spec.md`, `docs/specs/company-settings.md`, `docs/specs/dashboard.md`, `docs/specs/layout.md`, `docs/specs/deals.md`, `docs/specs/organizations.md`, `docs/specs/search.md`, `docs/specs/data.md` and the quotes area file if it exists by then, and adds an area file for invoices.
- The sample data includes invoices for the won deals of the last 12 months. A deal's invoice subtotals add up to its value, and match its accepted quote where there is one: most paid, some part paid, some overdue by different amounts, and a few drafts, so every panel and chart looks full from the first visit. The sample company has a logo and a design chosen.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Credit notes or refunds.
- Emailing invoices, payment reminders, online payment or recurring invoices.
- Creating an invoice from a quote.
- Accounting entries.

## Success criteria

1. npm run check passes.
2. An invoice with three lines adds up exactly, tax included, in the app and on the PDF. For example, 2 x $3.00, 1 x $2.50 and 1 x $1.60 give a subtotal of $10.10; at 5% the tax is 50.5 cents, which rounds up to $0.51, for a total of $10.61.
3. An issued invoice can't be changed, through the page or the API, and its number never changes. A later change to the tax in Settings doesn't change it.
4. Payments bring the balance down to zero and the invoice becomes paid. A payment for more than the balance, or on an invoice that isn't issued, is refused. Deleting a payment brings the balance back up, and a paid invoice goes back to issued.
5. An issued invoice past its due date shows as overdue on its page, in the list and on the dashboard.
6. Invoice numbers have no gaps or repeats, even when two invoices are issued at the same moment.
7. Each of the three designs, with any accepted accent color and a logo, gives a PDF that looks like its preview, for invoices and for quotes.
8. A file that isn't a PNG or JPEG is refused as a logo, even when it's renamed to end in .png, and so is a logo over 1 MB. An accent color with less than 4.5:1 contrast against white is refused.
9. An invoice that would take a deal's invoiced total above the deal's value is refused, through the page or the API, and so is lowering a won deal's value below its invoiced total.
10. Voiding keeps the number and marks the PDF VOID, and an invoice with payments can't be voided. A deal or organization with invoices can't be deleted.
11. A deleted draft or payment is hidden and left out of every figure.
12. The preview and PDF show the paid bar and the part paid, paid, overdue and void marks. The dashboard's overdue groups and monthly payments match the invoices and payments.
13. On a fresh copy with the sample data, the Invoices section, the deal pages and the dashboard's Money section are full of realistic figures.
