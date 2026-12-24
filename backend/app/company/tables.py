"""The company settings' table (SQLAlchemy Core). It always holds one row, the team's settings."""

from sqlalchemy import Column, DateTime, Integer, String, Table, Text

from ..db import created_column, id_column, metadata, people_columns

# The id of the one row.
SETTINGS_ID = 1

company_settings = Table(
    "company_settings",
    metadata,
    id_column(),
    Column("name", String, nullable=False),
    Column("address", Text),
    Column("email", String),
    Column("phone", String),
    Column("tax_label", String),
    # Thousandths of a percent, so 8.875% is 8875 and no rate is ever rounded.
    Column("tax_rate_thousandths", Integer, nullable=False),
    Column("payment_terms_days", Integer, nullable=False),
    Column("quote_prefix", String, nullable=False),
    Column("invoice_prefix", String, nullable=False),
    created_column(),
    Column("changed_at", DateTime, nullable=False),
    *people_columns(),
)
