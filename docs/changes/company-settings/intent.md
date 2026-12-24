# Intent: company settings

Status: Agreed by Rohit Khanna, 2026-12-23

## Problem

Quotes and invoices will need the business's own details: its name and address, its sales tax, how long customers have to pay and how documents are numbered. Accountable has nowhere to keep them.

## Proposed outcome

A Settings page, opened from the menu under your initials, holds the company's details for its documents: the company name, address (one box of free text over several lines), email and phone, a tax label and rate, the payment terms in days, and the prefixes for quote and invoice numbers. Anyone on the team can change them, and the page shows who changed them last and when.

The spec calls these "company settings", so they are not mixed up with the settings in `.env`. The Design phase updates `docs/specs/layout.md` (the user menu), `docs/specs/sign-in.md` (who last changed a record) and `docs/specs/data.md` (company settings, sample data, and a new code area).

## Constraints

- There's one set of company settings for the whole team, kept in the database, not in .env. It always exists: the page and the API never find it missing.
- Every signed-in person can see and change the settings. A signed-out person gets nothing, through the page or the API.
- The menu item is called Settings, everyone sees it, and the page has its own address, `/settings`. The page follows the existing layout rules: screens from 375 px wide, light and dark mode, and WCAG AA contrast.
- The company name is required, up to 200 characters.
- The address can be blank, up to 500 characters. The phone can be blank, up to 50 characters, in any format. The email can be blank, but when given it must be a valid email address.
- The tax label is free text, such as Sales tax or VAT, and can be blank, up to 50 characters.
- The tax rate is a percentage from 0 to 100, with up to three decimal places, such as 8.875%. Negative rates are refused. It shows without trailing zeros, so 8.8750 shows as 8.875. The label and the rate don't depend on each other: a rate of 0 with a label is fine, and so is a rate above 0 with no label.
- Payment terms are a whole number of days from 0 to 365.
- The quote and invoice number prefixes are required, up to 10 characters, such as QT- and INV-, and use only letters, digits and hyphens. They are kept as typed, in upper or lower case, and the two may be the same.
- The page shows who last changed the settings by their full email, as a product page does, and when, with the date, time and time zone, as `docs/specs/dates.md` asks.
- If someone else saved the settings after the page was opened, saving warns before overwriting their change, as the edit forms do. The backend makes this check as part of the save.
- Errors show beside their fields, as on the existing forms.
- The sample data includes settings for a made-up company that fits the sample deals, with every field filled, address and phone included, and the prefixes QT- and INV-. Until someone changes them, they show a made-up sample person as the last to change them, as the other sample records do.
- `npm run seed` resets the settings to the sample company. `npm run empty` resets them to the company name My company, a tax rate of 0, payment terms of 30 days, the prefixes QT- and INV-, and the other fields blank.
- A migration creates the settings in an existing database, such as the live one on Supabase, so the page works there too.
- Company settings are a new code area of their own, and follow the rule that no area imports another area.
- The backend checks every value, as well as the page.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Using the settings on documents. Quotes and invoices come later.
- Currencies other than US dollars, or more than one tax rate.
- A logo.
- Personal preferences. The theme stays where it is.
- A history of past changes. Only the last change is kept.
- Settings for each person.
- Roles or permissions.
- Importing or exporting settings.

## Success criteria

1. npm run check passes.
2. The settings can be changed and saved, and another person who signs in sees the same ones after a refresh.
3. Every rule in the Constraints is enforced. A value that breaks one, such as a blank company name, a tax rate of 150% or with four decimal places, payment terms of 400 days, or a prefix with a space or over 10 characters, is refused, through the page or the API. On the page, the message shows beside its field.
4. The page shows the full email of the person who last changed the settings, and the date, time and time zone. Before anyone changes them, it shows the sample person.
5. If someone else saves the settings while the page is open, saving warns before overwriting their change.
