"""Loading invoices as the API sends them, with the amounts the backend works out. Deleted ones are left out."""

from datetime import datetime, timedelta

from sqlalchemy import Connection, func, select

from ... import timezones
from ...hooks import hooks
from ...records import not_found
from ..amounts import tax_cents
from . import rules
from .document import invoice_document
from .tables import invoice_lines, invoice_payments, invoices

# The payment methods as the page shows them.
METHOD_LABELS = {
    "bank_transfer": "Bank transfer",
    "card": "Card",
    "check": "Check",
    "cash": "Cash",
    "other": "Other",
}


def _iso(value):
    return value.isoformat() if value is not None else None


def paid_by_invoice(conn: Connection, invoice_ids: list[int]) -> dict[int, int]:
    """What has been paid on each invoice, leaving out deleted payments, in one query."""
    if not invoice_ids:
        return {}
    query = (
        select(invoice_payments.c.invoice_id, func.sum(invoice_payments.c.amount_cents))
        .where(invoice_payments.c.invoice_id.in_(invoice_ids), invoice_payments.c.deleted_at.is_(None))
        .group_by(invoice_payments.c.invoice_id)
    )
    return {invoice_id: paid for invoice_id, paid in conn.execute(query).all()}


def total_cents(row, tax_rate_thousandths: int) -> int:
    """An issued invoice keeps its total. A draft's uses the tax rate in Settings as it is now."""
    if row["total_cents"] is not None:
        return row["total_cents"]
    return row["subtotal_cents"] + tax_cents(row["subtotal_cents"], tax_rate_thousandths)


def _sort_key(invoice: dict):
    """Drafts at the top, newest first, then by issue date, newest first."""
    is_draft = invoice["status"] == rules.DRAFT
    return (is_draft, invoice["created_at"] if is_draft else invoice["issue_date"], invoice["id"])


def invoice_list(conn: Connection, where=None, now: datetime | None = None) -> list[dict]:
    query = select(invoices).where(invoices.c.deleted_at.is_(None))
    if where is not None:
        query = query.where(where)
    rows = conn.execute(query).mappings().all()
    ids = [row["id"] for row in rows]
    paid = paid_by_invoice(conn, ids)
    deals = hooks.lookups.deal_summaries(conn, [row["deal_id"] for row in rows])
    rate = hooks.lookups.company(conn)["tax_rate_thousandths"] if rows else 0
    result = []
    for row in rows:
        deal = deals[row["deal_id"]]
        paid_cents = paid.get(row["id"], 0)
        total = total_cents(row, rate)
        has_balance = row["status"] in (rules.ISSUED, rules.PAID)
        issued = row["status"] != rules.DRAFT
        result.append(
            {
                "id": row["id"],
                "deal_id": row["deal_id"],
                "organization_id": row["organization_id"],
                # An issued invoice shows the names it was issued with.
                "deal_name": row["deal_name"] if issued else deal["name"],
                "organization_name": row["organization_name"] if issued else deal["organization_name"],
                "time_zone": deal["time_zone"],
                "status": row["status"],
                "display_status": rules.display_status(
                    row["status"], row["due_date"], paid_cents, deal["time_zone"], now
                ),
                "number": row["number"],
                "note": row["note"],
                "issue_date": _iso(row["issue_date"]),
                "due_date": _iso(row["due_date"]),
                "subtotal_cents": row["subtotal_cents"],
                "total_cents": total,
                "paid_cents": paid_cents if has_balance else None,
                "owed_cents": total - paid_cents if has_balance else None,
                "created_at": timezones.utc_iso(row["created_at"]),
                "added_by": row["added_by"],
                "changed_by": row["changed_by"],
                "version": row["version"],
            }
        )
    return sorted(result, key=_sort_key, reverse=True)


def load_row(conn: Connection, invoice_id: int):
    row = (
        conn.execute(select(invoices).where(invoices.c.id == invoice_id, invoices.c.deleted_at.is_(None)))
        .mappings()
        .first()
    )
    if row is None:
        raise not_found("invoice")
    return row


def invoice_lines_of(conn: Connection, invoice_id: int) -> list[dict]:
    query = select(invoice_lines).where(invoice_lines.c.invoice_id == invoice_id).order_by(invoice_lines.c.position)
    return [
        {name: row[name] for name in ("id", "product_id", "name", "description", "quantity", "unit_price_cents")}
        for row in conn.execute(query).mappings()
    ]


def payments_of(conn: Connection, invoice_id: int) -> list[dict]:
    query = (
        select(invoice_payments)
        .where(invoice_payments.c.invoice_id == invoice_id, invoice_payments.c.deleted_at.is_(None))
        .order_by(invoice_payments.c.paid_on, invoice_payments.c.id)
    )
    return [
        {
            "id": row["id"],
            "paid_on": _iso(row["paid_on"]),
            "amount_cents": row["amount_cents"],
            "method": row["method"],
            "method_label": METHOD_LABELS[row["method"]],
            "reference": row["reference"],
            "added_by": row["added_by"],
            "created_at": timezones.utc_iso(row["created_at"]),
        }
        for row in conn.execute(query).mappings()
    ]


def get_invoice(conn: Connection, invoice_id: int) -> dict:
    """One invoice with its lines, payments and document."""
    rows = invoice_list(conn, invoices.c.id == invoice_id)
    if not rows:
        raise not_found("invoice")
    invoice = rows[0]
    lines = invoice_lines_of(conn, invoice_id)
    deal = hooks.lookups.deal(conn, invoice["deal_id"])
    terms = hooks.lookups.company(conn)["payment_terms_days"]
    return {
        **invoice,
        "lines": lines,
        "payments": payments_of(conn, invoice_id),
        "document": invoice_document(conn, load_row(conn, invoice_id), lines, invoice),
        # For the draft's form: what's left to invoice on the deal, and what issuing today would do.
        "deal_value": deal["value"],
        "other_invoiced_cents": rules.invoiced_cents(conn, invoice["deal_id"], leave_out=invoice_id),
        "payment_terms_days": terms,
        "due_if_issued_today": _iso(timezones.today_in(invoice["time_zone"]) + timedelta(days=terms)),
    }
