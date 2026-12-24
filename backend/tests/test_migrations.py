import io

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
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


def test_postgres_tables_match_the_ones_in_the_code(postgres_sql):
    """SQLite ignores sizes and sort rules, so compare what Postgres is told too. Once a second migration
    changes a table, this needs a real Postgres or a comparison of the result."""
    for table in db.metadata.sorted_tables:
        wanted = str(CreateTable(table).compile(dialect=postgresql.dialect()))
        assert one_line(wanted) in one_line(postgres_sql)


def test_every_postgres_table_has_row_level_security(postgres_sql):
    for table in [*db.metadata.tables, "alembic_version"]:
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in postgres_sql
    assert "CREATE POLICY" not in postgres_sql
