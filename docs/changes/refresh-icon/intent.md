# Intent: A refresh icon while data is being fetched

Status: Agreed by Rohit Khanna, 2026-12-20

Issue: #9

## Problem

When someone goes back to a page they have already opened, the app first shows the data it already has and loads the latest data in the background. Nothing on the page shows this, so people cannot tell whether the figures are up to date or about to change.

## Outcome

A small refresh icon shows beside the page title while that page's data is being fetched. It turns, and it goes away when the fetch ends.

It is on the Dashboard, Organizations, Contacts, Deals and Pipeline pages, and on the page of each organization, contact and deal.

The icon only shows what is happening. It is not a button, so it takes no focus and has no tap size.

This changes the spec: `docs/specs/layout.md` describes the icon, and what screen readers are told, under "Accessibility and browsers".

## Success criteria

When it shows:

- It shows while the page's own data is being fetched, including when older data is already on the page, and after a change is saved.
- It shows only once a fetch has been running for 300 ms, so a quick fetch does not make it flicker.
- It goes away when the fetch ends, whether it worked or failed. If the app tries a failed fetch again by itself, the icon stays until the last try ends.
- Fetches of anything else do not make it show, such as typing in the search box in the top bar. If a form loads the same list that the page shows, the icon does show, because the page's data is being updated.
- The Organizations, Contacts and Deals pages show their title at once, so the icon can also show the first time they load.
- The Dashboard, the Pipeline and the record pages show only a "Loading..." message, without a title, until their data first arrives. They keep that message, without the icon.
- On the Pipeline, it shows in both the desktop and the small-screen layout.

How it looks:

- The title and the rest of the page do not move when it appears or goes away.
- It uses a color the brand already has, with a contrast of at least 3:1 in light and dark mode.
- It works from 375 px wide. A long record name wraps, and the icon stays in view without covering anything.
- For people who have asked their device for reduced motion, it shows without turning.

Screen readers:

- They are told that the data is being updated, at the same moment the icon shows, without being interrupted.
- The page title they read does not change.

## Not in this change

- A button that loads the latest data.
- Showing other people's changes without loading the data again.
- A message when a background fetch fails.
- Changes to when the app fetches data.
