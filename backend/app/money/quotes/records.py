"""Loading quotes as the API sends them, and describing a quote as a document."""

from sqlalchemy import Connection, select

from ... import timezones
from ...hooks import hooks
from ...records import not_found
from ..amounts import tax_cents
from ..document import MoneyDocument, lines_and_totals
from ..style import document_style_for
from . import rules
from .tables import quote_lines, quotes

LINE_FIELDS = ("id", "product_id", "name", "description", "quantity", "unit_price_cents")
COMPANY_FIELDS = ("name", "address", "email", "phone")
# The order of the totals strip.
STRIP_STATUSES = (rules.DRAFT, rules.SENT, rules.EXPIRED, rules.ACCEPTED, rules.DECLINED)

MARKS = {rules.DRAFT: "DRAFT", rules.EXPIRED: "EXPIRED"}


def _iso(value):
    return value.isoformat() if value is not None else None


# What a quote is for and who sends it


def kept_details(conn: Connection, deal: dict) -> dict:
    """The tax, the company and who the quote is for, as they are now. A sent quote keeps these."""
    company = hooks.lookups.company(conn)
    organization = hooks.lookups.organization(conn, deal["organization_id"])
    contact_id = deal.get("main_contact_id")
    contact = hooks.lookups.contact(conn, contact_id) if contact_id else None
    return {
        "tax_label": company["tax_label"],
        "tax_rate_thousandths": company["tax_rate_thousandths"],
        "company": {name: company[name] for name in COMPANY_FIELDS},
        "organization_name": organization["name"],
        "contact": {"name": contact["name"], "email": contact["email"]} if contact else None,
    }


def _customer(details: dict) -> dict:
    contact = details["contact"]
    detail = " · ".join(part for part in (contact["name"], contact["email"]) if part) if contact else None
    return {"name": details["organization_name"], "detail": detail or None}


def build_document(conn: Connection, details: dict, quote: dict, lines: list[dict]) -> MoneyDocument:
    """The document a preview and the PDF draw. `details` are the quote's kept ones once sent, or kept_details now."""
    described, totals = lines_and_totals(lines, details["tax_label"], details["tax_rate_thousandths"])
    return {
        "kind": "QUOTE",
        "number": quote["number"],
        "dates": [
            {"label": "Date", "value": rules.format_date(quote["created_on"])},
            {"label": "Valid until", "value": rules.format_date(quote["valid_until"])},
        ],
        "company": details["company"],
        "customer": _customer(details),
        "lines": described,
        "totals": totals,
        "mark": MARKS.get(quote["shown_status"]),
        "paid": None,
        "style": document_style_for(conn),
        "footer": quote["note"],
    }


# Lists


def _reply(row, deal: dict, rate_now: int) -> dict:
    shown = rules.shown_status(row["status"], row["valid_until"], deal["time_zone"])
    # A draft's total uses the tax in Settings now, any other quote its kept tax.
    rate = row["kept"]["tax_rate_thousandths"] if row["kept"] else rate_now
    return {
        "id": row["id"],
        "number": row["number"],
        "deal_id": row["deal_id"],
        "deal_name": deal["name"],
        "deal_stage": deal["stage"],
        "organization_id": deal["organization_id"],
        "organization_name": deal["organization_name"],
        "time_zone": deal["time_zone"],
        "status": row["status"],
        "shown_status": shown,
        "created_on": _iso(row["created_on"]),
        "valid_until": _iso(row["valid_until"]),
        "note": row["note"],
        "subtotal_cents": row["subtotal_cents"],
        "total_cents": row["subtotal_cents"] + tax_cents(row["subtotal_cents"], rate),
        "sent_at": timezones.utc_iso(row["sent_at"]),
        "sent_by": row["sent_by"],
        "decided_at": timezones.utc_iso(row["decided_at"]),
        "decided_by": row["decided_by"],
        "created_at": timezones.utc_iso(row["created_at"]),
        "added_by": row["added_by"],
        "changed_by": row["changed_by"],
        "version": row["version"],
    }


def quote_list(conn: Connection, where=None, organization_id: int | None = None) -> list[dict]:
    """Quotes, newest first. The organization is read from each quote's deal, so it is filtered here."""
    query = select(quotes)
    if where is not None:
        query = query.where(where)
    rows = conn.execute(query.order_by(quotes.c.id.desc())).mappings().all()
    deals = hooks.lookups.deal_summaries(conn, list({row["deal_id"] for row in rows}))
    rate_now = hooks.lookups.company(conn)["tax_rate_thousandths"]
    replies = [_reply(row, deals[row["deal_id"]], rate_now) for row in rows]
    if organization_id is not None:
        replies = [reply for reply in replies if reply["organization_id"] == organization_id]
    return replies


def strip_totals(quote_replies: list[dict]) -> dict:
    """The value before tax and the count of the quotes in each shown status. Sent leaves out expired ones."""
    totals = {status: {"count": 0, "subtotal_cents": 0} for status in STRIP_STATUSES}
    for quote in quote_replies:
        total = totals[quote["shown_status"]]
        total["count"] += 1
        total["subtotal_cents"] += quote["subtotal_cents"]
    return totals


# One quote


def quote_row(conn: Connection, quote_id: int, lock: bool = False):
    query = select(quotes).where(quotes.c.id == quote_id)
    if lock:
        query = query.with_for_update()
    row = conn.execute(query).mappings().first()
    if row is None:
        raise not_found("quote")
    return row


def saved_lines(conn: Connection, quote_id: int) -> list[dict]:
    query = select(quote_lines).where(quote_lines.c.quote_id == quote_id).order_by(quote_lines.c.position)
    return [{name: row[name] for name in LINE_FIELDS} for row in conn.execute(query).mappings()]


def quote_details(conn: Connection, row, deal: dict) -> dict:
    """The kept details of a sent quote, or the details as they are now for a draft."""
    return row["kept"] or kept_details(conn, deal)


def get_quote(conn: Connection, quote_id: int) -> dict:
    """A quote with its lines and its document."""
    row = quote_row(conn, quote_id)
    quote = quote_list(conn, quotes.c.id == quote_id)[0]
    lines = saved_lines(conn, quote_id)
    deal = hooks.lookups.deal(conn, row["deal_id"])
    document_quote = {**row, "shown_status": quote["shown_status"]}
    return {
        **quote,
        "lines": lines,
        "document": build_document(conn, quote_details(conn, row, deal), document_quote, lines),
    }
