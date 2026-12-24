from datetime import UTC, datetime

from backend.app import timezones


def at(monkeypatch, *when):
    monkeypatch.setattr(timezones, "utc_now", lambda: datetime(*when, tzinfo=UTC))


def close(api, monkeypatch, org_id, stage, value, when, name="Deal"):
    """Make a deal and close it at a given UTC time."""
    at(monkeypatch, *when)
    deal = api.deal(org_id, name=name, stage="negotiation", value=value)
    return api.ok(api.move(deal["id"], stage))


def build(api, monkeypatch):
    ny = api.org("NY Co")
    tokyo = api.org("Tokyo Co", time_zone="Asia/Tokyo")
    close(api, monkeypatch, ny["id"], "won", 10000, (2026, 12, 2, 15))
    close(api, monkeypatch, ny["id"], "won", 5000, (2026, 12, 5, 15))
    close(api, monkeypatch, ny["id"], "won", 20000, (2026, 11, 12, 15))
    close(api, monkeypatch, ny["id"], "lost", 8000, (2026, 11, 20, 15))
    close(api, monkeypatch, ny["id"], "won", 4000, (2026, 3, 1, 15))
    close(api, monkeypatch, ny["id"], "won", 9999, (2025, 11, 30, 15))  # older than 12 months
    # Nov 30 20:00 UTC is Dec 1 in Tokyo: the deal falls in December.
    close(api, monkeypatch, tokyo["id"], "won", 3000, (2026, 11, 30, 20))
    at(monkeypatch, 2026, 12, 10, 15)
    api.deal(ny["id"], name="Open A", stage="proposal", value=10000)  # expected 4000
    api.deal(ny["id"], name="Open B", stage="new", value=2000)  # expected 100
    return ny, tokyo


def test_key_figures(api, monkeypatch):
    build(api, monkeypatch)
    d = api.get("/dashboard")
    assert d["today"] == "2026-12-10"
    assert d["open_value"] == 12000 and d["open_expected"] == 4100 and d["open_count"] == 2
    assert d["won_this_month"] == {"revenue": 18000, "count": 3}
    assert d["won_last_month"] == {"revenue": 20000, "count": 1}


def test_twelve_months_by_close_date_in_org_zone(api, monkeypatch):
    build(api, monkeypatch)
    d = api.get("/dashboard")
    months = {m["month"]: m for m in d["months"]}
    assert len(d["months"]) == 12
    assert d["months"][0]["month"] == "2026-01" and d["months"][-1]["month"] == "2026-12"
    assert months["2026-12"] == {"month": "2026-12", "revenue": 18000, "lost_value": 0, "won": 3, "lost": 0}
    assert months["2026-11"] == {"month": "2026-11", "revenue": 20000, "lost_value": 8000, "won": 1, "lost": 1}
    assert months["2026-03"]["revenue"] == 4000
    assert d["revenue_total"] == 42000
    assert d["won_total"] == 5 and d["lost_total"] == 1
    assert d["best_month"] == "2026-11"


def test_lost_value_by_close_date_in_org_zone(api, monkeypatch):
    ny, tokyo = build(api, monkeypatch)
    close(api, monkeypatch, ny["id"], "lost", 7000, (2025, 11, 30, 15))  # older than 12 months
    # Nov 30 20:00 UTC is Dec 1 in Tokyo: the deal falls in December.
    close(api, monkeypatch, tokyo["id"], "lost", 50000, (2026, 11, 30, 20))
    at(monkeypatch, 2026, 12, 10, 15)
    d = api.get("/dashboard")
    lost = {m["month"]: m["lost_value"] for m in d["months"] if m["lost_value"]}
    assert lost == {"2026-11": 8000, "2026-12": 50000}
    assert d["lost_value_total"] == 58000
    # Lost deals change neither the revenue nor the best month.
    assert d["revenue_total"] == 42000 and d["best_month"] == "2026-11"


