# Intent: every change starts from an agreed intent

Status: Agreed by Rohit Khanna, 2026-12-20

## Problem

Most changes already have an `intent.md` and a `plan.md`, but only by habit. Nothing says in which order they are written, who agrees them or where mockups go, and nothing checks it. Commit `e474bed` edited three committed intents while adding their plans, and squash merges, such as pull request #10, have removed the order from the history of `master`. The GitHub rules for `master` also let a pull request merge while its checks are failing.

`docs/IMPROVE.md`, which turns repeated mistakes into better rules and checks, has no clear place in the process either. It runs at the end, when the corrections made in conversation are easily lost.

## Proposed outcome

Every change goes through four phases, and each one is committed before the next one starts:

1. **Intent:** `docs/changes/<change name>/intent.md` says what the change is for. The `reviewer` agent gives advice on it, and the person agrees it.
2. **Design:** `docs/specs/` is updated if the product changes, mockups go in `mockups/` beside `intent.md`, and `plan.md` says how the change gets built.
3. **Build:** the code and its tests.
4. **Finish:** the `reviewer` agent reviews the branch, the findings are fixed, and `docs/IMPROVE.md` is followed. Then the pull request is opened.

- The folder is named after the change, not the branch. One branch can hold more than one change. This replaces the rule in `AGENTS.md` that names it after the branch.
- Each `intent.md` has a status line under its title: `Status: Draft`, or `Status: Agreed by <name>, <YYYY-MM-DD>`.
- An agreed intent can still be edited, also after the plan is written. It goes back to Draft until the person agrees it again.
- `docs/REVIEW.md` gets a short pass for reviewing an intent, which the `reviewer` agent follows.
- Each `plan.md` ends with a "Corrections" section. The agent adds a line when the person corrects it or a check catches a mistake, so that nothing is lost before Finish. `docs/IMPROVE.md` starts from this list, and the review reports a mistake that is on it more than once.
- `docs/IMPROVE.md` is changed only when one of its steps didn't work, not every time.
- `npm run check` and `npm run check:quick` check each commit on the branch that changes `frontend/` or `backend/`. It passes if one of these is true:
  - It comes after a commit that adds a `plan.md`, and the `intent.md` beside that plan was already agreed in an earlier commit.
  - Its message has a line `No-intent: <reason>`. This is for small changes, such as typos, dependency updates and small bug fixes.
- They also fail if the intent beside a plan that the branch adds is back in Draft while the branch has such commits. Each failure says what to fix.
- On GitHub, a pull request can't merge into `master` until the CI job `check` passes, and squash merges are turned off. The cost is that small fix commits also show in the history of `master`.
- The intents of earlier changes get a status line too, so every folder follows the same format. It ends with `(added later)`.

## Constraints

- Only the person agrees an intent. Agents never set the status to Agreed unless the person has said so.
- The check needs no network and no new dependencies, and works in CI and on a developer's computer.
- The check looks only at the commits that the current branch adds to `master`, so earlier changes can't make it fail, and it passes on `master` itself. It skips merge commits.
- It goes by the order of the commits, not their dates, so a rebase doesn't break it.
- It ignores uncommitted files, so it doesn't stop work in progress when it runs at the end of an agent's turn.
- CI needs the full git history for this, so its checkout has to fetch it.
- The instructions stay short, because agents read them in every session.
- The GitHub settings are changed only after the person confirms them.

## Not in this change

- Proving who agreed an intent. The check can only see that the status line is there.
- Deciding by script whether a change is small, or whether the code matches the intent beside it. The review does that.
- Checking by script that Finish was done. It could only show that some text was written. The plans of earlier changes don't get a "Corrections" section.
- Moving the older mockups in `docs/mockups/` and `docs/changes/dark-mode/`.
- Rewriting the history of `master`.
- Any change to the app itself.

## Success criteria

1. Tests show that the check fails for each of these: no intent, an intent that is still a draft, no plan, a plan committed before or together with its intent's agreement, code committed before or together with the plan, and an intent that went back to Draft.
2. Tests show that the check passes for each of these: a change that followed the phases, two changes on one branch, an intent agreed again after the plan, a small change with a `No-intent:` reason, a branch that doesn't touch `frontend/` or `backend/`, uncommitted code, and `master` itself.
3. `AGENTS.md`, `docs/REVIEW.md`, the `reviewer` agent and `README.md` all describe the same process, and `docs/IMPROVE.md` fits its Finish phase.
4. Every `intent.md` in `docs/changes/` has a status line.
5. `npm run check` passes on a developer's computer and in CI.
6. On this branch, the agreed intent, the plan and the build are separate commits, in that order. The plan has a "Corrections" section, and `docs/STATUS.md` records what Finish changed.
7. Checked by hand and recorded in `docs/STATUS.md`: on GitHub, a pull request with a failing `check` job can't merge into `master`, and squash merging is not offered.
