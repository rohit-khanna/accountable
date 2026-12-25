# Accountable

## Where to find things

- `docs/spec.md`: read this first. It is a short summary of the whole product as it stands today, with an index of the area files.
- `docs/specs/<area>.md`: the detail of the spec, one file per product area. Read only the ones the current change touches.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them when writing code.
- `docs/changes/<change name>/`: one folder per change, named after the change, with its `intent.md` (what the change is for), `plan.md` (how it gets built) and, if it has any, `mockups/`. Read only the folders of the change you are working on, which `git diff --stat master...HEAD` shows once they are committed. Folders for other changes are history: don't read them.

## How a change is made

Each phase is committed before the next one starts:

1. **Intent:** write `intent.md` with `Status: Draft` under its title. Ask the `reviewer` agent for advice on it, then ask the person to agree it. Only when they say so, set `Status: Agreed by <name>, <YYYY-MM-DD>` and commit it.
2. **Design:** update `docs/specs/` if the product changes, put mockups in `mockups/`, and write `plan.md`. Commit them once the person approves the plan.
3. **Build:** the code and its tests.
4. **Finish:** ask the `reviewer` agent to review the branch, fix what it finds, and follow `docs/IMPROVE.md`. Then ask the person before you push and open the pull request.

End each `plan.md` with a "Corrections" section. Add a line to it as soon as the person corrects you or a check catches a mistake. Corrections from the Intent phase go in when you write the plan. When the code adds, merges or skips a file or route that `plan.md` names, add a line to Corrections at once.

If an agreed intent has to change, set it back to Draft and ask the person to agree it again.

When the build is done, and before you ask the `reviewer` agent for its review, update `plan.md` so its approach and its list of files match the code. The review found a plan that no longer matched the code in more than one change.

A small change, such as a typo, a dependency update or a small bug fix, needs no intent. Put a line `No-intent: <reason>` in the message of each commit that changes `frontend/` or `backend/`.

`npm run check:changes` checks the order of the commits, as part of `npm run check`.

When a change affects what the spec says, update the area files it affects in the same change, in its Design phase. Update `docs/spec.md` too if its summary or index is no longer right.

Update `docs/STATUS.md` when you finish a piece of work

When you add or change a color for text, or a color that text sits on, add the pair to `TEXT_PAIRS` (or `HEADER_PAIRS` for large text) in `frontend/src/styles/tokens.test.ts`, so the contrast check covers it in both modes.

When you move or rename a file, or remove or rename a CSS class or test id, search the whole repo for its old name, docs included, and update everything that names it. Old paths were left in `e2e/` and in `docs/Project_Architecture_Blueprint.md` in more than one change.

In end-to-end tests, wait for what the next step needs before doing it: the data on the page, or the focus on the right item before pressing a key. Tests that didn't wait have been flaky in more than one change.

Before the Finish phase, go through every test file that `plan.md` lists and check that it exists and tests what the plan says. Planned tests were left out in more than one change.

Run `npm run check` before you say a piece of work is done. It checks the order of the commits, and runs the linters, the formatters' checks, the type checkers, the secrets scan and all the tests, and it fails if any of them fails. `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting.

-- ALWAYS show and confirm the commit message before committing the code.

- **Ignore** `Notes.md` as its just my notes and not related to any LLM or requirements 
