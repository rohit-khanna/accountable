from datetime import UTC, date, datetime

import pytest

from backend.app.money.quotes import rules

# Jan 23, 2027 is still Jan 23 in Honolulu at 09:00 UTC, but already Jan 24 in Sydney.
ON_THE_EDGE = datetime(2027, 1, 24, 9, 0, tzinfo=UTC)
VALID_UNTIL = date(2027, 1, 23)


def test_a_sent_quote_expires_the_day_after_its_date_in_its_own_time_zone():
    assert rules.shown_status("sent", VALID_UNTIL, "Australia/Sydney", ON_THE_EDGE) == "expired"
    assert rules.shown_status("sent", VALID_UNTIL, "Pacific/Honolulu", ON_THE_EDGE) == "sent"


@pytest.mark.parametrize("status", ["draft", "accepted", "declined"])
def test_only_a_sent_quote_expires(status):
    assert rules.shown_status(status, VALID_UNTIL, "Australia/Sydney", ON_THE_EDGE) == status


@pytest.mark.parametrize(("cents", "dollars"), [(1_239_901, 12_400), (1_240_000, 12_400), (0, 0), (1, 1)])
def test_the_deal_value_rounds_up_to_the_next_dollar(cents, dollars):
    assert rules.deal_value_dollars(cents) == dollars


def test_a_quote_is_valid_for_30_days_by_default():
    assert rules.default_valid_until(date(2026, 12, 24)) == date(2027, 1, 23)


def test_the_valid_until_date_cant_be_before_the_created_date():
    created = date(2026, 12, 24)
    assert rules.valid_until_refusal(created, created) is None
    assert rules.valid_until_refusal(date(2026, 12, 23), created) == (
        "Enter a date on or after the quote's created date, Dec 24, 2026."
    )


def test_only_a_draft_can_be_changed():
    assert rules.change_refusal("QT-0004", "draft") is None
    assert rules.change_refusal("QT-0004", "sent") == (
        "QT-0004 is Sent, so it can't be changed. Copy it to make a new quote."
    )


def test_send_needs_a_draft_with_a_line_and_a_date_not_passed():
    zone = "Australia/Sydney"
    assert rules.send_refusal("QT-0004", "draft", 1, date(2027, 1, 24), zone, ON_THE_EDGE) is None
    assert rules.send_refusal("QT-0004", "draft", 0, date(2027, 1, 24), zone, ON_THE_EDGE) == (
        "Add a line before you mark this quote sent."
    )
    assert rules.send_refusal("QT-0004", "draft", 1, VALID_UNTIL, zone, ON_THE_EDGE) == (
        "The valid-until date has passed. Change it before you mark this quote sent."
    )
    assert rules.send_refusal("QT-0004", "sent", 1, date(2027, 1, 24), zone, ON_THE_EDGE) == (
        "QT-0004 is Sent, so it can't be marked sent."
    )


def test_accept_needs_a_sent_quote_not_expired_on_an_open_deal():
    assert rules.accept_refusal("QT-0004", "sent", VALID_UNTIL, "Acme renewal", "negotiation") is None
    assert rules.accept_refusal("QT-0004", "expired", VALID_UNTIL, "Acme renewal", "negotiation") == (
        "QT-0004 expired on Jan 23, 2027, so it can't be accepted. Copy it to make a new quote."
    )
    assert rules.accept_refusal("QT-0004", "sent", VALID_UNTIL, "Acme renewal", "won") == (
        "Acme renewal is Won, so this quote can't be accepted."
    )
    assert rules.accept_refusal("QT-0004", "draft", VALID_UNTIL, "Acme renewal", "negotiation") == (
        "QT-0004 is Draft, so it can't be accepted."
    )


@pytest.mark.parametrize(
    ("shown", "allowed"), [("draft", True), ("sent", True), ("expired", True), ("accepted", False)]
)
def test_draft_sent_and_expired_quotes_can_be_declined(shown, allowed):
    assert (rules.decline_refusal("QT-0004", shown) is None) == allowed


def test_a_new_quote_needs_an_open_deal():
    assert rules.new_quote_refusal("Acme renewal", "proposal") is None
    assert rules.new_quote_refusal("Acme renewal", "lost") == "Acme renewal is Lost, so it can't have a new quote."
