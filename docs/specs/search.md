# Spec: Search

Part of the spec: see `docs/spec.md` for the summary and the index. The top bar that holds the search box is in `docs/specs/layout.md`.

- A search box in the top bar, on every page, finds any organization, contact, deal or product by part of its name, and any quote or invoice by part of its number. Its placeholder is "Search all records", and screen readers hear "Search organizations, contacts, deals, products, quotes and invoices".
- It ignores case, including in accented letters, and spaces at either end. Every other character is matched as typed.
- Results show in a floating panel under the box as you type, lined up with the right edge of the box. They are grouped under Organizations, Contacts, Deals, Products, Quotes and Invoices, in that order, and a group with no results is left out.
- Each result shows its name. A contact or a deal also shows its organization, if it has one, to tell apart records with the same name. A deal also shows its stage chip, such as Won or Proposal, with its organization under its name. A product also shows its unit price, and an "Archived" chip if it is archived. Archived products are found too. A quote shows its number and status chip, with its deal and organization under it. An invoice shows its number, its organization and its status chip.
- Each group lists up to 5 results, in name order, or number order for quotes and invoices. If there are more, the group says so, for example "Showing 5 of 12. Type more to narrow it down."
- Choosing a result opens the record's page, closes the panel and clears the box.
- If nothing matches, the panel says so, for example: "Nothing matches "acme"."
- If the search fails, the panel says: "Could not search. Try again."
- **Keyboard:** the up and down arrows move through the results, Enter opens the highlighted one and Escape closes the panel.
- **Shortcut:** `Command + K` on a Mac or iPad, or `Ctrl + K` on other devices, puts the cursor in the box from any page, and selects any text already in it. On phones it opens the box first. If the user menu is open, it closes.
  - While a dialog or a deal card's menu is open, the cursor stays where it is.
  - Once signed in, the browser's own action for these keys never happens. With Shift or Alt added, the keys are not ours.
  - The box shows the shortcut at its right end, as `⌘K` or `Ctrl K`. This is hidden while the box has text in it, on phones, and on devices that only have a touch screen. Screen readers are told the shortcut as a property of the box instead.
- **On phones** the box is closed at first. The search button in the header opens it across the header, ready to type in. It closes after a choice, on Escape, with its "Close search" button, or when someone taps elsewhere.

A group can find its records by a number instead of a name, such as a quote by QT-0042 or an invoice by INV-0042. It matches part of the number the same way, ignoring case.

The search box on each table is separate. It filters that table only (see `docs/specs/layout.md`).
