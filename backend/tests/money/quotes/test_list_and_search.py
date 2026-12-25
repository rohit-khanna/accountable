"""The Quotes section's list and totals, the deal and organization filters, and search."""

from datetime import datetime

from backend.app import timezones


def test_the_strip_adds_up_each_status_before_tax_with_expired_on_its_own(q, acme, monkeypatch):
    q.settings(tax_rate_thousandths=10_000)
    deal_id = acme["deal"]["id"]
    seat, training = acme["seat"], acme["training"]
    q.made(deal_id, [q.line(seat)])
    q.made(deal_id, [q.line(seat, 2)])
    q.done(q.made(deal_id, [q.line(training)]), "send")
    q.done(q.made(deal_id, [q.line(seat)], valid_until="2026-12-11"), "send")
    q.done(q.made(deal_id, [q.line(seat)]), "decline")
    monkeypatch.setattr(timezones, "utc_now", lambda: datetime.fromisoformat("2026-12-12T15:00:00+00:00"))

    reply = q.get("/quotes")
    assert reply["totals"] == {
        "draft": {"count": 2, "subtotal_cents": 14_850},
        "sent": {"count": 1, "subtotal_cents": 185_000},
        "expired": {"count": 1, "subtotal_cents": 4_950},
        "accepted": {"count": 0, "subtotal_cents": 0},
        "declined": {"count": 1, "subtotal_cents": 4_950},
    }
    assert [quote["number"] for quote in reply["quotes"]] == ["QT-0005", "QT-0004", "QT-0003", "QT-0002", "QT-0001"]
    # Sent at 10% tax: 185,000 + 18,500.
    assert reply["quotes"][2]["total_cents"] == 203_500


def test_quotes_of_a_deal_and_of_an_organization(q, acme):
    other_deal = q.deal(acme["org"]["id"], name="Acme add-on", stage="proposal")
    globex = q.deal(q.org("Globex")["id"], name="Globex rollout", stage="proposal")
    q.made(acme["deal"]["id"], [])
    q.made(other_deal["id"], [])
    q.made(globex["id"], [])

    on_deal = q.get(f"/quotes?deal_id={acme['deal']['id']}")["quotes"]
    assert [quote["number"] for quote in on_deal] == ["QT-0001"]
    on_org = q.get(f"/quotes?organization_id={acme['org']['id']}")["quotes"]
    assert [(quote["number"], quote["deal_name"]) for quote in on_org] == [
        ("QT-0002", "Acme add-on"),
        ("QT-0001", "Acme renewal"),
    ]


def test_search_finds_a_quote_by_part_of_its_number(q, acme):
    for _ in range(12):
        q.made(acme["deal"]["id"], [])
    for text in ("12", "qt-0012", "QT-0012"):
        group = q.get(f"/search?q={text}")["quotes"]
        assert group["results"] == [
            {
                "id": group["results"][0]["id"],
                "name": "QT-0012",
                "shown_status": "draft",
                "deal_name": "Acme renewal",
                "organization_name": "Acme Corp",
            }
        ]
    assert q.get("/search?q=qt")["quotes"]["total"] == 12
