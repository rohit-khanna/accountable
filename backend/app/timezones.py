"""The time zones an organization can use, and working with dates in them."""

from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

DEFAULT_ZONE = "America/New_York"

ZONES = [
    ("America/New_York", "US Eastern"),
    ("America/Chicago", "US Central"),
    ("America/Denver", "US Mountain"),
    ("America/Phoenix", "Arizona"),
    ("America/Los_Angeles", "US Pacific"),
    ("America/Anchorage", "Alaska"),
    ("Pacific/Honolulu", "Hawaii"),
    ("Europe/London", "London"),
    ("Europe/Berlin", "Berlin"),
    ("Asia/Kolkata", "Kolkata"),
    ("Asia/Singapore", "Singapore"),
    ("Asia/Tokyo", "Tokyo"),
    ("Australia/Sydney", "Sydney"),
]

ZONE_NAMES = [name for name, _ in ZONES]


def utc_now() -> datetime:
    """The current time in UTC. Tests replace this to fix "today"."""
    return datetime.now(UTC)


def zone_or_default(zone: str | None) -> str:
    return zone or DEFAULT_ZONE


def today_in(zone: str | None, now: datetime | None = None) -> date:
    now = now or utc_now()
    return now.astimezone(ZoneInfo(zone_or_default(zone))).date()


def to_utc_naive(value: datetime, zone: str | None) -> datetime:
    """Store times as naive UTC. A naive input is taken to be in the zone."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=ZoneInfo(zone_or_default(zone)))
    return value.astimezone(UTC).replace(tzinfo=None)


def utc_iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.replace(tzinfo=UTC).isoformat().replace("+00:00", "Z")


def local_date(value: datetime, zone: str | None) -> date:
    """The date of a stored (naive UTC) time in a zone."""
    return value.replace(tzinfo=UTC).astimezone(ZoneInfo(zone_or_default(zone))).date()


def has_passed(day: date, zone: str | None, now: datetime | None = None) -> bool:
    """Whether a date is over in a zone. Something due today has not passed: it passes the day after."""
    return day < today_in(zone, now)


def month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def last_months(today: date, count: int = 12) -> list[str]:
    """Month keys, oldest first, ending with today's month."""
    year, month = today.year, today.month
    keys = []
    for _ in range(count):
        keys.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(keys))
