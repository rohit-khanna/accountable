import pytest

NOTHING = {"total": 0, "results": []}


def found(api, text):
    """The names found in each group."""
    reply = api.ok(api.c.get("/api/search", params={"q": text}))
    return {kind: [r["name"] for r in group["results"]] for kind, group in reply.items()}


@pytest.fixture
def records(api):
    org = api.org("Café Élan")
    api.contact("ÉLAN Dupont", organization_id=org["id"])
    api.contact("Solo élan")
    api.deal(org["id"], name="Renewal for élan")
    return org


@pytest.mark.parametrize("text", ["élan", "ÉLAN", "  Éla ", "LAN"])
def test_finds_each_kind_by_part_of_a_name_in_any_case(api, records, text):
    assert found(api, text) == {
        "organizations": ["Café Élan"],
        "contacts": ["Solo élan", "ÉLAN Dupont"],
        "deals": ["Renewal for élan"],
        "products": [],
        "quotes": [],
        "invoices": [],
    }


def test_contacts_and_deals_show_their_organization(api, records):
    reply = api.get("/search?q=élan")
    assert reply["organizations"]["results"] == [
        {"id": records["id"], "name": "Café Élan", "organization_name": None, "stage": None}
    ]
    assert [r["organization_name"] for r in reply["contacts"]["results"]] == [None, "Café Élan"]
    assert reply["deals"]["results"][0]["organization_name"] == "Café Élan"


def test_only_deals_show_their_stage(api, records):
    api.deal(records["id"], name="Won élan", stage="won")
    reply = api.get("/search?q=élan")
    assert [r["stage"] for r in reply["deals"]["results"]] == ["new", "won"]
    assert {r["stage"] for r in reply["contacts"]["results"]} == {None}


@pytest.mark.parametrize("text,name", [("50%", "50% off"), ("a_b", "a_b"), ("/", "and/or"), ("%", "50% off")])
def test_special_characters_match_only_themselves(api, text, name):
    for other in ("50% off", "500 off", "a_b", "axb", "and/or", "and or"):
        api.org(other)
    assert found(api, text)["organizations"] == [name]


@pytest.mark.parametrize("text", ["", "   "])
def test_an_empty_search_gives_nothing(api, records, text):
    reply = api.ok(api.c.get("/api/search", params={"q": text}))
    assert reply == {
        "organizations": NOTHING,
        "contacts": NOTHING,
        "deals": NOTHING,
        "products": NOTHING,
        "quotes": NOTHING,
        "invoices": NOTHING,
    }


def test_gives_five_in_name_order_with_the_total(api):
    for n in (6, 2, 7, 1, 5, 3, 4):
        api.org(f"{'Acme' if n % 2 else 'acme'} {n}")
    group = api.get("/search?q=acme")["organizations"]
    assert group["total"] == 7
    assert [r["name"][-1] for r in group["results"]] == ["1", "2", "3", "4", "5"]


def test_a_renamed_record_is_found_by_its_new_name_only(api, client):
    contact = api.contact("Old Name")
    api.ok(client.put(f"/api/contacts/{contact['id']}", json={"name": "New Name", "version": 1}))
    assert found(api, "new")["contacts"] == ["New Name"] and found(api, "old")["contacts"] == []
