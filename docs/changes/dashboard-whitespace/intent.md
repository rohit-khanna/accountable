# Intent: A dashboard without blank space in its panels

Status: Agreed by Rohit Khanna, 2026-12-25

## Problem

The last change put the dashboard in rows, and gave the two panels in a row the same height. That removed the gap beside the charts, but it left blank space inside some panels. At 1440 px wide, in dark mode, with the sample data from `npm run dev:test`:

- The Revenue panel spans the full width, but its content takes up only the left part, with a long bar across the rest. The key figures sit in a second, thin row below it.
- Recent activity always shows 10 entries, so the Follow-ups and Recent activity row is tall. Follow-ups is stretched to match it, with blank space at its bottom.
- "What customers owe" is about 140 px shorter than "Payments received" beside it, so it has blank space at its bottom.
- "Bills to pay" is about 200 px shorter than "Due in the next 30 days" beside it, so it is mostly blank.
- The Money section starts below the first screen. Nothing on the first screen shows that it is there, so people can miss it.

## Outcome

On screens 1280 px wide and wider:

1. **One hero row:** the Revenue panel and the key figures sit side by side in one row, as tall as each other. The Revenue panel is on the left, with the amount, then the bar and its text under it. The three key figures are on the right, side by side. Each label is 15 px semi-bold, like the Revenue panel's title. Each figure is 34 px in JetBrains Mono, smaller than the 56 px Revenue amount. Each note is 13 px, like the text under the bar. The content of both panels is centered from top to bottom.
2. **Follow-ups and Recent activity** are each 500 px tall. Their titles stay in place, and their lists scroll inside them. The scroll bar is always shown, so people can see there is more to read: the list area always scrolls (`overflow-y: scroll`), and in Chrome and Safari it has an 8 px track and thumb in the brand's line and muted colors, even where the system hides scroll bars. Firefox shows its own thin scroll bar.
3. **What customers owe** shows its five age groups (not yet due, 1 to 30, 31 to 60, 61 to 90 and over 90 days, as in `docs/specs/invoices.md`) as a list, one row each, with the dot and the label on the left and the amount on the right. The bar above the list stays.
4. **Bills to pay** shows the list of overdue bills, which moves from "Due in the next 30 days". "Due in the next 30 days" then shows its timeline and, under it, the same bills as a list, soonest first, one row each: the supplier as a link to the bill, the due date in the supplier's time zone, and the amount. The timeline gets wider, but its text keeps its size on screen: supplier names 12 px, amounts and day labels 11 px.
5. **A cue to scroll down:** while the Money heading is below the screen, the bottom 96 px of the screen fades into the page background, and a chip in the middle says "Money below" with a down arrow. The chip is Sea Mist with Midnight text in dark mode, and Midnight with white text in light mode. It is a button, so it can be reached with the Tab key. Clicking it scrolls to the Money section and moves the focus to the Money heading. The scroll is smooth, but instant when the person has asked for reduced motion. The fade and the chip hide as soon as any part of the Money heading is on screen, and come back when it leaves the screen again. They are not shown when there is no Money section. While shown, the fade and the chip cover the bottom of the screen, such as the month names of a chart: this is how they show that the page goes on. The fade does not catch clicks; only the chip does.

Below 1280 px, the order of the panels stays the same:
- The Revenue panel and the key figures are one to a row. On phones each key figure stays on its own row, and the Revenue amount stays 42 px, as today.
- The 500 px height, the always-shown scroll bar and the cue to scroll down apply at every width.
- The overdue bills list and the list of age groups apply at every width.

What each panel shows does not change, apart from the overdue bills moving to Bills to pay and the list of bills under the timeline.

This changes the spec: `docs/specs/dashboard.md`, `docs/specs/invoices.md` and `docs/specs/bills.md` describe the new panels. The cue to scroll down is used only on the dashboard, so it is described in `docs/specs/dashboard.md`, not in `docs/specs/look-and-feel.md`.

The design is in `mockups/`: `dashboard-1440-dark-top.png` (the first screen) and `dashboard-1440-dark-full.png` (the whole page). Light mode follows the same layout with the colors above; it has no mockup yet, and one is added in the Design phase.

## Success criteria

- At 1440 px wide, with the sample data, the Revenue panel and the key figures are in one row, and their bottoms are within 1 px of each other. In each, the space above the content and the space below it are within 1 px of each other.
- Follow-ups and Recent activity are each 500 px tall at every width. Their lists scroll inside them, and their titles stay where they are when the list scrolls. The list areas have `overflow-y: scroll`.
- At 1440 px wide, with the sample data, each of the four Money panels in a row of two (What customers owe, Payments received, Bills to pay and Due in the next 30 days) has no more than 40 px of blank space under its content, in light and dark mode.
- The cue to scroll down shows on the first screen. Clicking it, or pressing Enter on it, scrolls to the Money section and moves the focus to the Money heading. It hides once the Money heading is on screen.
- The chip's text and its surface, in both modes, are added to `TEXT_PAIRS` and pass the contrast check.
- Marking a follow-up done, the links to records and the empty messages work as before.
- `npm run check` passes.

## Not in this change

- New figures or panels.
- Fewer entries in Recent activity, or a "Show more" button.
- Changes to the charts.
- The order of the rows, apart from the hero row.
