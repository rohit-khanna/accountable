from collections import Counter

from sqlalchemy import select

from backend.app import timezones
from backend.app.crm import rules
from backend.app.crm.sample_data import seed
from backend.app.crm.tables import activities, contacts, deals, organizations
from backend.app.sample import PEOPLE
from backend.app.timezones import DEFAULT_ZONE, ZONE_NAMES

from ..conftest import NOW


def load(conn):
    seed(conn, NOW)
    return {
        "orgs": conn.execute(select(organizations)).mappings().all(),
        "contacts": conn.execute(select(contacts)).mappings().all(),
        "deals": conn.execute(select(deals)).mappings().all(),
        "activities": conn.execute(select(activities)).mappings().all(),
    }


def test_counts_near_the_spec(conn):
    data = load(conn)
    # About 15 organizations, plus five suppliers that only send bills.
    assert 13 <= len([o for o in data["orgs"] if o["type"] != "supplier"]) <= 17
    assert 35 <= len(data["contacts"]) <= 45
    assert 27 <= len(data["deals"]) <= 33
    logged = [a for a in data["activities"] if a["kind"] != rules.SYSTEM_KIND]
    assert 70 <= len(logged) <= 90


def test_every_status_stage_and_activity_type(conn):
    data = load(conn)
    assert {c["status"] for c in data["contacts"]} == set(rules.STATUSES)
    assert {d["stage"] for d in data["deals"]} == set(rules.STAGES)
    assert {a["kind"] for a in data["activities"]} == set(rules.ACTIVITY_KINDS) | {rules.SYSTEM_KIND}


def test_industries_zones_and_contacts_without_org(conn):
    data = load(conn)
    assert len({o["industry"] for o in data["orgs"]}) >= 5
    zones = {o["time_zone"] for o in data["orgs"]}
    assert zones <= set(ZONE_NAMES)
    assert len([z for z in zones if not z.startswith(("America/", "Pacific/"))]) >= 3
    assert any(c["organization_id"] is None for c in data["contacts"])


def test_late_reopened_and_closed_spread(conn):
    data = load(conn)
    zone = {o["id"]: o["time_zone"] for o in data["orgs"]}
    late = [
        d
        for d in data["deals"]
        if rules.is_late(d["stage"], d["planned_close_date"], timezones.today_in(zone[d["organization_id"]], NOW))
    ]
    assert len(late) >= 1
    assert any(d["reopened_from_id"] for d in data["deals"])
    won_months = {timezones.month_key(d["actual_close_date"]) for d in data["deals"] if d["stage"] == "won"}
    assert len(won_months) == 12
    assert timezones.month_key(timezones.today_in(DEFAULT_ZONE, NOW)) in won_months
    future = [
        d
        for d in data["deals"]
        if rules.is_open(d["stage"])
        and d["planned_close_date"]
        and d["planned_close_date"] > timezones.today_in(zone[d["organization_id"]], NOW)
    ]
    assert len(future) >= 5


def test_follow_ups_overdue_upcoming_and_done(conn):
    data = load(conn)
    today = timezones.today_in(DEFAULT_ZONE, NOW)
    states = Counter(
        rules.follow_up_state(a["follow_up_date"], a["done"], today) for a in data["activities"] if a["follow_up_date"]
    )
    assert states["overdue"] >= 2 and states["upcoming"] >= 3
    assert any(a["done"] for a in data["activities"])


def test_nothing_in_the_future(conn):
    data = load(conn)
    now = NOW.replace(tzinfo=None)
    assert all(a["happened_at"] <= now for a in data["activities"])
    assert all(d["created_at"] <= now for d in data["deals"])


def test_seed_resets(conn):
    load(conn)
    data = load(conn)
    assert len(data["orgs"]) == 20


def test_sample_organizations_have_each_type(conn):
    types = [o["type"] for o in load(conn)["orgs"]]
    assert types.count("supplier") == 5 and types.count("both") == 1 and types.count("customer") == 14


def test_sample_deals_belong_to_customers(conn):
    data = load(conn)
    customers = {o["id"] for o in data["orgs"] if o["type"] in ("customer", "both")}
    assert all(d["organization_id"] in customers for d in data["deals"])


def test_sample_records_are_added_by_made_up_people(conn):
    data = load(conn)
    for rows in data.values():
        assert {r["added_by"] for r in rows} == set(PEOPLE)
    assert all(email.endswith("@example.com") for email in PEOPLE)
