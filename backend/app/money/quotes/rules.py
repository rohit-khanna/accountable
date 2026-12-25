"""The quotes' small rules, kept apart from the database so each can be tested alone."""

from datetime import date, datetime, timedelta

from ... import timezones

DRAFT = "draft"
SENT = "sent"
ACCEPTED = "accepted"
DECLINED = "declined"
# Shown, never stored: a sent quote whose valid-until date has passed.
EXPIRED = "expired"

STATUS_LABELS = {DRAFT: "Draft", SENT: "Sent", ACCEPTED: "Accepted", DECLINED: "Declined", EXPIRED: "Expired"}
# A quote can be made, saved or accepted only while its deal is not one of these.
CLOSED_DEAL_LABELS = {"won": "Won", "lost": "Lost"}

VALID_DAYS = 30
CENTS_PER_DOLLAR = 100


def format_date(day: date) -> str:
    """A date as the app writes it, such as "Jan 23, 2027"."""
    return f"{day:%b} {day.day}, {day.year}"


def shown_status(status: str, valid_until: date, zone: str | None, now: datetime | None = None) -> str:
    if status == SENT and timezones.has_passed(valid_until, zone, now):
        return EXPIRED
    return status


def deal_value_dollars(subtotal_cents: int) -> int:
    """The subtotal rounded up to the next whole dollar: adding 99 cents before the whole-number division rounds up
    any part of a dollar, so $12,399.01 becomes $12,400 and $12,400.00 stays."""
    return (subtotal_cents + CENTS_PER_DOLLAR - 1) // CENTS_PER_DOLLAR


def default_valid_until(created_on: date) -> date:
    return created_on + timedelta(days=VALID_DAYS)


def is_deal_open(stage: str) -> bool:
    return stage not in CLOSED_DEAL_LABELS


def valid_until_refusal(valid_until: date, created_on: date) -> str | None:
    if valid_until < created_on:
        return f"Enter a date on or after the quote's created date, {format_date(created_on)}."
    return None


def change_refusal(number: str, shown: str) -> str | None:
    """Only a draft can be changed."""
    if shown != DRAFT:
        return f"{number} is {STATUS_LABELS[shown]}, so it can't be changed. Copy it to make a new quote."
    return None


def send_refusal(number: str, shown: str, line_count: int, valid_until: date, zone: str | None, now=None) -> str | None:
    if shown != DRAFT:
        return f"{number} is {STATUS_LABELS[shown]}, so it can't be marked sent."
    if line_count == 0:
        return "Add a line before you mark this quote sent."
    if timezones.has_passed(valid_until, zone, now):
        return "The valid-until date has passed. Change it before you mark this quote sent."
    return None


def accept_refusal(number: str, shown: str, valid_until: date, deal_name: str, deal_stage: str) -> str | None:
    """The deal is checked first: a second accept on the same deal finds it Won, with its other quotes declined."""
    if not is_deal_open(deal_stage):
        return f"{deal_name} is {CLOSED_DEAL_LABELS[deal_stage]}, so this quote can't be accepted."
    if shown == EXPIRED:
        return f"{number} expired on {format_date(valid_until)}, so it can't be accepted. Copy it to make a new quote."
    if shown != SENT:
        return f"{number} is {STATUS_LABELS[shown]}, so it can't be accepted."
    return None


def decline_refusal(number: str, shown: str) -> str | None:
    if shown in (ACCEPTED, DECLINED):
        return f"{number} is {STATUS_LABELS[shown]}, so it can't be declined."
    return None


def new_quote_refusal(deal_name: str, deal_stage: str) -> str | None:
    if not is_deal_open(deal_stage):
        return f"{deal_name} is {CLOSED_DEAL_LABELS[deal_stage]}, so it can't have a new quote."
    return None
