# Plan: dark mode

This plan builds the dark mode described in `intent.md` and in `docs/spec.md` (sections 5, 11, 12 and 13). It adds no new dependencies.

## Approach in short

- All colors become CSS custom properties (tokens) in `frontend/src/styles/brand.css`. The light values stay in `:root`, exactly as today. The dark values go in one block, `:root[data-theme='dark']`.
- The mode is a `data-theme` attribute on `<html>`. Radix dialogs and menus render inside `<body>`, so they follow the mode with no extra work.
- A small inline script in `index.html` reads the saved mode from `localStorage` and sets the attribute before the page draws, so a reload never shows light mode first.
- `color-scheme: dark` in the dark block makes the browser's own controls dark too: inputs, date pickers and scrollbars.
- Recharts draws SVG attributes, where `var(--token)` is not reliable in every browser. The dashboard reads the current token values with `getComputedStyle` and reads them again when the mode changes.

## Files that change

**Frontend**

| File | Change |
|---|---|
| `frontend/index.html` | Inline script: read the saved mode and set `data-theme` on `<html>` before the app loads. It falls back to light if storage fails. |
| `frontend/src/styles/brand.css` | Turn every remaining hard-coded color into a token, keeping each light value the same. That covers `#fff` panels, `#f7f9fa`, `#fbeaee`, `#fdf1ec`, the Midnight and white `rgba` shadows and overlays, stage tints, pipeline headers and chart colors. Add the `:root[data-theme='dark']` block with the dark values from spec section 11, and `color-scheme`. Give each pipeline column its tint, header and header text through its existing `col-<stage>` class. Add styles for the toggle. |
| `frontend/src/lib/theme.ts` (new) | `readSavedTheme`, `saveTheme` and `applyTheme`, plus a `useTheme` hook built on `useSyncExternalStore`, so any component re-renders when the mode changes. There is one constant for the storage key. If storage throws, the app falls back to light. |
| `frontend/src/components/ThemeToggle.tsx` (new) | The button at the bottom of the menu bar: an icon above a label that says which mode it switches to ("Dark mode" or "Light mode"). |
| `frontend/src/components/Icons.tsx` | Add sun and moon icons. The logo uses brand tokens instead of hex values. |
| `frontend/src/components/Layout.tsx` | Add the toggle at the bottom of the rail. |
| `frontend/src/lib/stages.ts` | `color` and `tint` become token references (`var(--stage-new)`, `var(--tint-new)` and so on). `header` and `headerText` are removed, because CSS now sets them by column class. |
| `frontend/src/components/Chips.tsx` | The stage chip text uses the ink token instead of `#073B4C`. |
| `frontend/src/pages/Pipeline.tsx` | Remove the inline tint and header colors, and the `headerText === '#FFFFFF'` check behind the `light` class. CSS now handles both through the column class. |
| `frontend/src/pages/Dashboard.tsx` | Replace the `INK`, `MUTED`, `GREEN` and `GREY` constants and the inline hex values with token values read through `useTheme`. This covers the "so far" hatch, grid lines, axes, tooltip cursor and tooltip box (Recharts' default tooltip is white). The funnel bars already use `stageInfo().color`, so they follow the tokens. |
| `frontend/src/test-setup.ts` | Clear `localStorage` and the `data-theme` attribute after each test. |

**Tests**

| File | Change |
|---|---|
| `frontend/src/lib/theme.test.ts` (new) | Unit tests for saving, reading and applying the mode. |
| `frontend/src/components/ThemeToggle.test.tsx` (new) | Unit tests for the toggle. |
| `frontend/src/styles/tokens.test.ts` (new) | Reads `brand.css` and checks the contrast of the spec's color pairs in both modes. Also checks that no hex color appears in `.ts` or `.tsx` files outside the tests, so colors stay in one place. |
| `frontend/src/lib/stages.test.ts` | Update it for token references and the removed header fields. |
| `e2e/theme.spec.ts` (new) | End-to-end tests for the toggle, remembering the choice, and dialogs and charts following the mode. |

**Docs**

| File | Change |
|---|---|
| `docs/changes/dark-mode/*.png` (new) | `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`. |
| `docs/STATUS.md` | Record the work and the test results. |
| `docs/spec.md` | Already updated in this change. Only fix it if the build shows a dark value that needs to change. |

## Order of work

**Phase 1: baseline**

1. Seed fresh data and take light-mode screenshots of every section on the current code: dashboard, pipeline (with the details panel open), the three tables, the three record pages and an open dialog. Keep them in the scratchpad, not in the repo. Phase 2 compares against them.

**Phase 2: tokens, with no visible change**

2. In `brand.css`, turn every remaining hard-coded color into a light token with the same value.
3. Move the colors in `stages.ts`, `Chips.tsx`, `Icons.tsx`, `Pipeline.tsx` and `Dashboard.tsx` to tokens. Pipeline headers move to the column classes in CSS.
4. Add `tokens.test.ts` (the no-hex check and the light contrast pairs), and update `stages.test.ts`.
5. Run `npm run check:quick`. Take the light screenshots again and compare them pixel by pixel with phase 1, on the same day's seed. Fix any difference before going on. Light mode must look exactly as before.

**Phase 3: dark values and the toggle**

6. Add the `:root[data-theme='dark']` block with the dark values and `color-scheme: dark`.
7. Add `theme.ts`, the inline script in `index.html`, `ThemeToggle.tsx`, the icons, and the toggle in `Layout.tsx`.
8. Make the dashboard charts read token values through `useTheme`.
9. Add `theme.test.ts` and `ThemeToggle.test.tsx`, and add the dark pairs to `tokens.test.ts`.

**Phase 4: check by eye**

10. In Chrome, go through every section, dialog, menu, message and chart in dark mode: the date picker, the pipeline drag overlay, the details panel, focus outlines, and the hover ring. Check the console for errors. Adjust dark token values where needed, especially the Qualified and Proposal column tints. Update the spec if any value changes.
11. Take the light screenshots once more and compare them with phase 1 again.

**Phase 5: proof and wrap-up**

12. Add `e2e/theme.spec.ts`.
13. Seed fresh data, then save the four screenshots to `docs/changes/dark-mode/`.
14. Run `npm run check`, then update `docs/STATUS.md`.

## Risks

1. **Light mode changes by accident.** Moving colors into tokens could shift a value or miss one. Phase 2 does this on its own with no dark values, and phase 2 and phase 4 compare it pixel by pixel with the phase 1 baseline.
2. **Recharts and CSS variables.** `var()` in SVG attributes is not reliable in every browser. Charts read the computed token values instead, and read them again when the mode changes, so they don't keep the old mode's colors until a reload.
3. **Colors that hide outside `brand.css`.** Recharts' default tooltip, native inputs, date pickers, scrollbars, the dnd-kit drag overlay and shadows written as Midnight `rgba` could all stay light. The no-hex unit test, `color-scheme`, and the phase 4 walkthrough cover them.
4. **A flash of light mode on reload.** The inline script runs before the app loads. The storage key appears in two places, `index.html` and `theme.ts`. An end-to-end test catches it if they ever drift apart.
5. **`localStorage` not available.** For example, in some private modes it throws. Both the inline script and `theme.ts` catch the error and fall back to light.
6. **Dark values look wrong on screen.** The black panels sit close to the `#04232E` page, and two column tints may look muddy. The contrast passes, but this needs the phase 4 check by eye. Any change goes back into the spec.
7. **Unit tests leak the mode.** jsdom keeps `localStorage` within a test file. `test-setup.ts` clears it after each test. Each Playwright test starts with a fresh browser context, so the existing end-to-end tests stay in light mode.

## Proof

**Unit tests (Vitest)**

`lib/theme.test.ts`:
- With nothing saved, the mode is light.
- A saved `dark` is read back as dark.
- An unknown saved value is treated as light.
- `saveTheme` writes the value, and `applyTheme` sets `data-theme` on `<html>`.
- If `localStorage` throws, reading gives light and saving does not crash.
- `useTheme` re-renders a component when the mode changes.

`components/ThemeToggle.test.tsx`:
- In light mode, the button is labeled "Dark mode".
- Clicking it sets dark mode on `<html>`, saves it, and changes the label to "Light mode".
- Clicking again goes back to light.
- It works with the keyboard (Enter and Space).

`styles/tokens.test.ts`:
- The light token values match the current brand values: page `#F0F4F5`, panel white, ink `#073B4C`.
- The dark token values match the spec: page `#04232E`, panel black, ink `#CDD8DB`.
- Every text pair in spec section 11 meets 4.5:1 in both modes. Pipeline headers, which are large text, meet 3:1.
- No `.ts` or `.tsx` file in `frontend/src`, other than tests, contains a hex color.

`lib/stages.test.ts`: stage colors and tints are token references.

The existing unit tests stay green, and coverage stays at 80% or more.

**End-to-end tests (Playwright, `e2e/theme.spec.ts`)**

1. **Light by default:** a fresh visit has no dark theme, the page background is `rgb(240, 244, 245)`, and the toggle reads "Dark mode".
2. **Toggle on every page:** the toggle is there on the Dashboard, Organizations, Contacts, Deals and Pipeline pages, and on a record page.
3. **The toggle works and is remembered:** click the toggle, and `<html>` has `data-theme="dark"` and the page background is `rgb(4, 35, 46)`. Reload, and it is still dark with the toggle reading "Light mode". Switch back to light, reload, and it is light.
4. **No flash on reload:** save dark, block the app's script with `page.route`, and load the page. `<html>` is already dark, which proves the inline script sets the mode before the app draws.
5. **Dialogs follow the mode:** in dark mode, open "Add organization". The dialog panel is black and its text is Sea Mist.
6. **Charts follow the mode:** in dark mode on the dashboard, the revenue chart's axis labels use the dark muted or ink color, not the light one.
7. **Pipeline follows the mode:** in dark mode, the Won column header is Sea Mist.

The existing 46 end-to-end tests pass unchanged, in light mode.

**By hand**

- Light-mode screenshots match the phase 1 baseline pixel for pixel.
- Every section, dialog, menu, message and chart was checked by eye in dark mode in Chrome, with no console errors.
- The four screenshots are saved in `docs/changes/dark-mode/`.
- `npm run check` passes.
