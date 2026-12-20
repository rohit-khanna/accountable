# Spec: Accountable

This spec describes Accountable as it stands today: what it does, its screens and its rules. It is the source of truth for the product. Each change updates it, so it always matches the code.

This file is the summary and the index. The detail is in one file per area in `docs/specs/`, and those files are part of the spec. Read this file first, then the area files you need.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. It does the everyday CRM essentials well, and it is sharp, modern, professional and a pleasure to use.

**Users:** one salesperson, using it on their own computer every day. They are not technical. No other systems are involved.

**Five sections:** Dashboard (the landing page), Organizations, Contacts, Deals and Pipeline.

## Summary

- **Records:** organizations, contacts, deals and activities. A contact can belong to one organization, a deal always belongs to one, and an activity belongs to one contact or one deal.
- **Deals** move through the stages New, Qualified, Proposal, Negotiation, Won and Lost. Winning a deal makes its main contact a customer. A closed deal is reopened as a new deal.
- **Timelines** show what happened on a record: the activities the user logged and the entries the app adds itself.
- **Pipeline** is a board with one column per stage, where deals are dragged from stage to stage.
- **Dashboard** shows the key figures, charts, follow-ups and recent activity.
- **Dates** are worked out in the time zone of the record they belong to, and always show it.
- **Screens** are for laptops and desktops, in light and dark mode, and meet WCAG AA color contrast.
- **Data** is kept in a local SQLite file, and the app works with no internet connection.

## Index

| File | What it covers |
|---|---|
| `docs/specs/organizations.md` | Organizations: fields, table, page, deleting |
| `docs/specs/contacts.md` | Contacts: fields and status rules, table, page, form, deleting |
| `docs/specs/deals.md` | Deals: fields, probability, late deals, stage changes and reopening, table, page, form, deleting |
| `docs/specs/activities.md` | Activities, follow-ups, timelines and the entries the app adds itself |
| `docs/specs/pipeline.md` | The pipeline board: columns, cards, card details, dragging, card menu |
| `docs/specs/dashboard.md` | The dashboard: key figures, charts, follow-ups, recent activity |
| `docs/specs/layout.md` | What the screens share: navigation, light and dark mode, tables, record pages, forms, deletes, accessibility and browsers |
| `docs/specs/dates.md` | Dates and time zones |
| `docs/specs/look-and-feel.md` | Fonts, colors, chips, charts, money and tone. Code comments call this "spec section 11". |
| `docs/specs/data.md` | Where data is kept, commands and sample data |

## Not built yet

Sign-in, accounts or several users; making it available beyond the computer it runs on; following the device's own dark mode setting; phone layouts; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; a contact in more than one organization, or a history of the organizations a contact has belonged to; changing the pipeline stages; importing or exporting data.

## Quality bar

- It stays fast with up to about 5,000 records in total.
- It starts with one documented command on Mac, Linux and Windows, opens on the dashboard, and needs no internet connection.
- Every change works as this spec says, the tests pass, and someone has used the affected screens in a real browser, in light and dark mode, checked them by eye and seen no console errors.
