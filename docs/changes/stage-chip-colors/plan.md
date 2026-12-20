# Plan: stage chips that match the pipeline

This plan builds the change described in `intent.md`. The design is option A in `mockups/options.html`: the chip keeps its shape and size, and only its colors change. It adds no new dependencies.

## Approach in short

- The pipeline columns already set their header fill and text color in `brand.css`, in one block per stage (`.col-new`, `.col-qualified` and so on). The stage chips use the same blocks, through a `chip-<stage>` class. Each color is then set in one place, so a chip and its column header cannot drift apart.
- The small dot goes, because the whole chip now has the stage color. Won and Lost keep their check and cross icons.
- The pale chip tints are then unused, so they are removed. The column tints (`--col-tint-*`) stay.

## Files that change

**Frontend**

| File | Change |
|---|---|
| `frontend/src/styles/brand.css` | Add `.chip-<stage>` to the selector of each `.col-<stage>` block. Add a `.chip.stage` rule that uses `--col-header` and `--col-header-text`. Remove the `--tint-*` tokens from both modes. |
| `frontend/src/components/Chips.tsx` | `StageChip` renders `chip stage chip-<stage>` for all six stages, with no inline colors and no dot. The icon shows for Won and Lost only. |
| `frontend/src/lib/stages.ts` | Remove `tint`, which nothing else uses. `color` stays, for the sales funnel. |

The Deals table, the deal, contact and organization pages, and the search results all use `StageChip`, so they need no changes.

**Tests**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.test.ts` | Remove the four `--tint-*` pairs. Add the stage fills to `TEXT_PAIRS`, because chip text is small and needs 4.5:1. Today they are only checked as large text, at 3:1. |
| `frontend/src/components/Chips.test.tsx` | Check the class of each stage chip, that no stage chip has a dot, and that only Won and Lost have an icon. |
| `frontend/src/lib/stages.test.ts` | Remove the tint checks. |
| `e2e/theme.spec.ts` | Add the test described under "Proof". |

**Docs**

| File | Change |
|---|---|
| `docs/specs/look-and-feel.md` | Update "Deal stage" under "Which chip goes where". Remove the four stage rows from the tints table, and Won and Lost from its neutral row. Say that the pipeline header colors are also used for chips. |
| `docs/STATUS.md` | Record the work and the test results, and remove the item from "Requested changes". |

## Order of work

1. Create the branch `stage-chip-colors`.
2. Add the new pairs to `tokens.test.ts` and run that test. This proves the contrast before any chip changes.
3. Change `brand.css` and `Chips.tsx`, then remove `tint` and the `--tint-*` tokens.
4. Update the unit tests and add the end-to-end test.
5. Check by eye in Chrome, in both modes.
6. Update the docs and run `npm run check`.

## Risks

1. **Small text on strong colors.** The lowest contrast is Proposal, at 5.1:1, so every stage passes 4.5:1. The test in step 2 guards this from now on.
2. **The pipeline changes by accident.** The chips share the column blocks. The blocks only gain a selector, and no value changes.
3. **Tables look busier.** Every row now has a strong color. This was seen and accepted in the mockup. Late chips must still stand out beside them, which step 5 checks.
4. **The Negotiation bar in the sales funnel** stays `#118AB2`, while its header and chip are `#0E7597`. The intent covers chips only, so the funnel is left as it is.

## Proof

**Unit tests (Vitest)**

- Every stage fill and its text meet 4.5:1, in both modes.
- Each stage chip has its own stage class and its name as text.
- No stage chip has a dot. Won and Lost have an icon, and the open stages do not.

**End-to-end test (Playwright)**

- For all six stages, in light and then dark mode, the background and text color of the chip in the Deals table equal those of the column header on the pipeline. The test waits for the table and the board to load before it reads the colors.

**By hand**

- The Deals table, the deal, contact and organization pages, and the search results are checked in both modes, with no console errors.
- The pipeline looks the same as before.
- `npm run check` passes.
