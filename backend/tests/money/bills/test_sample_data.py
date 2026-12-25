from datetime import UTC, datetime

import pytest
from sqlalchemy import select

from backend.app import timezones
from backend.app.commands import seed
from backend.app.db import get_engine
from backend.app.hooks import hooks
from backend.app.money.bills.records import bill_list
from backend.app.money.bills.rules import CATEGORIES, is_due_soon, spending
from backend.app.money.bills.tables import bills

NOW = datetime(2026, 12, 10, 15, 0, tzinfo=UTC)


@pytest.fixture
def sample():
    with get_engine().begin() as conn:
        seed(conn, NOW)
        return {
            "bills": bill_list(conn, now=NOW),
            "rows": conn.execute(select(bills)).mappings().all(),
            "orgs": {o["id"]: o for o in hooks.lookups.organizations(conn)},
        }


def test_about_70_bills_from_suppliers_only(sample):
    assert 65 <= len(sample["bills"]) <= 75
    assert {sample["orgs"][b["organization_id"]]["type"] for b in sample["bills"]} == {"supplier", "both"}


def test_most_are_paid_some_unpaid_and_3_overdue(sample):
    statuses = [b["status"] for b in sample["bills"]]
    assert statuses.count("overdue") == 3
    assert statuses.count("unpaid") == 5
    assert len([b for b in sample["bills"] if is_due_soon(b, NOW)]) == 5


def test_no_paid_date_is_in_the_future_or_before_its_bill_date(sample):
    for bill in sample["bills"]:
        if bill["paid_date"] is not None:
            assert bill["bill_date"] <= bill["paid_date"] <= timezones.today_in(bill["time_zone"], NOW)


def test_every_month_and_category_has_spending(sample):
    months = timezones.last_months(timezones.today_in(timezones.DEFAULT_ZONE, NOW))
    rows = spending(sample["bills"], months)
    assert all(sum(row[c] for c in CATEGORIES) > 0 for row in rows[:-1])
    assert all(any(row[c] for row in rows) for c in CATEGORIES)


def test_the_dates_are_relative_to_the_day_it_is_loaded(sample):
    newest = max(row["bill_date"] for row in sample["rows"])
    assert (timezones.today_in("America/New_York", NOW) - newest).days <= 5
