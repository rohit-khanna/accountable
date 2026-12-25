"""The CRM's tables (SQLAlchemy Core)."""

from sqlalchemy import BigInteger, Boolean, Column, Date, DateTime, ForeignKey, Integer, String, Table, Text

from ..db import NameKey, created_column, id_column, metadata, people_columns

organizations = Table(
    "organizations",
    metadata,
    id_column(),
    Column("name", String, nullable=False),
    Column("name_key", NameKey, nullable=False, unique=True),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("time_zone", String, nullable=False),
    # customer, supplier or both. See ORGANIZATION_TYPES in rules.py.
    Column("type", String, nullable=False, server_default="customer"),
    created_column(),
    *people_columns(),
)

contacts = Table(
    "contacts",
    metadata,
    id_column(),
    Column("name", String, nullable=False),
    Column("name_key", NameKey, nullable=False),
    Column("email", String),
    Column("email_key", String, unique=True),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String, nullable=False),
    created_column(),
    *people_columns(),
)

deals = Table(
    "deals",
    metadata,
    id_column(),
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
    created_column(),
    *people_columns(),
)

activities = Table(
    "activities",
    metadata,
    id_column(),
    Column("kind", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    created_column(),
    *people_columns(),
)
