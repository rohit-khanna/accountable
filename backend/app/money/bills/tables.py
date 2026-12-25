"""The bills table (SQLAlchemy Core)."""

from sqlalchemy import BigInteger, Column, Date, ForeignKey, String, Table, Text, UniqueConstraint

from ...db import NameKey, created_column, id_column, metadata, people_columns

bills = Table(
    "bills",
    metadata,
    id_column(),
    # The supplier. RESTRICT, since the bills' delete blocker stops an organization with bills being deleted.
    Column("organization_id", ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False),
    # The supplier's own number for the bill, and the same in lower case with no spaces at either end.
    Column("number", String, nullable=False),
    Column("number_key", NameKey, nullable=False),
    Column("bill_date", Date, nullable=False),
    Column("due_date", Date, nullable=False),
    # Whole cents. The total is the two added up, worked out when a bill is read.
    Column("amount_cents", BigInteger, nullable=False),
    Column("tax_cents", BigInteger, nullable=False),
    Column("category", String, nullable=False),
    Column("notes", Text),
    # Empty while the bill is unpaid.
    Column("paid_date", Date),
    created_column(),
    *people_columns(),
    UniqueConstraint("organization_id", "number_key", name="bills_number_per_supplier"),
)
