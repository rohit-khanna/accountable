"""Create the quotes and their lines"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

name_key = sa.String().with_variant(sa.String(collation="C"), "postgresql")


def upgrade() -> None:
    op.create_table(
        "quotes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("number", sa.String(), nullable=False),
        sa.Column("number_key", name_key, nullable=False, unique=True),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("created_on", sa.Date(), nullable=False),
        sa.Column("valid_until", sa.Date(), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("subtotal_cents", sa.BigInteger(), nullable=False),
        sa.Column("sent_at", sa.DateTime()),
        sa.Column("sent_by", sa.String()),
        sa.Column("decided_at", sa.DateTime()),
        sa.Column("decided_by", sa.String()),
        sa.Column("kept", sa.JSON()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("added_by", sa.String(), nullable=False),
        sa.Column("changed_by", sa.String(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
    )
    accepted = sa.text("status = 'accepted'")
    op.create_index(
        "quotes_one_accepted_per_deal",
        "quotes",
        ["deal_id"],
        unique=True,
        postgresql_where=accepted,
        sqlite_where=accepted,
    )
    op.create_table(
        "quote_lines",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("quote_id", sa.Integer(), sa.ForeignKey("quotes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("unit_price_cents", sa.BigInteger(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        # Closes Supabase's own web API to the tables, as in 0001.
        op.execute("ALTER TABLE quotes ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE quote_lines ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("quote_lines")
    op.drop_index("quotes_one_accepted_per_deal", "quotes")
    op.drop_table("quotes")
