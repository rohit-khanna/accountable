"""The invoices' rules: statuses, the deal's limit and how late an invoice is. See docs/specs/invoices.md."""

from datetime import date, datetime

from sqlalchemy import Connection, func, select

from ... import timezones
from ...records import ApiError
from ..document import format_cents
from .tables import invoices

# The statuses an invoice is stored with.
DRAFT = "draft"
ISSUED = "issued"
PAID = "paid"
VOID = "void"
# What an issued invoice shows as, on top of its stored status.
PART_PAID = "part_paid"
OVERDUE = "overdue"

# The mark drawn on the document for each status shown. An issued invoice with nothing paid has none.
MARKS = {PART_PAID: "PART PAID", PAID: "PAID", OVERDUE: "OVERDUE", VOID: "VOID"}

CENTS_PER_DOLLAR = 100

# The groups of what's owed, by days past the due date: (key, the most days late it holds, or None for no limit).
AGING_GROUPS = [("not_due", 0), ("days_1_30", 30), ("days_31_60", 60), ("days_61_90", 90), ("over_90", None)]

PAYMENT_METHODS = ("bank_transfer", "card", "check", "cash", "other")


def display_status(status: str, due_date: date | None, paid_cents: int, zone: str, now: datetime | None = None) -> str:
    """The status an invoice shows. Overdue shows instead of part paid."""
    if status != ISSUED:
        return status
    if due_date is not None and timezones.has_passed(due_date, zone, now):
        return OVERDUE
    return PART_PAID if paid_cents > 0 else ISSUED


def aging_group(due_date: date, zone: str, now: datetime | None = None) -> str:
    """The group of an amount owed, by how many days late it is in the organization's zone."""
    days_late = (timezones.today_in(zone, now) - due_date).days
    for key, most in AGING_GROUPS:
        if most is None or days_late <= most:
            return key
    raise AssertionError("The last group has no limit.")


def dollars(value: int) -> str:
    """A deal's value, in whole dollars: "$12,000"."""
    return f"${value:,}"


def invoiced_cents(conn: Connection, deal_id: int, leave_out: int | None = None) -> int:
    """The subtotals of a deal's invoices that aren't void or deleted, leaving one out when it is being saved."""
    query = select(func.sum(invoices.c.subtotal_cents)).where(
        invoices.c.deal_id == deal_id, invoices.c.status != VOID, invoices.c.deleted_at.is_(None)
    )
    if leave_out is not None:
        query = query.where(invoices.c.id != leave_out)
    # The sum of no rows is None.
    return conn.execute(query).scalar() or 0


def check_deal_limit(conn: Connection, deal: dict, invoice_id: int, subtotal_cents: int) -> None:
    """The deal's invoices, this one at its new subtotal, can't add up to more than the deal's value.
    The caller locks the deal first, so two saves at once wait for each other."""
    others = invoiced_cents(conn, deal["id"], leave_out=invoice_id)
    limit = deal["value"] * CENTS_PER_DOLLAR
    if others + subtotal_cents > limit:
        message = (
            f"This would take {deal['name']}'s invoices to {format_cents(others + subtotal_cents)}, which is more "
            f"than its value of {dollars(deal['value'])}. {format_cents(max(limit - others, 0))} is left to invoice."
        )
        raise ApiError(409, message)


def check_deal_change(conn: Connection, before: dict, after: dict) -> None:
    """A deal with invoices keeps its organization, and a deal's value can't go below its invoices."""
    has_any = conn.execute(select(func.count()).where(invoices.c.deal_id == before["id"])).scalar_one()
    if not has_any:
        return
    if after["organization_id"] != before["organization_id"]:
        raise ApiError(409, f"{before['name']} has invoices, so its organization can't change.", "organization_id")
    invoiced = invoiced_cents(conn, before["id"])
    if after["value"] * CENTS_PER_DOLLAR < invoiced:
        # The lowest value in whole dollars that still covers the invoices, rounded up.
        lowest = -(-invoiced // CENTS_PER_DOLLAR)
        message = f"{before['name']} has {format_cents(invoiced)} of invoices, so its value can't be less than {dollars(lowest)}."
        raise ApiError(409, message, "value")
