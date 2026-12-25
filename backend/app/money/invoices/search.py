"""The invoices' group of results for the search box in the top bar: found by part of their number."""

from sqlalchemy import Connection, select

from ...hooks import hooks
from ...search import find_by_name
from . import rules
from .records import paid_by_invoice
from .tables import invoices


def find_invoices(conn: Connection, key: str) -> dict:
    """Issued, paid and void invoices with the text in their number. Drafts have no number, and deleted ones are
    left out."""
    query = select(
        invoices.c.id,
        invoices.c.number,
        invoices.c.organization_name,
        invoices.c.status,
        invoices.c.due_date,
        invoices.c.deal_id,
    ).where(invoices.c.status != rules.DRAFT, invoices.c.deleted_at.is_(None))
    found = find_by_name(conn, invoices, query, key, invoices.c.number_key)
    paid = paid_by_invoice(conn, [result["id"] for result in found["results"]])
    zones = hooks.lookups.deal_summaries(conn, [result["deal_id"] for result in found["results"]])
    results = [
        {
            "id": result["id"],
            # The search box names a result by its name: an invoice's is its number.
            "name": result["number"],
            "number": result["number"],
            "organization_name": result["organization_name"],
            "status": rules.display_status(
                result["status"], result["due_date"], paid.get(result["id"], 0), zones[result["deal_id"]]["time_zone"]
            ),
        }
        for result in found["results"]
    ]
    return {"total": found["total"], "results": results}
