# Spec: Money

Part of the spec: see `docs/spec.md` for the summary and the index. The Money menu is in `docs/specs/layout.md`, and the dashboard's Money section in `docs/specs/dashboard.md`.

This is the base that quotes, invoices and bills share. Quotes are built (see `docs/specs/quotes.md`). Invoices and bills are not yet.

## Amounts

- Every amount is kept in whole cents, and only the backend works one out. The browser never sends a total that is trusted.
- A line's amount is its quantity times its unit price. A quantity is a whole number from 1 to 100,000, and a unit price is from $0.00 to $1,000,000.00.
- Tax is worked out once, on the subtotal, from the tax rate in Settings, and rounded to the nearest cent with halves up. For example, a subtotal of $10.10 at 5% has $0.51 of tax, for a total of $10.61.
- A live preview asks the backend for its totals as the form changes. With no rate given, the rate in Settings is used.

## Lines

- A line keeps its product's name, description and unit price as they were when it was added, so a later change to the product doesn't change it. The name, description and price can be changed on the line.
- Only an active product can be added. An archived or missing one is refused with "Pick a product from the list."

## Document numbers

- A number is the prefix from Settings followed by a sequence of at least four digits, such as QT-0001, and goes to five digits after 9999, such as QT-10000.
- Quotes and invoices count separately. Numbers have no gaps or repeats, even when two are given at the same moment. A number keeps the prefix it was given with, and the sequence keeps counting when the prefix changes.
- `npm run seed` starts both sequences again from 1, and so does `npm run empty`.

## The document

- A quote or invoice is shown as a preview beside its form and downloaded as a PDF, both drawn from the same description, so they show the same text and totals. The mockup is `docs/changes/money-foundation/mockups/foundation.html`.
- It shows the company's name, address, email and phone, the title (QUOTE or INVOICE) and number, who it is for, its dates, its lines, the subtotal, the tax with its label and rate (such as "Sales tax (6.25%)", left out when the rate is 0 with no label), the total, and an optional note at the foot. It can show a stamp, such as DRAFT, EXPIRED, PAID or VOID, and what is paid and still owed.
- It is white paper in light and dark mode, since it is printed, in Accountable's brand: Instrument Sans, with amounts and numbers in JetBrains Mono.
- Anything typed into it shows as typed, on the preview and the PDF, never as markup.

## Statuses and totals

- Status chips: Draft (grey), Sent (Cerulean), Accepted and Paid (Sea Green), Issued and Unpaid (Marigold), Part paid (Coral), Declined and Void (the Lost grey), Expired and Overdue (Raspberry). Each uses a color pair that meets WCAG AA in both modes.
- A list can show a strip of totals above it, such as the value of the quotes in each status, in dollars and cents.
