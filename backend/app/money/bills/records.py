"""Loading bills as the API sends them, with their supplier's name and time zone."""

from datetime import datetime

from fastapi.encoders import jsonable_encoder
from sqlalchemy import Connection, select

from ... import timezones
from ...hooks import hooks
from ...records import not_found
from . import rules
from .tables import bills


def _bill(row, supplier: dict, now: datetime | None) -> dict:
    return {
        "id": row["id"],
        "organization_id": row["organization_id"],
        "supplier_name": supplier["name"],
        "time_zone": supplier["time_zone"],
        "number": row["number"],
        "bill_date": row["bill_date"],
        "due_date": row["due_date"],
        "paid_date": row["paid_date"],
        "amount_cents": row["amount_cents"],
        "tax_cents": row["tax_cents"],
        "total_cents": row["amount_cents"] + row["tax_cents"],
        "category": row["category"],
        "notes": row["notes"],
        "status": rules.status(row["paid_date"], row["due_date"], supplier["time_zone"], now),
        "created_at": timezones.utc_iso(row["created_at"]),
        "added_by": row["added_by"],
        "changed_by": row["changed_by"],
        "version": row["version"],
    }


def bill_list(conn: Connection, organization_id: int | None = None, now: datetime | None = None) -> list[dict]:
    """Bills by due date, newest first. The bills area can't join the CRM's table, so the suppliers are read
    once through the shared lookup and matched by id."""
    query = select(bills).order_by(bills.c.due_date.desc(), bills.c.id.desc())
    if organization_id is not None:
        query = query.where(bills.c.organization_id == organization_id)
    suppliers = {o["id"]: o for o in hooks.lookups.organizations(conn)}
    rows = conn.execute(query).mappings().all()
    return [_bill(r, suppliers[r["organization_id"]], now) for r in rows]


def get_bill(conn: Connection, bill_id: int) -> dict:
    row = conn.execute(select(bills).where(bills.c.id == bill_id)).mappings().first()
    if row is None:
        raise not_found("bill")
    return _bill(row, hooks.lookups.organization(conn, row["organization_id"]), None)


def latest_bill(conn: Connection, bill_id: int) -> dict:
    """The bill as JSON, sent back when an edit was refused because someone else changed it. The error reply
    isn't encoded the way a route's reply is, so its dates are written out here."""
    return jsonable_encoder(get_bill(conn, bill_id))


def totals(rows: list[dict], now: datetime | None = None) -> dict:
    """The strip above the list: unpaid (overdue included), overdue, and paid in the last 12 months."""
    months = set(timezones.last_months(timezones.today_in(timezones.DEFAULT_ZONE, now)))

    def summed(chosen: list[dict]) -> dict:
        return {"total_cents": sum(b["total_cents"] for b in chosen), "count": len(chosen)}

    return {
        "unpaid": summed([b for b in rows if b["status"] != "paid"]),
        "overdue": summed([b for b in rows if b["status"] == "overdue"]),
        "paid_12_months": summed(
            [b for b in rows if b["paid_date"] is not None and timezones.month_key(b["paid_date"]) in months]
        ),
    }