def test_new_month_in_org_zone_counts_as_this_month(api, monkeypatch):
    tokyo = api.org("Tokyo Co", time_zone="Asia/Tokyo")
    # Dec 31 20:00 UTC is still Dec 31 in New York but Jan 1 in Tokyo.
    close(api, monkeypatch, tokyo["id"], "won", 3000, (2026, 12, 31, 20))
    d = api.get("/dashboard")
    assert d["months"][-1] == {"month": "2026-12", "revenue": 3000, "lost_value": 0, "won": 1, "lost": 0}
    assert d["won_this_month"] == {"revenue": 3000, "count": 1}


def test_funnel_counts_open_deals_by_current_stage(api, monkeypatch):
    ny, _ = build(api, monkeypatch)
    at(monkeypatch, 2026, 12, 10, 15)
    back = api.deal(ny["id"], name="Went back", stage="negotiation", value=1000)
    api.ok(api.move(back["id"], "qualified"))
    at(monkeypatch, 2024, 1, 10, 15)
    api.deal(ny["id"], name="Old open", stage="proposal", value=500)  # created long ago, still open
    funnel = {f["stage"]: f for f in api.get("/dashboard")["funnel"]}
    # Won and lost deals are left out, whatever stages they passed through.
    assert funnel == {
        "new": {"stage": "new", "count": 1, "value": 2000},
        "qualified": {"stage": "qualified", "count": 1, "value": 1000},
        "proposal": {"stage": "proposal", "count": 2, "value": 10500},
        "negotiation": {"stage": "negotiation", "count": 0, "value": 0},
    }


def test_follow_ups_overdue_and_upcoming_in_record_zone(api, monkeypatch):
    at(monkeypatch, 2026, 12, 10, 20)  # Dec 10 in New York, Dec 11 in Tokyo
    ny = api.org("NY Co")
    tokyo = api.org("Tokyo Co", time_zone="Asia/Tokyo")
    jane = api.contact(organization_id=ny["id"])
    deal = api.deal(tokyo["id"])
    a = api.activity(contact_id=jane["id"], follow_up_date="2026-12-09", description="Overdue NY")
    b = api.activity(deal_id=deal["id"], follow_up_date="2026-12-10", description="Overdue Tokyo")
    c = api.activity(contact_id=jane["id"], follow_up_date="2026-12-10", description="Today NY")
    d = api.activity(contact_id=jane["id"], follow_up_date="2026-12-20", description="In 10 days")
    api.activity(contact_id=jane["id"], follow_up_date="2026-12-21", description="Too far")
    api.activity(contact_id=jane["id"], follow_up_date="2026-12-01", done=True, description="Done")
    dash = api.get("/dashboard")
    assert [e["id"] for e in dash["overdue"]] == [a["id"], b["id"]]
    assert [e["id"] for e in dash["upcoming"]] == [c["id"], d["id"]]
    assert dash["overdue"][1]["deal_name"] == "Acme renewal"


def test_marking_done_removes_follow_up(api, client):
    contact = api.contact()
    act = api.activity(contact_id=contact["id"], follow_up_date="2026-12-11")
    assert len(api.get("/dashboard")["upcoming"]) == 1
    api.ok(client.post(f"/api/activities/{act['id']}/done", json={"done": True}))
    assert api.get("/dashboard")["upcoming"] == []


def test_recent_activity_ten_newest_with_links(api):
    org = api.org()
    contact = api.contact()
    deal = api.deal(org["id"], name="Acme renewal")
    made = [api.activity(contact_id=contact["id"], happened_at=f"2026-12-0{n}T09:00") for n in range(1, 10)]
    api.move(deal["id"], "proposal")  # app entry, now
    api.move(deal["id"], "negotiation")  # app entry, now
    recent = api.get("/dashboard")["recent"]
    assert len(recent) == 10
    assert [e["description"] for e in recent[:2]] == [
        "Moved from Proposal to Negotiation",
        "Moved from New to Proposal",
    ]
    assert recent[0]["deal_id"] == deal["id"] and recent[0]["deal_name"] == "Acme renewal"
    assert [e["id"] for e in recent[2:]] == [a["id"] for a in reversed(made)][:8]
    assert recent[2]["contact_name"] == "Jane Doe"


def test_empty_dashboard(api):
    d = api.get("/dashboard")
    assert d["open_value"] == 0 and d["best_month"] is None and d["recent"] == []
