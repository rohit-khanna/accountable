"""The invoices' routes: drafts, issuing, payments, voiding and the PDF. See docs/specs/invoices.md."""

from datetime import timedelta

from fastapi import APIRouter, Response
from sqlalchemy import Connection, delete, func, insert, select, update

from ... import timezones
from ...auth import CurrentUser
from ...db import DbConn
from ...hooks import hooks
from ...records import ApiError, change_marks, check_version, now_naive, save_change
from ..amounts import tax_cents, totals
from ..document import format_cents, format_date
from ..lines import line_from_product
from ..numbers import INVOICE, format_number, next_number
from ..pdf import render_pdf
from ..style import logo_bytes
from . import rules
from .dashboard import dashboard_figures
from .document import invoice_document
from .records import get_invoice, invoice_list, load_row, paid_by_invoice
from .schemas import InvoiceEdit, InvoiceForm, InvoiceNew, PaymentIn
from .tables import invoice_lines, invoice_payments, invoices

router = APIRouter(prefix="/invoices", tags=["invoices"])

ONLY_DRAFT_MESSAGE = "Only a draft invoice can be changed."
ONLY_WON_MESSAGE = "Only a won deal can have invoices."


def _won_deal(conn: Connection, deal_id: int) -> dict:
    """The deal, held until the request is saved, so two saves on it check the deal's limit one after the other."""
    hooks.lookups.lock_deal(conn, deal_id)
    deal = hooks.lookups.deal(conn, deal_id)
    if deal["stage"] != "won":
        raise ApiError(409, ONLY_WON_MESSAGE, "deal_id")
    return deal


def _form_lines(conn: Connection, form: InvoiceForm) -> list[dict]:
    """Each line's values, with what isn't given taken from its product, which must be active."""
    return [
        line_from_product(conn, line.product_id, line.quantity, line.name, line.description, line.unit_price_cents)
        for line in form.lines
    ]


def _draft(conn: Connection, invoice_id: int, hold: bool = True):
    row = _hold_invoice(conn, invoice_id) if hold else load_row(conn, invoice_id)
    if row["status"] != rules.DRAFT:
        raise ApiError(409, ONLY_DRAFT_MESSAGE)
    return row


def _save_draft(conn: Connection, invoice_id: int, body: InvoiceEdit, person: str) -> list[dict]:
    """Save the draft's form, after checking the deal's limit. Gives back the saved lines."""
    row = _draft(conn, invoice_id)
    check_version(conn, row, body.version, get_invoice)
    deal = _won_deal(conn, row["deal_id"])
    lines = _form_lines(conn, body)
    subtotal = totals(((line["quantity"], line["unit_price_cents"]) for line in lines), 0)["subtotal_cents"]
    rules.check_deal_limit(conn, deal, invoice_id, subtotal)
    # The lines are replaced as a whole on each save. They aren't records anyone sees on their own.
    conn.execute(delete(invoice_lines).where(invoice_lines.c.invoice_id == invoice_id))
    if lines:
        conn.execute(
            insert(invoice_lines),
            [{**line, "invoice_id": invoice_id, "position": i} for i, line in enumerate(lines)],
        )
    values = {"note": body.note, "subtotal_cents": subtotal}
    save_change(conn, invoices, invoice_id, person, values, get_invoice, body.version)
    return lines


def _hold_invoice(conn: Connection, invoice_id: int):
    """Hold the invoice's row until the request is saved, so two requests on it are checked one after the other,
    such as two payments against the balance. An UPDATE that changes nothing takes the hold: a row lock on Postgres,
    and the write lock on SQLite. It comes first, since SQLite can't turn a read into a write while another request
    reads too. Gives back the invoice."""
    conn.execute(
        update(invoices)
        .where(invoices.c.id == invoice_id, invoices.c.deleted_at.is_(None))
        .values(version=invoices.c.version)
    )
    return load_row(conn, invoice_id)


def _paid(conn: Connection, invoice_id: int) -> int:
    return paid_by_invoice(conn, [invoice_id]).get(invoice_id, 0)


