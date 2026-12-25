# Intent: A read-only role

Status: Agreed by Rohit Khanna, 2026-12-25

Issue: #25 (part of #14)

## Problem

We want to show Accountable to people outside the team, such as UX reviewers, so they can look around the real app. Today everyone who signs in can add, change and delete everything, so sharing a login would let them change our records by mistake.

## Outcome

There is a `readonly` role. A person with this role sees every page and every value that other people see, but cannot change any data.

We add one readonly person ourselves in Supabase and give them the role there, without any screen in the app. The role is kept in the person's `app_metadata`, which only an admin can change, never in `user_metadata`, which people can change themselves. The README says how to set it. A person with no role keeps full access, as today, so nobody else is affected.

We share that login with the people who should have a look.

This changes the spec:

- `docs/specs/sign-in.md`: the role, how it is set, and in its Security section, that the backend refuses changes from a readonly person. "There are no roles" goes.
- `docs/specs/company-settings.md`: "Everyone who is signed in can see and change it. There are no roles." changes to say a readonly person can only see it.
- `docs/specs/layout.md`: the "Read-only" note, and that buttons, menus and forms for changes are hidden for a readonly person.
- The other area files with actions (organizations, contacts, deals, activities, pipeline, products, quotes, invoices, bills) say which actions are hidden.
- `docs/spec.md`: "Roles and permissions" in "Not built yet" changes to "An admin role and other permissions".

## Success criteria

What the readonly person can do:

- Sign in and out, and open every page, including Settings.
- Search from the top bar, filter and sort the tables, and open any record.
- See quote and invoice previews, with their totals, and download their PDFs.

What the readonly person cannot do. None of these show on the screen for them:

- Add, Edit, Delete, Archive or Restore on any record, and the forms behind them.
- Change the company settings, the document style or the logo.
- Move a deal on the pipeline, by dragging it or with "Move to". Cards can't be dragged and have no menu, with a mouse or by touch.
- Log an activity, tick a follow-up as done, or reopen a deal.
- Start a quote or an invoice from a deal, or copy a quote.
- Send, accept, decline, issue or void a quote or invoice.
- Record or delete a payment, or delete a draft invoice.
- Mark a bill paid or unpaid.

How it is kept:

- The backend refuses every request that changes data from a readonly person with a 403 and the message "This account is read-only." This holds even if someone gets around the screens.
- Requests that only read stay allowed, even where they use POST: the document previews, the totals and the PDFs.
- A test lists every API route that changes data and checks that each one refuses a readonly person, so a new route can't be left open by mistake.
- The role comes only from the person's sign-in token. Nothing else in the request can change it.
- Settings shows its values as plain text, with no fields to type in.
- A small "Read-only" note in the top bar says why there are no buttons.

## Not in this change

- The `admin` role and admin section (issue #26).
- A screen to manage people or roles.
- Hiding or shortening any values.
- More than one kind of limited access, or limits per section.
