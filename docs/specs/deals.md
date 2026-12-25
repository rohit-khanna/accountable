# Spec: Deals

Part of the spec: see `docs/spec.md` for the summary and the index. What all tables, record pages, forms and deletes share is in `docs/specs/layout.md`.

## Fields

| Field | Rules |
|---|---|
| Name | Required. |
| Organization | Required. An organization of type Customer or Both (see `docs/specs/organizations.md`). Any other shows: "Pick a customer from the list." The form lists only those. |
| Stage | Required: New, Qualified, Proposal, Negotiation, Won or Lost. |
| Value | Required. Whole US dollars, zero or more. |
| Main contact | Optional. A contact from another organization is allowed, with a warning in the form. |
| Probability | A whole number from 0 to 100%. Set from the stage, and can be changed by hand. |
| Planned close date | Optional date (no time). |
| Actual close date | Date only. Only for Won and Lost deals, and hidden for open ones. Set to today when the deal moves to Won or Lost, or is created at Won or Lost without one. Can be edited after. |
| Reopened from | Set by the app when a deal is reopened. Not editable. |

- The usual probability for each stage is: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%.
- When the stage changes, the probability is reset to the new stage's usual value. A probability set by hand is kept until then.
- Expected revenue is value times probability.
- A deal is **open** in New, Qualified, Proposal and Negotiation, and **closed** in Won and Lost.
- A deal is **late** when it is open and its planned close date is before today, in its organization's time zone. A deal with no planned close date is never late.
- A deal's time zone is its organization's.

## Stage changes

The same rules apply wherever a stage is changed: by dragging on the pipeline, from a card's menu, or in the deal's edit form.

**Open stage to any other stage:**

1. The stage changes and the probability is reset to the new stage's usual value.
2. A "Moved from X to Y" entry is added.
3. Moving to Won or Lost sets the actual close date to today.
4. Moving to Won makes the main contact a customer, if there is one and they aren't one already, and adds an entry to their timeline.
5. Moving to Won or Lost declines the deal's draft and sent quotes (see "When a deal closes" in `docs/specs/quotes.md`).

Accepting a quote also moves a deal to Won, by these rules, and sets its value from the quote (see "Accepting a quote" in `docs/specs/quotes.md`).

**Closed stage to an open stage (reopening):**

1. A dialog asks the user to confirm: "Acme renewal is Won. Reopening it creates a new deal at Proposal and leaves this one as it is."
2. If they confirm, a new deal is created at the chosen stage. It copies the name, organization, main contact and value, takes the stage's usual probability, has no close dates, and links to the old deal. It has a "Reopened from ..." entry. The old deal stays as it was. On the pipeline, the new deal goes to the top of the column, whether it was reopened by dragging or from the menu.
3. If they cancel, nothing changes. A dragged card goes back to where it was.
4. When this is done from the edit form, the new deal takes the form's values (name, organization, main contact, value) instead. The old deal stays unchanged.

**A new deal created at Won or Lost:** its actual close date is today unless one is given. Created at Won, it makes its main contact a customer, the same as moving to Won.

**Won to Lost, or Lost to Won:** not allowed. A closed deal can only move to an open stage, by reopening. The card menu and the edit form don't offer it. On the pipeline, dropping a card there is refused, the card goes back, and a short message explains why.

## Table

| Table | Columns |
|---|---|
| Deals | Name, Organization, Stage, Value, Probability, Expected revenue, Planned close date, Main contact |

- **Deals:** a late deal shows a Raspberry "Late" tag beside its planned close date.

## Page

- **Deal:** details (stage, value, probability, expected revenue, dates, organization, main contact, "Reopened from" link if any, who added it), a "Late" tag when late, and its timeline. A "Log activity" button. Below the details, any panels the Money area adds, such as the deal's quotes (see `docs/specs/quotes.md`) or a won deal's invoices (see `docs/specs/invoices.md`).

## Form

- **Deal form:**
  - Picking a stage fills in the usual probability. The user can change it.
  - The main contact list shows the deal's organization's contacts first. Picking a contact from another organization shows a warning: "Jane Doe works at Globex, not Acme Corp."
  - For a closed deal, the stage list offers its own stage and the open stages. Picking an open stage follows the reopening rules.

## Deleting

- **Deal:** "Delete Acme renewal? Its 4 activities are deleted." Any deal reopened from it stays, loses its link and gets an "Original deal ... was deleted" entry.
- Another area can stop a deal from being deleted (see "Deletes" in `docs/specs/layout.md`): a deal with quotes or invoices can't be deleted.
- A won deal with invoices can't have its value lowered below their total, or move to another organization (see "Rules" in `docs/specs/invoices.md`).

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "Add deal", Edit and Delete in the table and on the deal page, "Log activity", and "Add deal" on an organization or contact page. A closed deal is reopened by changing its stage, so they can't reopen one either.
