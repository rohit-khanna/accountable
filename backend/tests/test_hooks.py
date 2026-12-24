"""Other areas block deletes, hear when a deal closes and refuse saves through the shared hooks."""

import pytest

from backend.app.hooks import DeleteBlocker, blocked_message, hooks

from .conftest import Api


@pytest.fixture
def plugged():
    """Whatever a test plugs in is taken out again after it."""
    saved = (
        list(hooks.delete_blockers),
        list(hooks.deal_closed),
        list(hooks.deal_checks),
        list(hooks.organization_checks),
    )
    yield hooks
    hooks.delete_blockers[:], hooks.deal_closed[:], hooks.deal_checks[:], hooks.organization_checks[:] = saved


def block_everything(plugged, count=2):
    plugged.delete_blockers.append(DeleteBlocker("quote", "quotes", lambda _conn, _kind, _id: count))


def test_the_message_names_what_blocks():
    assert blocked_message("Acme Corp", ["2 quotes"]) == "Acme Corp can't be deleted, because it has 2 quotes."
    found = ["2 quotes", "1 invoice", "3 bills"]
    assert (
        blocked_message("Acme Corp", found)
        == "Acme Corp can't be deleted, because it has 2 quotes, 1 invoice and 3 bills."
    )


def test_a_blocked_organization_and_deal_are_not_deleted(api: Api, client, plugged):
    org = api.org("Acme Corp")
    deal = api.deal(org["id"], name="Acme renewal")
    block_everything(plugged)

    reason = "Acme Corp can't be deleted, because it has 2 quotes."
    assert api.get(f"/organizations/{org['id']}/delete-preview")["blocked"] == reason
    assert (
        api.get(f"/deals/{deal['id']}/delete-preview")["blocked"]
        == "Acme renewal can't be deleted, because it has 2 quotes."
    )

    refused = client.delete(f"/api/organizations/{org['id']}")
    assert refused.status_code == 409
    assert refused.json()["detail"] == reason
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 409
    assert api.get(f"/deals/{deal['id']}")["name"] == "Acme renewal"


def test_a_count_of_one_uses_the_singular(api: Api, plugged):
    org = api.org("Acme Corp")
    block_everything(plugged, count=1)
    blocked = api.get(f"/organizations/{org['id']}/delete-preview")["blocked"]
    assert blocked == "Acme Corp can't be deleted, because it has 1 quote."


def test_a_blocker_with_nothing_to_count_lets_the_delete_through(api: Api, client, plugged):
    org = api.org()
    block_everything(plugged, count=0)
    assert "blocked" not in api.get(f"/organizations/{org['id']}/delete-preview")
    api.ok(client.delete(f"/api/organizations/{org['id']}"))


@pytest.mark.parametrize("route", ["board", "menu", "form"])
def test_closing_a_deal_by_any_route_is_heard_once(api: Api, client, plugged, route):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal")
    heard = []
    plugged.deal_closed.append(lambda _conn, closed, person: heard.append((closed["id"], closed["stage"], person)))

    if route == "form":
        body = {"name": deal["name"], "organization_id": org["id"], "stage": "won", "value": deal["value"]}
        api.ok(client.put(f"/api/deals/{deal['id']}", json={**body, "version": deal["version"]}))
    else:
        # The board sends a place in the column, the card menu doesn't.
        api.ok(api.move(deal["id"], "lost", index=0 if route == "board" else None))

    assert heard == [(deal["id"], "proposal", "jane.doe@example.com")]


def test_moving_between_open_stages_is_not_a_close(api: Api, plugged):
    org = api.org()
    deal = api.deal(org["id"], stage="new")
    heard = []
    plugged.deal_closed.append(lambda *_args: heard.append(1))
    api.ok(api.move(deal["id"], "qualified"))
    assert heard == []


def refuse(message, field):
    def check(_conn, _before, _after):
        from backend.app.records import ApiError

        raise ApiError(422, message, field)

    return check


def test_a_check_refuses_a_deal_edit(api: Api, client, plugged):
    org = api.org()
    deal = api.deal(org["id"], value=10000)
    seen = []
    plugged.deal_checks.append(lambda _conn, before, after: seen.append((before["value"], after["value"])))
    plugged.deal_checks.append(refuse("Enter a value of at least $5,000.", "value"))

    body = {
        "name": deal["name"],
        "organization_id": org["id"],
        "stage": "new",
        "value": 100,
        "version": deal["version"],
    }
    refused = client.put(f"/api/deals/{deal['id']}", json=body)

    assert refused.status_code == 422
    assert refused.json()["field"] == "value"
    assert seen == [(10000, 100)]
    assert api.get(f"/deals/{deal['id']}")["value"] == 10000


def test_a_check_refuses_an_organization_edit(api: Api, client, plugged):
    org = api.org("Acme Corp")
    plugged.organization_checks.append(refuse("This name can't change.", "name"))
    body = {"name": "Acme Inc", "time_zone": org["time_zone"], "version": org["version"]}
    assert client.put(f"/api/organizations/{org['id']}", json=body).status_code == 422
    assert api.get(f"/organizations/{org['id']}")["name"] == "Acme Corp"
