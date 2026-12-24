def ids(timeline):
    return [e["id"] for e in timeline]


def test_newest_first_by_when_it_happened(api):
    contact = api.contact()
    a = api.activity(contact_id=contact["id"], happened_at="2026-12-01T09:00", follow_up_date="2026-12-30")
    b = api.activity(contact_id=contact["id"], happened_at="2026-12-08T09:00", follow_up_date="2026-12-11")
    c = api.activity(contact_id=contact["id"], happened_at="2026-12-05T09:00")
    assert ids(api.get(f"/contacts/{contact['id']}")["timeline"]) == [b["id"], c["id"], a["id"]]


def test_contact_timeline_includes_deal_activity_and_follows_main_contact(api, client):
    org = api.org()
    jane = api.contact("Jane Doe", organization_id=org["id"])
    tom = api.contact("Tom Brooks", organization_id=org["id"])
    deal = api.deal(org["id"], name="Acme renewal", main_contact_id=jane["id"])
    act = api.activity(deal_id=deal["id"], description="Deal call")
    api.move(deal["id"], "proposal")  # app entry on the deal: not on the contact

    timeline = api.get(f"/contacts/{jane['id']}")["timeline"]
    assert ids(timeline) == [act["id"]]
    assert timeline[0]["deal_name"] == "Acme renewal"  # shows where it came from

    body = {
        "name": "Acme renewal",
        "organization_id": org["id"],
        "stage": "proposal",
        "value": 10000,
        "main_contact_id": tom["id"],
        "version": deal["version"] + 1,  # the move changed it once
    }
    api.ok(client.put(f"/api/deals/{deal['id']}", json=body))
    assert api.get(f"/contacts/{jane['id']}")["timeline"] == []
    assert ids(api.get(f"/contacts/{tom['id']}")["timeline"]) == [act["id"]]


def test_contact_page_lists_deals_as_main_contact(api):
    org = api.org()
    jane = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], main_contact_id=jane["id"])
    api.deal(org["id"], name="Other")
    assert [d["id"] for d in api.get(f"/contacts/{jane['id']}")["deals"]] == [deal["id"]]


def test_organization_timeline_combines_contacts_and_deals(api):
    org = api.org()
    other = api.org("Globex")
    jane = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"])
    outsider = api.contact("Out", organization_id=other["id"])
    a = api.activity(contact_id=jane["id"], happened_at="2026-12-01T09:00")
    b = api.activity(deal_id=deal["id"], happened_at="2026-12-02T09:00")
    api.activity(contact_id=outsider["id"])
    page = api.get(f"/organizations/{org['id']}")
    assert ids(page["timeline"]) == [b["id"], a["id"]]
    assert [c["id"] for c in page["contacts"]] == [jane["id"]]
    assert [d["id"] for d in page["deals"]] == [deal["id"]]


def test_app_entries_are_read_only(api, client):
    org = api.org()
    deal = api.deal(org["id"])
    api.move(deal["id"], "qualified")
    entry = api.get(f"/deals/{deal['id']}")["timeline"][0]
    assert entry["kind"] == "system" and entry["editable"] is False
    body = {
        "kind": "note",
        "deal_id": deal["id"],
        "description": "x",
        "happened_at": "2026-12-09T10:00",
        "version": 1,
    }
    assert client.put(f"/api/activities/{entry['id']}", json=body).status_code == 403
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 403
    assert client.post(f"/api/activities/{entry['id']}/done", json={"done": True}).status_code == 403
    assert len(api.get(f"/deals/{deal['id']}")["timeline"]) == 1
