# Intent: stage chips that match the pipeline

Status: Agreed by Rohit Khanna, 2026-12-20 (added later)

## Problem

The color of a deal's stage chip does not match the color of that stage's column on the pipeline, so the same stage looks different from page to page.

- New, Qualified, Proposal and Negotiation: the chip is a pale tint with a small dot, but the column header is filled with the full stage color.
- Negotiation: the dot is `#118AB2`, but the column header is `#0E7597`.
- Won and Lost: both chips are the same neutral grey, but the Won header is Midnight (Sea Mist in dark mode) and the Lost header is grey.

## Proposed outcome

Each stage has one color identity. Wherever its chip is shown, the chip uses the same fill and text color as the stage's pipeline column header, in light and dark mode. Won and Lost keep their check and cross icons.

## Constraints

- Chip text meets WCAG AA contrast (4.5:1), in light and dark mode.
- The stage name is always written, so color is never the only signal.
- Colors stay as tokens in `brand.css`, and each new text color pair is added to `tokens.test.ts`.
- Late and Overdue chips stay the only Raspberry chips.

## Not in this change

- The pipeline column colors, which are what the chips are matched to.
- The contact status, Late, Overdue and days in stage chips.

## Success criteria

1. `npm run check` passes.
2. For all six stages, the chip and the pipeline column header match, in both modes.
3. `docs/specs/look-and-feel.md` describes the new chips.
