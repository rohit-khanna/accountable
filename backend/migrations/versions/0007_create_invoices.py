"""Create the invoices, their lines and payments, and the document style"""

from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

# Written here, not imported, because a migration must not change when the app's code does.
DEFAULT_DESIGN = "classic"
DEFAULT_ACCENT = "#036B50"
APP_NAME = "Accountable"

number_key = sa.String().with_variant(sa.String(collation="C"), "postgresql")


def _people() -> list[sa.Column]:
    return [
        sa.Column("added_by", sa.String(), nullable=False),
        sa.Column("changed_by", sa.String(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
    ]


def _deleted() -> list[sa.Column]:
    return [sa.Column("deleted_at", sa.DateTime()), sa.Column("deleted_by", sa.String())]


def upgrade() -> None:
    op.create_table(
        "invoices",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False),
        sa.Column(
            "organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False
        ),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("number", sa.String()),
        sa.Column("number_key", number_key, unique=True),
        sa.Column("note", sa.Text()),
        sa.Column("issue_date", sa.Date()),
        sa.Column("due_date", sa.Date()),
        sa.Column("subtotal_cents", sa.BigInteger(), nullable=False),
        sa.Column("tax_label", sa.String()),
        sa.Column("tax_rate_thousandths", sa.Integer()),
        sa.Column("tax_cents", sa.BigInteger()),
        sa.Column("total_cents", sa.BigInteger()),
        sa.Column("company_name", sa.String()),
        sa.Column("company_address", sa.Text()),
        sa.Column("company_email", sa.String()),
        sa.Column("company_phone", sa.String()),
        sa.Column("organization_name", sa.String()),
        sa.Column("deal_name", sa.String()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        *_people(),
        *_deleted(),
    )
    op.create_table(
        "invoice_lines",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("invoice_id", sa.Integer(), sa.ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("unit_price_cents", sa.BigInteger(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
    )
    op.create_table(
        "invoice_payments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("invoice_id", sa.Integer(), sa.ForeignKey("invoices.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("paid_on", sa.Date(), nullable=False),
        sa.Column("amount_cents", sa.BigInteger(), nullable=False),
        sa.Column("method", sa.String(), nullable=False),
        sa.Column("reference", sa.String()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        *_people(),
        *_deleted(),
    )
    style = op.create_table(
        "document_style",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("design", sa.String(), nullable=False),
        sa.Column("accent", sa.String(), nullable=False),
        sa.Column("logo", sa.LargeBinary()),
        sa.Column("logo_type", sa.String()),
        sa.Column("changed_at", sa.DateTime(), nullable=False),
        *_people(),
    )
    now = datetime.now(UTC).replace(tzinfo=None)
    op.bulk_insert(
        style,
        [
            {
                "id": 1,
                "design": DEFAULT_DESIGN,
                "accent": DEFAULT_ACCENT,
                "logo": None,
                "logo_type": None,
                "changed_at": now,
                "added_by": APP_NAME,
                "changed_by": APP_NAME,
                "version": 1,
            }
        ],
    )
    if op.get_context().dialect.name == "postgresql":
        # Closes Supabase's own web API to the tables, as in 0001.
        for table in ("invoices", "invoice_lines", "invoice_payments", "document_style"):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in ("document_style", "invoice_payments", "invoice_lines", "invoices"):
        op.drop_table(table)
