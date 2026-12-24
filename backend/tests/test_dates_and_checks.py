from datetime import UTC, date, datetime

import pytest

from backend.app import checks, timezones
from backend.app.timezones import DEFAULT_ZONE, ZONE_NAMES


def utc(*args):
    return datetime(*args, tzinfo=UTC)


def test_normalize_names_and_emails():
    assert checks.normalize_key("  Acme Corp ") == checks.normalize_key("acme corp")
    assert checks.normalize_key(" Jane@Example.COM ") == "jane@example.com"
    assert checks.normalize_key("   ") is None
    assert checks.normalize_key(None) is None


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
    assert checks.is_valid_email(email) is ok


def test_contact_and_activity_zone_default_to_us_eastern():
    assert timezones.zone_or_default(None) == DEFAULT_ZONE == "America/New_York"
    assert timezones.zone_or_default("Asia/Tokyo") == "Asia/Tokyo"


def test_thirteen_zones():
    assert len(ZONE_NAMES) == 13
    assert DEFAULT_ZONE in ZONE_NAMES


# "Today" in a zone, at the edges.


def test_today_around_midnight_eastern():
    assert timezones.today_in("America/New_York", utc(2026, 12, 11, 4, 59)) == date(2026, 12, 10)
    assert timezones.today_in("America/New_York", utc(2026, 12, 11, 5, 0)) == date(2026, 12, 11)


def test_today_no_zone_uses_eastern():
    assert timezones.today_in(None, utc(2026, 12, 11, 4, 59)) == date(2026, 12, 10)


def test_today_dst_start_and_end():
    # DST starts 2026-03-08 in the US: midnight is at 05:00 UTC before, 04:00 UTC after.
    assert timezones.today_in("America/New_York", utc(2026, 3, 8, 4, 59)) == date(2026, 3, 7)
    assert timezones.today_in("America/New_York", utc(2026, 3, 9, 3, 59)) == date(2026, 3, 8)
    assert timezones.today_in("America/New_York", utc(2026, 3, 9, 4, 0)) == date(2026, 3, 9)
    # DST ends 2026-11-01: midnight on Nov 2 is at 05:00 UTC.
    assert timezones.today_in("America/New_York", utc(2026, 11, 2, 4, 59)) == date(2026, 11, 1)
    assert timezones.today_in("America/New_York", utc(2026, 11, 2, 5, 0)) == date(2026, 11, 2)


def test_today_kolkata_half_hour_offset():
    # Kolkata is UTC+5:30, so midnight is at 18:30 UTC the day before.
    assert timezones.today_in("Asia/Kolkata", utc(2026, 12, 10, 18, 29)) == date(2026, 12, 10)
    assert timezones.today_in("Asia/Kolkata", utc(2026, 12, 10, 18, 30)) == date(2026, 12, 11)


def test_today_sydney_and_london():
    assert timezones.today_in("Australia/Sydney", utc(2026, 12, 10, 12, 59)) == date(2026, 12, 10)
    assert timezones.today_in("Australia/Sydney", utc(2026, 12, 10, 13, 0)) == date(2026, 12, 11)
    assert timezones.today_in("Europe/London", utc(2026, 7, 1, 22, 59)) == date(2026, 7, 1)
    assert timezones.today_in("Europe/London", utc(2026, 7, 1, 23, 0)) == date(2026, 7, 2)


def test_changing_zone_changes_working_out_not_stored_time():
    stored = datetime(2026, 12, 10, 20, 0)  # naive UTC, as stored
    assert timezones.local_date(stored, "America/New_York") == date(2026, 12, 10)
    assert timezones.local_date(stored, "Asia/Tokyo") == date(2026, 12, 11)
    assert stored == datetime(2026, 12, 10, 20, 0)


def test_naive_time_is_read_in_the_zone():
    assert timezones.to_utc_naive(datetime(2026, 12, 10, 9, 0), "America/New_York") == datetime(2026, 12, 10, 14, 0)
    assert timezones.to_utc_naive(datetime(2026, 12, 10, 9, 0), "Asia/Kolkata") == datetime(2026, 12, 10, 3, 30)
    assert timezones.utc_iso(datetime(2026, 12, 10, 14, 0)) == "2026-12-10T14:00:00Z"


def test_last_months():
    months = timezones.last_months(date(2026, 2, 15))
    assert len(months) == 12
    assert months[0] == "2025-03" and months[-1] == "2026-02"


@pytest.mark.parametrize(
    ("zone", "now", "passed"),
    [
        # 23:30 on Dec 9 in New York is Dec 10 in Sydney, so Dec 9 has passed there.
        ("Australia/Sydney", utc(2026, 12, 10, 4, 30), True),
        ("America/New_York", utc(2026, 12, 10, 4, 30), False),
        # 13:30 on Dec 10 in UTC is still 3:30 on Dec 10 in Honolulu.
        ("Pacific/Honolulu", utc(2026, 12, 10, 13, 30), False),
        ("Pacific/Honolulu", utc(2026, 12, 11, 10, 30), True),
    ],
)
def test_a_date_has_passed_the_day_after_it(zone, now, passed):
    day = date(2026, 12, 9) if zone != "Pacific/Honolulu" else date(2026, 12, 10)
    assert timezones.has_passed(day, zone, now) is passed
