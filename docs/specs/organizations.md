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

## Table

| Table | Columns |
|---|---|
| Organizations | Name, Industry, Website, Time zone, Contacts (count), Open deals (count) |

## Page

- **Organization:** details (website, industry, time zone, notes, who added it), its contacts, its deals, and a combined read-only timeline of all activity on its contacts and its deals. After its deals, any panels the Money area adds: today, the invoices of its deals (see `docs/specs/invoices.md`).

## Deleting

- **Organization:** "Delete Acme Corp? Its 3 contacts stay but lose their organization. Its 2 deals and their 9 activities are deleted." Each former contact gets an "Organization ... was deleted" entry. Any deal reopened from one of the deleted deals follows the rule for deleting a deal in `docs/specs/deals.md`.
- Another area can stop an organization from being deleted, for example while one of its deals has invoices (see "Deletes" in `docs/specs/layout.md`).
