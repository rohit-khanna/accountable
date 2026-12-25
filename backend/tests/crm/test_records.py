import pytest

# Organizations


def test_organization_crud(api, client):
    org = api.org("Acme Corp", website="acme.com", industry="Manufacturing", notes="Line one\nLine two")
    assert org["time_zone"] == "America/New_York"  # US Eastern by default
    assert org["contact_count"] == 0 and org["open_deal_count"] == 0

    updated = api.ok(
        client.put(
            f"/api/organizations/{org['id']}",
            json={"name": "Acme Corporation", "time_zone": "Europe/London", "version": 1},
        )
    )
    assert updated["name"] == "Acme Corporation" and updated["time_zone"] == "Europe/London"
    assert updated["website"] is None

    assert [o["name"] for o in api.get("/organizations")] == ["Acme Corporation"]
    api.ok(client.delete(f"/api/organizations/{org['id']}"))
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_organization_counts(api):
    org = api.org()
    api.contact(organization_id=org["id"])
    api.deal(org["id"], stage="proposal")
    api.deal(org["id"], name="Old", stage="won")
    row = api.get("/organizations")[0]
    assert row["contact_count"] == 1 and row["open_deal_count"] == 1


def test_organization_name_required(client):
    r = client.post("/api/organizations", json={"name": "   "})
    assert r.status_code == 422
    assert r.json() == {"detail": "Enter a name.", "field": "name", "errors": {"name": "Enter a name."}}
    assert client.post("/api/organizations", json={}).json()["field"] == "name"


@pytest.mark.parametrize("name", ["Acme Corp", "acme corp", "  ACME CORP  "])
def test_duplicate_organization_refused(api, client, name):
    api.org("Acme Corp")
    r = client.post("/api/organizations", json={"name": name})
    assert r.status_code == 409
    assert r.json()["detail"] == "An organization called Acme Corp already exists."
    assert r.json()["field"] == "name"


def test_duplicate_organization_refused_on_edit(api, client):
    api.org("Acme Corp")
    other = api.org("Globex")
    r = client.put(f"/api/organizations/{other['id']}", json={"name": " acme CORP", "version": 1})
    assert r.status_code == 409
    # Saving itself under the same name is fine.
    api.ok(client.put(f"/api/organizations/{other['id']}", json={"name": "GLOBEX", "version": 1}))


def test_organization_time_zone_must_be_in_list(api, client):
    r = client.post("/api/organizations", json={"name": "X", "time_zone": "Mars/Base"})
    assert r.status_code == 422 and r.json()["detail"] == "Pick a time zone from the list."
    assert api.org("Tokyo Co", time_zone="Asia/Tokyo")["time_zone"] == "Asia/Tokyo"


def test_thirteen_time_zones_offered(api):
    zones = api.get("/time-zones")
    assert len(zones["zones"]) == 13 and zones["default"] == "America/New_York"


# Contacts


def test_contact_crud(api, client):
    org = api.org(time_zone="Asia/Kolkata")
    contact = api.contact("Jane Doe", email="jane@acme.com", phone="555", job_title="CFO", organization_id=org["id"])
    assert contact["status"] == "lead"
    assert contact["organization_name"] == "Acme Corp"
    assert contact["time_zone"] == "Asia/Kolkata"

    updated = api.ok(
        client.put(f"/api/contacts/{contact['id']}", json={"name": "Jane Smith", "status": "qualified", "version": 1})
    )
    assert updated["organization_id"] is None and updated["time_zone"] == "America/New_York"
    assert api.get(f"/contacts/{contact['id']}")["name"] == "Jane Smith"
    api.ok(client.delete(f"/api/contacts/{contact['id']}"))
    assert api.get("/contacts") == []


def test_contact_required_and_email_checks(api, client):
    assert client.post("/api/contacts", json={"name": ""}).json()["field"] == "name"
    r = client.post("/api/contacts", json={"name": "Jane", "email": "not-an-email"})
    assert r.status_code == 422
    assert r.json()["detail"] == "Enter a valid email address, such as jane@example.com."
    assert api.contact("No Email", email="")["email"] is None


def test_duplicate_email_refused_ignoring_case_and_spaces(api, client):
    api.contact("Jane", email="jane@acme.com")
    r = client.post("/api/contacts", json={"name": "Other", "email": "  JANE@acme.com "})
    assert r.status_code == 409
    assert r.json()["detail"] == "A contact with the email jane@acme.com already exists."
    # Many contacts with no email are fine.
    api.contact("A")
    api.contact("B")


def test_new_contact_can_start_at_any_status(api):
    assert api.contact("C", status="customer")["status"] == "customer"


@pytest.mark.parametrize(
    "old,new,ok",
    [
        ("lead", "qualified", True),
        ("lead", "customer", True),
        ("qualified", "customer", True),
        ("qualified", "qualified", True),
        ("customer", "lead", False),
        ("qualified", "lead", False),
        ("customer", "qualified", False),
    ],
)
def test_contact_status_only_moves_forward(api, client, old, new, ok):
    contact = api.contact(status=old)
    r = client.put(f"/api/contacts/{contact['id']}", json={"name": "Jane Doe", "status": new, "version": 1})
    assert (r.status_code == 200) is ok
    if not ok:
        assert r.json()["field"] == "status"
        assert "can't move back" in r.json()["detail"]


