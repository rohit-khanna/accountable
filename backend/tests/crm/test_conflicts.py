import pytest
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError, OperationalError

from backend.app import main
from backend.app.db import get_engine

CHANGED = "This record has changed since you opened it."


@pytest.fixture(params=["organizations", "contacts", "deals", "activities"])
def edit(request, api):
    """A record of each kind, with the body of an edit that renames it."""
    org = api.org()
    contact = api.contact()
    records = {
        "organizations": (org, {"name": "Edited"}, "name"),
        "contacts": (contact, {"name": "Edited"}, "name"),
        "deals": (
            api.deal(org["id"]),
            {"name": "Edited", "organization_id": org["id"], "stage": "new", "value": 5},
            "name",
        ),
        "activities": (
            api.activity(contact_id=contact["id"]),
            {
                "kind": "note",
                "contact_id": contact["id"],
                "description": "Edited",
                "happened_at": "2026-12-09T10:00",
            },
            "description",
        ),
    }
    record, body, label = records[request.param]
    return f"/api/{request.param}/{record['id']}", body, label


def test_an_old_version_is_refused_with_the_latest_and_null_overwrites(api, client, omar, edit):
    path, body, label = edit
    theirs = omar.ok(omar.c.put(path, json={**body, label: "Theirs", "version": 1}))
    refused = client.put(path, json={**body, label: "Mine", "version": 1})
    assert refused.status_code == 409
    assert refused.json() == {"detail": CHANGED, "field": None, "latest": theirs}

    # Nothing was saved, and the version from the reply saves.
    saved = api.ok(client.put(path, json={**body, label: "Mine", "version": refused.json()["latest"]["version"]}))
    assert saved[label] == "Mine" and saved["version"] == 3
    overwritten = api.ok(client.put(path, json={**body, label: "Anyway", "version": None}))
    assert overwritten[label] == "Anyway" and overwritten["version"] == 4


def test_a_missing_version_is_refused(client, edit):
    path, body, _ = edit
    response = client.put(path, json=body)
    assert response.status_code == 422
    assert response.json()["detail"] == "This page is out of date. Refresh it and try again."


def test_a_change_made_at_the_last_moment_is_caught_by_the_save_itself(client, edit):
    """Someone else saves after this request has read the record and checked its version."""
    path, body, label = edit
    table = path.split("/")[2]
    raced = []

    def change_first(conn, _cursor, statement, _parameters, _context, _many):
        if statement.startswith(f"UPDATE {table}") and not raced:
            raced.append(True)
            conn.connection.execute(f"UPDATE {table} SET version = version + 1")

    event.listen(get_engine(), "before_cursor_execute", change_first)
    response = client.put(path, json={**body, "version": 1})
    assert raced and response.status_code == 409
    assert response.json()["detail"] == CHANGED and response.json()["latest"][label] != "Edited"


def test_an_old_form_on_a_won_deal_says_changed_and_not_a_stage_error(api, client, omar):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal")
    omar.ok(omar.move(deal["id"], "won"))
    body = {"name": "D", "organization_id": org["id"], "stage": "proposal", "value": 1, "version": deal["version"]}
    response = client.put(f"/api/deals/{deal['id']}", json=body)
    assert response.json()["detail"] == CHANGED and response.json()["latest"]["stage"] == "won"


def test_moving_and_ticking_need_no_version(api, client, omar):
    deal = api.deal(api.org()["id"])
    activity = api.activity(deal_id=deal["id"], follow_up_date="2026-12-12")
    omar.ok(omar.move(deal["id"], "qualified"))
    assert api.ok(api.move(deal["id"], "proposal"))["stage"] == "proposal"
    for done in (True, False):
        api.ok(client.post(f"/api/activities/{activity['id']}/done", json={"done": done}))


class Deadlock(Exception):
    sqlstate = "40P01"


class ConnectionLost(Exception):
    sqlstate = "08006"


@pytest.mark.parametrize("error", [IntegrityError("", {}, Exception()), OperationalError("", {}, Deadlock())])
def test_saves_that_collide_in_the_database_ask_to_try_again(error):
    response = main.database_error(None, error)  # ty: ignore[invalid-argument-type]
    assert response.status_code == 409
    assert b"Someone else changed this at the same time. Try again." in response.body


def test_other_database_errors_are_not_hidden():
    with pytest.raises(OperationalError):
        main.database_error(None, OperationalError("", {}, ConnectionLost()))  # ty: ignore[invalid-argument-type]
