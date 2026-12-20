# Intent: the Accountable MVP

Status: Agreed by Rohit Khanna, 2026-12-20 (added later)

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, its deals and a combined, read-only timeline of the activity on them.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves. Each card also has a menu to change its stage without dragging, for keyboard users. A deal added in a column, or moved there from the menu, goes to the top of that column.

A Won or Lost deal is final. Moving it back to an open stage first asks the user to confirm. If they confirm, a new deal is created at that stage, linked to the old one ("Reopened from ..."), and the old deal stays as it was. The new deal copies the old one's name, organization, main contact and value; it takes the new stage's usual probability and has no close dates. If they cancel, nothing changes.

A stage change follows the same rules wherever it is made: on the pipeline, from a card's menu or in the deal's edit form.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted:

- **Organization**: its contacts stay but lose their organization; its deals and their activities are deleted. Each contact's timeline gets an entry such as "Organization Acme Corp was deleted".
- **Contact**: deals where they are the main contact stay, with no main contact; the contact's own activities are deleted. Each such deal's timeline gets an entry such as "Main contact Jane Doe was deleted".
- **Deal**: its activities are deleted.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. An activity logged on a deal also shows on the timeline of the deal's main contact. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. When a deal is won, its main contact becomes a customer, with a timeline entry saying so.

Timeline entries the app adds by itself (stage changes, "became a customer", deletion notes) are read-only. Only activities the user logged can be edited or deleted. A follow-up can be marked done from the dashboard as well as from the activity.

### Four kinds of record

- **Organization**: a company we do business with. Name (required, and unique), website, industry, notes and a time zone (US Eastern by default, chosen from a list). An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name (required), email (unique when given), phone, job title, the organization they belong to (optional, at most one), and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads. Status only moves forward: lead, then qualified, then customer. It can't be set back by hand.
- **Deal**: a potential sale. Name, the organization it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost) and its value in US dollars are required. Value is a whole number of dollars, zero or more. It also has a main contact (optional), a probability of close, a planned close date, an actual close date, and optionally the deal it was reopened from. The actual close date is set to today when the deal moves to Won or Lost, and can be edited after.
  - Probability drives expected revenue (value times probability). Each stage has a usual probability: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes.
  - A deal is late when it is still open after its planned close date.
  - The main contact should belong to the deal's organization. Picking a contact from another organization is allowed, but the form shows a warning.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Duplicates

Two organizations can't have the same name, and two contacts can't have the same email. The check ignores upper and lower case and spaces at either end. Saving a duplicate is refused with a clear message.

### Dates and time zones

- All dates and times are worked out in the time zone of the organization the record belongs to: a deal uses its organization's; a contact uses its organization's; an activity uses that of the contact or deal it relates to. A record with no organization uses US Eastern time (America/New_York, which follows daylight saving).
- "Today", "overdue", "late" and the actual close date all use that time zone.
- Every date or time shown on screen shows its time zone too, such as "Dec 10, 2026 EST".

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: about 15 organizations, 40 contacts, 30 deals and 80 activities, with organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue. Sample dates are set relative to the day the data is loaded, so the dashboard, late deals and overdue follow-ups always look current. A few organizations use time zones other than US Eastern.

### Dashboard details

- Month-by-month charts cover the last 12 months, including the current one, by actual close date. Each deal falls in a month by its organization's time zone.
- A follow-up is overdue if its date is before today, and upcoming if it is due today or in the next 10 days.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. It works in the latest Chrome, Edge, Firefox and Safari.

Everything can be done with the keyboard alone, every control has a label, and text and controls meet WCAG AA color contrast.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. They are not technical. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It stays fast with up to about 5,000 records in total. Tables can load all rows and search and sort in the browser; no paging is needed.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- There is no fixed deadline. The MVP is done when the success criteria below are met.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; a contact belonging to more than one organization; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first and does what the delete rules above say, including the timeline entries. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. An organization's page shows the combined timeline of its contacts and deals.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. A card's stage can also be changed from its menu. Moving a Won or Lost deal to an open stage asks first, then creates a new linked deal and leaves the old one unchanged.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage, whether made on the pipeline, from a card's menu or in the edit form. Entries the app adds itself can't be edited or deleted. An activity on a deal also appears on its main contact's timeline. Winning a deal makes its main contact a customer. Follow-ups show on the dashboard as upcoming (due within 10 days) or overdue until they're marked done, which can be done from the dashboard.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Duplicate organization names and contact emails are refused. A contact's status can't be moved backwards. Picking a main contact from another organization shows a warning.
9. Every date and time on screen shows its time zone, and "today", "overdue" and "late" follow the record's organization's time zone (US Eastern when it has none).
10. Everything works with the keyboard alone, in the latest Chrome, Edge, Firefox and Safari.
11. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
- A contact belonging to several organizations at once is for later.
- A full history of every organization a contact has belonged to (including changes made by editing) is for later. The MVP only records links removed by a delete, as timeline entries.
