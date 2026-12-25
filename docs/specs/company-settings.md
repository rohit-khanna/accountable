# Spec: Company settings

Part of the spec: see `docs/spec.md` for the summary and the index. The user menu that opens the page is in `docs/specs/layout.md`.

Company settings are the business's own details, for its quotes and invoices, with how those documents look. They are not the settings in `.env` (see `docs/specs/data.md`).

## One set for the team

- There is one set of company settings for the whole team, kept in the database. Everyone who signs in sees the same ones.
- It always exists. A new database starts with the sample company (see "Sample data" in `docs/specs/data.md`). A database that was there before this change gets the defaults below, and so does `npm run empty`.
- Everyone who is signed in can see and change it, except a read-only person (see `docs/specs/sign-in.md`). For them, the Settings page shows each value as plain text, with no fields and no Save button, and the Documents panel shows the chosen design, accent color and logo without the controls to change them.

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

The defaults, for a database that was there before this change and after `npm run empty`: the company name My company, a tax rate of 0, payment terms of 30 days, the prefixes QT- and INV-, and every other field blank. Documents start with the Classic design, the accent color #036B50 and no logo. They were added and last changed by Accountable itself, which shows as "Accountable" where a person's email would be.

## The Settings page

- "Settings" in the user menu opens the page, at `/settings`. Everyone sees the item.
- The page has the title "Settings" and one panel, "Company details", with the form already open: there is no separate Edit button. The fields are in the order of the table above, two to a row on wider screens and one to a row on phones.
- Under the form: a "Save" button, and a line that says who last changed the settings and when, for example: "Last changed by jane.doe@acme.com on Dec 10, 2026, 3:15 PM EST". The time is in US Eastern, as the date in the top bar is, with its time zone (see `docs/specs/dates.md`).
- After a save, the page shows "Saved." beside the button and the line shows the new change. "Saved." goes away once a field is changed again.
- **Saving warns before overwriting someone else's change**, as edit forms do (see "Working at the same time" in `docs/specs/sign-in.md`): "This record has changed since you opened it.", with "Load the latest" and "Save anyway".
- Like the six sections, the page shows the refresh icon beside its title while its data is being fetched, and "Loading..." until the data first arrives.
- Other areas can add panels below "Company details". The Money area adds "Documents".

## The Documents panel

How quotes and invoices look, on their previews and PDFs. It belongs to the Money area and is kept apart from the company details, with its own Save button, its own "Saved." and its own "Last changed by" line. The mockup is section 2 of `docs/changes/invoices/mockups/invoices.html`.

| Field | Rules |
|---|---|
| Design | Required: Classic, Bold or Minimal (see "The document" in `docs/specs/money.md`). Shown as three small pictures to choose from. |
| Accent color | Required. A color written as # and six hexadecimal digits, such as #036B50, typed or picked. It must have a contrast of at least 4.5 to 1 against white. The page shows its contrast under the box, such as "Contrast against white: 6.5 to 1. It needs at least 4.5 to 1." |
| Logo | Optional. A PNG or JPEG file of up to 1 MB and no more than 4,000 px wide or tall, chosen with "Upload a logo" and taken off with "Remove". |

- Beside the form, a sample invoice for the company, in the chosen design, color and logo, changes as soon as a choice is made, before saving. On phones it goes below the form.
- The backend checks every value, as well as the page, and refuses one that breaks a rule with a message beside its field:
  - "Choose a color with a contrast of at least 4.5 to 1 against white, such as #036B50."
  - "Upload a PNG or JPEG file." The backend looks at what the file holds, not its name, so a file renamed to end in .png is refused, and so is SVG.
  - "Upload a logo of 1 MB or less."
  - "Upload a logo no more than 4,000 px wide or tall."
- The logo is kept in the database, since the server's disk doesn't keep files.
- Saving warns before overwriting someone else's change, as the company details do.
- Anyone signed in can change it.
