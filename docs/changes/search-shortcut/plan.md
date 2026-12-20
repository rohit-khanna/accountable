# Plan: A keyboard shortcut for search

Builds `intent.md` in this folder. The product detail is in `docs/specs/search.md`.

## Approach

`SearchBox` listens for the keys on the document. It is only on the page once someone is signed in, so the sign-in screen needs no special case. No new packages are needed.

## Files

1. `frontend/src/lib/shortcut.ts` (new)
   - Works out if the device is a Mac or iPad from `navigator.platform`. An iPad reports itself as a Mac.
   - Gives the hint (`⌘K` or `Ctrl K`), the value for `aria-keyshortcuts` (`Meta+K` or `Control+K`), and a function that says if a key press is the shortcut. It accepts only the exact keys, and works with Caps Lock on.
2. `frontend/src/components/SearchBox.tsx`
   - On the shortcut, always stop the browser's own action.
   - If a dialog or a deal card's menu is open, do nothing more. Radix marks the rest of the page `aria-hidden` while one is open, so one check on the search box covers both.
   - Otherwise open the box if it is closed, put the cursor in it and select its text. The user menu closes by itself when the focus leaves it.
   - Split the one `HINT` text in two: the label for screen readers, which does not change, and the placeholder "Search all records".
   - Show the hint in a `<span>` with `aria-hidden`, when the box is empty and the screen is not phone width. Put `aria-keyshortcuts` on the input.
3. `frontend/src/styles/search.css`
   - Style the hint in `--muted` on `--panel`. That pair is already in `TEXT_PAIRS`.
   - Hide it when the device has no fine pointer (`any-pointer: fine`).

## Tests

- `frontend/src/lib/shortcut.test.ts`: the hint and the keys on a Mac and on other devices, Caps Lock, and Shift, Alt or the other device's key, which must not count. `Command + F` and `Ctrl + F` must not count either.
- `frontend/src/components/SearchBox.test.tsx`: the hint hides when there is text and at phone width, the input has `aria-keyshortcuts`, and the browser's own action is stopped.
- `e2e/search.spec.ts`:
  - from another field, the shortcut moves the cursor to the box and selects its text;
  - at phone width, it opens the box;
  - with the user menu open, the menu closes and the box keeps the cursor;
  - with a form, a delete confirmation or a deal card's menu open, the cursor stays;
  - on the sign-in screen, the browser's own action is not stopped;
  - at 768 px and 1280 px, the placeholder and the hint both fit;
  - on a device that only has a touch screen, the hint is hidden.
- By eye, in a real browser, in light and dark mode, with no console errors.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`.

## Corrections

- Intent: the first draft kept the long placeholder, which the reviewer estimated would not fit beside the hint. It is now shorter.
- Intent: the first draft did not say which exact keys count, what happens while a dialog or the user menu is open, or which spec file changes. The reviewer caught this.
- Design: the intent does not mention the menu on a deal card, which holds the focus as a dialog does. The spec now says that the cursor stays there too.
- Design: the first plan had no test for the hint on touch-only devices, or for leaving "Find in page" alone. Both were added when the person asked about tests.
- Build: the plan used a `<kbd>` for the hint. Biome treats it as focusable and refuses `aria-hidden` on it, so the hint is a `<span>`.