# Deals


def test_deal_crud(api, client):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(
        org["id"], stage="proposal", value=12500, main_contact_id=contact["id"], planned_close_date="2027-01-15"
    )
    assert deal["probability"] == 40 and deal["expected_revenue"] == 5000
    assert deal["actual_close_date"] is None
    assert deal["main_contact_name"] == "Jane Doe"
    assert deal["organization_name"] == "Acme Corp"

    body = {
        "name": "Acme big renewal",
        "organization_id": org["id"],
        "stage": "proposal",
        "value": 20000,
        "probability": 55,
        "main_contact_id": None,
        "version": 1,
    }
    updated = api.ok(client.put(f"/api/deals/{deal['id']}", json=body))
    assert updated["probability"] == 55 and updated["expected_revenue"] == 11000
    assert updated["main_contact_id"] is None and updated["planned_close_date"] is None

    api.ok(client.delete(f"/api/deals/{deal['id']}"))
    assert api.get("/deals") == []


@pytest.mark.parametrize(
    "field,value",
    [
        ("value", -1),
        ("value", 12.5),
        ("value", "lots"),
        ("value", None),
        ("probability", 101),
        ("probability", -5),
        ("stage", "maybe"),
        ("name", " "),
    ],
)
def test_deal_field_checks(api, client, field, value):
    org = api.org()
    body = {"name": "D", "organization_id": org["id"], "stage": "new", "value": 100, field: value}
    r = client.post("/api/deals", json=body)
    assert r.status_code == 422
    assert r.json()["field"] == field


def test_deal_needs_organization(api, client):
    r = client.post("/api/deals", json={"name": "D", "stage": "new", "value": 1})
    assert r.status_code == 422 and r.json()["field"] == "organization_id"
    r = client.post("/api/deals", json={"name": "D", "organization_id": 999, "stage": "new", "value": 1})
    assert r.status_code == 422 and r.json()["field"] == "organization_id"


def test_deal_value_zero_ok_and_probability_edges(api):
    org = api.org()
    assert api.deal(org["id"], value=0)["value"] == 0
    assert api.deal(org["id"], probability=0)["probability"] == 0
    assert api.deal(org["id"], probability=100)["probability"] == 100


def test_main_contact_from_another_org_is_allowed(api):
    acme = api.org("Acme Corp")
    globex = api.org("Globex")
    jane = api.contact(organization_id=globex["id"])
    deal = api.deal(acme["id"], main_contact_id=jane["id"])
    assert deal["main_contact_organization_id"] == globex["id"]


def test_late_flag(api):
    org = api.org()
    assert api.deal(org["id"], planned_close_date="2026-12-09")["late"] is True
    assert api.deal(org["id"], planned_close_date="2026-12-10")["late"] is False
    assert api.deal(org["id"])["late"] is False
    assert api.deal(org["id"], stage="won", planned_close_date="2026-01-01")["late"] is False


# Activities


def test_activity_crud_and_follow_up_done(api, client):
    contact = api.contact()
    act = api.activity(contact_id=contact["id"], follow_up_date="2026-12-12")
    assert act["editable"] is True and act["done"] is False
    assert act["happened_at"] == "2026-12-09T15:00:00Z"  # 10:00 in New York
    assert act["follow_up_state"] == "upcoming"

    body = {
        "kind": "email",
        "contact_id": contact["id"],
        "description": "Sent the quote",
        "happened_at": "2026-12-08T09:30",
        "follow_up_date": "2026-12-01",
        "version": 1,
    }
    updated = api.ok(client.put(f"/api/activities/{act['id']}", json=body))
    assert updated["kind"] == "email" and updated["follow_up_state"] == "overdue"

    done = api.ok(client.post(f"/api/activities/{act['id']}/done", json={"done": True}))
    assert done["done"] is True and done["follow_up_state"] is None

    api.ok(client.delete(f"/api/activities/{act['id']}"))
    assert api.get(f"/contacts/{contact['id']}")["timeline"] == []


def test_activity_required_fields(api, client):
    contact = api.contact()
    base = {"kind": "note", "contact_id": contact["id"], "description": "x", "happened_at": "2026-12-09T10:00"}
    for field in ("kind", "description", "happened_at"):
        body = {k: v for k, v in base.items() if k != field}
        r = client.post("/api/activities", json=body)
        assert r.status_code == 422 and r.json()["field"] == field
    assert client.post("/api/activities", json={**base, "kind": "meeting"}).status_code == 422
    assert client.post("/api/activities", json={**base, "description": "  "}).json()["field"] == "description"


