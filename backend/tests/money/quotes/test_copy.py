"""Copying a quote to a new draft."""

from .conftest import IN_30_DAYS, refused


def test_a_copy_goes_on_the_same_deal_when_it_is_open(q, acme):
    original = q.done(q.made(acme["deal"]["id"], [q.line(acme["training"], 2)], note="Thanks"), "send")
    copy = q.done(original, "copy", 201)
    assert (copy["number"], copy["status"], copy["deal_id"], copy["note"]) == (
        "QT-0002",
        "draft",
        acme["deal"]["id"],
        "Thanks",
    )
    assert [(line["name"], line["quantity"]) for line in copy["lines"]] == [("Training day", 2)]
    assert q.quote(original["id"])["status"] == "sent"


def test_a_copy_of_a_quote_on_a_closed_deal_goes_on_a_picked_open_deal(q, acme):
    original = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    q.ok(q.move(acme["deal"]["id"], "lost"))
    other = q.deal(acme["org"]["id"], name="Acme add-on", stage="qualified")
    q.deal(acme["org"]["id"], name="Acme old", stage="won")

    targets = q.get(f"/quotes/{original['id']}/copy-targets")
    assert (targets["deal_open"], targets["organization_name"]) == (False, "Acme Corp")
    assert [deal["name"] for deal in targets["deals"]] == ["Acme add-on"]

    refused(q.act(original, "copy"), 422, "Pick an open deal to copy this quote to.", "deal_id")
    copy = q.done(original, "copy", 201, deal_id=other["id"])
    assert copy["deal_id"] == other["id"]


def test_a_copy_cant_go_on_a_closed_deal_or_another_organizations(q, acme):
    original = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    q.ok(q.move(acme["deal"]["id"], "lost"))
    q.deal(acme["org"]["id"], name="Acme add-on", stage="qualified")
    closed = q.deal(acme["org"]["id"], name="Acme old", stage="won")
    elsewhere = q.deal(q.org("Globex")["id"], name="Globex rollout", stage="new")
    for deal in (closed, elsewhere):
        refused(
            q.act(original, "copy", deal_id=deal["id"]), 422, "Pick an open deal of the same organization.", "deal_id"
        )


def test_a_copy_is_refused_when_the_organization_has_no_open_deal(q, acme):
    original = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    q.ok(q.move(acme["deal"]["id"], "won"))
    refused(q.act(original, "copy"), 409, "Acme Corp has no open deal to copy this quote to.")


def test_a_copy_keeps_archived_lines_and_gets_a_new_date(q, acme, monkeypatch):
    from datetime import datetime

    from backend.app import timezones

    original = q.made(acme["deal"]["id"], [q.line(acme["training"], unit_price_cents=99_900)], valid_until="2026-12-20")
    q.ok(q.c.post(f"/api/products/{acme['training']['id']}/archive"))
    copy = q.done(original, "copy", 201)
    assert [(line["product_id"], line["unit_price_cents"]) for line in copy["lines"]] == [
        (acme["training"]["id"], 99_900)
    ]
    assert copy["valid_until"] == IN_30_DAYS
    # Saving the copy doesn't check its copied lines again.
    q.ok(q.save(copy, note="Saved"))

    monkeypatch.setattr(timezones, "utc_now", lambda: datetime.fromisoformat("2026-12-20T15:00:00+00:00"))
    assert q.done(original, "copy", 201)["valid_until"] == "2027-01-19"
