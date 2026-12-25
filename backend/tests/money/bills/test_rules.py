from datetime import UTC, date, datetime

from backend.app.money.bills import rules

SYDNEY = "Australia/Sydney"
HONOLULU = "Pacific/Honolulu"
# 13:30 UTC on December 10 is 00:30 on December 11 in Sydney, and 03:30 on December 10 in Honolulu.
NOW = datetime(2026, 12, 10, 13, 30, tzinfo=UTC)


def test_a_paid_bill_is_paid_whatever_its_due_date():
    assert rules.status(date(2026, 12, 1), date(2026, 1, 1), SYDNEY, NOW) == "paid"


def test_a_bill_due_today_is_not_overdue():
    assert rules.status(None, date(2026, 12, 11), SYDNEY, NOW) == "unpaid"
    assert rules.status(None, date(2026, 12, 10), HONOLULU, NOW) == "unpaid"


def test_a_bill_is_overdue_the_day_after_it_is_due_in_its_suppliers_zone():
    assert rules.status(None, date(2026, 12, 10), SYDNEY, NOW) == "overdue"
    assert rules.status(None, date(2026, 12, 9), HONOLULU, NOW) == "overdue"


def bill(due, status="unpaid", zone=SYDNEY):
    return {"due_date": due, "status": status, "time_zone": zone}


def test_due_soon_runs_from_today_to_30_days_from_today():
    assert rules.is_due_soon(bill(date(2026, 12, 11)), NOW)
    assert rules.is_due_soon(bill(date(2027, 1, 10)), NOW)
    assert not rules.is_due_soon(bill(date(2027, 1, 11)), NOW)


def test_due_soon_leaves_out_overdue_and_paid_bills():
    assert not rules.is_due_soon(bill(date(2026, 12, 10), "overdue"), NOW)
    assert not rules.is_due_soon(bill(date(2026, 12, 20), "paid"), NOW)


def test_spending_counts_each_bill_in_the_month_it_was_paid():
    paid = [
        {"paid_date": date(2026, 12, 2), "category": "software", "total_cents": 1000},
        {"paid_date": date(2026, 12, 31), "category": "software", "total_cents": 500},
        {"paid_date": date(2026, 11, 30), "category": "travel", "total_cents": 700},
        {"paid_date": date(2025, 11, 30), "category": "travel", "total_cents": 9999},
        {"paid_date": None, "category": "office", "total_cents": 300},
    ]
    rows = rules.spending(paid, ["2026-11", "2026-12"])
    assert rows[0] == {"month": "2026-11", **dict.fromkeys(rules.CATEGORIES, 0), "travel": 700}
    assert rows[1] == {"month": "2026-12", **dict.fromkeys(rules.CATEGORIES, 0), "software": 1500}


def test_the_due_date_starts_30_days_after_the_bill_date():
    assert rules.default_due_date(date(2026, 12, 15)) == date(2027, 1, 14)
