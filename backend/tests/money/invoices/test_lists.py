from .conftest import line


def test_the_list_strip_and_panels_leave_out_deleted_and_void(inv):
    product = inv.product(price_cents=10_000)
    deal = inv.won_deal(value=1000, name="Acme renewal")
    other = inv.won_deal(value=1000, name="Globex deal", org_name="Globex")
    paid_part = inv.issued(deal["id"], [line(product)])
    inv.ok(inv.pay(paid_part, 2_500), 201)
    void = inv.issued(deal["id"], [line(product)])
    inv.ok(inv.c.post(f"/api/invoices/{void['id']}/void"))
    deleted = inv.draft(deal["id"])
    inv.ok(inv.c.delete(f"/api/invoices/{deleted['id']}"))
    draft = inv.draft(deal["id"])
    inv.issued(other["id"], [line(product, 2)])

    everything = inv.get("/invoices")
    # Drafts first, then newest issued first.
    assert everything["invoices"][0]["id"] == draft["id"]
    assert deleted["id"] not in [i["id"] for i in everything["invoices"]]
    assert (everything["owed_cents"], everything["overdue_cents"]) == (7_500 + 20_000, 0)
    first = everything["invoices"][0]
    assert (first["number"], first["owed_cents"], first["issue_date"]) == (None, None, None)

    by_deal = inv.get(f"/invoices?deal_id={deal['id']}")
    assert len(by_deal["invoices"]) == 3
    assert by_deal["invoiced_cents"] == 10_000
    by_org = inv.get(f"/invoices?organization_id={other['organization_id']}")
    assert [i["deal_name"] for i in by_org["invoices"]] == ["Globex deal"]


def test_an_issued_invoice_past_its_due_date_shows_as_overdue(inv, monkeypatch):
    from datetime import UTC, datetime

    from backend.app import timezones

    invoice = inv.issued(inv.won_deal()["id"], [line(inv.product())])
    monkeypatch.setattr(timezones, "utc_now", lambda: datetime(2027, 1, 10, 15, tzinfo=UTC))
    listed = inv.get("/invoices")
    assert listed["invoices"][0]["display_status"] == "overdue"
    assert listed["overdue_cents"] == 300
    assert inv.get(f"/invoices/{invoice['id']}")["document"]["mark"] == "OVERDUE"
