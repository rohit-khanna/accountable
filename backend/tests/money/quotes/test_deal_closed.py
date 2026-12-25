"""When a deal closes by any route, its open quotes are declined."""

from datetime import datetime

import pytest

from backend.app import timezones

from ...conftest import OMAR, client_for
from .conftest import Quotes


def open_quotes(q, acme, monkeypatch):
    """A draft, a sent quote and an expired one."""
    deal_id = acme["deal"]["id"]
    draft = q.made(deal_id, [q.line(acme["seat"])])
    sent = q.done(q.made(deal_id, [q.line(acme["seat"])]), "send")
    expired = q.done(q.made(deal_id, [q.line(acme["seat"])], valid_until="2026-12-11"), "send")
    monkeypatch.setattr(timezones, "utc_now", lambda: datetime.fromisoformat("2026-12-12T15:00:00+00:00"))
    return [draft, sent, expired]


def close_by_board(omar, deal, stage):
    omar.ok(omar.move(deal["id"], stage))


def close_by_form(omar, deal, stage):
    current = omar.get(f"/deals/{deal['id']}")
    body = {
        "name": current["name"],
        "organization_id": current["organization_id"],
        "stage": stage,
        "value": current["value"],
        "main_contact_id": current["main_contact_id"],
        "version": current["version"],
    }
    omar.ok(omar.c.put(f"/api/deals/{deal['id']}", json=body))


@pytest.mark.parametrize("close", [close_by_board, close_by_form])
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_closing_a_deal_declines_its_draft_sent_and_expired_quotes(q, acme, monkeypatch, close, stage):
    quotes = open_quotes(q, acme, monkeypatch)
    close(Quotes(client_for(OMAR)), acme["deal"], stage)
    assert [q.quote(quote["id"])["status"] for quote in quotes] == ["declined"] * 3
    entries = [(e["description"], e["added_by"]) for e in q.get(f"/deals/{acme['deal']['id']}")["timeline"]]
    for number in ("QT-0001", "QT-0002", "QT-0003"):
        assert (f"{number} declined because the deal was {stage}", OMAR) in entries


def test_reopening_leaves_the_quotes_on_the_old_deal(q, acme):
    quote = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")
    q.done(quote, "accept")
    reopened = q.ok(q.c.post(f"/api/deals/{acme['deal']['id']}/reopen", json={"stage": "qualified"}), 201)
    assert q.get(f"/quotes?deal_id={reopened['id']}")["quotes"] == []
    assert [found["status"] for found in q.get(f"/quotes?deal_id={acme['deal']['id']}")["quotes"]] == ["accepted"]
