# Intent: A keyboard shortcut for search

Status: Agreed by Rohit Khanna, 2026-12-20

Issue: #8

## Problem

To search, people have to click the search box in the top bar. There is no keyboard shortcut that takes them there from any page, so they have to stop and reach for the mouse.

## Outcome

Pressing `Command + K` on a Mac or iPad, or `Ctrl + K` on other devices, puts the cursor in the search box in the top bar, ready to type.

The search box shows the shortcut as a small hint at its right end, `⌘K` or `Ctrl K`, so people can find it without being told. It is separate from the placeholder text, which says what the box is for and is easy to miss a shortcut in.

To make room for the hint, the placeholder changes from "Search organizations, contacts and deals" to "Search all records". Screen readers still hear the full text.

The issue first asked for `Command + F`. We chose `K` because many apps use it for search, and because it leaves the browser's "Find in page" alone.

This changes the spec: `docs/specs/search.md` gets the shortcut, the hint and the new placeholder.

## Success criteria

The shortcut:

- It works on every page once signed in, including when the cursor is in another field.
- If the search box already has text, that text is selected, so typing replaces it.
- At phone width, where the search box is closed at first, it opens the box and puts the cursor in it.
- If the user menu is open, the menu closes and the cursor moves to the search box.
- While a form or a delete confirmation is open in a dialog, the cursor stays where it is.
- Once signed in, the browser's own action for the same keys never happens, also while a dialog is open. Firefox, for example, uses `Ctrl + K` for its own search.
- On the sign-in screen, the keys do what the browser normally does.
- Only the exact keys count. With Shift or Alt added, or with `Ctrl + K` on a Mac, nothing changes.
- `Command + F` and `Ctrl + F` still open the browser's "Find in page".

The hint:

- It shows `⌘K` on a Mac or iPad, and `Ctrl K` on other devices.
- It is hidden while the search box has text in it, at phone width, and on devices that only have a touch screen.
- The placeholder and the hint both show in full at every width from 768 px.
- It meets WCAG AA color contrast in light and dark mode.
- Screen readers are told the shortcut once, as the search box's shortcut, and do not read the hint as well.

## Not in this change

- The search boxes on the tables. They get no shortcut and no hint.
- Shortcuts for anything else, or a list of shortcuts.
- A command menu. The shortcut only opens the search we have today.
- What search finds, and how its results look.
