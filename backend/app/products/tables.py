"""The products area's tables (SQLAlchemy Core)."""

from sqlalchemy import BigInteger, Boolean, Column, String, Table, Text

from ..db import NameKey, created_column, id_column, metadata, people_columns

products = Table(
    "products",
    metadata,
    id_column(),
    Column("name", String, nullable=False),
    Column("name_key", NameKey, nullable=False, unique=True),
    Column("description", Text),
    # Whole cents, so $49.50 is 4950 and no amount is ever rounded.
    Column("price_cents", BigInteger, nullable=False),
    Column("archived", Boolean, nullable=False, default=False),
    created_column(),
    *people_columns(),
)