def test_activity_relates_to_exactly_one_record(api, client):
    org = api.org()
    contact = api.contact()
    deal = api.deal(org["id"])
    base = {"kind": "note", "description": "x", "happened_at": "2026-12-09T10:00"}
    assert client.post("/api/activities", json=base).status_code == 422
    r = client.post("/api/activities", json={**base, "contact_id": contact["id"], "deal_id": deal["id"]})
    assert r.status_code == 422


def test_activity_related_record_cannot_change(api, client):
    org = api.org()
    contact = api.contact()
    deal = api.deal(org["id"])
    act = api.activity(contact_id=contact["id"])
    body = {
        "kind": "note",
        "deal_id": deal["id"],
        "description": "x",
        "happened_at": "2026-12-09T10:00",
        "version": 1,
    }
    r = client.put(f"/api/activities/{act['id']}", json=body)
    assert r.status_code == 422 and "can't be changed" in r.json()["detail"]


def test_dates_are_dates_and_time_is_date_and_time(api, client):
    org = api.org(time_zone="Asia/Kolkata")
    deal = api.deal(org["id"], planned_close_date="2027-02-01")
    assert deal["planned_close_date"] == "2027-02-01"
    act = api.activity(deal_id=deal["id"], happened_at="2026-12-09T10:00", follow_up_date="2026-12-20")
    assert act["follow_up_date"] == "2026-12-20"
    assert act["happened_at"] == "2026-12-09T04:30:00Z"  # read in Kolkata time
    assert act["time_zone"] == "Asia/Kolkata"
    # A time with an offset is kept as given.
    act = api.activity(deal_id=deal["id"], happened_at="2026-12-09T10:00:00Z")
    assert act["happened_at"] == "2026-12-09T10:00:00Z"


def test_done_ignored_without_follow_up(api):
    contact = api.contact()
    assert api.activity(contact_id=contact["id"], done=True)["done"] is False


# Differences between SQLite and Postgres


def test_lists_are_in_name_order_ignoring_case(api):
    for name in ("banana Co", "Cherry Co", "Apple Co"):
        api.org(name)
        api.contact(name)
    org_id = api.get("/organizations")[0]["id"]
    for name in ("banana", "Cherry", "Apple"):
        api.deal(org_id, name=name)
    assert [o["name"] for o in api.get("/organizations")] == ["Apple Co", "banana Co", "Cherry Co"]
    assert [c["name"] for c in api.get("/contacts")] == ["Apple Co", "banana Co", "Cherry Co"]
    assert [d["name"] for d in api.get("/deals")] == ["Apple", "banana", "Cherry"]


def test_a_renamed_record_moves_in_the_list(api, client):
    first = api.contact("Aaron")
    api.contact("Beth")
    api.ok(client.put(f"/api/contacts/{first['id']}", json={"name": "Zoe", "version": 1}))
    assert [c["name"] for c in api.get("/contacts")] == ["Beth", "Zoe"]


def test_a_deal_can_be_worth_more_than_a_small_integer_holds(api):
    assert api.deal(api.org()["id"], value=5_000_000_000)["value"] == 5_000_000_000


# Organization types


def test_organization_type_defaults_to_customer(api):
    org = api.org()
    assert org["type"] == "customer"
    assert api.get("/organizations")[0]["type"] == "customer"


def test_organization_type_must_be_in_list(client):
    r = client.post("/api/organizations", json={"name": "Acme Corp", "type": "partner"})
    assert r.status_code == 422
    assert r.json()["errors"] == {"type": "Pick a type from the list."}


def test_deal_for_a_supplier_is_refused(api, client):
    supplier = api.org("Cloudnine Software", type="supplier")
    r = client.post("/api/deals", json={"name": "Seats", "organization_id": supplier["id"], "stage": "new", "value": 1})
    assert r.status_code == 422
    assert r.json() == {"detail": "Pick a customer from the list.", "field": "organization_id"}


def test_deal_edit_to_a_supplier_is_refused(api, client):
    deal = api.deal(api.org()["id"])
    supplier = api.org("Cloudnine Software", type="supplier")
    r = client.put(f"/api/deals/{deal['id']}", json={**deal, "organization_id": supplier["id"]})
    assert r.status_code == 422
    assert r.json()["field"] == "organization_id"


def test_deal_for_an_organization_of_both_types_is_allowed(api):
    both = api.org("Stark Supplies", type="both")
    assert api.deal(both["id"])["organization_id"] == both["id"]


def test_organization_with_deals_cant_become_a_supplier(api, client):
    org = api.org()
    api.deal(org["id"])
    r = client.put(f"/api/organizations/{org['id']}", json={"name": "Acme Corp", "type": "supplier", "version": 1})
    assert r.status_code == 409
    assert r.json()["detail"] == "Acme Corp has deals, so it must stay a customer."
    both = client.put(f"/api/organizations/{org['id']}", json={"name": "Acme Corp", "type": "both", "version": 1})
    assert both.json()["type"] == "both"


def test_organization_without_deals_can_become_a_supplier(api, client):
    org = api.org()
    r = client.put(f"/api/organizations/{org['id']}", json={"name": "Acme Corp", "type": "supplier", "version": 1})
    assert r.json()["type"] == "supplier"
