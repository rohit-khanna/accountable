# Intent: navigation at the top

## Problem

The menu bar on the left looks odd, and the top bar has a lot of empty space on its right side. The menu also takes 90 px of width from every page.

## Proposed outcome

One bar across the top of every page, in place of the left menu bar and the current top bar.

- The logo and the "Accountable" name are on the left, followed by the five links: Dashboard, Organizations, Contacts, Deals and Pipeline. Each link shows its icon beside its label.
- The search box moves to the right, beside the initials button that opens the user menu.
- The bar stays in view while the page scrolls.
- The pages use the full width of the screen.

## Constraints

- The current page is still clearly highlighted.
- Search, the user menu and the links work as they do today, including with the keyboard and screen readers.
- Everything fits on one line at 1280 px wide, in light and dark mode.
- The brand rules still apply: no single line across the top of the page.

## Not in this change

- A layout for phones (see `docs/changes/mobile-view/intent.md`).
- Changes to what search finds or what the user menu holds.

## Success criteria

1. `npm run check` passes.
2. The left menu bar is gone, and every section can be reached from the top bar.
3. The search results panel stays fully on screen when it opens from the right.
4. `docs/specs/layout.md`, `docs/specs/look-and-feel.md` and `docs/specs/search.md` describe the new bar.
