"""The invoices' tables (SQLAlchemy Core)."""

from sqlalchemy import BigInteger, Column, Date, DateTime, ForeignKey, Integer, String, Table, Text

from ...db import NameKey, created_column, id_column, metadata, people_columns
from ..lines import line_columns


def _deleted_columns() -> tuple[Column, ...]:
    """A soft delete: the row stays, hidden and left out of every figure."""
    return (Column("deleted_at", DateTime), Column("deleted_by", String))


invoices = Table(
    "invoices",
    metadata,
    id_column(),
    # RESTRICT: a deal or organization with invoices can't be deleted, and the delete dialog says why.
    Column("deal_id", ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False),
    Column("status", String, nullable=False),
    # Both null until the invoice is issued. number_key is the number in lower case, for search.
    Column("number", String),
    Column("number_key", NameKey, unique=True),
    Column("note", Text),
    Column("issue_date", Date),
    Column("due_date", Date),
    Column("subtotal_cents", BigInteger, nullable=False),
    # Kept when the invoice is issued, so a later change in Settings doesn't change it. Null for a draft.
    Column("tax_label", String),
    Column("tax_rate_thousandths", Integer),
    Column("tax_cents", BigInteger),
    Column("total_cents", BigInteger),
    Column("company_name", String),
    Column("company_address", Text),
    Column("company_email", String),
    Column("company_phone", String),
    Column("organization_name", String),
    Column("deal_name", String),
    created_column(),
    *people_columns(),
    *_deleted_columns(),
)

invoice_lines = Table(
    "invoice_lines",
    metadata,
    id_column(),
    # CASCADE: a draft's lines are replaced on each save, and go with it.
    Column("invoice_id", ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False),
    *line_columns(),
)

invoice_payments = Table(
    "invoice_payments",
    metadata,
    id_column(),
    Column("invoice_id", ForeignKey("invoices.id", ondelete="RESTRICT"), nullable=False),
    Column("paid_on", Date, nullable=False),
    Column("amount_cents", BigInteger, nullable=False),
    Column("method", String, nullable=False),
    Column("reference", String),
    created_column(),
    *people_columns(),
    *_deleted_columns(),
)
