"""The invoices' panels on the dashboard: what customers owe, how late it is, and the payments of each month."""

from datetime import datetime

from sqlalchemy import Connection, select

from ... import timezones
from ...hooks import hooks
from . import rules
from .records import paid_by_invoice
from .tables import invoice_payments, invoices

MONTHS = 12


def _owed(conn: Connection, now: datetime | None) -> dict:
    """The balance of every issued invoice, what's overdue, and the balance in each group of days late."""
    rows = conn.execute(
        select(invoices.c.id, invoices.c.deal_id, invoices.c.due_date, invoices.c.total_cents).where(
            invoices.c.status == rules.ISSUED, invoices.c.deleted_at.is_(None)
        )
    ).all()
    paid = paid_by_invoice(conn, [row.id for row in rows])
    zones = hooks.lookups.deal_summaries(conn, [row.deal_id for row in rows])
    groups = {key: 0 for key, _most in rules.AGING_GROUPS}
    overdue_cents = overdue_count = 0
    for row in rows:
        owed = row.total_cents - paid.get(row.id, 0)
        zone = zones[row.deal_id]["time_zone"]
        groups[rules.aging_group(row.due_date, zone, now)] += owed
        if timezones.has_passed(row.due_date, zone, now):
            overdue_cents += owed
            overdue_count += 1
    return {
        "owed_cents": sum(groups.values()),
        "overdue_cents": overdue_cents,
        "overdue_count": overdue_count,
        "groups": [{"key": key, "cents": cents} for key, cents in groups.items()],
    }


def _payments_by_month(conn: Connection, now: datetime | None) -> list[dict]:
    """The payments of each of the last 12 months, this one included, by payment date. Deleted payments and the
    payments of deleted invoices are left out."""
    # The months follow the date in the top bar, which is in the app's usual zone.
    months = timezones.last_months(timezones.today_in(None, now), MONTHS)
    first_day = datetime.strptime(f"{months[0]}-01", "%Y-%m-%d").date()
    query = (
        select(invoice_payments.c.paid_on, invoice_payments.c.amount_cents)
        .select_from(invoice_payments.join(invoices, invoice_payments.c.invoice_id == invoices.c.id))
        .where(
            invoice_payments.c.deleted_at.is_(None),
            invoices.c.deleted_at.is_(None),
            invoice_payments.c.paid_on >= first_day,
        )
    )
    cents = dict.fromkeys(months, 0)
    for paid_on, amount in conn.execute(query).all():
        key = timezones.month_key(paid_on)
        if key in cents:
            cents[key] += amount
    return [{"month": month, "cents": total} for month, total in cents.items()]


def dashboard_figures(conn: Connection, now: datetime | None = None) -> dict:
    return {**_owed(conn, now), "payments": _payments_by_month(conn, now)}
