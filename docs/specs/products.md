# Spec: Products

Part of the spec: see `docs/spec.md` for the summary and the index. What all tables, record pages and forms share is in `docs/specs/layout.md`.

Products are the price list: what the business sells, and for how much. Quotes and invoices will use them later. Today nothing else in the app links to a product.

## Fields

| Field | Rules |
|---|---|
| Name | Required. Unique, ignoring case and spaces at either end. Case is ignored the same way as in search, accented letters included: "Café" and "CAFÉ" clash, but "Cafe" and "Café" don't. |
| Description | Optional, multi-line. |
| Unit price | Required. US dollars and cents, from $0.00 to $1,000,000.00. Stored as whole cents. |
| Archived | Set with the Archive and Restore buttons, not in the form. A product is active when it isn't archived. |

- A unit price is always shown with cents, such as "$49.50" or "$1,200.00".
- In the form, the price is typed in dollars, such as 49.50, 49.5 or 1200. Commas and a $ sign are allowed. A negative price, more than two decimals, or anything that isn't a number shows: "Enter a price in dollars and cents, such as 49.50." Over the top price shows: "Enter a price of $1,000,000.00 or less."
- The API takes the price as a whole number of cents, and refuses anything else with the same messages.
- A duplicate name shows: "A product called Training day already exists." Archived products count too.

## Table

| Table | Columns |
|---|---|
| Products | Name, Description, Unit price |

- Archived products are hidden until "Show archived" is switched on. The switch is a button beside the table's search box. It is off each time the page opens.
- With the switch on, an archived product shows an "Archived" chip beside its name.
- The table's search box searches only the products that are shown.
- Each active row has Edit and Archive buttons. Each archived row has a Restore button only.
- Below 1280 px, each item in the list shows the name, the price, the description and the chip if archived. Tapping it opens the product's page, which has the buttons, as for other records.

## Page

- **Product:** details (unit price, who added it, who last changed it, description).
- An active product has Edit and Archive buttons in its header.
- An archived product shows an "Archived" chip beside its name, and only a Restore button. It can't be edited until it is restored, by the page or by the API. The API refuses with: "Restore this product before you edit it."

## Archiving and restoring

- Products are never deleted. Archive and Restore happen at once, without a confirmation, because each can be undone with the other.
- Archiving or restoring counts as a change by the person who did it.
- Like moving a deal on the pipeline, they don't show the warning for a record changed by someone else. They apply to the product as it is now.
- Archived products still show in the top-bar search, marked "Archived" (see `docs/specs/search.md`).

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "Add product", Edit, Archive and Restore in the table and on the product page.
