import pytest
from sqlalchemy import func, inspect, make_url, select

from backend.app import commands, db
from backend.app.sample import confirm_wipe

POSTGRES = make_url("postgresql+psycopg://postgres.abcdefghij:hunter2@pooler.example.com:5432/postgres")


def answer(monkeypatch, reply):
    """Type a reply at the question, or have no keyboard."""

    def ask(question=""):
        print(question)
        if reply is None:
            raise EOFError
        return reply

    monkeypatch.setattr("builtins.input", ask)


def counts(conn) -> dict[str, int]:
    """How many rows each area's table has."""
    return {t.name: conn.execute(select(func.count()).select_from(t)).scalar_one() for t in db.metadata.sorted_tables}


def test_sqlite_does_not_ask(monkeypatch):
    answer(monkeypatch, None)
    assert confirm_wipe(make_url("sqlite:///data/test.db"), "Sure?")


def test_the_question_names_the_project_and_never_the_password(monkeypatch, capsys):
    answer(monkeypatch, "abcdefghij")
    assert confirm_wipe(POSTGRES, "This deletes everything.")
    shown = capsys.readouterr().out
    assert "This deletes everything." in shown
    assert "abcdefghij" in shown and "pooler.example.com" in shown and "hunter2" not in shown


@pytest.mark.parametrize("command", ["seed", "empty"])
@pytest.mark.parametrize("reply", ["yes", "", None])
def test_anything_else_stops_before_connecting(monkeypatch, command, reply):
    answer(monkeypatch, reply)
    monkeypatch.setenv("DATABASE_URL", POSTGRES.render_as_string(hide_password=False))
    monkeypatch.setattr(commands, "get_engine", lambda: pytest.fail("it connected"))
    with pytest.raises(SystemExit, match="Nothing was changed"):
        commands.main([command])


@pytest.mark.parametrize("args", [[], ["wipe"], ["seed", "empty"]])
def test_an_unknown_command_says_how_to_use_it(args):
    with pytest.raises(SystemExit, match="seed|empty"):
        commands.main(args)


def test_seeding_a_new_sqlite_file_makes_its_tables(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/new.db")
    db.reset_engine()
    commands.main(["seed"])
    assert "Sample data loaded" in capsys.readouterr().out


def test_empty_deletes_every_record_and_keeps_the_tables(conn, capsys):
    commands.seed(conn)
    assert all(counts(conn).values())
    conn.commit()
    commands.main(["empty"])
    assert "Every record deleted" in capsys.readouterr().out
    with db.get_engine().connect() as after:
        left = counts(after)
        # The company settings and the document style always exist, so empty puts their defaults back.
        assert left.pop("company_settings") == 1
        assert left.pop("document_style") == 1
        assert set(left.values()) == {0}
        settings = db.metadata.tables["company_settings"]
        assert after.execute(select(settings.c.name)).scalar_one() == "My company"
        style = db.metadata.tables["document_style"]
        assert after.execute(select(style.c.design, style.c.logo)).one() == ("classic", None)
        assert "alembic_version" in inspect(after).get_table_names()
