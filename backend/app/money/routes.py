"""The money area's shared routes."""

from fastapi import APIRouter

from ..db import DbConn
from ..hooks import hooks
from .amounts import totals
from .schemas import TotalsIn

router = APIRouter(prefix="/money", tags=["money"])


@router.post("/totals")
def work_out_totals(body: TotalsIn, conn: DbConn):
    """The totals for a live preview, so the browser never works out an amount itself."""
    rate = body.tax_rate_thousandths
    if rate is None:
        rate = hooks.lookups.company(conn)["tax_rate_thousandths"]
    return totals(((line.quantity, line.unit_price_cents) for line in body.lines), rate)
