# Spec: Accountable

This spec describes Accountable as it stands today: what it does, its screens and its rules. It is the source of truth for the product. Each change updates it, so it always matches the code.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. It does the everyday CRM essentials well, and it is sharp, modern, professional and a pleasure to use.

**Users:** one salesperson, using it on their own computer every day. They are not technical. No other systems are involved.

**Five sections:** Dashboard (the landing page), Organizations, Contacts, Deals and Pipeline.

## 1. Records and rules

### Organization

| Field | Rules |
|---|---|
| Name | Required. Unique, ignoring case and spaces at either end. |
| Website | Optional. The format is not checked. |
| Industry | Optional free text. |
| Notes | Optional, multi-line. |
| Time zone | Required, from a list of 13 zones: US Eastern, Central, Mountain, Arizona, Pacific, Alaska and Hawaii, plus London, Berlin, Kolkata, Singapore, Tokyo and Sydney. US Eastern by default. |

### Contact

| Field | Rules |
|---|---|
| Name | Required. |
| Email | Optional. Must be a valid email address. Unique when given, ignoring case and spaces at either end. |
| Phone | Optional. |
| Job title | Optional. |
| Organization | Optional, at most one. |
| Status | Lead, Qualified or Customer. Lead by default. |

- Status only moves forward when editing. The edit form offers the current status and the later ones only.
- A new contact can start at any status.
- A lead is a contact with the Lead status. There is no separate list of leads.
- A contact's time zone is its organization's, or US Eastern if it has none.

### Deal

| Field | Rules |
|---|---|
| Name | Required. |
| Organization | Required. |
| Stage | Required: New, Qualified, Proposal, Negotiation, Won or Lost. |
| Value | Required. Whole US dollars, zero or more. |
| Main contact | Optional. A contact from another organization is allowed, with a warning in the form. |
| Probability | A whole number from 0 to 100%. Set from the stage, and can be changed by hand. |
| Planned close date | Optional date (no time). |
| Actual close date | Date only. Only for Won and Lost deals, and hidden for open ones. Set to today when the deal moves to Won or Lost, or is created at Won or Lost without one. Can be edited after. |
| Reopened from | Set by the app when a deal is reopened. Not editable. |

- The usual probability for each stage is: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%.
- When the stage changes, the probability is reset to the new stage's usual value. A probability set by hand is kept until then.
- Expected revenue is value times probability.
- A deal is **open** in New, Qualified, Proposal and Negotiation, and **closed** in Won and Lost.
- A deal is **late** when it is open and its planned close date is before today, in its organization's time zone. A deal with no planned close date is never late.
- A deal's time zone is its organization's.

### Activity

| Field | Rules |
|---|---|
| Type | Required: Note, Call or Email. |
| Relates to | Required: one contact or one deal. Set from the page it is logged on, and can't be changed after. |
| Description | Required. |
| When it happened | Required date and time. Now by default. |
| Follow-up date | Optional date (no time). |
| Done | Yes or no. Only shown when there is a follow-up date. |

- An activity's time zone is that of the contact or deal it relates to.

### Timeline entries the app adds itself

These are read-only and have no edit or delete controls:

| Event | Where it appears | Example |
|---|---|---|
| Stage change | The deal's timeline and the dashboard | "Moved from Proposal to Negotiation" |
| Contact becomes a customer because a deal was won | The contact's timeline | "Became a customer when Acme renewal was won" |
| Deal reopened | The new deal's timeline | "Reopened from Acme renewal" |
| Organization deleted | Each of its former contacts' timelines | "Organization Acme Corp was deleted" |
| Main contact deleted | Each deal where they were the main contact | "Main contact Jane Doe was deleted" |
| Original deal deleted | Each deal reopened from it | "Original deal Acme renewal was deleted" |

## 2. Stage changes

The same rules apply wherever a stage is changed: by dragging on the pipeline, from a card's menu, or in the deal's edit form.

**Open stage to any other stage:**

1. The stage changes and the probability is reset to the new stage's usual value.
2. A "Moved from X to Y" entry is added.
3. Moving to Won or Lost sets the actual close date to today.
4. Moving to Won makes the main contact a customer, if there is one and they aren't one already, and adds an entry to their timeline.

**Closed stage to an open stage (reopening):**

