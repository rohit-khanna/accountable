from datetime import datetime

import pytest
from sqlalchemy import update

from backend.app.crm.tables import deals
from backend.app.db import get_engine


def column(api, stage):
    return [d["id"] for d in sorted((d for d in api.get("/deals") if d["stage"] == stage), key=lambda d: d["position"])]


def descriptions(api, deal_id):
    return [e["description"] for e in api.get(f"/deals/{deal_id}")["timeline"]]


def form(deal, **changes):
    body = {k: deal[k] for k in ("name", "organization_id", "stage", "value", "planned_close_date", "main_contact_id")}
    body["probability"] = None
    body["version"] = deal["version"]
    return {**body, **changes}


# Moving an open deal


@pytest.mark.parametrize("how", ["move", "form"])
def test_probability_resets_and_entry_added(api, client, how):
    org = api.org()
    deal = api.deal(org["id"], name="Acme renewal", stage="proposal", probability=55)
    assert deal["probability"] == 55  # hand-set probability is kept until the stage changes
    if how == "move":
        moved = api.ok(api.move(deal["id"], "negotiation"))
    else:
        moved = api.ok(client.put(f"/api/deals/{deal['id']}", json=form(deal, stage="negotiation")))
    assert moved["stage"] == "negotiation" and moved["probability"] == 70
    assert descriptions(api, deal["id"]) == ["Moved from Proposal to Negotiation"]


def test_hand_set_probability_kept_on_edit_without_stage_change(api, client):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal", probability=55)
    edited = api.ok(client.put(f"/api/deals/{deal['id']}", json=form(deal, value=20000)))
    assert edited["probability"] == 55
    assert descriptions(api, deal["id"]) == []


def test_form_can_set_probability_with_the_stage(api, client):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal")
    edited = api.ok(client.put(f"/api/deals/{deal['id']}", json=form(deal, stage="negotiation", probability=80)))
    assert edited["probability"] == 80


@pytest.mark.parametrize("stage,prob", [("won", 100), ("lost", 0)])
def test_closing_sets_actual_close_date_today_in_org_zone(api, stage, prob):
    # Fixed now is Dec 10 15:00 UTC: still Dec 10 in New York, already Dec 11 in Tokyo.
    ny = api.org("NY Co")
    tokyo = api.org("Tokyo Co", time_zone="Asia/Tokyo")
    a = api.ok(api.move(api.deal(ny["id"])["id"], stage))
    b = api.ok(api.move(api.deal(tokyo["id"])["id"], stage))
    assert a["actual_close_date"] == "2026-12-10" and a["probability"] == prob
    assert b["actual_close_date"] == "2026-12-11"


def test_actual_close_date_editable_after(api, client):
    org = api.org()
    deal = api.ok(api.move(api.deal(org["id"])["id"], "won"))
    edited = api.ok(client.put(f"/api/deals/{deal['id']}", json=form(deal, actual_close_date="2026-12-01")))
    assert edited["actual_close_date"] == "2026-12-01"


def test_open_deal_has_no_actual_close_date(api, client):
    org = api.org()
    deal = api.deal(org["id"], actual_close_date="2026-12-01")
    assert deal["actual_close_date"] is None


@pytest.mark.parametrize("how", ["move", "form"])
def test_won_makes_main_contact_customer(api, client, how):
    org = api.org()
    jane = api.contact("Jane Doe", status="lead")
    deal = api.deal(org["id"], name="Acme renewal", stage="negotiation", main_contact_id=jane["id"])
    if how == "move":
        api.ok(api.move(deal["id"], "won"))
    else:
        api.ok(client.put(f"/api/deals/{deal['id']}", json=form(deal, stage="won")))
    contact = api.get(f"/contacts/{jane['id']}")
    assert contact["status"] == "customer"
    assert "Became a customer when Acme renewal was won" in [e["description"] for e in contact["timeline"]]


def test_deal_created_at_won_makes_main_contact_customer(api):
    org = api.org()
    jane = api.contact("Jane Doe", status="lead")
    api.deal(org["id"], name="Acme renewal", stage="won", main_contact_id=jane["id"])
    contact = api.get(f"/contacts/{jane['id']}")
    assert contact["status"] == "customer"
    assert "Became a customer when Acme renewal was won" in [e["description"] for e in contact["timeline"]]


def test_won_with_existing_customer_adds_no_entry(api):
    org = api.org()
    jane = api.contact(status="customer")
    deal = api.deal(org["id"], main_contact_id=jane["id"])
    api.ok(api.move(deal["id"], "won"))
    assert api.get(f"/contacts/{jane['id']}")["timeline"] == []


