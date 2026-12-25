"""Add the organization's type, and create the bills table"""

import sqlalchemy as sa
from alembic import op

name_key = sa.String().with_variant(sa.String(collation="C"), "postgresql")

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Existing organizations become customers. Real suppliers are changed by hand.
    op.add_column("organizations", sa.Column("type", sa.String(), nullable=False, server_default="customer"))
    op.create_table(
        "bills",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False
        ),
        sa.Column("number", sa.String(), nullable=False),
        sa.Column("number_key", name_key, nullable=False),
        sa.Column("bill_date", sa.Date(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("amount_cents", sa.BigInteger(), nullable=False),
        sa.Column("tax_cents", sa.BigInteger(), nullable=False),
        sa.Column("category", sa.String(), nullable=False),
        sa.Column("notes", sa.Text()),
        sa.Column("paid_date", sa.Date()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("added_by", sa.String(), nullable=False),
        sa.Column("changed_by", sa.String(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.UniqueConstraint("organization_id", "number_key", name="bills_number_per_supplier"),
    )
    if op.get_context().dialect.name == "postgresql":
        # Closes Supabase's own web API to the table, as in 0001.
        op.execute("ALTER TABLE bills ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("bills")
    op.drop_column("organizations", "type")
