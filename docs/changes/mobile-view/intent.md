# Intent: a layout for phones and tablets

Status: Agreed by Rohit Khanna, 2026-12-20 (added later)

## Problem

The app is built for screens from 1280 px wide. On a phone or a tablet, the page does not fit the screen, so people have to zoom and scroll sideways.

## Proposed outcome

People can do everything in Accountable on a phone or a tablet, at any width from 375 px up, with nothing cut off and no sideways scrolling of the page.

- The navigation, search and user menu fit a small screen. The links move to a second row of the header. On a phone they are icons, and the current one shows its name.
- Tables, record pages, forms, the dashboard and the sign-in screen fit the width.
- Under 1280 px, the pipeline shows one stage at a time. A grid of buttons at the top shows all six stages with their number of deals, and the chosen stage's cards are below. Deals change stage with the "Move to" menu.
- What the card details panel shows on hover can also be reached by touch.

## Constraints

- The laptop and desktop layout looks and works as it does today.
- It is the same web app at the same addresses, not a separate app.
- Accessibility rules stay the same, in light and dark mode, and controls are large enough to tap.
- It builds on the top navigation (see `docs/changes/top-nav/intent.md`), so that change comes first.

## Not in this change

- Dragging cards by touch.
- An app for the App Store or Google Play.
- Working offline, or notifications.

## Success criteria

1. `npm run check` passes, with end-to-end tests at a phone size and a tablet size.
2. From 375 px wide up, no page scrolls sideways.
3. `docs/spec.md` and `docs/specs/layout.md` no longer say that the app is for laptops and desktops only.
