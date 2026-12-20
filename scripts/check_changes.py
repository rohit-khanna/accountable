"""Check that the branch's code follows an agreed intent and a plan.

The process is in AGENTS.md, under "How a change is made". This reads commits only, so it ignores uncommitted files.
"""

import re
import subprocess
import sys

BASES = ("origin/master", "master")
CODE_FOLDERS = ("frontend/", "backend/")
PLAN = re.compile(r"docs/changes/[^/]+/plan\.md")
STATUS = re.compile(r"^Status:.*", re.MULTILINE)
AGREED = re.compile(r"Status: Agreed by \S.*, \d{4}-\d{2}-\d{2}( \(added later\))?")
NO_INTENT = re.compile(r"^No-intent: *\S", re.MULTILINE)


def git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, encoding="utf-8").stdout


def exists(name: str) -> bool:
    """Whether git knows a commit, or a file in a commit, by this name."""
    return subprocess.run(["git", "cat-file", "-e", name], check=False, capture_output=True).returncode == 0


def find_base() -> str | None:
    return next((base for base in BASES if exists(base)), None)


def is_agreed(commit: str, plan: str) -> bool:
    """Whether the intent beside the plan is agreed, as it stands in this commit."""
    intent = f"{commit}:{plan.removesuffix('plan.md')}intent.md"
    if not exists(intent):
        return False
    # Only the first status counts, as the text may quote another one.
    status = STATUS.search(git("show", intent))
    return status is not None and AGREED.fullmatch(status.group()) is not None


def changed_files(commit: str, *options: str) -> list[str]:
    # -z keeps names with accents or spaces as they are. Without renames, a moved file counts in both places.
    return git("diff-tree", "--no-commit-id", "--name-only", "--no-renames", "-r", "-z", *options, commit).split("\0")


def check(base: str) -> list[str]:
    """What is wrong with the commits that the branch adds to the base."""
    problems = []
    plans = []
    ready = False
    has_code = False
    for commit in git("rev-list", "--reverse", "--topo-order", "--no-merges", f"{base}..HEAD").split():
        if any(file.startswith(CODE_FOLDERS) for file in changed_files(commit)):
            has_code = True
            if not ready and not NO_INTENT.search(git("show", "--no-patch", "--format=%B", commit)):
                subject = git("show", "--no-patch", "--format=%h (%s)", commit).strip()
                problems.append(f"{subject} changes frontend/ or backend/ before an agreed intent and a plan.")
        # Done after the code, so that code in the same commit as the plan doesn't pass.
        for plan in filter(PLAN.fullmatch, changed_files(commit, "--diff-filter=A")):
            plans.append(plan)
            # The commit before, so that a plan in the same commit as the agreement doesn't count.
            ready = ready or is_agreed(f"{commit}^", plan)

    if has_code:
        for plan in dict.fromkeys(plans):
            if exists(f"HEAD:{plan}") and not is_agreed("HEAD", plan):
                problems.append(f"The intent beside {plan} is not agreed.")
    return problems


def main() -> int:
    base = find_base()
    if base is None:
        print("Can't find master to compare with. Run: git fetch origin master:refs/remotes/origin/master")
        return 1
    problems = check(base)
    if not problems:
        return 0
    print("\n".join(problems))
    print(
        "\nCommit the agreed intent.md, then plan.md, then the code. For a small change, add a line "
        '"No-intent: <reason>" to the commit message. See "How a change is made" in AGENTS.md.'
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
