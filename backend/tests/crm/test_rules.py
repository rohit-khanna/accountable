from datetime import UTC, date, datetime

import pytest

from backend.app import timezones
from backend.app.crm import rules


def utc(*args):
    return datetime(*args, tzinfo=UTC)


def test_usual_probability_per_stage():
    assert rules.USUAL_PROBABILITY == {
        "new": 5,
        "qualified": 20,
        "proposal": 40,
        "negotiation": 70,
        "won": 100,
        "lost": 0,
    }


def test_open_and_closed():
    assert [s for s in rules.STAGES if rules.is_open(s)] == ["new", "qualified", "proposal", "negotiation"]
    assert not rules.is_open("won") and not rules.is_open("lost")


@pytest.mark.parametrize(
    "src,dst,kind",
    [
        ("new", "new", "same"),
        ("new", "proposal", "move"),
        ("negotiation", "new", "move"),
        ("proposal", "won", "move"),
        ("qualified", "lost", "move"),
        ("won", "proposal", "reopen"),
        ("lost", "new", "reopen"),
        ("won", "lost", "refused"),
        ("lost", "won", "refused"),
    ],
)
def test_allowed_moves(src, dst, kind):
    assert rules.move_kind(src, dst) == kind


def test_refused_message_is_short_and_plain():
    assert rules.refused_message("won", "lost").startswith("A Won deal can't move to Lost.")


def test_furthest_stage():
    assert rules.furthest("new", "proposal") == "proposal"
    assert rules.furthest("proposal", "qualified") == "proposal"
    assert rules.furthest("negotiation", "lost") == "negotiation"
    assert rules.furthest("negotiation", "won") == "won"


def test_status_only_moves_forward():
    assert rules.allowed_statuses(None) == ["lead", "qualified", "customer"]
    assert rules.allowed_statuses("lead") == ["lead", "qualified", "customer"]
    assert rules.allowed_statuses("qualified") == ["qualified", "customer"]
    assert rules.allowed_statuses("customer") == ["customer"]
    assert rules.status_can_change("lead", "customer")
    assert not rules.status_can_change("customer", "lead")
    assert not rules.status_can_change("qualified", "lead")


def test_late():
    today = date(2026, 12, 10)
    assert rules.is_late("proposal", date(2026, 12, 9), today)
    assert not rules.is_late("proposal", date(2026, 12, 10), today)
    assert not rules.is_late("won", date(2026, 12, 1), today)
    assert not rules.is_late("lost", date(2026, 12, 1), today)
    assert not rules.is_late("new", None, today)  # no planned date: never late


def test_follow_up_overdue_and_window():
    today = date(2026, 12, 10)
    assert rules.follow_up_state(date(2026, 12, 9), False, today) == "overdue"
    assert rules.follow_up_state(date(2026, 12, 10), False, today) == "upcoming"
    assert rules.follow_up_state(date(2026, 12, 20), False, today) == "upcoming"
    assert rules.follow_up_state(date(2026, 12, 21), False, today) == "later"
    assert rules.follow_up_state(date(2026, 12, 1), True, today) is None
    assert rules.follow_up_state(None, False, today) is None


def test_expected_revenue():
    assert rules.expected_revenue(12500, 40) == 5000
    assert rules.expected_revenue(999, 5) == 50
    assert rules.expected_revenue(0, 70) == 0


def test_late_depends_on_zone():
    now = utc(2026, 12, 10, 20, 0)  # Dec 10 in New York, Dec 11 in Tokyo
    planned = date(2026, 12, 10)
    assert not rules.is_late("new", planned, timezones.today_in("America/New_York", now))
    assert rules.is_late("new", planned, timezones.today_in("Asia/Tokyo", now))


def test_last_months():
    months = rules.last_months(date(2026, 2, 15))
    assert len(months) == 12
    assert months[0] == "2025-03" and months[-1] == "2026-02"
