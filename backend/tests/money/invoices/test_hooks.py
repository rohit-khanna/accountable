from .conftest import line


def test_a_deal_or_organization_with_invoices_cant_be_deleted(inv):
    deal = inv.won_deal(name="Acme renewal")
    inv.draft(deal["id"])
    preview = inv.get(f"/deals/{deal['id']}/delete-preview")
    assert preview["blocked"] == "Acme renewal can't be deleted, because it has 1 invoice."
    assert inv.c.delete(f"/api/deals/{deal['id']}").status_code == 409
    org_id = deal["organization_id"]
    assert inv.get(f"/organizations/{org_id}/delete-preview")["blocked"] == (
        "Acme Corp can't be deleted, because it has 1 invoice."
    )
    assert inv.c.delete(f"/api/organizations/{org_id}").status_code == 409


def test_a_deleted_draft_still_blocks_a_delete(inv):
    deal = inv.won_deal(name="Acme renewal")
    draft = inv.draft(deal["id"])
    inv.ok(inv.c.delete(f"/api/invoices/{draft['id']}"))
    refused = inv.c.delete(f"/api/deals/{deal['id']}")
    assert refused.json()["detail"] == "Acme renewal can't be deleted, because it has 1 deleted draft invoice."


def deal_edit(deal, **changes):
    fields = ("name", "organization_id", "stage", "value", "probability", "planned_close_date", "main_contact_id")
    return {**{name: deal[name] for name in fields}, "version": deal["version"], **changes}


def test_a_won_deal_value_cant_go_below_its_invoices(inv):
    deal = inv.won_deal(value=10000, name="Acme renewal")
    inv.issued(deal["id"], [line(inv.product(price_cents=550_050))])
    refused = inv.c.put(f"/api/deals/{deal['id']}", json=deal_edit(deal, value=5000))
    assert refused.status_code == 409
    assert refused.json()["detail"] == "Acme renewal has $5,500.50 of invoices, so its value can't be less than $5,501."
    inv.ok(inv.c.put(f"/api/deals/{deal['id']}", json=deal_edit(deal, value=5501)))


def test_a_deal_with_invoices_keeps_its_organization(inv):
    deal = inv.won_deal(name="Acme renewal")
    inv.draft(deal["id"])
    other = inv.org("Globex")
    refused = inv.c.put(f"/api/deals/{deal['id']}", json=deal_edit(deal, organization_id=other["id"]))
    assert refused.json()["detail"] == "Acme renewal has invoices, so its organization can't change."
