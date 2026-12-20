"""Database engine and tables (SQLAlchemy Core)."""

from pathlib import Path
from typing import Annotated

from alembic import command
from alembic.config import Config
from fastapi import Depends
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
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


def _id():
    return Column("id", Integer, primary_key=True)


def _created():
    return Column("created_at", DateTime, nullable=False)


def _people():
    """Who added the record, who last changed it, and a version that goes up by one with each change."""
    return (
        Column("added_by", String, nullable=False),
        Column("changed_by", String, nullable=False),
        Column("version", Integer, nullable=False, default=1),
    )


organizations = Table(
    "organizations",
    metadata,
    _id(),
    Column("name", String, nullable=False),
    Column("name_key", NameKey, nullable=False, unique=True),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("time_zone", String, nullable=False),
    _created(),
    *_people(),
)

contacts = Table(
    "contacts",
    metadata,
    _id(),
    Column("name", String, nullable=False),
    Column("name_key", NameKey, nullable=False),
    Column("email", String),
    Column("email_key", String, unique=True),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String, nullable=False),
    _created(),
    *_people(),
)

deals = Table(
    "deals",
    metadata,
    _id(),
    Column("name", String, nullable=False),
    Column("name_key", NameKey, nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
    Column("stage", String, nullable=False),
    Column("value", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("planned_close_date", Date),
    Column("actual_close_date", Date),
    Column("main_contact_id", ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("reopened_from_id", ForeignKey("deals.id", ondelete="SET NULL")),
    Column("position", Integer, nullable=False, default=0),
    Column("stage_changed_at", DateTime),
    Column("furthest_stage", String, nullable=False),
    _created(),
    *_people(),
)

activities = Table(
    "activities",
    metadata,
    _id(),
    Column("kind", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    _created(),
    *_people(),
)


def _foreign_keys_on(dbapi_connection, _record):
    # SQLite ignores this setting inside a transaction, so step out of one to set it.
    dbapi_connection.autocommit = True
    dbapi_connection.execute("PRAGMA foreign_keys=ON")
    dbapi_connection.autocommit = False


def _create_engine() -> Engine:
    url = settings.database_url()
    if url.get_backend_name() != "sqlite":
        return create_engine(url, pool_size=MAX_CONNECTIONS, max_overflow=0, pool_pre_ping=True)
    if url.database:
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    # With autocommit off, creating tables is part of the transaction too, so a failed start leaves nothing behind.
    engine = create_engine(url, connect_args={"autocommit": False})
    event.listen(engine, "connect", _foreign_keys_on)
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