1. A dialog asks the user to confirm: "Acme renewal is Won. Reopening it creates a new deal at Proposal and leaves this one as it is."
2. If they confirm, a new deal is created at the chosen stage. It copies the name, organization, main contact and value, takes the stage's usual probability, has no close dates, and links to the old deal. It has a "Reopened from ..." entry. The old deal stays as it was. On the pipeline, the new deal goes to the top of the column, whether it was reopened by dragging or from the menu.
3. If they cancel, nothing changes. A dragged card goes back to where it was.
4. When this is done from the edit form, the new deal takes the form's values (name, organization, main contact, value) instead. The old deal stays unchanged.

**A new deal created at Won or Lost:** its actual close date is today unless one is given. Created at Won, it makes its main contact a customer, the same as moving to Won.

**Won to Lost, or Lost to Won:** not allowed. A closed deal can only move to an open stage, by reopening. The card menu and the edit form don't offer it. On the pipeline, dropping a card there is refused, the card goes back, and a short message explains why.

## 3. Deletes

Every delete asks for confirmation first. The dialog names the record and says what will happen to the records linked to it, with counts:

- **Organization:** "Delete Acme Corp? Its 3 contacts stay but lose their organization. Its 2 deals and their 9 activities are deleted." Each former contact gets an "Organization ... was deleted" entry. Any deal reopened from one of the deleted deals follows rule 4 below.
- **Contact:** "Delete Jane Doe? 2 deals stay, with no main contact. Her 5 activities are deleted." Each of those deals gets a "Main contact ... was deleted" entry. Activities logged on her deals are kept.
- **Deal:** "Delete Acme renewal? Its 4 activities are deleted." Any deal reopened from it stays, loses its link and gets an "Original deal ... was deleted" entry.
- **Activity:** "Delete this call from Dec 10, 2026 EST?"

Entries the app adds itself are deleted along with their record.

## 4. Dates and time zones

- Every date and time is worked out in the time zone of the record it belongs to (see each record above). US Eastern is America/New_York, which follows daylight saving.
- "Today", "overdue", "late" and the actual close date set on Won or Lost all use that time zone.
- Every date or time on screen shows its time zone, using the browser's short name for the zone. US zones and London show letters, for example "Dec 10, 2026 EST" or "Dec 10, 2026, 3:15 PM GMT". The others show an offset, for example "Dec 10, 2026 GMT+5:30".
- Changing an organization's time zone, or a contact's organization, changes how its records' dates are worked out from then on. Stored dates are not changed.

## 5. Layout and navigation

- A left sidebar with the Accountable name and five links: Dashboard, Organizations, Contacts, Deals, Pipeline. The current page is highlighted.
- The app opens on the Dashboard.
- Each record has its own page with its own address, so the browser's back button and refresh work as expected.
- Names of linked records are links to their pages, everywhere.
- Laptop and desktop screens only, from 1280 px wide.
- **Light and dark mode:** a toggle at the bottom of the menu bar switches between them, on every page. Its label says which mode it switches to, for example "Dark mode". Light mode is the default. The choice is saved in the browser, so it is kept after a refresh or a restart, and it is applied before the page draws, so a reload never shows the other mode first. The app does not follow the device's own dark mode setting.
- Every section, dialog, message and chart follows the chosen mode.

## 6. Tables (Organizations, Contacts, Deals)

Every table has:

- A search box that filters as you type, across the text columns, ignoring case.
- Column headings that sort when clicked: ascending, then descending. The current sort shows an arrow.
- An "Add" button that opens the form in a dialog.
- Edit and Delete buttons on each row.
- Clicking a row's name opens the record's page.
- A friendly empty state when nothing matches the search.

All rows load at once. Search and sort run in the browser, with up to about 5,000 records in total.

| Table | Columns |
|---|---|
| Organizations | Name, Industry, Website, Time zone, Contacts (count), Open deals (count) |
| Contacts | Name, Status, Organization, Job title, Email, Phone |
| Deals | Name, Organization, Stage, Value, Probability, Expected revenue, Planned close date, Main contact |

- **Contacts** also has a status filter: All, Lead, Qualified, Customer. It works together with the search.
- **Deals:** a late deal shows a Raspberry "Late" tag beside its planned close date.

## 7. Record pages

Each page has a header with the record's name, its key details and Edit and Delete buttons.

