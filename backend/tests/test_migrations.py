import io

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

# main loads every area's tables onto the metadata, even when this file runs alone.
from backend.app import db, main  # noqa: F401


@pytest.fixture
def postgres_sql() -> str:
    """The SQL the migrations would run on Postgres, as text."""
    output = io.StringIO()
    command.upgrade(Config(toml_file=db.PYPROJECT, output_buffer=output), "head", sql=True)
    return output.getvalue()


def one_line(sql: str) -> str:
    return " ".join(sql.split())


def test_migrated_tables_match_the_ones_in_the_code(conn):
    assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []


# Columns a later migration adds to a table, with the SQL Postgres is told for each.
ADDED_LATER = {
    "organizations": {"type": "type VARCHAR DEFAULT 'customer' NOT NULL"},
}


def test_postgres_tables_match_the_ones_in_the_code(postgres_sql):
    """SQLite ignores sizes and sort rules, so compare what Postgres is told too. A column added by a later
    migration is taken out of the table it is compared with, and its ALTER TABLE is checked on its own."""
    sql = one_line(postgres_sql)
    for table in db.metadata.sorted_tables:
        wanted = one_line(str(CreateTable(table).compile(dialect=postgresql.dialect())))
        for column in ADDED_LATER.get(table.name, {}).values():
            assert f"ALTER TABLE {table.name} ADD COLUMN {column}" in sql
            wanted = wanted.replace(f", {column}", "")
        assert wanted in sql


def test_every_postgres_table_has_row_level_security(postgres_sql):
    for table in [*db.metadata.tables, "alembic_version"]:
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in postgres_sql
    assert "CREATE POLICY" not in postgres_sql


def test_organizations_from_before_types_become_customers(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    config = Config(toml_file=db.PYPROJECT)
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0004")
        conn.execute(
            text(
                "INSERT INTO organizations (name, name_key, time_zone, created_at, added_by, changed_by, version) "
                "VALUES ('Acme Corp', 'acme corp', 'America/New_York', '2026-01-01', 'a@example.com', "
                "'a@example.com', 1)"
            )
        )
        command.upgrade(config, "head")
        assert conn.execute(text("SELECT type FROM organizations")).scalar() == "customer"
    engine.dispose()
