"""The money area's shared routes: live totals and the Documents panel."""

import base64
import binascii
from datetime import timedelta

from fastapi import APIRouter, Response

from .. import timezones
from ..auth import CurrentUser
from ..db import DbConn
from ..hooks import hooks
from ..records import ApiError, check_version, not_found, now_naive, save_change
from .amounts import totals
from .document import MoneyDocument, format_date, lines_and_totals
from .schemas import DocumentStyleEdit, TotalsIn
from .style import LOGO_TYPE_MESSAGE, check_logo, document_style_for, get_style, logo_bytes
from .tables import STYLE_ID, document_style

router = APIRouter(prefix="/money", tags=["money"])

# The lines of the sample invoice the Documents panel shows.
SAMPLE_LINES = [
    {"name": "Platform license", "description": "One user for one year", "quantity": 10, "unit_price_cents": 120_000},
    {"name": "Training day", "description": None, "quantity": 1, "unit_price_cents": 185_000},
]
SAMPLE_PAID_CENTS = 500_000


@router.post("/totals")
def work_out_totals(body: TotalsIn, conn: DbConn):
    """The totals for a live preview, so the browser never works out an amount itself."""
    rate = body.tax_rate_thousandths
    if rate is None:
        rate = hooks.lookups.company(conn)["tax_rate_thousandths"]
    return totals(((line.quantity, line.unit_price_cents) for line in body.lines), rate)


@router.get("/document-style")
def read_document_style(conn: DbConn):
    return get_style(conn)


def _decode_logo(text: str) -> bytes:
    try:
        return base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError) as error:
        raise ApiError(422, LOGO_TYPE_MESSAGE, "logo") from error


@router.put("/document-style")
def update_document_style(body: DocumentStyleEdit, conn: DbConn, person: CurrentUser):
    check_version(conn, get_style(conn), body.version, get_style)
    values: dict = {"design": body.design, "accent": body.accent, "changed_at": now_naive()}
    if "logo" in body.model_fields_set:
        if body.logo is None:
            values |= {"logo": None, "logo_type": None}
        else:
            data = _decode_logo(body.logo)
            values |= {"logo": data, "logo_type": check_logo(data)}
    save_change(conn, document_style, STYLE_ID, person, values, get_style, body.version)
    return get_style(conn)


@router.get("/document-style/logo")
def read_logo(conn: DbConn):
    found = logo_bytes(conn)
    if found is None:
        raise not_found("logo")
    data, media_type = found
    # The address doesn't change with the logo, so the browser must not keep an old one.
    return Response(data, media_type=media_type, headers={"Cache-Control": "no-store"})


@router.get("/document-style/sample")
def sample_document(conn: DbConn) -> MoneyDocument:
    """A sample invoice for the company, for the Documents panel to draw in the chosen style."""
    company = hooks.lookups.company(conn)
    lines, document_totals = lines_and_totals(SAMPLE_LINES, company["tax_label"], company["tax_rate_thousandths"])
    total = document_totals["total_cents"]
    # The sample has no customer, so its dates are in the app's default zone.
    today = timezones.today_in(None)
    due = today + timedelta(days=company["payment_terms_days"])
    return {
        "kind": "INVOICE",
        "number": f"{company['invoice_prefix']}0042",
        "dates": [{"label": "Issued", "value": format_date(today)}, {"label": "Due", "value": format_date(due)}],
        "company": {name: company[name] for name in ("name", "address", "email", "phone")},
        "customer": {"name": "Acme Corp", "detail": "Acme renewal"},
        "lines": lines,
        "totals": document_totals,
        "mark": "PART PAID",
        "paid": {"paid_cents": SAMPLE_PAID_CENTS, "owed_cents": total - SAMPLE_PAID_CENTS},
        "style": document_style_for(conn),
        "footer": "Thank you for your business.",
    }
