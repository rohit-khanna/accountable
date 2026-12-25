"""The quotes' tables (SQLAlchemy Core)."""

from sqlalchemy import JSON, BigInteger, Column, Date, DateTime, ForeignKey, Index, String, Table, Text

from ...db import NameKey, created_column, id_column, metadata, people_columns
from ..lines import line_columns

quotes = Table(
    "quotes",
    metadata,
    id_column(),
    Column("number", String, nullable=False),
    Column("number_key", NameKey, nullable=False, unique=True),
    # RESTRICT: a quote is never deleted, so its deal can't be either.
    Column("deal_id", ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False),
    Column("status", String, nullable=False),
    Column("created_on", Date, nullable=False),
    Column("valid_until", Date, nullable=False),
    Column("note", Text),
    Column("subtotal_cents", BigInteger, nullable=False),
    Column("sent_at", DateTime),
    Column("sent_by", String),
    Column("decided_at", DateTime),
    Column("decided_by", String),
    # What the quote keeps when it is sent (see records.kept_details). None while it is a draft.
    Column("kept", JSON),
    created_column(),
    *people_columns(),
)

# The last guard against a deal with two accepted quotes. The accept route locks the deal first.
Index(
    "quotes_one_accepted_per_deal",
    quotes.c.deal_id,
    unique=True,
    postgresql_where=quotes.c.status == "accepted",
    sqlite_where=quotes.c.status == "accepted",
)

quote_lines = Table(
    "quote_lines",
    metadata,
    id_column(),
    Column("quote_id", ForeignKey("quotes.id", ondelete="CASCADE"), nullable=False),
    *line_columns(),
)
