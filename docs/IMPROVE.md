# Improve the harness

Run this in the Finish phase, after the review fixes and before the pull request (see "How a change is made" in `AGENTS.md`).

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Start from "Corrections" at the end of the change's `plan.md`, then look in:
   - the review's findings, and which of them were fixed;
   - the `ui-check` agent's report;
   - the change's notes in `docs/STATUS.md` ("Notes on the plan" and "Checks by hand"), which show what was found late;
   - `git log master..HEAD`. The base branch is `master`: `origin/main` is the course's own history.

   If `docs/STATUS.md` says this was already done for the change, cover only what came after that. An Important finding that is still open goes under "Not done" there, and you tell the person before the pull request.

   Add what is missing to "Corrections". Show the person the list and ask what else they corrected.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. To find out if it happened before, read `docs/STATUS.md` and `git log origin/main..master`, not the folders of earlier changes.
3. Remove anything out of date.
4. Record what you changed in `docs/STATUS.md`.
5. If one of these steps didn't work, fix it in this file. If they all worked, leave the file as it is.
