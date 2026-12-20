# Plan: every change starts from an agreed intent

This plan builds the change described in `intent.md`. It adds no dependencies and does not change the app, so it has no mockups and no updates to `docs/specs/`.

## Approach in short

- **One small Python script**, `scripts/check_changes.py`, reads the branch's commits with `git` and prints what to fix. It is Python because the repo already lints, type checks and tests Python.
- **It is a step of `check` and `check:quick`**, so CI and the hook at the end of an agent's turn run it with no extra setup.
- **The guidance is short.** `AGENTS.md` holds the process, and the other documents point to it.

## How the check works

1. The base is `origin/master`, or `master` if there is no `origin/master`. If neither exists, the check fails and says to fetch `master`.
2. It lists the commits in `<base>..HEAD`, oldest first, without merge commits. On `master` itself the list is empty, so it passes.
3. It goes through the commits in order and keeps a list of the changes that are ready to build:
   - A commit that changes `frontend/` or `backend/` passes if a change was ready before that commit, or if its message has a line `No-intent: <reason>`. If not, the check reports it.
   - A commit that adds `docs/changes/<name>/plan.md` makes that change ready, if the `intent.md` beside it was already agreed in the commit before.
4. If any commit changed `frontend/` or `backend/`, the intent beside each plan the branch added must still be agreed at the end.

An intent is agreed if its first status line is `Status: Agreed by <name>, <YYYY-MM-DD>`, with or without `(added later)` at the end.

Each message names the commit or the file and says what to do, for example:

```
3f2a1bc changes frontend/ or backend/ before an agreed intent and a plan.
Commit the agreed intent.md, then plan.md, then the code. For a small change, add "No-intent: <reason>" to the commit message.
```

## Files that change

**The check**

| File | Change |
|---|---|
| `scripts/check_changes.py` (new) | The script described above. |
| `scripts/test_check_changes.py` (new) | Its tests. Each one builds a small git repository in a temporary folder and runs the check on it. |
| `package.json` | Add `check:changes`, and run it first in `check` and `check:quick`. Add `scripts` to the Ruff and ty commands. |
| `pyproject.toml` | Add `scripts` to pytest's `testpaths`. |
| `lefthook.yml` | Format the Python files in `scripts/` before a commit, as for `backend/`. |
| `.github/workflows/ci.yml` | `fetch-depth: 0` on the checkout, so the check sees `master` and every commit. |

**The guidance**

| File | Change |
|---|---|
| `AGENTS.md` | Replace the `docs/changes/` entry: folders are named after the change, and may have `mockups/`. Add a short "How a change is made" section: the four phases, the status line, who agrees, the "Corrections" section and `No-intent:`. The Finish phase replaces the "At Deploy" line. |
| `docs/REVIEW.md` | Add "Reviewing an intent": the problem is clear and true, each success criterion can be tested, the scope is stated, and nothing conflicts with `docs/specs/`. Add to the review of a change: the code matches its intent, and each `No-intent:` commit really is small. Report a mistake that is under "Corrections" in `plan.md` more than once. |
| `.claude/agents/reviewer.md` | When given an intent, follow "Reviewing an intent" and don't expect a plan or code. Find change folders by what the branch adds, not by its name. Say that the agent advises and never agrees. |
| `docs/IMPROVE.md` | Run it in Finish, not at Deploy. Start from "Corrections" in the change's `plan.md`, and ask the person only what is missing from it. Change the file itself only if one of its steps didn't work. |
| `README.md` | Correct the `docs/changes/` line. |
| `docs/Project_Architecture_Blueprint.md` | Correct the `docs/changes/` line. |
| `docs/changes/*/intent.md`, the seven earlier ones | Add `Status: Agreed by Rohit Khanna, 2026-12-20 (added later)` under the title. Nothing else changes. |
| `docs/STATUS.md` | Record the work, and the checks done by hand. |

**GitHub settings**, changed last and only after a yes

| Setting | Change |
|---|---|
| Ruleset "No Direct Push to Master" | Require the status check `check`. Remove squash from the allowed merge methods. |
| Repository | Turn off squash merging. |

## Order of work

1. The script and its tests, then the commands, `pyproject.toml`, `lefthook.yml` and CI. One commit.
2. The guidance and the earlier intents. One commit.
3. The Finish phase in the guidance. One commit.
4. `npm run check`, then a review by the `reviewer` agent, the fixes and `docs/IMPROVE.md`.
5. Push, open the pull request, and see CI pass.
6. The GitHub settings, then the check by hand below.

## Risks

- **CI without history.** With a shallow checkout, the check could not see `master`. It fails with a clear message instead of passing by mistake.
- **An out-of-date `origin/master`.** The check doesn't use the network, so commits already merged can be checked again until the next `git fetch`. They followed the rules when they merged, so they pass.
- **Commits made in the wrong order.** They have to be reordered with a rebase before the branch is merged. The check runs at the end of each agent turn, so this shows early.
- **One change covers another.** Once one change on a branch is ready, the check accepts all code after it. The review looks for code that matches no intent.

## Proof

- **Tests that fail the check:** no intent; a draft intent; a draft that quotes an agreed status; no plan; a plan before the intent's agreement; a plan together with it; code before the plan; code together with the plan; an intent back in Draft; `No-intent:` with no reason; no base branch.
- **Tests that pass it:** a change that followed the phases; two changes on one branch; an intent agreed again after the plan; a small change with a reason; a branch that changes only docs; uncommitted code; a merge commit; `master` itself.
- **On real history:** run in a temporary worktree of `origin/feat/further-changes`, the check fails, because its intents had no status.
- `npm run check` passes here and in CI. Each new test runs in under a second.
- **By hand, on GitHub:** a pull request from a throwaway branch with a failing check can't be merged, and squash merging is not offered. The branch and the pull request are then closed and deleted, after a yes.

## Corrections

- Review: a draft intent that quoted an agreed status further down passed the check. Now only the first status line counts.
- The person asked where `docs/IMPROVE.md` fits. The process stopped at Build and left it out, so the Finish phase was added.
- The secrets scan in `npm run check:quick` failed while end-to-end tests were running, because it also reads the sign-in tokens in `test-results/`. It passed once they had finished.
