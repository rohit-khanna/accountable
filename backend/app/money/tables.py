"""The money area's own tables (SQLAlchemy Core). Each feature defines its tables in its own folder."""

from sqlalchemy import Column, Integer, String, Table

from ..db import metadata

# One row for each kind of document, holding the last number given.
document_counters = Table(
    "document_counters",
    metadata,
    Column("kind", String, primary_key=True),
    Column("last_number", Integer, nullable=False),
)
