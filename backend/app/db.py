"""Database engine and tables (SQLAlchemy Core)."""

import os
from pathlib import Path
from typing import Annotated

from fastapi import Depends
from sqlalchemy import (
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

metadata = MetaData()


def _id():
    return Column("id", Integer, primary_key=True)


def _created():
    return Column("created_at", DateTime, nullable=False)


organizations = Table(
    "organizations",
    metadata,
    _id(),
    Column("name", String, nullable=False),
    Column("name_key", String, nullable=False, unique=True),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("time_zone", String, nullable=False),
    _created(),
)

contacts = Table(
    "contacts",
    metadata,
    _id(),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("email_key", String, unique=True),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String, nullable=False),
    _created(),
)

deals = Table(
    "deals",
    metadata,
    _id(),
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("planned_close_date", Date),
    Column("actual_close_date", Date),
    Column("main_contact_id", ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("reopened_from_id", ForeignKey("deals.id", ondelete="SET NULL")),
    Column("position", Integer, nullable=False, default=0),
    Column("stage_changed_at", DateTime),
    Column("furthest_stage", String, nullable=False),
    _created(),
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
)


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB", "data/accountable.db"))


@event.listens_for(Engine, "connect")
def _foreign_keys_on(dbapi_conn, _record):
    cursor = dbapi_conn.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        path = db_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{path}")
    return _engine


def reset_engine() -> None:
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def create_tables() -> None:
    metadata.create_all(get_engine())


def get_conn():
    """FastAPI dependency: one transaction per request."""
    with get_engine().begin() as conn:
        yield conn


DbConn = Annotated[Connection, Depends(get_conn)]
