"""Create the document counters, which give quotes and invoices their numbers"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

# Written here, not imported, because a migration must not change when the app's code does.
KINDS = ("quote", "invoice")


def upgrade() -> None:
    table = op.create_table(
        "document_counters",
        sa.Column("kind", sa.String(), primary_key=True),
        sa.Column("last_number", sa.Integer(), nullable=False),
    )
    op.bulk_insert(table, [{"kind": kind, "last_number": 0} for kind in KINDS])
    if op.get_context().dialect.name == "postgresql":
        # Closes Supabase's own web API to the table, as in 0001.
        op.execute("ALTER TABLE document_counters ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("document_counters")
