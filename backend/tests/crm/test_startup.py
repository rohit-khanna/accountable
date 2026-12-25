import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, inspect, select

from backend.app import db, main
from backend.app.crm.tables import organizations


@pytest.fixture
def new_db(tmp_path, monkeypatch):
    """A database that doesn't exist yet."""
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/folder/new.db")
    db.reset_engine()


def start():
    with TestClient(main.app):
        pass


def count(table) -> int:
    with db.get_engine().connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_a_new_database_gets_tables_and_sample_data_once(new_db):
    start()
    assert count(organizations) == 20
    with db.get_engine().begin() as conn:
        # Children first, as `npm run empty` does, since bills point at organizations.
        for table in reversed(db.metadata.sorted_tables):
            conn.execute(delete(table))
    start()
    assert count(organizations) == 0


def test_a_failed_start_leaves_no_tables_behind(new_db, monkeypatch):
    def broken_seed(conn):
        conn.execute(organizations.delete())
        raise RuntimeError("the connection dropped")

    with monkeypatch.context() as patch:
        patch.setattr(main, "seed", broken_seed)
        with pytest.raises(RuntimeError, match="the connection dropped"):
            start()
    assert inspect(db.get_engine()).get_table_names() == []
    start()
    assert count(organizations) == 20


@pytest.mark.parametrize("name", ["DATABASE_URL", "SUPABASE_URL"])
def test_a_missing_setting_stops_the_app(monkeypatch, name):
    db.reset_engine()
    monkeypatch.delenv(name)
    with pytest.raises(RuntimeError, match=name):
        start()
