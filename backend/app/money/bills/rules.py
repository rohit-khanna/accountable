"""The rules for bills that need no database: status, the 30-day window and spending by month."""

from datetime import date, datetime, timedelta

from ... import timezones

CATEGORIES = ["software", "contractors", "travel", "office", "marketing", "other"]
# The due date starts this many days after the bill date.
DUE_DAYS = 30
# Bills due within this many days of today show on the dashboard's timeline.
DUE_SOON_DAYS = 30
# $1,000,000.00, the most an amount or its tax can be.
MAX_CENTS = 100_000_000
# The organization types a bill's supplier can have.
SUPPLIER_TYPES = ["supplier", "both"]


def status(paid_date: date | None, due_date: date, zone: str, now: datetime | None = None) -> str:
    """paid, overdue or unpaid. A bill due today is not overdue: it is the day after."""
    if paid_date is not None:
        return "paid"
    return "overdue" if timezones.has_passed(due_date, zone, now) else "unpaid"


def days_until(day: date, zone: str, now: datetime | None = None) -> int:
    """Days from today in the zone to the day: negative once it has passed."""
    return (day - timezones.today_in(zone, now)).days


def is_due_soon(bill: dict, now: datetime | None = None) -> bool:
    """Unpaid, not overdue, and due no later than 30 days from today."""
    return bill["status"] == "unpaid" and days_until(bill["due_date"], bill["time_zone"], now) <= DUE_SOON_DAYS


def spending(bills: list[dict], months: list[str]) -> list[dict]:
    """Each month's paid totals by category, counting each bill in the month it was paid."""
    rows = {month: dict.fromkeys(CATEGORIES, 0) for month in months}
    for bill in bills:
        if bill["paid_date"] is None:
            continue
        month = timezones.month_key(bill["paid_date"])
        if month in rows:
            rows[month][bill["category"]] += bill["total_cents"]
    return [{"month": month, **totals} for month, totals in rows.items()]


def default_due_date(bill_date: date) -> date:
    return bill_date + timedelta(days=DUE_DAYS)
