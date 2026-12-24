# Intent: quotes

Status: Agreed by Rohit Khanna, 2026-12-24

## Problem

We agree prices with customers in emails and spreadsheets. Nothing ties a quote to its deal, and it's hard to see what was offered or whether the customer accepted.

## Proposed outcome

On any open deal, you can create a quote: pick products, set quantities, and change the description or price of each line. The quote adds up its lines, applies the tax from Settings and shows the total. While you edit, a live preview beside the form shows the quote exactly as the customer will see it. When it's ready, you mark it sent and download it as a PDF that looks like the preview, with the company's details from Settings, in Accountable's brand until the invoices change adds a choice of designs. When the customer says yes, you mark it accepted, and the deal moves to Won with the quote's value. A Quotes section lists every quote with its status, with the total value of quotes in each status at the top, and each deal and organization shows its quotes. Search in the top bar finds a quote by its number.

## Constraints

- This change builds on the money foundation change, and can be built at the same time as invoices and bills. Quotes sit in the Money area and its menu in the top bar, which the money foundation adds, and use its shared pieces instead of building their own.
- Amounts are stored as whole cents. A line's amount is its quantity times its unit price. Tax is worked out once, on the subtotal, and rounded to the nearest cent, with halves rounding up.
- A quote's number is the quote prefix from Settings followed by a sequence, such as QT-0001, given when the quote is created, with no gaps or repeats, even when two people create quotes at the same moment. The quote keeps the prefix it was created with. The sequence keeps counting when the prefix changes, and goes to five digits after 9999.
- A quote is valid for 30 days from when it's created, unless you change the date.
- Dates are worked out in the organization's time zone.
- A quote is draft, sent, accepted or declined. A sent quote shows as expired once its valid-until date has passed, and an expired quote can't be accepted. Only a draft can be changed. Any quote can be copied to a new draft with a new number, and the original doesn't change. A quote is never deleted, not even a draft, so its number is never lost.
- The totals at the top of the Quotes section are before tax, to match deal values, with expired quotes in a total of their own.
- A line keeps the product's name and price as they were when it was added, so a later change to the product doesn't change the quote. The quote keeps the tax label and rate as they were when it was sent.
- Only active products can be added to a quote.
- A quote can only be accepted on an open deal. Accepting it moves the deal to Won by the same rules as dragging it on the board, with the timeline entry and who moved it, and sets the deal's value to the quote's subtotal, before tax, rounded up to the next whole dollar. A deal can have only one accepted quote, even when two people accept at the same moment.
- When a deal closes by any route, Won or Lost, its draft and sent quotes are marked declined. Each automatic decline adds an entry to the deal's timeline that shows who did it.
- A deal or organization that has quotes can't be deleted, and the delete dialog says why.
- The backend works out every amount. It never trusts totals sent from the browser.
- The PDF is made when you download it. Anything typed into the quote appears on the PDF as plain text, never as markup.
- Any PDF library must install with uv and run on Render's native Python runtime with no system packages.
- This change updates `docs/spec.md`, `docs/specs/layout.md`, `docs/specs/deals.md`, `docs/specs/organizations.md`, `docs/specs/company-settings.md`, `docs/specs/search.md` and `docs/specs/data.md`, and adds an area file for quotes.
- The sample data includes quotes, built from the sample products, on the deals in Proposal and Negotiation: some drafts, some sent, one or two expired and one declined. Every won deal from the last three months has an accepted quote that matches its value. Lists and panels look full from the first visit.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Emailing quotes, or a page where the customer accepts online.
- Discounts, or more than one tax rate.
- Turning a quote into an invoice.
- Quote figures on the dashboard.

## Success criteria

1. npm run check passes.
2. A quote with three lines adds up exactly, tax included, in the app and on the PDF.
3. A sent quote can't be changed, through the page or the API.
4. Accepting a quote moves the deal to Won with the quote's value rounded up to the dollar, and the deal's timeline shows who moved it. The deal's other open quotes become declined.
5. Moving a deal to Won or Lost by hand marks its draft and sent quotes declined, and a quote on a closed deal can't be accepted.
6. Quote numbers have no gaps or repeats, even when two quotes are created at the same moment, and a deal never gets two accepted quotes, even when two people accept at the same moment.
7. A later change to a product or to the tax in Settings doesn't change a sent quote. An archived product is refused, through the page or the API.
8. A quote is valid for 30 days by default, and a sent quote past its valid-until date shows as expired and can't be accepted.
9. The Quotes section shows the total in each status, and each deal and organization page shows its quotes.
10. A deal or organization with quotes can't be deleted.
11. The PDF downloads, looks like the preview, and shows the company's details, the lines and the totals. Markup typed into a quote appears on the PDF as plain text.
12. On a fresh copy with the sample data, the Quotes section and the deal pages are full of realistic quotes.
