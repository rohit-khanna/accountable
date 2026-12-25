"""An invoice described as a document, for its preview and its PDF. See "The document" in docs/specs/invoices.md."""

from sqlalchemy import Connection

from ...hooks import hooks
from ..document import MoneyDocument, format_date, lines_and_totals
from ..style import document_style_for
from . import rules

COMPANY_FIELDS = ("name", "address", "email", "phone")


def invoice_document(conn: Connection, row, lines: list[dict], invoice: dict) -> MoneyDocument:
    """The document for an invoice row, its lines (saved or not) and the invoice as the list gives it.
    A draft uses the company and tax in Settings as they are now. An issued invoice uses what it kept."""
    if row["status"] == rules.DRAFT:
        settings = hooks.lookups.company(conn)
        company = {name: settings[name] for name in COMPANY_FIELDS}
        tax_label, rate = settings["tax_label"], settings["tax_rate_thousandths"]
        terms = settings["payment_terms_days"]
        dates = [
            {"label": "Issued", "value": "On issue"},
            {"label": "Due", "value": f"{terms} days after"},
        ]
    else:
        company = {name: row[f"company_{name}"] for name in COMPANY_FIELDS}
        tax_label, rate = row["tax_label"], row["tax_rate_thousandths"]
        dates = [
            {"label": "Issued", "value": format_date(row["issue_date"])},
            {"label": "Due", "value": format_date(row["due_date"])},
        ]
    described, totals = lines_and_totals(lines, tax_label, rate)
    has_bar = row["status"] in (rules.ISSUED, rules.PAID)
    return {
        "kind": "INVOICE",
        "number": row["number"],
        "dates": dates,
        "company": company,
        "customer": {"name": invoice["organization_name"], "detail": invoice["deal_name"]},
        "lines": described,
        "totals": totals,
        "mark": rules.MARKS.get(invoice["display_status"]),
        "paid": {"paid_cents": invoice["paid_cents"], "owed_cents": invoice["owed_cents"]} if has_bar else None,
        "style": document_style_for(conn),
        "footer": row["note"],
    }
