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
            "main_contact_id": None,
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


def test_a_deals_main_contact_and_an_organizations_open_deals(api):
    org = api.org("Acme Corp")
    other = api.org("Globex")
    jane = api.contact("Jane Doe", email="jane@acme.test", organization_id=org["id"])
    deal = api.deal(org["id"], name="Acme renewal", stage="proposal", main_contact_id=jane["id"])
    api.deal(org["id"], name="Acme add-on", stage="new")
    api.deal(org["id"], name="Acme old", stage="won")
    api.deal(other["id"], name="Globex rollout", stage="new")
    with get_engine().begin() as conn:
        assert hooks.lookups.deal(conn, deal["id"])["main_contact_id"] == jane["id"]
        assert hooks.lookups.contact(conn, jane["id"]) == {
            "id": jane["id"],
            "name": "Jane Doe",
            "email": "jane@acme.test",
        }
        open_deals = hooks.lookups.open_deals(conn, org["id"])
    assert [(d["name"], d["stage"]) for d in open_deals] == [("Acme add-on", "new"), ("Acme renewal", "proposal")]


def test_summaries_of_many_deals_at_once(api):
    org = api.org("Acme Corp", time_zone="Asia/Tokyo")
    first = api.deal(org["id"], name="Acme renewal", stage="proposal")
    second = api.deal(org["id"], name="Acme add-on", stage="won")
    with get_engine().begin() as conn:
        found = hooks.lookups.deal_summaries(conn, [first["id"], second["id"], 999])
    assert found == {
        first["id"]: {
            "id": first["id"],
            "name": "Acme renewal",
            "stage": "proposal",
            "organization_id": org["id"],
            "organization_name": "Acme Corp",
            "time_zone": "Asia/Tokyo",
        },
        second["id"]: {
            "id": second["id"],
            "name": "Acme add-on",
            "stage": "won",
            "organization_id": org["id"],
            "organization_name": "Acme Corp",
            "time_zone": "Asia/Tokyo",
        },
    }


@pytest.mark.parametrize("lookup", ["deal", "organization", "contact"])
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


def test_many_deals_names_and_zones_at_once(api):
    org = api.org("Acme Corp", time_zone="Asia/Tokyo")
    first = api.deal(org["id"], name="First")
    second = api.deal(org["id"], name="Second", stage="won")
    with get_engine().begin() as conn:
        found = hooks.lookups.deal_summaries(conn, [first["id"], second["id"], first["id"]])
        assert found[second["id"]] == {
            "id": second["id"],
            "name": "Second",
            "stage": "won",
            "organization_id": org["id"],
            "organization_name": "Acme Corp",
            "time_zone": "Asia/Tokyo",
        }
        assert set(found) == {first["id"], second["id"]}
        assert hooks.lookups.deal_summaries(conn, []) == {}
        assert [deal["name"] for deal in hooks.lookups.won_deals(conn)] == ["Second"]
