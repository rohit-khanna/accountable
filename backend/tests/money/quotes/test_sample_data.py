"""The sample quotes, built from the sample deals and products."""

from collections import Counter

from backend.app.commands import seed
from backend.app.money.quotes.sample_data import matching_lines

from ...conftest import NOW

PRODUCTS = [
    {"id": 1, "name": "License", "description": None, "price_cents": 120_000},
    {"id": 2, "name": "Support", "description": None, "price_cents": 90_000},
    {"id": 3, "name": "Training", "description": None, "price_cents": 185_000},
    {"id": 4, "name": "Rollout", "description": None, "price_cents": 350_000},
]


def test_matching_lines_add_up_to_the_value_exactly():
    for value in (50_000, 250_000, 2_000_000):
        lines = matching_lines(PRODUCTS, 1, value)
        assert sum(line["quantity"] * line["unit_price_cents"] for line in lines) == value
        assert all(line["unit_price_cents"] > 0 for line in lines)


def test_the_seed_makes_quotes_of_every_status_matching_the_won_deals(q, conn):
    seed(conn, NOW)
    conn.commit()

    quotes = q.get("/quotes")["quotes"]
    shown = Counter(quote["shown_status"] for quote in quotes)
    assert set(shown) == {"draft", "sent", "expired", "accepted", "declined"}
    assert shown["expired"] == 2

    numbers = [quote["number"] for quote in reversed(quotes)]
    assert numbers == [f"QT-{n:04d}" for n in range(1, len(quotes) + 1)]

    deals = {deal["id"]: deal for deal in q.get("/deals")}
    accepted = [quote for quote in quotes if quote["status"] == "accepted"]
    assert accepted
    for quote in accepted:
        deal = deals[quote["deal_id"]]
        assert deal["stage"] == "won"
        assert quote["subtotal_cents"] == deal["value"] * 100
    for quote in quotes:
        if quote["status"] in ("draft", "sent"):
            assert deals[quote["deal_id"]]["stage"] in ("proposal", "negotiation")
