"""The money area's own tables (SQLAlchemy Core). Each feature defines its tables in its own folder."""

from sqlalchemy import Column, DateTime, Integer, LargeBinary, String, Table

from ..db import id_column, metadata, people_columns

# One row for each kind of document, holding the last number given.
document_counters = Table(
    "document_counters",
    metadata,
    Column("kind", String, primary_key=True),
    Column("last_number", Integer, nullable=False),
)

# The id of the one row of document_style.
STYLE_ID = 1

# How quotes and invoices look: one row, shared by both.
document_style = Table(
    "document_style",
    metadata,
    id_column(),
    Column("design", String, nullable=False),
    Column("accent", String, nullable=False),
    # The logo's bytes, kept in the database since Render's disk doesn't keep files.
    Column("logo", LargeBinary),
    Column("logo_type", String),
    Column("changed_at", DateTime, nullable=False),
    *people_columns(),
)
