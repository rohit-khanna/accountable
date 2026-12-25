"""What bills plug into the app: their routes, messages, delete blocker, organization check and sample data."""

from sqlalchemy import Connection, func, select

from ...hooks import DeleteBlocker
from ...records import ApiError
from ..feature import Feature
from . import routes
from .sample_data import seed
from .schemas import FRIENDLY
from .tables import bills


def _count_bills(conn: Connection, kind: str, record_id: int) -> int:
    """An organization's bills stop it being deleted. A bill never belongs to a deal."""
    if kind != "organization":
        return 0
    return conn.execute(select(func.count()).where(bills.c.organization_id == record_id)).scalar_one()


def _must_stay_a_supplier(conn: Connection, before: dict, after: dict) -> None:
    if after["type"] == "customer" and _count_bills(conn, "organization", before["id"]):
        raise ApiError(409, f"{before['name']} has bills, so it must stay a supplier.", "type")


FEATURE = Feature(
    routers=[routes.router],
    friendly=FRIENDLY,
    delete_blockers=[DeleteBlocker("bill", "bills", _count_bills)],
    organization_checks=[_must_stay_a_supplier],
    tables=[bills],
    seed=seed,
)
