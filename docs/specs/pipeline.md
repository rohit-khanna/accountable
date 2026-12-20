# Spec: Pipeline

Part of the spec: see `docs/spec.md` for the summary and the index.

- One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost. The board fits the screen width and each column scrolls on its own.
- A bar above the board shows the total value and expected revenue of all open deals. Won and Lost deals don't count toward it.
- Each column header shows the stage name, the number of deals, their total value and their expected revenue. Won and Lost show their own totals, which don't count toward the board's totals.
- Each card shows the deal name, organization, value, probability, planned close date with time zone, and main contact. An open card also shows how long the deal has been in its stage, as a chip such as "30 days in stage". A late card has a "Late" chip, on the same line. It has no outline, since brand panels have none. Clicking the name opens the deal.
- "Days in stage" counts from the deal's last stage change on its timeline, or from when it was created if it never changed stage.
- **Card details:** hovering a card, or moving keyboard focus into it, puts a Midnight ring (Sea Mist in dark mode) around the card and opens a details panel beside it. The panel opens to the right, or to the left in the Won and Lost columns so it stays on screen. It shows:
  - Expected revenue, with the value and probability it comes from.
  - The main contact, with their job title.
  - The last activity: its type and date.
  - For an open deal, the next follow-up not yet done, with its date and an "Overdue" chip if it is overdue. For a closed deal, how many days it took to close.
- **Dragging:** a card can be dropped anywhere in any column, including higher or lower in its own column, and stays where it was dropped, after a refresh too. Dropping in another column changes the stage (see "Stage changes" in `docs/specs/deals.md`). The totals change as soon as the card is dropped.
- **Card menu:** a "Move to" menu lists the stages the deal can move to. A deal moved this way goes to the top of the new column.
- **Add in a column:** each column has an "Add deal" button that opens the deal form with that stage set. The new deal goes to the top of the column.
- **Keyboard:** cards are reachable with Tab. The menu gives a way to change stage without a mouse. If the drag library supports it, moving cards with the keyboard is a bonus.
