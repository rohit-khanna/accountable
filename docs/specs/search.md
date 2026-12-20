# Spec: Search

Part of the spec: see `docs/spec.md` for the summary and the index. The top bar that holds the search box is in `docs/specs/layout.md`.

- A search box in the top bar, on every page, finds any organization, contact or deal by part of its name. Its hint text is "Search organizations, contacts and deals".
- It ignores case, including in accented letters, and spaces at either end. Every other character is matched as typed.
- Results show in a floating panel under the box as you type, lined up with the right edge of the box. They are grouped under Organizations, Contacts and Deals, and a group with no results is left out.
- Each result shows its name. A contact or a deal also shows its organization, if it has one, to tell apart records with the same name. A deal also shows its stage chip, such as Won or Proposal, with its organization under its name.
- Each group lists up to 5 results, in name order. If there are more, the group says so, for example "Showing 5 of 12. Type more to narrow it down."
- Choosing a result opens the record's page, closes the panel and clears the box.
- If nothing matches, the panel says so, for example: "Nothing matches "acme"."
- If the search fails, the panel says: "Could not search. Try again."
- **Keyboard:** the up and down arrows move through the results, Enter opens the highlighted one and Escape closes the panel.
- **On phones** the box is closed at first. The search button in the header opens it across the header, ready to type in. It closes after a choice, on Escape, with its "Close search" button, or when someone taps elsewhere.

The search box on each table is separate. It filters that table only (see `docs/specs/layout.md`).