def test_lost_does_not_change_contact(api):
    org = api.org()
    jane = api.contact(status="lead")
    api.ok(api.move(api.deal(org["id"], main_contact_id=jane["id"])["id"], "lost"))
    assert api.get(f"/contacts/{jane['id']}")["status"] == "lead"


# Won and Lost


@pytest.mark.parametrize("src,dst", [("won", "lost"), ("lost", "won")])
def test_won_lost_refused(api, client, src, dst):
    org = api.org()
    deal = api.deal(org["id"], stage=src)
    r = api.move(deal["id"], dst)
    assert r.status_code == 409
    assert r.json()["detail"].startswith(f"A {src.title()} deal can't move to {dst.title()}.")
    assert client.put(f"/api/deals/{deal['id']}", json=form(deal, stage=dst)).status_code == 409
    assert api.get(f"/deals/{deal['id']}")["stage"] == src


def test_move_to_open_from_closed_needs_reopen(api, client):
    org = api.org()
    deal = api.deal(org["id"], name="Acme renewal", stage="won")
    r = api.move(deal["id"], "proposal")
    assert r.status_code == 409 and "Confirm" in r.json()["detail"]
    assert client.put(f"/api/deals/{deal['id']}", json=form(deal, stage="proposal")).status_code == 409
    assert len(api.get("/deals")) == 1


# Reopening


def test_reopen_creates_linked_deal(api, client):
    org = api.org()
    jane = api.contact()
    old = api.deal(
        org["id"],
        name="Acme renewal",
        stage="negotiation",
        value=12500,
        main_contact_id=jane["id"],
        planned_close_date="2026-12-01",
    )
    old = api.ok(api.move(old["id"], "won"))
    other = api.deal(org["id"], name="Other", stage="proposal")

    new = api.ok(client.post(f"/api/deals/{old['id']}/reopen", json={"stage": "proposal"}), 201)
    assert new["id"] != old["id"]
    assert (new["name"], new["organization_id"], new["main_contact_id"], new["value"]) == (
        "Acme renewal",
        org["id"],
        jane["id"],
        12500,
    )
    assert new["stage"] == "proposal" and new["probability"] == 40
    assert new["planned_close_date"] is None and new["actual_close_date"] is None
    assert new["reopened_from_id"] == old["id"] and new["reopened_from_name"] == "Acme renewal"
    assert descriptions(api, new["id"]) == ["Reopened from Acme renewal"]
    assert column(api, "proposal") == [new["id"], other["id"]]  # at the top

    assert api.get(f"/deals/{old['id']}") | {"timeline": None} == old | {"timeline": None}


def test_reopen_from_form_uses_form_values(api, client):
    acme = api.org("Acme Corp")
    globex = api.org("Globex")
    tom = api.contact("Tom")
    old = api.deal(acme["id"], name="Acme renewal", stage="lost", value=100)
    values = {
        "name": "Globex restart",
        "organization_id": globex["id"],
        "stage": "qualified",
        "value": 900,
        "main_contact_id": tom["id"],
        "probability": 20,
    }
    new = api.ok(client.post(f"/api/deals/{old['id']}/reopen", json={"stage": "qualified", "values": values}), 201)
    assert (new["name"], new["organization_id"], new["value"], new["main_contact_id"]) == (
        "Globex restart",
        globex["id"],
        900,
        tom["id"],
    )
    assert new["probability"] == 20 and new["reopened_from_id"] == old["id"]
    assert api.get(f"/deals/{old['id']}")["name"] == "Acme renewal"


def test_reopen_refused_for_open_deal_or_closed_target(api, client):
    org = api.org()
    open_deal = api.deal(org["id"])
    won = api.deal(org["id"], stage="won")
    assert client.post(f"/api/deals/{open_deal['id']}/reopen", json={"stage": "proposal"}).status_code == 409
    assert client.post(f"/api/deals/{won['id']}/reopen", json={"stage": "lost"}).status_code == 409


# Places in a column


def test_new_deals_go_to_the_top(api):
    org = api.org()
    a = api.deal(org["id"], name="A")
    b = api.deal(org["id"], name="B")
    c = api.deal(org["id"], name="C")
    assert column(api, "new") == [c["id"], b["id"], a["id"]]


def test_move_within_a_column(api):
    org = api.org()
    a, b, c = (api.deal(org["id"], name=n) for n in "ABC")
    assert column(api, "new") == [c["id"], b["id"], a["id"]]
    api.ok(api.move(c["id"], "new", 2))
    assert column(api, "new") == [b["id"], a["id"], c["id"]]
    api.ok(api.move(a["id"], "new", 0))
    assert column(api, "new") == [a["id"], b["id"], c["id"]]
    assert descriptions(api, a["id"]) == []  # no stage change


