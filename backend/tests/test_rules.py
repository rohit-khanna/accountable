from datetime import UTC, date, datetime

import pytest

from backend.app import rules
from backend.app.timezones import DEFAULT_ZONE, ZONE_NAMES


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


def test_normalize_names_and_emails():
    assert rules.normalize_key("  Acme Corp ") == rules.normalize_key("acme corp")
    assert rules.normalize_key(" Jane@Example.COM ") == "jane@example.com"
    assert rules.normalize_key("   ") is None
    assert rules.normalize_key(None) is None


@pytest.mark.parametrize(
    "email,ok",
    [
        ("jane@example.com", True),
        (" jane@example.com ", True),
        ("jane@example", False),
        ("jane example.com", False),
        ("@example.com", False),
    ],
)
def test_email_check(email, ok):
    assert rules.is_valid_email(email) is ok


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


def test_contact_and_activity_zone_default_to_us_eastern():
    assert rules.zone_or_default(None) == DEFAULT_ZONE == "America/New_York"
    assert rules.zone_or_default("Asia/Tokyo") == "Asia/Tokyo"


def test_thirteen_zones():
    assert len(ZONE_NAMES) == 13
    assert DEFAULT_ZONE in ZONE_NAMES


# "Today" in a zone, at the edges.


def test_today_around_midnight_eastern():
    assert rules.today_in("America/New_York", utc(2026, 12, 11, 4, 59)) == date(2026, 12, 10)
    assert rules.today_in("America/New_York", utc(2026, 12, 11, 5, 0)) == date(2026, 12, 11)


def test_today_no_zone_uses_eastern():
    assert rules.today_in(None, utc(2026, 12, 11, 4, 59)) == date(2026, 12, 10)


def test_today_dst_start_and_end():
    # DST starts 2026-03-08 in the US: midnight is at 05:00 UTC before, 04:00 UTC after.
    assert rules.today_in("America/New_York", utc(2026, 3, 8, 4, 59)) == date(2026, 3, 7)
    assert rules.today_in("America/New_York", utc(2026, 3, 9, 3, 59)) == date(2026, 3, 8)
    assert rules.today_in("America/New_York", utc(2026, 3, 9, 4, 0)) == date(2026, 3, 9)
    # DST ends 2026-11-01: midnight on Nov 2 is at 05:00 UTC.
    assert rules.today_in("America/New_York", utc(2026, 11, 2, 4, 59)) == date(2026, 11, 1)
    assert rules.today_in("America/New_York", utc(2026, 11, 2, 5, 0)) == date(2026, 11, 2)


def test_today_kolkata_half_hour_offset():
    # Kolkata is UTC+5:30, so midnight is at 18:30 UTC the day before.
    assert rules.today_in("Asia/Kolkata", utc(2026, 12, 10, 18, 29)) == date(2026, 12, 10)
    assert rules.today_in("Asia/Kolkata", utc(2026, 12, 10, 18, 30)) == date(2026, 12, 11)


def test_today_sydney_and_london():
    assert rules.today_in("Australia/Sydney", utc(2026, 12, 10, 12, 59)) == date(2026, 12, 10)
    assert rules.today_in("Australia/Sydney", utc(2026, 12, 10, 13, 0)) == date(2026, 12, 11)
    assert rules.today_in("Europe/London", utc(2026, 7, 1, 22, 59)) == date(2026, 7, 1)
    assert rules.today_in("Europe/London", utc(2026, 7, 1, 23, 0)) == date(2026, 7, 2)


def test_late_depends_on_zone():
    now = utc(2026, 12, 10, 20, 0)  # Dec 10 in New York, Dec 11 in Tokyo
    planned = date(2026, 12, 10)
    assert not rules.is_late("new", planned, rules.today_in("America/New_York", now))
    assert rules.is_late("new", planned, rules.today_in("Asia/Tokyo", now))


def test_changing_zone_changes_working_out_not_stored_time():
    stored = datetime(2026, 12, 10, 20, 0)  # naive UTC, as stored
    assert rules.local_date(stored, "America/New_York") == date(2026, 12, 10)
    assert rules.local_date(stored, "Asia/Tokyo") == date(2026, 12, 11)
    assert stored == datetime(2026, 12, 10, 20, 0)


def test_naive_time_is_read_in_the_zone():
    assert rules.to_utc_naive(datetime(2026, 12, 10, 9, 0), "America/New_York") == datetime(2026, 12, 10, 14, 0)
    assert rules.to_utc_naive(datetime(2026, 12, 10, 9, 0), "Asia/Kolkata") == datetime(2026, 12, 10, 3, 30)
    assert rules.utc_iso(datetime(2026, 12, 10, 14, 0)) == "2026-12-10T14:00:00Z"


def test_last_months():
    months = rules.last_months(date(2026, 2, 15))
    assert len(months) == 12
    assert months[0] == "2025-03" and months[-1] == "2026-02"
