# Spec: Quotes

Part of the spec: see `docs/spec.md` for the summary and the index. What quotes share with invoices and bills, such as amounts, lines, numbers and the document, is in `docs/specs/money.md`. The mockup is `docs/changes/quotes/mockups/quotes.html`.

A quote is the prices we offer a customer on a deal. It belongs to one deal, and through it to the deal's organization.

## Fields

| Field | Rules |
|---|---|
| Number | Given when the quote is first saved, such as QT-0001 (see "Document numbers" in `docs/specs/money.md`). Not editable. |
| Deal | Required. An open deal, chosen when the quote is created. Not editable. |
| Status | Draft, Sent, Accepted or Declined. A sent quote shows as Expired once its valid-until date has passed. Set by the app. |
| Created | The date the quote was first saved, in the organization's time zone. Set by the app. |
| Valid until | Required. 30 days after the created date by default. It can't be before the created date. |
| Lines | Up to 100. Each has a product, a name, a description, a quantity and a unit price (see "Lines" in `docs/specs/money.md`). |
| Note | Optional, up to 1,000 characters. Shown at the foot of the quote. |

- A quote is for the deal's organization and, when the deal has one, its main contact. It shows the organization's name, then the contact's name and email.
- A draft shows the tax from Settings, the company's details and who it is for as they are now.
- When a quote is sent, it keeps the tax label and rate, the company's name, address, email and phone, the organization's name, and the main contact's name and email, as they were at that moment. From then on its page and its PDF use those kept details, so later changes to Settings, the organization or the contact don't change it.
- Messages:
  - "Enter a date on or after the quote's created date, Dec 24, 2026."
  - "Enter a note of 1,000 characters or fewer."
  - "A quote can have up to 100 lines."
  - Lines use the messages in `docs/specs/money.md`.

## Statuses

| From | To | How | Rules |
|---|---|---|---|
| (new) | Draft | "New quote" on an open deal | The deal must be open: "Acme renewal is Won, so it can't have a new quote." |
| Draft | Draft | Save | Only a draft can be changed. Any other status is refused: "QT-0004 is Sent, so it can't be changed. Copy it to make a new quote." |
| Draft | Sent | "Mark sent" | It needs at least one line: "Add a line before you mark this quote sent." Its valid-until date must be today or later: "The valid-until date has passed. Change it before you mark this quote sent." |
| Sent | Accepted | "Mark accepted" | Not when expired: "QT-0004 expired on Jan 23, 2027, so it can't be accepted. Copy it to make a new quote." The deal must be open: "Acme renewal is Won, so this quote can't be accepted." |
| Draft, Sent or Expired | Declined | "Mark declined" | |
| Any | (new draft) | "Copy" | See "Copying". The original doesn't change. |

- Accepted and Declined are final. A quote is never deleted, so its number is never lost.
- Each status change asks for confirmation first:
  - Mark sent: "Mark QT-0004 sent? It can't be changed after this."
  - Mark accepted: "Accept QT-0004? Acme renewal moves to Won with a value of $12,400, and its other open quotes are declined."
  - Mark declined: "Mark QT-0004 declined?"
- If someone else changed the quote since it was opened, a save or a status change is refused with "This record has changed since you opened it.", and "Load the latest" shows the quote as it is now. So nobody sends or accepts a quote they haven't seen.
- Each quote shows when it was sent and decided, and who did it, such as "Sent by jane.doe@acme.com on Dec 24, 2026".

## Accepting a quote

- It moves the deal to Won by the same rules as dragging it on the board (see "Stage changes" in `docs/specs/deals.md`), with the "Moved from Negotiation to Won" entry and who moved it.
- It sets the deal's value to the quote's subtotal, before tax, rounded up to the next whole dollar. So $12,399.01 becomes $12,400.
- The deal's other draft and sent quotes are declined, as when the deal closes by any other route.
- A deal has only one accepted quote, even when two people accept at the same moment. The second is refused, because by then the deal is Won.

## When a deal closes

