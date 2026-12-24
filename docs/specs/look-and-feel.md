# Spec: Look and feel

Part of the spec: see `docs/spec.md` for the summary and the index.

From the brand skill:

- **Fonts:** Instrument Sans for headings and body. Instrument Serif for accents only. JetBrains Mono for numbers, money and identifiers.
- **Surfaces:** panels and cards have rounded corners and no outline. No borders on one edge of a panel and no single line across the top of the page. Gradients used sparingly, if at all.
  - Light mode: page background `#F0F4F5`, white panels and cards.
  - Dark mode: page background `#04232E` (a deep Midnight), black panels and cards.
  - Floating panels (the card details panel, the search results and menus) sit above the cards. In dark mode they use a lighter Midnight `#0F2A33` with a thin edge `#4D6B74`, so they stand out from the black cards and the column tints.
- **Corners:** 16 px for panels, dialogs and pipeline columns, 10 px for links, cards and column headers, and 8 px for buttons, inputs and other controls. Chips are fully round.
- **Ink:** Midnight `#073B4C` for text in light mode. Sea Mist `#CDD8DB` in dark mode (14.4:1 on black, 11.2:1 on `#04232E`).
- **Color tokens:** every color is defined once, as a named token with a light and a dark value. Screens, charts, dialogs and messages use the tokens, never their own colors. The tables below list both values.
- **Colors:** Sea Green `#06D6A0` for primary actions and positive figures, Marigold `#FFC145` second, Coral `#F78C6B` third, Cerulean `#118AB2` for information, Raspberry `#EF476F` for alerts (late, overdue, delete). Sea Green, Marigold and Coral take Midnight text; Cerulean and Raspberry take white text.
- **Stage colors:** the four open stages use Sea Green, Marigold, Coral and Cerulean in order. Won and Lost are outcomes, not a fifth and sixth color: Won uses Midnight (Sea Mist in dark mode) with a check icon and Lost uses grey with a cross icon. Lost cards are slightly muted.
- **Top bar:** sits on the page background, with no line under it, and the page scrolls behind it. Each link has its icon beside its label, at 14 px. The current page has a Midnight background, a white label and a Sea Green icon, in both modes. The date is in bold at 15 px, in the ink color. The initials button is a circle on the right: Midnight with white initials in light mode (12.1:1), Sea Mist with Midnight initials in dark mode (8.3:1).
- **Headline panel** (this month's revenue on the dashboard): Midnight `#073B4C` with white text (12.1:1), the same in both modes. The amount is 56 px (42 px on phones), the largest text in the app. Softer text is Sea Mist `#CDD8DB` (8.3:1). Its bar is Sea Green on a `#1C4D5D` track.
- **Sign-in screen:** one panel in the middle of the page background, with the logo and the "Accountable" name above the fields. "Sign in" is a primary button: Sea Green with Midnight text.
- **Pipeline columns:** each column is tinted with its stage tint, and its header is filled with the full stage color (see "Pipeline headers and stage chips" below).
- Sea Green and Marigold are darkened for any small text on light backgrounds. In dark mode, colored text uses the lighter text colors in the table below.
- **Charts** use the same tokens: stage and series colors, and Sea Mist labels and axes in dark mode. Where a lost part is stacked on a won part, the lost part is a darker grey (`#7C949B`, `#5F7A82` in dark mode) with a 2 px gap between them, so color-blind people can tell them apart.
- **Money:** always shown with its currency, in full, for example "$12,500" or "$1,144,350", in JetBrains Mono. Chart axes may shorten amounts, for example "$50K". Product prices always show cents, for example "$49.50" or "$1,200.00". Deal amounts are whole dollars.
- **Tone:** plain business English, short labels, no jargon, no exclamation marks.

## Chips and colors

The brand pairs white text with Cerulean (about 4.0:1) and Raspberry (about 3.6:1). Both fail WCAG AA for small text, which needs 4.5:1. Chips have small text, so they use the colors below instead. Every pair was checked in both modes, and the contrast ratio is shown.

**Neutral chip with ink text** (for contact status and days in stage). Midnight text in light mode, Sea Mist text in dark mode:

| Use | Light background | Contrast | Dark background | Contrast |
|---|---|---|---|---|
| Contact status, days in stage | Neutral `#E3EAEC` | 9.9:1 | `#173A45` | 8.4:1 |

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

**Pipeline headers and stage chips** (full stage color; the stage name is always written, so the color is extra help). A stage's chip uses the same fill and text color as its column header. Chip text is small, so every pair meets 4.5:1. The four open stages use the same header in both modes. In dark mode, Won and Lost change so they still stand out from the dark page:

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

**Bill categories** (the dot in the Bills table and the columns of the spending chart): one color each, so the six can be told apart. Raspberry is left out, since it is kept for alerts. The category's name is always written beside the dot and in the chart's legend, in ink, so no new text pairs are needed.

| Category | Light mode | Dark mode |
|---|---|---|
| Software | Sea Green `#06D6A0` | Sea Green `#06D6A0` |
| Contractors | Marigold `#FFC145` | Marigold `#FFC145` |
| Travel | Coral `#F78C6B` | Coral `#F78C6B` |
| Office | Dark Cerulean `#0E7597` | Cerulean `#5CC3E6` |
| Marketing | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Other | Grey `#9DB0B6` | Dark grey `#3E555C` |

**Which chip goes where:**

- **Deal stage** (Deals table, deal, contact and organization pages, search results): the same fill and text color as the stage's pipeline column header, with no dot. Won and Lost also have a check or cross icon.
- **Days in stage** (pipeline cards): the neutral chip with ink text.
- **Contact status** (Contacts table, contact page): the neutral chip, with one, two or three filled dots for Lead, Qualified and Customer. This stops the status colors clashing with the stage colors.
- **Late and Overdue:** the dark Raspberry chip with white text. Raspberry is used only for alerts and delete actions.
- **Bill status** (Bills table, bill page, supplier's page, dashboard): the money status chips in `docs/specs/money.md`. The category is a dot and a name, never a chip, so it doesn't clash with the Paid and Unpaid colors.
- **Organization type** (Organizations table, organization page): plain text, with no chip.
- **Activity type** (timelines on record pages): an icon and a label, with no chip color. The dashboard's recent activity uses the colored circles above.

Text always says what a chip means. Color and dots are extra help and never the only signal.
