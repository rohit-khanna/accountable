"""Business rules with no database access."""

import re
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from .timezones import DEFAULT_ZONE

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
USUAL_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}
# Order used for the funnel: Lost is not a step on the way.
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]

STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_KINDS = ["note", "call", "email"]
SYSTEM_KIND = "system"
UPCOMING_DAYS = 10

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def utc_now() -> datetime:
    """The current time in UTC. Tests replace this to fix "today"."""
    return datetime.now(UTC)


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def move_kind(from_stage: str, to_stage: str) -> str:
    """How a move is handled: same, move, reopen or refused."""
    if from_stage == to_stage:
        return "same"
    if is_open(from_stage):
        return "move"
    if is_open(to_stage):
        return "reopen"
    return "refused"


def refused_message(from_stage: str, to_stage: str) -> str:
    return (
        f"A {STAGE_LABELS[from_stage]} deal can't move to {STAGE_LABELS[to_stage]}. "
        "Move it to an open stage to reopen it."
    )


def furthest(current: str, new: str) -> str:
    """The furthest funnel stage reached, given a move to a new stage."""
    if new not in FUNNEL_STAGES:
        return current
    return max(current, new, key=FUNNEL_STAGES.index)


def allowed_statuses(current: str | None) -> list[str]:
    """Statuses a contact may be given. A new contact (None) can take any."""
    if current is None:
        return list(STATUSES)
    return STATUSES[STATUSES.index(current) :]


def status_can_change(old: str, new: str) -> bool:
    return new in allowed_statuses(old)


def normalize_key(text: str | None) -> str | None:
    """Key used for duplicate checks: no spaces at either end, lower case."""
    if text is None:
        return None
    text = text.strip()
    return text.casefold() if text else None


def is_valid_email(email: str) -> bool:
    return bool(_EMAIL.match(email.strip()))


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


def is_late(stage: str, planned_close_date: date | None, today: date) -> bool:
    return is_open(stage) and planned_close_date is not None and planned_close_date < today


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """overdue, upcoming (today or the next 10 days), later, or None."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "later"


def expected_revenue(value: int, probability: int) -> int:
    return (value * probability + 50) // 100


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
