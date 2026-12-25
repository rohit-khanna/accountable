"""What invoices plug into the app."""

from sqlalchemy import Connection, func, select

from ...hooks import DeleteBlocker
from ..feature import Feature
from . import rules
from .routes import router
from .sample_data import seed
from .schemas import FRIENDLY
from .search import find_invoices
from .tables import invoice_lines, invoice_payments, invoices


def _count(conn: Connection, kind: str, record_id: int, deleted: bool) -> int:
    """A deal's or organization's invoices, either those not deleted or the deleted drafts, which stay in the
    database and still point at them."""
    column = invoices.c.deal_id if kind == "deal" else invoices.c.organization_id
    gone = invoices.c.deleted_at.is_not(None) if deleted else invoices.c.deleted_at.is_(None)
    return conn.execute(select(func.count()).where(column == record_id, gone)).scalar_one()


FEATURE = Feature(
    routers=[router],
    search_groups={"invoices": find_invoices},
    friendly=FRIENDLY,
    delete_blockers=[
        DeleteBlocker("invoice", "invoices", lambda conn, kind, record_id: _count(conn, kind, record_id, False)),
        DeleteBlocker(
            "deleted draft invoice",
            "deleted draft invoices",
            lambda conn, kind, record_id: _count(conn, kind, record_id, True),
        ),
    ],
    deal_checks=[rules.check_deal_change],
    tables=[invoice_payments, invoice_lines, invoices],
    seed=seed,
)
