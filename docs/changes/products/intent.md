# Intent: products

Status: Agreed by Rohit Khanna, 2026-12-23

## Problem

Accountable knows our deals but not what we sell. Prices live in people's heads and old emails, so the same thing gets quoted at different prices.

## Proposed outcome

A Products section lists what the business sells. Each product has a name, a description and a unit price, and it is either active or archived. Anyone on the team can add, edit, search for, archive and restore products. Products is a sixth link in the top bar, after Pipeline, and each product has a page of its own, like organizations and deals. This is the price list that quotes and invoices will use later.

## Constraints

- **Prices** are in US dollars and cents and are stored as whole cents, never as decimals.
  - Product prices always show cents, such as $49.50 and $1,200.00: in the table, on the product's page, in the form and in search results. Deal amounts stay in whole dollars, as today.
  - A price can be from $0.00 to $1,000,000.00. Negative prices and prices with more than two decimals are refused, by the page and by the API.
- **Names** are required and unique, ignoring case.
  - Spaces at either end are trimmed and don't count. Spaces inside the name count.
  - Case is ignored the same way as in search, accented letters included: "Café" and "CAFÉ" clash, but "Cafe" and "Café" don't.
- **Archiving:** products are archived rather than deleted, so they have Archive and Restore buttons where other records have Delete.
  - Active means not archived. There is one flag, not two.
  - The products table hides archived products until "Show archived" is switched on. The table's own search box follows the switch.
  - An archived product's page shows an "Archived" chip and a Restore button. It can't be edited until it is restored.
- **Who changed it:** each product records who added it and who last changed it, like every other record. Products get the same warning as other records when two people edit at once.
- **Top bar:** the six links still fit on one line from 1280 px wide. Tablets and phones get a Products link and icon too.
- **Search:** the search box in the top bar finds products too, in a fourth group after Deals. Archived products show in the results too, marked "Archived".
- **Code area:** products are a business area of their own, in `backend/app/products/` and `frontend/src/products/`, beside the CRM.
- **Sample data:** between 10 and 14 products with realistic prices that fit the sample deals, such as licenses, support plans and training days, with at least one archived. They are added by the same made-up people as the other sample records.
- **`npm run empty`** is a new command that clears every record: organizations, contacts, deals, activities and products. Like `npm run seed`, it names the database and asks for a typed confirmation, and anything else stops it and changes nothing. It doesn't touch people's sign-ins. After it, the app shows its empty states, and the sample data doesn't come back the next time the app starts.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Using products on deals, quotes or invoices.
- Stock levels, categories, units of measure or variants.
- Price lists per customer, or discounts.

## Success criteria

1. npm run check passes.
2. A product can be added.
3. A product can be edited.
4. A product can be found with the search box in the top bar, and an archived product shows there marked "Archived".
5. A product can be archived. It then leaves the products table until "Show archived" is switched on.
6. An archived product can be restored, and it can't be edited until then.
7. A product's page shows who added it and who last changed it.
8. Product prices show in dollars and cents in the table, on the product's page, in the form and in search results. Prices below $0.00, above $1,000,000.00 or with more than two decimals are refused, by the page and by the API.
9. Two products can't share a name, whatever the case, through the page or the API.
10. The top bar's six links fit on one line from 1280 px wide.
11. The sample data has between 10 and 14 products, at least one of them archived.
12. `npm run empty` asks for a typed confirmation, then clears every record and leaves sign-ins alone. Any other answer stops it and changes nothing.
