"""Create the company settings table, with its one row"""

from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    table = op.create_table(
        "company_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("address", sa.Text()),
        sa.Column("email", sa.String()),
        sa.Column("phone", sa.String()),
        sa.Column("tax_label", sa.String()),
        sa.Column("tax_rate_thousandths", sa.Integer(), nullable=False),
        sa.Column("payment_terms_days", sa.Integer(), nullable=False),
        sa.Column("quote_prefix", sa.String(), nullable=False),
        sa.Column("invoice_prefix", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("changed_at", sa.DateTime(), nullable=False),
        sa.Column("added_by", sa.String(), nullable=False),
        sa.Column("changed_by", sa.String(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
    )
    # The defaults are written here, not taken from the app, so this migration never changes.
    now = datetime.now(UTC).replace(tzinfo=None, microsecond=0)
    op.bulk_insert(
        table,
        [
            {
                "id": 1,
                "name": "My company",
                "tax_rate_thousandths": 0,
                "payment_terms_days": 30,
                "quote_prefix": "QT-",
                "invoice_prefix": "INV-",
                "created_at": now,
                "changed_at": now,
                "added_by": "Accountable",
                "changed_by": "Accountable",
                "version": 1,
            }
        ],
    )
    if op.get_context().dialect.name == "postgresql":
        # Closes Supabase's own web API to the table, as in 0001.
        op.execute("ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("company_settings")
