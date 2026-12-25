"""Sample bills over the last 12 months, with dates relative to the day they are loaded.

Each supplier's bills come every so many days, starting a set number of days ago, so the mix never changes:
bills more than 45 days old are paid, those 31 to 45 days old are overdue (3 of them), and the rest are unpaid
and due in the next 30 days (5 of them)."""

from dataclasses import dataclass
from datetime import datetime, time, timedelta

from sqlalchemy import Connection, insert

from ... import checks, timezones
from ...hooks import hooks
from ...sample import PEOPLE
from .rules import SUPPLIER_TYPES, default_due_date
from .tables import bills

# Bills older than this are paid.
PAID_AFTER_DAYS = 45
# How far back the sample bills go.
YEAR_DAYS = 365
# A paid bill is paid between this many days after its date and 11 days more.
PAID_FIRST_DAY = 15
PAID_SPREAD_DAYS = 12
# The hour of the day each sample bill was added, in its supplier's zone.
ADDED_HOUR = 9


@dataclass
class Plan:
    """A supplier's bills: every `every` days from `first` days ago, in dollars, plus any one-off large bills."""

    supplier: str
    prefix: str
    category: str
    first: int
    every: int
    amounts: tuple[int, ...]
    tax_percent: int = 0
    # (days ago, amount in dollars)
    large: tuple[tuple[int, int], ...] = ()


# The suppliers are the CRM's sample organizations of type supplier or both. A missing one is skipped.
PLANS = [
    Plan("Cloudnine Software", "CN-", "software", 8, 30, (2200, 2200, 2350), 8, ((250, 9000),)),
    Plan("Elm Street Offices", "ESO-", "office", 23, 30, (3150,)),
    Plan("Kestrel Contracting", "KC-", "contractors", 3, 15, (1800, 1950, 1650), 0, ((100, 7000),)),
    Plan("Wayfare Travel", "WT-", "travel", 40, 60, (1180, 2240, 860), 6),
    Plan("Bold Ink Marketing", "BI-", "marketing", 5, 45, (800, 1200, 4200, 950), 7),
    Plan("Stark Supplies", "SS-", "other", 70, 90, (120, 135), 7),
]


def _bill_rows(plan: Plan, supplier: dict, now: datetime) -> list[dict]:
    zone = supplier["time_zone"]
    today = timezones.today_in(zone, now)
    regular = [
        (days, plan.amounts[i % len(plan.amounts)]) for i, days in enumerate(range(plan.first, YEAR_DAYS, plan.every))
    ]
    rows = []
    for i, (days_ago, dollars) in enumerate(sorted(regular + list(plan.large), reverse=True)):
        bill_date = today - timedelta(days=days_ago)
        amount_cents = dollars * 100
        person = PEOPLE[i % len(PEOPLE)]
        number = f"{plan.prefix}{1001 + i}"
        rows.append(
            {
                "organization_id": supplier["id"],
                "number": number,
                "number_key": checks.normalize_key(number),
                "bill_date": bill_date,
                "due_date": default_due_date(bill_date),
                "amount_cents": amount_cents,
                "tax_cents": amount_cents * plan.tax_percent // 100,
                "category": plan.category,
                "notes": None,
                # Paid 15 to 26 days after the bill date, which is always before today.
                "paid_date": (
                    bill_date + timedelta(days=PAID_FIRST_DAY + i % PAID_SPREAD_DAYS)
                    if days_ago > PAID_AFTER_DAYS
                    else None
                ),
                "created_at": timezones.to_utc_naive(datetime.combine(bill_date, time(ADDED_HOUR)), zone),
                "added_by": person,
                "changed_by": person,
            }
        )
    return rows


def seed(conn: Connection, now: datetime | None = None) -> None:
    now = now or timezones.utc_now()
    suppliers = {o["name"]: o for o in hooks.lookups.organizations(conn) if o["type"] in SUPPLIER_TYPES}
    rows = [
        row for plan in PLANS if plan.supplier in suppliers for row in _bill_rows(plan, suppliers[plan.supplier], now)
    ]
    if rows:
        conn.execute(insert(bills), rows)
