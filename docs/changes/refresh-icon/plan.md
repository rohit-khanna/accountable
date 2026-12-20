# Plan: A refresh icon while data is being fetched

Builds `intent.md` in this folder. The product detail is in `docs/specs/layout.md`.

## Approach

A new `PageTitle` component draws the title and the icon. Each page passes it `isFetching` from the query that loads the page's data, so other fetches do not count. No new packages are needed.

## Files

1. `frontend/src/components/PageTitle.tsx` (new)
   - Draws the `<h1>`, then the icon, then a text for screen readers: "Updating the data on this page". The icon and the text are outside the `<h1>`, so the title's name does not change.
   - A timer shows the icon and the text once `fetching` has been true for 300 ms. Both go away as soon as it is false.
   - The space for the icon is always there, so nothing moves.
   - The text uses `aria-live="polite"`, as `SearchBox` does, and not `role="status"`, which existing tests look up on these pages.
2. `frontend/src/components/Icons.tsx`
   - Add `RefreshIcon`.
3. `frontend/src/pages/Dashboard.tsx`, `Organizations.tsx`, `Contacts.tsx`, `Deals.tsx` and `Pipeline.tsx`
   - Use `PageTitle` in place of the `<h1>`.
4. `frontend/src/components/StageView.tsx`
   - The same, for the Pipeline on small screens. `Pipeline.tsx` passes it `fetching`.
5. `frontend/src/components/RecordPage.tsx`, and `OrganizationPage.tsx`, `ContactPage.tsx` and `DealPage.tsx` in `frontend/src/pages/`
   - `RecordHeader` takes `fetching` and uses `PageTitle`. The icon comes after the name and its chips.
6. `frontend/src/styles/brand.css`
   - Place the icon beside the title, in `--muted`. Its pair with `--bg` is already in `TEXT_PAIRS`.
   - Turn the icon only under `prefers-reduced-motion: no-preference`.

## Tests

- `frontend/src/components/PageTitle.test.tsx`, with a fake clock:
  - nothing shows before 300 ms, and the icon and the text show after it;
  - both go away as soon as the fetch ends, and a fetch shorter than 300 ms never shows them;
  - the title's name stays the same while they show.
- `e2e/refresh.spec.ts`, with replies from the API held back:
  - going back to the Dashboard shows the older data and the icon, and the icon goes away when the reply arrives;
  - the icon shows on each of the other pages, and on the Pipeline in both layouts;
  - it goes away after the last try of a failed fetch;
  - a slow search in the top bar does not show it;
  - the title and the content below it do not move when it appears;
  - with reduced motion, it shows and has no animation;
  - at 375 px, with a long record name, it is in view, covers nothing and the page does not scroll sideways.
- By eye, in the test app in Chrome, in light and dark mode, at 375 px and 1280 px, with no console errors.

## Risks

- On phones, the Dashboard has the date beside its title. The space for the icon must not push the date to a second line at 375 px. This is checked by eye.

## Finish

Update `docs/STATUS.md`, run `npm run check`, ask the `reviewer` agent to review the branch, and follow `docs/IMPROVE.md`.

## Corrections

- Intent: the first draft said that opening a form never shows the icon. A form can load the same list as the page, so the icon shows then. The reviewer caught this.
- Intent: the first draft did not say what happens while a failed fetch is tried again, which pages have no title while they first load, or that the Pipeline has two layouts. The reviewer caught this.
