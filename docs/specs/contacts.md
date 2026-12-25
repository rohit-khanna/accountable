# Spec: Contacts

Part of the spec: see `docs/spec.md` for the summary and the index. What all tables, record pages, forms and deletes share is in `docs/specs/layout.md`.

## Fields

| Field | Rules |
|---|---|
| Name | Required. |
| Email | Optional. Must be a valid email address. Unique when given, ignoring case and spaces at either end. |
| Phone | Optional. |
| Job title | Optional. |
| Organization | Optional, at most one. |
| Status | Lead, Qualified or Customer. Lead by default. |

- Status only moves forward when editing. The edit form offers the current status and the later ones only.
- A new contact can start at any status.
- A lead is a contact with the Lead status. There is no separate list of leads.
- A contact's time zone is its organization's, or US Eastern if it has none.

## Table

| Table | Columns |
|---|---|
| Contacts | Name, Status, Organization, Job title, Email, Phone |

- **Contacts** also has a status filter: All, Lead, Qualified, Customer. It works together with the search.

## Page

- **Contact:** details (including who added it), status, organization link, the deals where they are the main contact, and their timeline: their own activities, activities on deals where they are the main contact, and entries the app adds. A "Log activity" button. Which deal activities show is worked out each time the timeline is shown, so if a deal's main contact changes, its activities move to the new main contact's timeline.

## Form

- **Contact form:** the status list offers the current status and the later ones only.

## Deleting

- **Contact:** "Delete Jane Doe? 2 deals stay, with no main contact. Her 5 activities are deleted." Each of those deals gets a "Main contact ... was deleted" entry. Activities logged on her deals are kept.

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "Add contact", Edit and Delete in the table and on the contact page.
