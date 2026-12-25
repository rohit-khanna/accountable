from ..conftest import client_for

LINES = [{"quantity": 2, "unit_price_cents": 300}, {"quantity": 1, "unit_price_cents": 250}]


def test_totals_with_a_given_rate(api):
    body = {"lines": [*LINES, {"quantity": 1, "unit_price_cents": 160}], "tax_rate_thousandths": 5000}
    assert api.ok(api.c.post("/api/money/totals", json=body)) == {
        "amounts": [600, 250, 160],
        "subtotal_cents": 1010,
        "tax_cents": 51,
        "total_cents": 1061,
    }


def test_totals_use_the_rate_in_settings_when_none_is_given(api):
    settings = api.get("/company-settings")
    body = {
        key: settings[key]
        for key in settings
        if key not in ("id", "created_at", "changed_at", "added_by", "changed_by")
    }
    api.ok(api.c.put("/api/company-settings", json={**body, "tax_rate_thousandths": 10000}))
    assert api.ok(api.c.post("/api/money/totals", json={"lines": LINES}))["tax_cents"] == 85


def test_a_quantity_must_be_a_whole_number_from_one(api):
    for quantity in (0, 1.5, "2"):
        refused = api.c.post("/api/money/totals", json={"lines": [{"quantity": quantity, "unit_price_cents": 100}]})
        assert refused.status_code == 422
        assert refused.json()["field"] == "lines.0.quantity"


def test_a_signed_out_request_is_refused():
    assert client_for(None).post("/api/money/totals", json={"lines": LINES}).status_code == 401