- **Organization:** details (website, industry, time zone, notes), its contacts, its deals, and a combined read-only timeline of all activity on its contacts and its deals.
- **Contact:** details, status, organization link, the deals where they are the main contact, and their timeline: their own activities, activities on deals where they are the main contact, and entries the app adds. A "Log activity" button. Which deal activities show is worked out each time the timeline is shown, so if a deal's main contact changes, its activities move to the new main contact's timeline.
- **Deal:** details (stage, value, probability, expected revenue, dates, organization, main contact, "Reopened from" link if any), a "Late" tag when late, and its timeline. A "Log activity" button.

### Timelines

- Newest first, by "when it happened" (not by follow-up date).
- Each entry shows an icon for its type (note, call, email or app entry), the description, the date and time with time zone, and the record it came from when shown on another record's timeline.
- A follow-up shows its date, a "Done" checkbox, and an "Overdue" tag if it is overdue and not done.
- Activities the user logged have Edit and Delete. Entries the app adds have neither.

## 8. Forms

- Forms open in a dialog. Required fields are marked. Errors show beside the field, in plain words.
- Duplicates are refused with a clear message, for example: "An organization called Acme Corp already exists."
- **Deal form:**
  - Picking a stage fills in the usual probability. The user can change it.
  - The main contact list shows the deal's organization's contacts first. Picking a contact from another organization shows a warning: "Jane Doe works at Globex, not Acme Corp."
  - For a closed deal, the stage list offers its own stage and the open stages. Picking an open stage follows the reopening rules.
- **Contact form:** the status list offers the current status and the later ones only.
- **Activity form:** type, description, when it happened (a date and time, now by default), follow-up date, and Done.

## 9. Pipeline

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
- **Dragging:** a card can be dropped anywhere in any column, including higher or lower in its own column, and stays where it was dropped, after a refresh too. Dropping in another column changes the stage (section 2). The totals change as soon as the card is dropped.
- **Card menu:** a "Move to" menu lists the stages the deal can move to. A deal moved this way goes to the top of the new column.
- **Add in a column:** each column has an "Add deal" button that opens the deal form with that stage set. The new deal goes to the top of the column.
- **Keyboard:** cards are reachable with Tab. The menu gives a way to change stage without a mouse. If the drag library supports it, moving cards with the keyboard is a bonus.

## 10. Dashboard

Figures are worked out from the current data each time the dashboard loads.

The layout follows mockup option G (`docs/mockups/option-g.html`): a wide left column and a 380 px right column.

- **Left column, top to bottom:**
  - **Key figures** (one strip of four): open pipeline value, expected revenue of open deals, revenue won this month, and deals won this month. Each of the last two also shows last month's figure.
  - **Revenue won by month:** a column chart over the last 12 months, including this one, across the full width. The current month is hatched and labeled "so far" with its amount, so it doesn't read as a drop. The best month has one label with its amount. The 12-month total is in the panel header. Hovering a column shows its exact amount.
  - **Deals won and lost** and the **Sales funnel**, side by side:
    - **Deals won and lost:** won deals as columns above a center line and lost deals below it in grey, per month, with the count on each column and the totals ("21 won", "7 lost") at the end of the line.
    - **Sales funnel:** deals created in the last 12 months, by the furthest stage each one reached: New, Qualified, Proposal, Negotiation, Won. One centered bar per stage in its stage color, with the stage name, number of deals and total value. Between bars, the share of value that moved on, for example "83% of value moved on".
- **Right column, top to bottom:**
  - **Follow-ups:** two lists, Overdue (follow-up date before today) and Next 10 days (today or in the next 10 days), each with a count, in the record's time zone and only for follow-ups not yet done. Each item shows the description, the related record as a link, and the date with time zone, with a checkbox to mark it done. Overdue items also have an "Overdue" chip.
  - **Recent activity:** the 10 newest timeline entries across all records, both logged activities and entries the app adds itself, each with its type icon in a colored circle (section 11) and a link to its record.
- Each won or lost deal falls in a month by its actual close date, in its organization's time zone.

## 11. Look and feel

From the brand skill:

- **Fonts:** Instrument Sans for headings and body. Instrument Serif for accents only. JetBrains Mono for numbers, money and identifiers.
- **Surfaces:** panels and cards have rounded corners and no outline. No borders on one edge of a panel and no single line across the top of the page. Gradients used sparingly, if at all.
  - Light mode: page background `#F0F4F5`, white panels and cards.
  - Dark mode: page background `#04232E` (a deep Midnight), black panels and cards.
  - Floating panels (the card details panel and menus) sit above the cards. In dark mode they use a lighter Midnight `#0F2A33` with a thin edge `#4D6B74`, so they stand out from the black cards and the column tints.
