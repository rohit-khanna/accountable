import pytest
from sqlalchemy import select

from backend.app.crm.tables import activities, contacts, deals, organizations
from backend.app.db import get_engine

from ..conftest import JANE, OMAR


def people(table, record_id) -> tuple[str, str]:
    """Who added a record and who last changed it."""
    with get_engine().connect() as conn:
        return tuple(conn.execute(select(table.c.added_by, table.c.changed_by).where(table.c.id == record_id)).one())


def entry(timeline, text):
    return next(e for e in timeline if text in e["description"])


def test_a_second_persons_edit_changes_who_changed_it_only(api, omar):
    org = api.org()
    contact = api.contact()
    deal = api.deal(org["id"])
    activity = api.activity(contact_id=contact["id"])
    edits = [
        (organizations, "organizations", org, {"name": "Acme 2"}),
        (contacts, "contacts", contact, {"name": "Jane 2"}),
        (deals, "deals", deal, {"name": "D", "organization_id": org["id"], "stage": "new", "value": 1}),
        (
            activities,
            "activities",
            activity,
            {"kind": "note", "contact_id": contact["id"], "description": "x", "happened_at": "2026-12-09T10:00"},
        ),
    ]
    for table, path, record, body in edits:
        assert record["added_by"] == JANE and record["version"] == 1
        assert "changed_by" not in record
        assert people(table, record["id"]) == (JANE, JANE)
        edited = omar.ok(omar.c.put(f"/api/{path}/{record['id']}", json={**body, "version": 1}))
        assert edited["added_by"] == JANE and edited["version"] == 2
        assert people(table, record["id"]) == (JANE, OMAR)


def test_ticking_a_follow_up_is_a_change(api, omar):
    activity = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-12-12")
    done = omar.ok(omar.c.post(f"/api/activities/{activity['id']}/done", json={"done": True}))
    assert done["version"] == 2 and people(activities, activity["id"]) == (JANE, OMAR)


def test_winning_a_deal_marks_the_main_contact_and_the_entries(api, omar):
    contact = api.contact()
    deal = api.deal(api.org()["id"], main_contact_id=contact["id"])
    omar.ok(omar.move(deal["id"], "won"))
    assert people(deals, deal["id"]) == (JANE, OMAR)
    assert people(contacts, contact["id"]) == (JANE, OMAR)
    assert entry(api.get(f"/deals/{deal['id']}")["timeline"], "Moved from")["added_by"] == OMAR
    assert entry(api.get(f"/contacts/{contact['id']}")["timeline"], "Became a customer")["added_by"] == OMAR


def test_a_reopened_deal_is_added_by_the_person_who_reopened_it(api, omar):
    won = api.deal(api.org()["id"], stage="won")
    new = omar.ok(omar.c.post(f"/api/deals/{won['id']}/reopen", json={"stage": "new"}), 201)
    assert new["added_by"] == OMAR
    assert entry(api.get(f"/deals/{new['id']}")["timeline"], "Reopened from")["added_by"] == OMAR
    assert people(deals, won["id"]) == (JANE, JANE)


def test_moving_a_card_within_its_column_is_not_a_change(api, omar):
    org = api.org()
    a, b = (api.deal(org["id"], name=name) for name in "AB")
    omar.ok(omar.move(a["id"], "new", 0))
    for deal in (a, b):
        assert people(deals, deal["id"]) == (JANE, JANE)
        assert api.get(f"/deals/{deal['id']}")["version"] == 1


def test_moving_a_card_to_another_column_leaves_the_cards_there_alone(api, omar):
    org = api.org()
    moved = api.deal(org["id"])
    other = api.deal(org["id"], stage="proposal")
    omar.ok(omar.move(moved["id"], "proposal"))
    assert people(deals, other["id"]) == (JANE, JANE)


@pytest.mark.parametrize("what", ["organization", "contact", "deal"])
def test_a_delete_marks_the_records_that_lose_their_link(api, omar, what):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    won = api.deal(org["id"], stage="won")
    elsewhere = api.org("Globex")
    values = {"name": "Next", "organization_id": elsewhere["id"], "stage": "new", "value": 1}
    body = {"stage": "new", "values": {**values, "main_contact_id": contact["id"]}}
    reopened = api.ok(api.c.post(f"/api/deals/{won['id']}/reopen", json=body), 201)

    target, touched = {
        "organization": (f"organizations/{org['id']}", [(contacts, contact), (deals, reopened)]),
        "contact": (f"contacts/{contact['id']}", [(deals, reopened)]),
        "deal": (f"deals/{won['id']}", [(deals, reopened)]),
    }[what]
    omar.ok(omar.c.delete(f"/api/{target}"))
    for table, record in touched:
        assert people(table, record["id"]) == (JANE, OMAR)
        after = api.get(f"/{table.name}/{record['id']}")
        assert after["version"] == record["version"] + 1
        assert entry(after["timeline"], "was deleted")["added_by"] == OMAR