def test_move_between_columns_at_a_place(api):
    org = api.org()
    a, b = (api.deal(org["id"], name=n, stage="proposal") for n in "AB")
    x = api.deal(org["id"], name="X")
    api.ok(api.move(x["id"], "proposal", 1))
    assert column(api, "proposal") == [b["id"], x["id"], a["id"]]
    assert column(api, "new") == []


def test_menu_move_goes_to_the_top(api):
    org = api.org()
    a = api.deal(org["id"], name="A", stage="proposal")
    x = api.deal(org["id"], name="X")
    api.ok(api.move(x["id"], "proposal"))  # no index: the card menu
    assert column(api, "proposal") == [x["id"], a["id"]]


def test_index_past_the_end_goes_last(api):
    org = api.org()
    a = api.deal(org["id"], name="A", stage="proposal")
    x = api.deal(org["id"], name="X")
    api.ok(api.move(x["id"], "proposal", 99))
    assert column(api, "proposal") == [a["id"], x["id"]]


# Days in stage


def test_days_in_stage(api):
    org = api.org()
    deal = api.deal(org["id"])
    assert deal["days_in_stage"] == 0
    with get_engine().begin() as c:
        c.execute(update(deals).where(deals.c.id == deal["id"]).values(created_at=datetime(2026, 11, 10, 15, 0)))
    assert api.get(f"/deals/{deal['id']}")["days_in_stage"] == 30  # from creation
    with get_engine().begin() as c:
        c.execute(update(deals).where(deals.c.id == deal["id"]).values(stage_changed_at=datetime(2026, 12, 3, 15, 0)))
    assert api.get(f"/deals/{deal['id']}")["days_in_stage"] == 7  # from the last stage change
    won = api.ok(api.move(deal["id"], "won"))
    assert won["days_in_stage"] is None  # closed deals have none


# Totals


def test_column_and_board_totals(api):
    """Figures the pipeline shows come from each deal's value and expected revenue."""
    org = api.org()
    api.deal(org["id"], stage="new", value=1000)  # expected 50
    api.deal(org["id"], stage="proposal", value=10000)  # expected 4000
    api.deal(org["id"], stage="proposal", value=5000, probability=10)  # expected 500
    api.deal(org["id"], stage="won", value=7000)
    api.deal(org["id"], stage="lost", value=3000)
    rows = api.get("/deals")
    totals = {}
    for d in rows:
        t = totals.setdefault(d["stage"], [0, 0, 0])
        t[0] += 1
        t[1] += d["value"]
        t[2] += d["expected_revenue"]
    assert totals["proposal"] == [2, 15000, 4500]
    assert totals["won"] == [1, 7000, 7000]
    open_rows = [d for d in rows if d["stage"] in ("new", "qualified", "proposal", "negotiation")]
    assert sum(d["value"] for d in open_rows) == 16000  # Won and Lost not counted
    assert sum(d["expected_revenue"] for d in open_rows) == 4550


def test_furthest_stage_kept_for_funnel(api):
    org = api.org()
    deal = api.deal(org["id"])
    api.ok(api.move(deal["id"], "negotiation"))
    api.ok(api.move(deal["id"], "qualified"))
    assert api.get(f"/deals/{deal['id']}")["furthest_stage"] == "negotiation"
    api.ok(api.move(deal["id"], "lost"))
    assert api.get(f"/deals/{deal['id']}")["furthest_stage"] == "negotiation"


def test_a_form_can_change_other_fields_with_the_stage(api, client):
    """The new values are the ones used: the new organization's today, the new name and the new main contact."""
    ny = api.org("NY Co")
    tokyo = api.org("Tokyo Co", time_zone="Asia/Tokyo")
    jane = api.contact("Jane Doe")
    deal = api.deal(ny["id"], name="Old name", stage="negotiation")
    changes = {"name": "New name", "organization_id": tokyo["id"], "main_contact_id": jane["id"], "stage": "won"}
    won = api.ok(client.put(f"/api/deals/{deal['id']}", json=form(deal, **changes)))
    assert won["name"] == "New name" and won["actual_close_date"] == "2026-12-11"
    timeline = api.get(f"/contacts/{jane['id']}")["timeline"]
    assert timeline[0]["description"] == "Became a customer when New name was won"


def test_moving_a_missing_deal_gives_404(api):
    assert api.move(99, "won").status_code == 404
