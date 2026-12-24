# Spec: Company settings

Part of the spec: see `docs/spec.md` for the summary and the index. The user menu that opens the page is in `docs/specs/layout.md`.

Company settings are the business's own details, for its quotes and invoices. Quotes use the company's details, the tax and the quote number prefix (see `docs/specs/quotes.md`). Invoices come later. They are not the settings in `.env` (see `docs/specs/data.md`).

## One set for the team

- There is one set of company settings for the whole team, kept in the database. Everyone who signs in sees the same ones.
- It always exists. A new database starts with the sample company (see "Sample data" in `docs/specs/data.md`). A database that was there before this change gets the defaults below, and so does `npm run empty`.
- Everyone who is signed in can see and change it. There are no roles.

## Fields

| Field | Rules |
|---|---|
| Company name | Required. Up to 200 characters. |
| Address | Optional. One box of free text over several lines, up to 500 characters. It is kept as typed, line breaks included. |
| Email | Optional. When given, it must be a valid email address. |
| Phone | Optional. Up to 50 characters, in any format. |
| Tax label | Optional. Free text, such as Sales tax or VAT, up to 50 characters. |
| Tax rate (%) | Required. From 0 to 100, with up to three decimal places, such as 8.875. A % typed after it is ignored, so 6.25% is 6.25. It shows without trailing zeros, so 8.8750 shows as 8.875 and 6.000 as 6. |
| Payment terms (days) | Required. A whole number of days from 0 to 365. |
| Quote number prefix | Required. Up to 10 letters, digits and hyphens, such as QT-. |
| Invoice number prefix | Required. Up to 10 letters, digits and hyphens, such as INV-. |

- Spaces at either end of a value are taken off before it is checked and saved.
- The tax label and the tax rate don't depend on each other. A rate of 0 with a label is fine, and so is a rate above 0 with no label.
- Prefixes are kept as typed, in upper or lower case. The two prefixes may be the same.
- A change to the tax, the company's details or the quote prefix shows on draft quotes at once. A quote that has been sent keeps the details it was sent with, and every quote keeps the number it was given.
- The backend checks every value, as well as the page. A value that breaks a rule is refused, through the page or the API, with a message beside its field:
  - "Enter a company name."
  - "Enter a company name of 200 characters or fewer." and the same for the address (500), phone (50) and tax label (50).
  - "Enter a valid email address, such as jane@example.com."
  - "Enter a tax rate from 0 to 100, with up to three decimal places, such as 8.875."
  - "Enter a whole number of days from 0 to 365."
  - "Enter up to 10 letters, digits or hyphens, such as QT-." and the same with INV- for the invoice prefix.

## Defaults

The defaults, for a database that was there before this change and after `npm run empty`: the company name My company, a tax rate of 0, payment terms of 30 days, the prefixes QT- and INV-, and every other field blank. They were added and last changed by Accountable itself, which shows as "Accountable" where a person's email would be.

## The Settings page

- "Settings" in the user menu opens the page, at `/settings`. Everyone sees the item.
- The page has the title "Settings" and one panel, "Company details", with the form already open: there is no separate Edit button. The fields are in the order of the table above, two to a row on wider screens and one to a row on phones.
- Under the form: a "Save" button, and a line that says who last changed the settings and when, for example: "Last changed by jane.doe@acme.com on Dec 10, 2026, 3:15 PM EST". The time is in US Eastern, as the date in the top bar is, with its time zone (see `docs/specs/dates.md`).
- After a save, the page shows "Saved." beside the button and the line shows the new change. "Saved." goes away once a field is changed again.
- **Saving warns before overwriting someone else's change**, as edit forms do (see "Working at the same time" in `docs/specs/sign-in.md`): "This record has changed since you opened it.", with "Load the latest" and "Save anyway".
- Like the six sections, the page shows the refresh icon beside its title while its data is being fetched, and "Loading..." until the data first arrives.
