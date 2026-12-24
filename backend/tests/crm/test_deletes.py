from sqlalchemy import func, select

from backend.app.crm.tables import activities
from backend.app.db import get_engine


def count_activities():
    with get_engine().connect() as c:
        return c.execute(select(func.count()).select_from(activities)).scalar()


def descriptions(timeline):
    return [e["description"] for e in timeline]


def test_delete_organization(api, client):
    org = api.org("Acme Corp")
    jane = api.contact("Jane Doe", organization_id=org["id"])
    tom = api.contact("Tom Brooks", organization_id=org["id"])
    d1 = api.deal(org["id"], name="Acme renewal", main_contact_id=jane["id"])
    d2 = api.deal(org["id"], name="Acme pilot")
    api.activity(deal_id=d1["id"])
    api.activity(deal_id=d1["id"])
    api.activity(deal_id=d2["id"])
    api.activity(contact_id=jane["id"], description="Own note")

    assert api.get(f"/organizations/{org['id']}/delete-preview") == {"contacts": 2, "deals": 2, "activities": 3}
    api.ok(client.delete(f"/api/organizations/{org['id']}"))

    for person in (jane, tom):
        contact = api.get(f"/contacts/{person['id']}")
        assert contact["organization_id"] is None
        assert "Organization Acme Corp was deleted" in descriptions(contact["timeline"])
    assert "Own note" in descriptions(api.get(f"/contacts/{jane['id']}")["timeline"])
    assert api.get("/deals") == []
    # 1 own note + 2 "Organization ... was deleted" entries are left.
    assert count_activities() == 3


def test_delete_organization_unlinks_reopened_deals_elsewhere(api, client):
    acme = api.org("Acme Corp")
    globex = api.org("Globex")
    won = api.deal(acme["id"], name="Acme renewal", stage="won")
    reopened = api.ok(
        client.post(
            f"/api/deals/{won['id']}/reopen",
            json={
                "stage": "new",
                "values": {"name": "Globex follow-on", "organization_id": globex["id"], "stage": "new", "value": 5},
            },
        ),
        201,
    )
    api.ok(client.delete(f"/api/organizations/{acme['id']}"))
    deal = api.get(f"/deals/{reopened['id']}")
    assert deal["reopened_from_id"] is None
    assert "Original deal Acme renewal was deleted" in descriptions(deal["timeline"])


def test_delete_contact(api, client):
    org = api.org()
    jane = api.contact("Jane Doe", organization_id=org["id"])
    d1 = api.deal(org["id"], name="One", main_contact_id=jane["id"])
    d2 = api.deal(org["id"], name="Two", main_contact_id=jane["id"])
    api.activity(contact_id=jane["id"])
    api.activity(contact_id=jane["id"])
    deal_act = api.activity(deal_id=d1["id"], description="On her deal")

    assert api.get(f"/contacts/{jane['id']}/delete-preview") == {"deals": 2, "activities": 2}
    api.ok(client.delete(f"/api/contacts/{jane['id']}"))

    for d in (d1, d2):
        deal = api.get(f"/deals/{d['id']}")
        assert deal["main_contact_id"] is None
        assert "Main contact Jane Doe was deleted" in descriptions(deal["timeline"])
    assert deal_act["id"] in [e["id"] for e in api.get(f"/deals/{d1['id']}")["timeline"]]
    # The deal activity and 2 "Main contact ..." entries are left.
    assert count_activities() == 3


def test_delete_deal(api, client):
    org = api.org()
    deal = api.deal(org["id"], name="Acme renewal")
    api.activity(deal_id=deal["id"])
    api.activity(deal_id=deal["id"])
    api.move(deal["id"], "proposal")  # adds an app entry too
    assert api.get(f"/deals/{deal['id']}/delete-preview") == {"activities": 2, "reopened": 0}
    api.ok(client.delete(f"/api/deals/{deal['id']}"))
    assert count_activities() == 0  # app entries go with the record


def test_delete_deal_unlinks_reopened(api, client):
    org = api.org()
    won = api.deal(org["id"], name="Acme renewal", stage="won")
    new = api.ok(client.post(f"/api/deals/{won['id']}/reopen", json={"stage": "proposal"}), 201)
    assert api.get(f"/deals/{won['id']}/delete-preview")["reopened"] == 1
    api.ok(client.delete(f"/api/deals/{won['id']}"))
    deal = api.get(f"/deals/{new['id']}")
    assert deal["reopened_from_id"] is None
    assert descriptions(deal["timeline"])[0] == "Original deal Acme renewal was deleted"


def test_app_entries_deleted_with_their_record(api, client):
    contact = api.contact(status="lead")
    org = api.org()
    deal = api.deal(org["id"], main_contact_id=contact["id"])
    api.move(deal["id"], "won")  # contact gets "Became a customer" entry
    assert count_activities() == 2
    api.ok(client.delete(f"/api/contacts/{contact['id']}"))
    # The customer entry is gone; the deal keeps its move entry and gets a new one.
    assert count_activities() == 2


def test_missing_records_give_404(client):
    for path in ("/api/organizations/9", "/api/contacts/9", "/api/deals/9"):
        assert client.get(path).status_code == 404
        assert client.delete(path).status_code == 404
