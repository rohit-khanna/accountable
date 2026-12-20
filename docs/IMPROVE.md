# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Look in:
   - the review's findings, and which of them were fixed;
   - the `ui-check` agent's report;
   - the change's notes in `docs/STATUS.md` ("Notes on the plan" and "Checks by hand"), which show what was found late;
   - `git log master..HEAD`. The base branch is `master`: `origin/main` is the course's own history.

   If `docs/STATUS.md` says this was already done for the change, cover only what came after that. An Important finding that is still open goes under "Not done" there, and you tell the person before the merge.

   Corrections the person made in conversation are not written down anywhere. List the ones you know of and ask the person what is missing. If you don't know of any, ask them.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. To find out if it happened before, read `docs/STATUS.md` and `git log origin/main..master`, not the folders of earlier changes.
3. Remove anything out of date.
4. Record what you changed in `docs/STATUS.md`.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
