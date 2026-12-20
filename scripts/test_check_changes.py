from pathlib import Path

import pytest

from scripts.check_changes import git, main

DRAFT = "# Intent\n\nStatus: Draft\n"
AGREED = "# Intent\n\nStatus: Agreed by Jane Doe, 2026-12-20\n"
INTENT = "docs/changes/search/intent.md"
PLAN = "docs/changes/search/plan.md"
CODE = "frontend/src/app.ts"


def commit(files: dict[str, str], message: str = "Change") -> None:
    for name, text in files.items():
        Path(name).parent.mkdir(parents=True, exist_ok=True)
        Path(name).write_text(text)
    git("add", ".")
    git("commit", "-q", "-m", message)


@pytest.fixture(autouse=True)
def branch(tmp_path, monkeypatch):
    """A new branch, one commit after master, in a repository of its own."""
    # A git hook sets GIT_DIR and others, which would point these commands at the real repository.
    for name in git("rev-parse", "--local-env-vars").split():
        monkeypatch.delenv(name, raising=False)
    # Keep the developer's own git settings, such as signing and hooks, out of the tests.
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", "/dev/null")
    monkeypatch.setenv("GIT_CONFIG_NOSYSTEM", "1")
    for role in ("AUTHOR", "COMMITTER"):
        monkeypatch.setenv(f"GIT_{role}_NAME", "Jane Doe")
        monkeypatch.setenv(f"GIT_{role}_EMAIL", "jane.doe@example.com")
    monkeypatch.chdir(tmp_path)
    git("init", "-q", "-b", "master")
    commit({"README.md": "Accountable\n"})
    git("switch", "-q", "-c", "search")


@pytest.mark.parametrize(
    "commits",
    [
        pytest.param([{CODE: "1"}], id="no intent"),
        pytest.param([{INTENT: DRAFT}, {PLAN: "1"}, {CODE: "1"}], id="draft intent"),
        pytest.param([{INTENT: DRAFT + AGREED}, {PLAN: "1"}, {CODE: "1"}], id="draft that quotes an agreed status"),
        pytest.param([{INTENT: AGREED}, {CODE: "1"}], id="no plan"),
        pytest.param([{INTENT: DRAFT}, {PLAN: "1"}, {INTENT: AGREED}, {CODE: "1"}], id="plan before the agreement"),
        pytest.param([{INTENT: AGREED, PLAN: "1"}, {CODE: "1"}], id="plan with the agreement"),
        pytest.param([{INTENT: AGREED}, {CODE: "1"}, {PLAN: "1"}], id="code before the plan"),
        pytest.param([{INTENT: AGREED}, {PLAN: "1", CODE: "1"}], id="code with the plan"),
        pytest.param([{INTENT: AGREED}, {PLAN: "1"}, {CODE: "1"}, {INTENT: DRAFT}], id="back in draft"),
    ],
)
def test_fails_when_a_phase_is_missing_or_out_of_order(commits, capsys):
    for files in commits:
        commit(files)
    assert main() == 1
    assert "Commit the agreed intent.md, then plan.md, then the code." in capsys.readouterr().out


@pytest.mark.parametrize(
    "commits",
    [
        pytest.param([{INTENT: AGREED}, {PLAN: "1"}, {CODE: "1"}, {"backend/app.py": "1"}], id="phases in order"),
        pytest.param(
            [{INTENT: AGREED}, {PLAN: "1"}, {CODE: "1"}, {INTENT: DRAFT}, {INTENT: AGREED + "More.\n"}, {CODE: "2"}],
            id="agreed again",
        ),
        pytest.param(
            [
                {INTENT: AGREED, "docs/changes/menu/intent.md": AGREED},
                {PLAN: "1"},
                {CODE: "1"},
                {"docs/changes/menu/plan.md": "1"},
                {CODE: "2"},
            ],
            id="two changes",
        ),
        pytest.param([{"docs/spec.md": "1"}, {INTENT: DRAFT}], id="docs only"),
    ],
)
def test_passes_when_the_phases_are_in_order(commits):
    for files in commits:
        commit(files)
    assert main() == 0


def test_a_small_change_needs_a_reason():
    commit({CODE: "1"}, "Fix a typo\n\nNo-intent: typo in a label")
    assert main() == 0
    commit({CODE: "2"}, "Fix a typo\n\nNo-intent:\n\nSigned-off-by: Jane Doe")
    assert main() == 1


def test_a_reason_covers_only_its_own_commit(capsys):
    commit({CODE: "1"}, "Fix a typo\n\nNo-intent: typo in a label")
    commit({CODE: "2"}, "Add a page")
    assert main() == 1
    out = capsys.readouterr().out
    assert "(Add a page)" in out
    assert "(Fix a typo)" not in out


def test_uncommitted_code_is_ignored():
    Path("backend").mkdir()
    Path("backend/app.py").write_text("1")
    git("add", ".")
    assert main() == 0


def test_merging_master_into_the_branch_passes():
    commit({INTENT: DRAFT})
    git("switch", "-q", "master")
    commit({CODE: "1"})
    git("switch", "-q", "search")
    git("merge", "-q", "--no-edit", "master")
    assert main() == 0


def test_master_itself_passes():
    git("switch", "-q", "master")
    commit({CODE: "1"})
    assert main() == 0


def test_fails_without_a_master_to_compare_with(capsys):
    git("branch", "-q", "-D", "master")
    assert main() == 1
    assert "Can't find master" in capsys.readouterr().out