- **Ink:** Midnight `#073B4C` for text in light mode. Sea Mist `#CDD8DB` in dark mode (14.4:1 on black, 11.2:1 on `#04232E`).
- **Color tokens:** every color is defined once, as a named token with a light and a dark value. Screens, charts, dialogs and messages use the tokens, never their own colors. The tables below list both values.
- **Colors:** Sea Green `#06D6A0` for primary actions and positive figures, Marigold `#FFC145` second, Coral `#F78C6B` third, Cerulean `#118AB2` for information, Raspberry `#EF476F` for alerts (late, overdue, delete). Sea Green, Marigold and Coral take Midnight text; Cerulean and Raspberry take white text.
- **Stage colors:** the four open stages use Sea Green, Marigold, Coral and Cerulean in order. Won and Lost are outcomes, not a fifth and sixth color: Won uses Midnight (Sea Mist in dark mode) with a check icon and Lost uses grey with a cross icon. Lost cards are slightly muted.
- **Menu bar:** a narrow bar on the left, with the logo and the "Accountable" name at the top, then an icon above a label for each link. The current page has a Midnight background, a white label and a Sea Green icon, in both modes. The mode toggle sits at the bottom of the bar, as an icon above a label.
- **Pipeline columns:** each column is tinted with its stage tint, and its header is filled with the full stage color (see "Pipeline headers" below).
- Sea Green and Marigold are darkened for any small text on light backgrounds. In dark mode, colored text uses the lighter text colors in the table below.
- **Charts** use the same tokens: stage and series colors, and Sea Mist labels and axes in dark mode.
- **Money:** always shown with its currency, in full, for example "$12,500" or "$1,144,350", in JetBrains Mono. Chart axes may shorten amounts, for example "$50K".
- **Tone:** plain business English, short labels, no jargon, no exclamation marks.

### Chips and colors

The brand pairs white text with Cerulean (about 4.0:1) and Raspberry (about 3.6:1). Both fail WCAG AA for small text, which needs 4.5:1. Chips have small text, so they use the colors below instead. Every pair was checked in both modes, and the contrast ratio is shown.

**Tints with ink text** (for chips that show a category). Midnight text in light mode, Sea Mist text in dark mode:

| Use | Light background | Contrast | Dark background | Contrast |
|---|---|---|---|---|
| New | Sea Green tint `#CDF7EC` | 10.4:1 | `#023628` | 9.3:1 |
| Qualified (stage) | Marigold tint `#FFF3DA` | 11.0:1 | `#403011` | 8.8:1 |
| Proposal | Coral tint `#FDE8E1` | 10.2:1 | `#3E231B` | 9.9:1 |
| Negotiation | Cerulean tint `#CFE8F0` | 9.5:1 | `#06303E` | 9.6:1 |
| Won, Lost, contact status | Neutral `#E3EAEC` | 9.9:1 | `#173A45` | 8.4:1 |

**Solid fills with white text** (for alerts and information). The same in both modes:

| Use | Background | Text | Contrast |
|---|---|---|---|
| Late, Overdue, Delete button | Dark Raspberry `#BF3959` | White | 5.3:1 |
| Information | Dark Cerulean `#0E7597` | White | 5.2:1 |

**Colored text** (for small text, figures and links):

| Color | Light mode text | On white | On `#F0F4F5` | Dark mode text | On black | On `#04232E` |
|---|---|---|---|---|---|---|
| Sea Green | `#036B50` | 6.5:1 | 5.9:1 | `#06D6A0` | 11.1:1 | 8.7:1 |
| Marigold | `#806123` | 5.8:1 | 5.2:1 | `#FFC145` | 13.0:1 | 10.1:1 |
| Coral | `#945440` | 5.8:1 | 5.3:1 | `#F78C6B` | 8.9:1 | 6.9:1 |
| Cerulean | `#0C617D` | 7.0:1 | 6.3:1 | `#5CC3E6` | 10.4:1 | 8.1:1 |
| Raspberry | `#A7324E` | 6.5:1 | 5.9:1 | `#F7849F` | 8.8:1 | 6.8:1 |

**Pipeline headers** (full stage color, large text; the stage name is always written, so the color is extra help). The four open stages use the same header in both modes. In dark mode, Won and Lost change so they still stand out from the dark page:

