"""Marking a quote sent, accepted or declined."""

from backend.app import timezones

from ...conftest import JANE, OMAR, client_for
from .conftest import Quotes, refused


def entries(q, deal_id):
    return [(e["description"], e["added_by"]) for e in q.get(f"/deals/{deal_id}")["timeline"]]


def later(monkeypatch, iso_time):
    from datetime import datetime

    monkeypatch.setattr(timezones, "utc_now", lambda: datetime.fromisoformat(iso_time))


def test_send_keeps_who_sent_it_and_when(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    sent = q.done(quote, "send")
    assert (sent["status"], sent["sent_by"], sent["sent_at"]) == ("sent", JANE, "2026-12-10T15:00:00Z")
    assert sent["document"]["mark"] is None


def test_a_draft_with_no_lines_or_a_past_date_cant_be_sent(q, acme, monkeypatch):
    empty = q.made(acme["deal"]["id"], [])
    refused(q.act(empty, "send"), 409, "Add a line before you mark this quote sent.")

    quote = q.made(acme["deal"]["id"], [q.line(acme["seat"])], valid_until="2026-12-11")
    later(monkeypatch, "2026-12-12T15:00:00+00:00")
    refused(q.act(quote, "send"), 409, "The valid-until date has passed. Change it before you mark this quote sent.")


def test_accepting_moves_the_deal_to_won_with_the_value_rounded_up(q, acme):
    other_draft = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    other_sent = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")
    lines = [q.line(acme["training"], 6), q.line(acme["seat"], 1, unit_price_cents=1_239_901 - 1_110_000)]
    quote = q.done(q.made(acme["deal"]["id"], lines), "send")
    assert quote["subtotal_cents"] == 1_239_901

    accepted = Quotes(client_for(OMAR)).done(quote, "accept")
    assert (accepted["status"], accepted["decided_by"]) == ("accepted", OMAR)

    deal = q.get(f"/deals/{acme['deal']['id']}")
    assert (deal["stage"], deal["value"]) == ("won", 12_400)
    found = entries(q, acme["deal"]["id"])
    assert ("Moved from Negotiation to Won", OMAR) in found
    assert ("QT-0001 declined because the deal was won", OMAR) in found
    assert ("QT-0002 declined because the deal was won", OMAR) in found
    assert {q.quote(other["id"])["status"] for other in (other_draft, other_sent)} == {"declined"}


def test_an_expired_quote_cant_be_accepted(q, acme, monkeypatch):
    quote = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")
    later(monkeypatch, "2027-01-10T15:00:00+00:00")
    assert q.quote(quote["id"])["shown_status"] == "expired"
    message = "QT-0001 expired on Jan 9, 2027, so it can't be accepted. Copy it to make a new quote."
    refused(q.act(quote, "accept"), 409, message)


def test_a_quote_on_a_closed_deal_cant_be_accepted(q, acme):
    quote = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")
    q.ok(q.move(acme["deal"]["id"], "won"))
    refused(q.act(q.quote(quote["id"]), "accept"), 409, "Acme renewal is Won, so this quote can't be accepted.")


def test_a_draft_cant_be_accepted(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    refused(q.act(quote, "accept"), 409, "QT-0001 is Draft, so it can't be accepted.")


def test_a_draft_sent_or_expired_quote_can_be_declined_by_hand(q, acme, monkeypatch):
    draft = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    sent = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")
    expiring = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])], valid_until="2026-12-11"), "send")
    later(monkeypatch, "2026-12-12T15:00:00+00:00")
    for quote in (draft, sent, expiring):
        declined = q.done(quote, "decline")
        assert (declined["status"], declined["decided_by"]) == ("declined", JANE)
    found = entries(q, acme["deal"]["id"])
    assert [text for text, _ in found if text.endswith("declined")] == [
        "QT-0003 declined",
        "QT-0002 declined",
        "QT-0001 declined",
    ]
    refused(q.act(q.quote(draft["id"]), "decline"), 409, "QT-0001 is Declined, so it can't be declined.")


def test_a_status_change_on_an_old_version_is_refused(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    q.ok(q.save(quote, note="Changed"))
    refused(q.act(quote, "send"), 409, "This record has changed since you opened it.")


def test_a_refused_deal_move_rolls_the_accept_back(q, acme, monkeypatch):
    from backend.app.hooks import hooks
    from backend.app.records import ApiError

    quote = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")

    def refuse(*_args, **_kwargs):
        raise ApiError(409, "The deal can't move.")

    monkeypatch.setattr(hooks.lookups, "move_deal", refuse)
    refused(q.act(quote, "accept"), 409, "The deal can't move.")
    assert q.quote(quote["id"])["status"] == "sent"
