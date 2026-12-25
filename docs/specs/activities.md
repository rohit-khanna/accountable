# Spec: Activities and timelines

Part of the spec: see `docs/spec.md` for the summary and the index. What all tables, record pages, forms and deletes share is in `docs/specs/layout.md`.

## Fields

| Field | Rules |
|---|---|
| Type | Required: Note, Call or Email. |
| Relates to | Required: one contact or one deal. Set from the page it is logged on, and can't be changed after. |
| Description | Required. |
| When it happened | Required date and time. Now by default. |
| Follow-up date | Optional date (no time). |
| Done | Yes or no. Only shown when there is a follow-up date. |

- An activity's time zone is that of the contact or deal it relates to.

## Timeline entries the app adds itself

These are read-only and have no edit or delete controls:

| Event | Where it appears | Example |
|---|---|---|
| Stage change | The deal's timeline and the dashboard | "Moved from Proposal to Negotiation" |
| Contact becomes a customer because a deal was won | The contact's timeline | "Became a customer when Acme renewal was won" |
| Deal reopened | The new deal's timeline | "Reopened from Acme renewal" |
| Organization deleted | Each of its former contacts' timelines | "Organization Acme Corp was deleted" |
| Main contact deleted | Each deal where they were the main contact | "Main contact Jane Doe was deleted" |
| Original deal deleted | Each deal reopened from it | "Original deal Acme renewal was deleted" |

Each one shows the person whose action caused it as "Added by" (see `docs/specs/sign-in.md`).

Entries the app adds itself are deleted along with their record.

## Timelines

- Newest first, by "when it happened" (not by follow-up date).
- Each entry shows an icon for its type (note, call, email or app entry), the description, the date and time with time zone, who added it, and the record it came from when shown on another record's timeline.
- A follow-up shows its date, a "Done" checkbox, and an "Overdue" tag if it is overdue and not done.
- Activities that people logged have Edit and Delete, for everyone. Entries the app adds have neither.

## Form

- **Activity form:** type, description, when it happened (a date and time, now by default), follow-up date, and Done.

## Deleting

- **Activity:** "Delete this call from Dec 10, 2026 EST?"

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "Log activity", editing or deleting one on a timeline, and the box to tick a follow-up as done, on timelines and on the dashboard. The follow-ups show as a plain list.