| Column | Header | Text | Contrast | Light column tint | Dark column tint |
|---|---|---|---|---|---|
| New | Sea Green `#06D6A0` | Midnight | 6.4:1 | `#CDF7EC` | `#044745` |
| Qualified | Marigold `#FFC145` | Midnight | 7.5:1 | `#FFF3DA` | `#3D3417` |
| Proposal | Coral `#F78C6B` | Midnight | 5.1:1 | `#FDE8E1` | `#3F2A23` |
| Negotiation | Dark Cerulean `#0E7597` | White | 5.2:1 | `#CFE8F0` | `#073848` |
| Won, light mode | Midnight `#073B4C` | White | 12.1:1 | `#D5E0E3` | |
| Won, dark mode | Sea Mist `#CDD8DB` | Midnight | 8.3:1 | | `#2C4751` |
| Lost, light mode | Grey `#9DB0B6` | Midnight | 5.4:1 | `#E9EEEF` | |
| Lost, dark mode | Dark grey `#3E555C` | Sea Mist | 5.4:1 | | `#102D37` |

**Activity icons** (recent activity on the dashboard): a filled circle per type, so the type is easy to spot. The text beside it still says what happened. The same in both modes, except for app entries:

| Type | Circle | Icon | Contrast |
|---|---|---|---|
| Call | Sea Green `#06D6A0` | Midnight | 6.4:1 |
| Email | Dark Cerulean `#0E7597` | White | 5.2:1 |
| Note | Marigold `#FFC145` | Midnight | 7.5:1 |
| App entry, light mode | Midnight `#073B4C` | White | 12.1:1 |
| App entry, dark mode | Sea Mist `#CDD8DB` | Midnight | 8.3:1 |

App entries are stage changes, reopened deals and contacts that became customers.

**Which chip goes where:**

- **Deal stage** (Deals table, deal page, timelines): the stage tint with a small dot in the full stage color. Won and Lost use the neutral chip with a check or cross icon.
- **Days in stage** (pipeline cards): the neutral chip with ink text.
- **Contact status** (Contacts table, contact page): the neutral chip, with one, two or three filled dots for Lead, Qualified and Customer. This stops the status colors clashing with the stage colors.
- **Late and Overdue:** the dark Raspberry chip with white text. Raspberry is used only for alerts and delete actions.
- **Activity type** (timelines on record pages): an icon and a label, with no chip color. The dashboard's recent activity uses the colored circles above.

Text always says what a chip means. Color and dots are extra help and never the only signal.

## 12. Accessibility and browsers

- Everything can be done with the keyboard alone, with a visible focus outline.
- Every control has a label that screen readers can read. Icons have text alternatives.
- Dialogs trap focus, close on Escape, and return focus to where it was.
- Text and controls meet WCAG AA color contrast, in light and dark mode.
- The mode toggle is a button whose label says which mode it switches to.
- Works in the latest Chrome, Edge, Firefox and Safari, with no errors in the browser console.

## 13. Data, commands and sample data

- Data is kept in a local SQLite file. Every change is saved at once and is still there after a refresh and a restart.
- The light or dark mode choice is the one setting kept in the browser instead of the database. Clearing the browser's data resets it to light mode.
- `npm run dev` starts the app. `npm run seed` resets the data to the sample data. `npm test` runs every test using its own database.
- When the database is new, it is filled with sample data:
  - About 15 organizations across several industries, a few outside US Eastern time.
  - About 40 contacts at every status, a few with no organization.
  - About 30 deals at every stage: won and lost over the past 12 months, open ones expected to close in the coming months, a few late, and at least one reopened deal.
  - About 80 activities of every type, with some follow-ups overdue, some upcoming and some done.
  - Dates are set relative to the day the data is loaded, so the dashboard always looks current.
- The app works with no internet connection, so fonts are bundled with the app rather than loaded from Google.

## 14. Not built yet

Sign-in, accounts or several users; making it available beyond the computer it runs on; following the device's own dark mode setting; phone layouts; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; a contact in more than one organization, or a history of the organizations a contact has belonged to; changing the pipeline stages; importing or exporting data.

## 15. Quality bar

- It stays fast with up to about 5,000 records in total.
- It starts with one documented command on Mac, Linux and Windows, opens on the dashboard, and needs no internet connection.
- Every change works as this spec says, the tests pass, and someone has used the affected screens in a real browser, in light and dark mode, checked them by eye and seen no console errors.
