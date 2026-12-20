# Intent: dark mode

Status: Agreed by Rohit Khanna, 2026-12-20 (added later)

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- The toggle is an icon button with a label at the bottom of the left menu bar.
- The choice is saved in the browser's local storage, not in the database. It is applied before the page draws, so a reload never flashes light mode first.
- Dark mode is built on deep shades of Midnight blue, so it still feels on brand. Brand colors stay as accents, adjusted where needed to meet contrast.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
