# Spec: Accountable

This spec describes Accountable as it stands today: what it does, its screens and its rules. It is the source of truth for the product. Each change updates it, so it always matches the code.

This file is the summary and the index. The detail is in one file per area in `docs/specs/`, and those files are part of the spec. Read this file first, then the area files you need.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM that a small team shares on the web. It does the everyday CRM essentials well, and it is sharp, modern, professional and a pleasure to use.

**Users:** a small sales team, each using it every day on their own computer, tablet or phone. They are not technical. Everyone signs in and works on the same records. Supabase provides the database and sign-in, and Render hosts the app.

**Six sections:** Dashboard (the landing page), Organizations, Contacts, Deals, Pipeline and Products, plus the Money menu, which holds Quotes, Invoices and Bills.

## Summary

- **Sign-in:** everyone signs in with an email and a password. Signed out, nothing but the sign-in screen can be seen. Each record and activity shows who added it. A read-only person sees everything but can't change any data.
- **Records:** organizations, contacts, deals and activities. An organization is a customer, a supplier or both. A contact can belong to one organization of any type, a deal always belongs to a customer, and an activity belongs to one contact or one deal.
- **Products** are the price list: a name, a description and a unit price in dollars and cents. They are archived, never deleted, and archiving can be undone.
- **Deals** move through the stages New, Qualified, Proposal, Negotiation, Won and Lost. Winning a deal makes its main contact a customer. A closed deal is reopened as a new deal.
- **Timelines** show what happened on a record: the activities people logged and the entries the app adds itself.
- **Pipeline** is a board with one column per stage, where deals are dragged from stage to stage. On smaller screens it shows one stage at a time, and deals move with a menu.
- **Dashboard** shows the key figures, charts, follow-ups and recent activity.
- **Search** in the top bar finds any organization, contact, deal or product by part of its name, and any quote or invoice by part of its number.
- **User menu**, under the person's initials in the top bar, holds the theme (Light, Dark or System), the Settings page and signing out.
- **Company settings** are the business's details for its quotes and invoices: name, address, email, phone, tax label and rate, payment terms and number prefixes, and how its documents look. There is one set for the team, and anyone can change it on the Settings page.
- **Money** is the base for quotes, invoices and bills. Its menu in the top bar lists the Money pages, and its section on the dashboard shows their panels.
- **Quotes** are the prices offered on an open deal, built from products, with a live preview and a PDF. A quote is draft, sent, accepted or declined, and a sent one expires after its valid-until date. Accepting one moves its deal to Won with the quote's value. Closing a deal declines its open quotes. Quotes are never deleted, and a deal or organization with quotes can't be deleted.
- **Invoices** bill won deals, one or more per deal, up to the deal's value. A draft is edited beside a live preview, then issued, which gives it its number and due date and locks it. Payments are recorded as they arrive, in full or in part, until it is paid. A mistake is fixed by voiding it. The dashboard shows what customers owe, how late it is and the payments of the last 12 months.
- **Bills** are what the business owes its suppliers: each has a supplier, the supplier's number, dates, an amount, tax and a category. A bill is unpaid, overdue or paid, and is never deleted. The dashboard shows what's owed, what's due in the next 30 days and spending by category.
- **Documents** (quotes and invoices) are drawn as a preview and a PDF, in one of three designs, with an accent color and the company's logo, chosen in Settings.
- **Dates** are worked out in the time zone of the record they belong to, and always show it.
- **Screens** fit desktops, laptops, tablets and phones, from 375 px wide, in light and dark mode, and meet WCAG AA color contrast.
- **Data** is kept in a Postgres database on Supabase, and the app needs an internet connection.

## Index

| File | What it covers |
|---|---|
| `docs/specs/sign-in.md` | Signing in and out, people and their initials, who added and changed a record, working at the same time, security |
| `docs/specs/search.md` | The search box in the top bar |
| `docs/specs/organizations.md` | Organizations: fields, type, table, page, deleting |
| `docs/specs/contacts.md` | Contacts: fields and status rules, table, page, form, deleting |
| `docs/specs/deals.md` | Deals: fields, probability, late deals, stage changes and reopening, table, page, form, deleting |
| `docs/specs/activities.md` | Activities, follow-ups, timelines and the entries the app adds itself |
| `docs/specs/pipeline.md` | The pipeline board: columns, cards, card details, dragging, card menu |
| `docs/specs/products.md` | Products: fields, prices, table, page, archiving and restoring |
| `docs/specs/money.md` | Money: amounts, tax, lines, document numbers, the document's preview, PDF and designs, statuses |
| `docs/specs/quotes.md` | Quotes: fields, statuses, accepting, closing a deal, copying, the Quotes section, the quote page, panels, deleting, search |
| `docs/specs/invoices.md` | Invoices and payments: fields, statuses, rules, the document, the list and page, deal and organization panels, search, dashboard panels |
| `docs/specs/bills.md` | Bills: fields, status, marking paid, table, page, the supplier's bills, the dashboard panels |
| `docs/specs/company-settings.md` | Company settings: fields and their rules, defaults, the Settings page and its Documents panel |
| `docs/specs/dashboard.md` | The dashboard: key figures, charts, follow-ups, recent activity |
| `docs/specs/layout.md` | What the screens share: screen sizes, navigation, the top bar and user menu, the theme, tables, record pages, forms, deletes, accessibility and browsers |
| `docs/specs/dates.md` | Dates and time zones |
| `docs/specs/look-and-feel.md` | Fonts, colors, chips, charts, money and tone. Code comments call this "spec section 11". |
| `docs/specs/data.md` | Where data is kept, settings, commands, tests, how the code is split into areas, deployment and sample data |

## Not built yet

An admin role and other permissions; a sign-up page; signing in with Google or magic links; password reset; moving data from an earlier local SQLite file to Supabase; showing other people's changes without loading the data again; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; a contact in more than one organization, or a history of the organizations a contact has belonged to; changing the pipeline stages; importing or exporting data.

## Quality bar

- It stays fast with up to about 5,000 records in total.
- It starts with one documented command on Mac, Linux and Windows, and opens on the dashboard once signed in.
- Every unit test runs in under a second on the developer's computer, because CI runs on a much slower machine.
- Every change works as this spec says, the tests pass, and someone has used the affected screens in a real browser, in light and dark mode, checked them by eye and seen no console errors.
