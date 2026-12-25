import pytest

from backend.app.db import get_engine
from backend.app.hooks import hooks
from backend.app.records import ApiError


def test_the_money_area_can_read_a_deal_and_its_organization(api):
    org = api.org("Acme Corp", time_zone="Asia/Tokyo")
    deal = api.deal(org["id"], name="Acme renewal", stage="proposal", value=12000)
    with get_engine().begin() as conn:
        assert hooks.lookups.deal(conn, deal["id"]) == {
            "id": deal["id"],
            "name": "Acme renewal",
            "stage": "proposal",
            "value": 12000,
            "organization_id": org["id"],
            "time_zone": "Asia/Tokyo",
            "version": deal["version"],
        }
        assert hooks.lookups.organization(conn, org["id"]) == {
            "id": org["id"],
            "name": "Acme Corp",
            "time_zone": "Asia/Tokyo",
            "type": "customer",
        }


def test_an_active_product_and_the_company_settings(api):
    body = {"name": "Training day", "description": None, "price_cents": 120000}
    product = api.ok(api.c.post("/api/products", json=body), 201)
    with get_engine().begin() as conn:
        assert hooks.lookups.active_product(conn, product["id"]) == {
            "id": product["id"],
            "name": "Training day",
            "description": None,
            "price_cents": 120000,
        }
        settings = hooks.lookups.company(conn)
    assert (settings["quote_prefix"], settings["invoice_prefix"]) == ("QT-", "INV-")
    assert {"tax_rate_thousandths", "payment_terms_days", "name", "address"} <= settings.keys()


@pytest.mark.parametrize("lookup", ["deal", "organization"])
def test_a_missing_record_is_refused(lookup):
    with get_engine().begin() as conn, pytest.raises(ApiError) as refused:
        getattr(hooks.lookups, lookup)(conn, 999)
    assert refused.value.status == 404


def test_the_money_area_can_move_a_deal_and_add_to_its_timeline(api):
    org = api.org()
    deal = api.deal(org["id"], stage="negotiation", value=10000)
    with get_engine().begin() as conn:
        hooks.lookups.lock_deal(conn, deal["id"])
        hooks.lookups.move_deal(conn, deal["id"], "won", "omar@example.com", {"value": 12500})
        hooks.lookups.add_deal_entry(conn, deal["id"], "Quote QT-0001 was accepted", "omar@example.com")

    after = api.get(f"/deals/{deal['id']}")
    assert (after["stage"], after["value"]) == ("won", 12500)
    entries = [(e["description"], e["added_by"]) for e in after["timeline"]]
    assert ("Moved from Negotiation to Won", "omar@example.com") in entries
    assert ("Quote QT-0001 was accepted", "omar@example.com") in entries


def test_a_closed_deal_is_not_moved(api):
    org = api.org()
    deal = api.deal(org["id"], stage="lost")
    with get_engine().begin() as conn, pytest.raises(ApiError) as refused:
        hooks.lookups.move_deal(conn, deal["id"], "won", "omar@example.com")
    assert refused.value.status == 409


def test_the_money_area_can_read_every_organization(api):
    api.org("Globex")
    supplier = api.org("Cloudnine Software", type="supplier", time_zone="America/Los_Angeles")
    with get_engine().begin() as conn:
        found = hooks.lookups.organizations(conn)
    assert [o["name"] for o in found] == ["Cloudnine Software", "Globex"]
    assert found[0] == {
        "id": supplier["id"],
        "name": "Cloudnine Software",
        "time_zone": "America/Los_Angeles",
        "type": "supplier",
    }
