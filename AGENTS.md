# Accountable

## Where to find things

- `docs/spec.md`: read this first. It is a short summary of the whole product as it stands today, with an index of the area files.
- `docs/specs/<area>.md`: the detail of the spec, one file per product area. Read only the ones the current change touches.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them when writing code.
- `docs/changes/<branch name>/`: one folder per change, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current branch's folder. If the branch collects several changes, such as `feat/further-changes`, read the folders that `git diff --stat master...HEAD` shows it added. Folders for other changes are history: don't read them.

When a change affects what the spec says, update the area files it affects in the same change. Update `docs/spec.md` too if its summary or index is no longer right.

Update `docs/STATUS.md` when you finish a piece of work

When you add or change a color for text, or a color that text sits on, add the pair to `TEXT_PAIRS` (or `HEADER_PAIRS` for large text) in `frontend/src/styles/tokens.test.ts`, so the contrast check covers it in both modes.

In end-to-end tests, wait for what the next step needs before doing it: the data on the page, or the focus on the right item before pressing a key. Tests that didn't wait have been flaky in more than one change.

Run `npm run check` before you say a piece of work is done. It runs the linters, the formatters' checks, the type checkers, the secrets scan and all the tests, and it fails if any of them fails. `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

-- ALWAYS show and confirm the commit message before committing the code.

- **Ignore** `Notes.md` as its just my notes and not related to any LLM or requirements 
