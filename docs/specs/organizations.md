# Spec: Organizations

Part of the spec: see `docs/spec.md` for the summary and the index. What all tables, record pages, forms and deletes share is in `docs/specs/layout.md`.

## Fields

| Field | Rules |
|---|---|
| Name | Required. Unique, ignoring case and spaces at either end. |
| Website | Optional. The format is not checked. |
| Industry | Optional free text. |
| Notes | Optional, multi-line. |
| Time zone | Required, from a list of 13 zones: US Eastern, Central, Mountain, Arizona, Pacific, Alaska and Hawaii, plus London, Berlin, Kolkata, Singapore, Tokyo and Sydney. US Eastern by default. |
| Type | Required: Customer, Supplier or Both. Customer by default. |

## Type

- A customer is an organization we sell to, and a supplier one that sends us bills (see `docs/specs/bills.md`). Both is an organization that is each.
- A deal needs an organization of type Customer or Both (see `docs/specs/deals.md`). A contact can belong to an organization of any type.
- An organization with deals can't change to Supplier: "Acme Corp has deals, so it must stay a customer."
- An organization with bills can't change to Customer: "Northwind Software has bills, so it must stay a supplier."
- Organizations from before types were added became customers. Real suppliers are changed by hand.

## Table

| Table | Columns |
|---|---|
| Organizations | Name, Type, Industry, Website, Time zone, Contacts (count), Open deals (count) |

- A type filter beside the search box: All, Customer, Supplier, Both. Each matches that type only. It works together with the search.
- Below 1280 px, each item also shows the type.

## Page

- **Organization:** details (type, website, industry, time zone, notes, who added it), its contacts, its deals, and a combined read-only timeline of all activity on its contacts and its deals. After its deals, any panels the Money area adds, such as the quotes on its deals (see `docs/specs/quotes.md`), its invoices (see `docs/specs/invoices.md`) or its bills.
- A Supplier has no Deals panel and no "Add deal" button, since it can't have deals.

## Deleting

- **Organization:** "Delete Acme Corp? Its 3 contacts stay but lose their organization. Its 2 deals and their 9 activities are deleted." Each former contact gets an "Organization ... was deleted" entry. Any deal reopened from one of the deleted deals follows the rule for deleting a deal in `docs/specs/deals.md`.
- Another area can stop an organization from being deleted (see "Deletes" in `docs/specs/layout.md`): it can't be deleted while one of its deals has quotes or invoices.

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "Add organization", Edit and Delete in the table and on the organization page, and "Add contact" and "Add deal" on the organization page.