# Routes. The fixed addresses come before /{invoice_id}.


@router.get("")
def list_invoices(conn: DbConn, deal_id: int | None = None, organization_id: int | None = None):
    """Every invoice, or a deal's or organization's, with what's still owed, what's overdue and what's invoiced."""
    where = None
    if deal_id is not None:
        where = invoices.c.deal_id == deal_id
    elif organization_id is not None:
        where = invoices.c.organization_id == organization_id
    found = invoice_list(conn, where)
    owed = [invoice for invoice in found if invoice["status"] == rules.ISSUED]
    return {
        "invoices": found,
        "owed_cents": sum(invoice["owed_cents"] for invoice in owed),
        "overdue_cents": sum(invoice["owed_cents"] for invoice in owed if invoice["display_status"] == rules.OVERDUE),
        "invoiced_cents": sum(invoice["subtotal_cents"] for invoice in found if invoice["status"] != rules.VOID),
    }


@router.get("/dashboard")
def read_dashboard(conn: DbConn):
    return dashboard_figures(conn)


@router.post("", status_code=201)
def create_invoice(body: InvoiceNew, conn: DbConn, person: CurrentUser):
    """An empty draft for a won deal."""
    deal = _won_deal(conn, body.deal_id)
    invoice_id = conn.execute(
        insert(invoices)
        .values(
            deal_id=deal["id"],
            organization_id=deal["organization_id"],
            status=rules.DRAFT,
            subtotal_cents=0,
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(invoices.c.id)
    ).scalar_one()
    return get_invoice(conn, invoice_id)


@router.get("/{invoice_id}")
def read_invoice(invoice_id: int, conn: DbConn):
    return get_invoice(conn, invoice_id)


@router.put("/{invoice_id}")
def update_invoice(invoice_id: int, body: InvoiceEdit, conn: DbConn, person: CurrentUser):
    _save_draft(conn, invoice_id, body, person)
    return get_invoice(conn, invoice_id)


@router.post("/{invoice_id}/preview")
def preview_invoice(invoice_id: int, body: InvoiceForm, conn: DbConn):
    """The document of the draft's unsaved form, so the live preview shows what the backend works out."""
    row = _draft(conn, invoice_id, hold=False)
    invoice = get_invoice(conn, invoice_id)
    return invoice_document(conn, {**row, "note": body.note}, _form_lines(conn, body), invoice)


@router.post("/{invoice_id}/issue")
def issue_invoice(invoice_id: int, body: InvoiceEdit, conn: DbConn, person: CurrentUser):
    """Save the form, then give the invoice its number and dates, and keep its tax and text. One transaction, so a
    refusal gives no number away."""
    lines = _save_draft(conn, invoice_id, body, person)
    if not lines:
        raise ApiError(422, "Add at least one line before issuing.")
    row = load_row(conn, invoice_id)
    company = hooks.lookups.company(conn)
    rate = company["tax_rate_thousandths"]
    tax = tax_cents(row["subtotal_cents"], rate)
    if row["subtotal_cents"] + tax == 0:
        raise ApiError(422, "An invoice of $0.00 can't be issued.")
    deal = hooks.lookups.deal_summaries(conn, [row["deal_id"]])[row["deal_id"]]
    number = format_number(company["invoice_prefix"], next_number(conn, INVOICE))
    issue_date = timezones.today_in(deal["time_zone"])
    values = {
        "status": rules.ISSUED,
        "number": number,
        "number_key": number.casefold(),
        "issue_date": issue_date,
        "due_date": issue_date + timedelta(days=company["payment_terms_days"]),
        "tax_label": company["tax_label"],
        "tax_rate_thousandths": rate,
        "tax_cents": tax,
        "total_cents": row["subtotal_cents"] + tax,
        "company_name": company["name"],
        "company_address": company["address"],
        "company_email": company["email"],
        "company_phone": company["phone"],
        "organization_name": deal["organization_name"],
        "deal_name": deal["name"],
    }
    conn.execute(update(invoices).where(invoices.c.id == invoice_id).values(**values, **change_marks(invoices, person)))
    return get_invoice(conn, invoice_id)


@router.post("/{invoice_id}/void")
def void_invoice(invoice_id: int, conn: DbConn, person: CurrentUser):
    row = _hold_invoice(conn, invoice_id)
    if row["status"] not in (rules.ISSUED, rules.PAID):
        raise ApiError(409, "Only an issued invoice can be voided.")
    if _paid(conn, invoice_id):
        raise ApiError(409, f"{row['number']} has payments, so it can't be voided. Delete its payments first.")
    conn.execute(
        update(invoices).where(invoices.c.id == invoice_id).values(status=rules.VOID, **change_marks(invoices, person))
    )
    return get_invoice(conn, invoice_id)


@router.delete("/{invoice_id}")
def delete_invoice(invoice_id: int, conn: DbConn, person: CurrentUser):
    """A draft is hidden and left out of every figure, but stays in the database."""
    _draft(conn, invoice_id)
    conn.execute(
        update(invoices)
        .where(invoices.c.id == invoice_id)
        .values(deleted_at=now_naive(), deleted_by=person, **change_marks(invoices, person))
    )
    return {"ok": True}


@router.post("/{invoice_id}/payments", status_code=201)
def add_payment(invoice_id: int, body: PaymentIn, conn: DbConn, person: CurrentUser):
    row = _hold_invoice(conn, invoice_id)
    if row["status"] != rules.ISSUED:
        raise ApiError(409, "Payments can only be added to an issued invoice.")
    paid = _paid(conn, invoice_id)
    owed = row["total_cents"] - paid
    if not 1 <= body.amount_cents <= owed:
        message = f"Enter an amount from $0.01 to {format_cents(owed)}, what's still owed."
        raise ApiError(422, message, "amount_cents")
    zone = hooks.lookups.deal_summaries(conn, [row["deal_id"]])[row["deal_id"]]["time_zone"]
    if not row["issue_date"] <= body.paid_on <= timezones.today_in(zone):
        raise ApiError(422, f"Enter a date from {format_date(row['issue_date'])} to today.", "paid_on")
    conn.execute(
        insert(invoice_payments).values(
            invoice_id=invoice_id,
            **body.model_dump(),
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
    )
    if paid + body.amount_cents == row["total_cents"]:
        conn.execute(
            update(invoices)
            .where(invoices.c.id == invoice_id)
            .values(status=rules.PAID, **change_marks(invoices, person))
        )
    return get_invoice(conn, invoice_id)


@router.delete("/{invoice_id}/payments/{payment_id}")
def delete_payment(invoice_id: int, payment_id: int, conn: DbConn, person: CurrentUser):
    """A payment entered by mistake is hidden, the balance goes back up, and a paid invoice goes back to issued."""
    row = _hold_invoice(conn, invoice_id)
    found = conn.execute(
        select(func.count()).where(
            invoice_payments.c.id == payment_id,
            invoice_payments.c.invoice_id == invoice_id,
            invoice_payments.c.deleted_at.is_(None),
        )
    ).scalar_one()
    if not found:
        raise ApiError(404, "This payment doesn't exist. It may have been deleted.")
    conn.execute(
        update(invoice_payments)
        .where(invoice_payments.c.id == payment_id)
        .values(deleted_at=now_naive(), deleted_by=person, **change_marks(invoice_payments, person))
    )
    if row["status"] == rules.PAID:
        conn.execute(
            update(invoices)
            .where(invoices.c.id == invoice_id)
            .values(status=rules.ISSUED, **change_marks(invoices, person))
        )
    return get_invoice(conn, invoice_id)


@router.get("/{invoice_id}/pdf")
def download_pdf(invoice_id: int, conn: DbConn):
    """Made when it is asked for, never kept."""
    invoice = get_invoice(conn, invoice_id)
    logo = logo_bytes(conn)
    pdf = render_pdf(invoice["document"], logo[0] if logo else None)
    name = f"{invoice['number']}.pdf" if invoice["number"] else "draft-invoice.pdf"
    return Response(
        pdf, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{name}"'}
    )
