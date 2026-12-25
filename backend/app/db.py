"""Database engine, migrations and the columns every table has (SQLAlchemy Core). Each area defines its own tables."""

from pathlib import Path
from typing import Annotated

from alembic import command
from alembic.config import Config
from fastapi import Depends
from sqlalchemy import (
    Column,
    DateTime,
    Integer,
    MetaData,
    String,
    create_engine,
    event,
)
from sqlalchemy.engine import Connection, Engine

from . import settings

PYPROJECT = Path(__file__).resolve().parents[2] / "pyproject.toml"
# Supabase's session pooler allows only a few connections, shared by every running copy of the app.
MAX_CONNECTIONS = 5

metadata = MetaData()

# Names in lower case, for search, sorting and duplicate checks. Postgres would sort them by the rules
# of a language; "C" sorts them by character, as SQLite does.
NameKey = String().with_variant(String(collation="C"), "postgresql")


def id_column():
    return Column("id", Integer, primary_key=True)


def created_column():
    return Column("created_at", DateTime, nullable=False)


def people_columns():
    """Who added the record, who last changed it, and a version that goes up by one with each change."""
    return (
        Column("added_by", String, nullable=False),
        Column("changed_by", String, nullable=False),
        Column("version", Integer, nullable=False, default=1),
    )


def _foreign_keys_on(dbapi_connection, _record):
    # Run before any transaction starts: SQLite ignores this setting inside one.
    dbapi_connection.execute("PRAGMA foreign_keys=ON")


def _begin_immediate(conn: Connection) -> None:
    """SQLite takes its write lock at a transaction's first write. Two requests that read and then write would each
    wait for the other, so SQLite refuses one at once. Taking the lock at the start makes them wait in turn, as
    Postgres's row locks do. Reads wait in turn too, which is fine for SQLite's use here: development and tests."""
    conn.exec_driver_sql("BEGIN IMMEDIATE")


def _create_engine() -> Engine:
    url = settings.database_url()
    if url.get_backend_name() != "sqlite":
        return create_engine(url, pool_size=MAX_CONNECTIONS, max_overflow=0, pool_pre_ping=True)
    if url.database:
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    # The driver starts no transaction of its own, so _begin_immediate starts each one. Creating tables is part of
    # it too, so a failed start leaves nothing behind.
    engine = create_engine(url, connect_args={"isolation_level": None})
    event.listen(engine, "connect", _foreign_keys_on)
    event.listen(engine, "begin", _begin_immediate)
    return engine


_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = _create_engine()
    return _engine


def reset_engine() -> None:
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def migrate(conn: Connection) -> None:
    """Bring the tables up to date, inside the caller's transaction."""
    config = Config(toml_file=PYPROJECT)
    config.attributes["connection"] = conn
    command.upgrade(config, "head")


def get_conn():
    """FastAPI dependency: one transaction per request."""
    with get_engine().begin() as conn:
        yield conn


# "function" saves the transaction before the reply is sent, so the next request always sees the change.
DbConn = Annotated[Connection, Depends(get_conn, scope="function")]
