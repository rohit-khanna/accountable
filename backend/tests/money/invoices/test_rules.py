from datetime import UTC, date, datetime

import pytest

from backend.app.money.invoices.rules import aging_group, display_status

DUE = date(2026, 12, 10)


@pytest.mark.parametrize(
    ("status", "paid", "now", "zone", "shown"),
    [
        ("draft", 0, datetime(2026, 12, 20, tzinfo=UTC), "America/New_York", "draft"),
        ("paid", 500, datetime(2026, 12, 20, tzinfo=UTC), "America/New_York", "paid"),
        ("void", 0, datetime(2026, 12, 20, tzinfo=UTC), "America/New_York", "void"),
        ("issued", 0, datetime(2026, 12, 10, 12, tzinfo=UTC), "America/New_York", "issued"),
        ("issued", 100, datetime(2026, 12, 10, 12, tzinfo=UTC), "America/New_York", "part_paid"),
        # Overdue shows instead of part paid.
        ("issued", 100, datetime(2026, 12, 11, 12, tzinfo=UTC), "America/New_York", "overdue"),
        # 13:30 UTC on Dec 10 is already Dec 11 in Sydney, but still Dec 10 in Honolulu.
        ("issued", 0, datetime(2026, 12, 10, 13, 30, tzinfo=UTC), "Australia/Sydney", "overdue"),
        ("issued", 0, datetime(2026, 12, 11, 9, 59, tzinfo=UTC), "Pacific/Honolulu", "issued"),
        ("issued", 0, datetime(2026, 12, 11, 10, 0, tzinfo=UTC), "Pacific/Honolulu", "overdue"),
    ],
)
def test_the_status_an_invoice_shows(status, paid, now, zone, shown):
    assert display_status(status, DUE, paid, zone, now) == shown


@pytest.mark.parametrize(
    ("days_late", "group"),
    [(0, "not_due"), (-3, "not_due"), (1, "days_1_30"), (30, "days_1_30"), (31, "days_31_60"), (60, "days_31_60")]
    + [(61, "days_61_90"), (90, "days_61_90"), (91, "over_90")],
)
def test_groups_by_days_late_at_their_edges(days_late, group):
    now = datetime(2026, 12, 10, 15, tzinfo=UTC)
    due = date.fromordinal(date(2026, 12, 10).toordinal() - days_late)
    assert aging_group(due, "America/New_York", now) == group