- When a deal moves to Won or Lost by any route, its draft and sent quotes are declined, expired ones included.
- Each one adds an entry to the deal's timeline, such as "QT-0003 declined because the deal was won", with who moved the deal.
- Marking a quote declined by hand adds an entry too: "QT-0003 declined".
- Sending or accepting a quote adds no entry of its own. Accepting it adds the deal's usual stage entry.
- When a closed deal is reopened, its quotes stay on it, accepted ones included. The new deal starts with none.

## Copying

- Any quote can be copied to a new draft with a new number.
- The copy goes on the same deal when that deal is open. Otherwise a dialog asks which open deal of the same organization it goes on. If the organization has no open deal, the copy is refused: "Acme Corp has no open deal to copy this quote to."
- The copy keeps the original's lines and note, and is valid for 30 days from the day it's made.
- Its lines keep their saved names, descriptions and prices, even when a product has since been archived or changed. They are the one exception to "only active products".
- Saving a draft checks only the lines added since it was last saved. A line already saved keeps its product, archived or not.

## Quotes section

- "Quotes" in the Money menu opens the list, at `/quotes`.
- **Totals strip:** above the table, the value of the quotes in each status, before tax, to match deal values: Draft, Sent, Expired, Accepted and Declined. Sent leaves out expired quotes. Each shows how many quotes it adds up, such as "4 quotes".
- **Table:** Number, Status, Deal, Organization, Valid until, Subtotal and Total. The newest quote is first. It follows "Tables" in `docs/specs/layout.md`, except that it has no Add button and no Edit or Delete buttons: a quote is created on its deal and opened from its number.
- **Empty state:** "No quotes yet. Open a deal to create one."
- A draft's total uses the tax in Settings now. Any other quote's total uses its kept tax.

## Quote page

- Each quote has its own page, at `/quotes/:id`. A new quote is made at `/deals/:id/quotes/new`, and gets its number and its own address when it is first saved.
- **Header:** the number, the status chip, the deal and its organization as links, and the buttons the status allows:
  - Draft: Save, Mark sent, Mark declined, Copy, Download PDF.
  - Sent: Mark accepted, Mark declined, Copy, Download PDF.
  - Expired: Mark declined, Copy, Download PDF.
  - Accepted or Declined: Copy, Download PDF.
- **A draft** shows its form on the left and a live preview on the right, from 1280 px wide. Below that, the preview is under the form.
  - The form has Valid until, the lines and the note. Each line has a product, quantity, name, description and unit price, and a Remove button. "Add line" adds a line, and picking its product fills in the name, description and price, which can then be changed. The product list shows active products only.
  - The preview asks the backend for the whole quote as the form changes, waiting 300 ms after the last change, so it shows the backend's totals.
  - Leaving the page with unsaved changes asks: "Leave without saving? Your changes to QT-0004 will be lost."
- **Any other quote** shows its preview, full width, and under it when it was sent and decided, and by whom.
- **PDF:** "Download PDF" makes the PDF when it's clicked and downloads it as `QT-0004.pdf`. It looks like the preview. A draft's PDF has a DRAFT stamp, and an expired quote's an EXPIRED stamp.
- Like record pages, it shows the refresh icon beside its title while its data is being fetched, and "Loading..." until the data first arrives.

## On the deal and organization pages

- **Deal:** a "Quotes" panel below the details lists the deal's quotes: Number, Status, Valid until and Total, newest first. An open deal has a "New quote" button. With no quotes: "No quotes yet."
- **Organization:** a "Quotes" panel after its deals lists the quotes on all its deals: Number, Deal, Status, Valid until and Total, newest first. With no quotes: "No quotes yet."
- Below 1280 px, each panel is a list, as tables are.

## Deleting

- A deal with quotes can't be deleted, and nor can an organization whose deals have quotes. The dialog says why, such as "Acme Corp can't be deleted, because it has 3 quotes." (see "Deletes" in `docs/specs/layout.md`).

## Search

- Search in the top bar finds a quote by part of its number, ignoring case. `12` and `qt-0012` both find QT-0012.
- Quotes come after Products. Each result shows the number, its status chip, and the deal and organization under it.

## Read-only

A read-only person (see `docs/specs/sign-in.md`) sees none of these: "New quote" on a deal, Edit, Copy, Send, Accept and Decline. A draft opens as its preview, not as the form. The preview and "Download PDF" still show. The address for a new quote shows "This account is read-only." instead of the form.
