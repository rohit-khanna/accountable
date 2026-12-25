"""A deal or organization with quotes can't be deleted."""

from .conftest import refused


def test_a_deal_with_quotes_cant_be_deleted(q, acme):
    q.made(acme["deal"]["id"], [])
    deal_id = acme["deal"]["id"]
    message = "Acme renewal can't be deleted, because it has 1 quote."
    assert q.get(f"/deals/{deal_id}/delete-preview")["blocked"] == message
    refused(q.c.delete(f"/api/deals/{deal_id}"), 409, message)


def test_an_organization_whose_deals_have_quotes_cant_be_deleted(q, acme):
    other = q.deal(acme["org"]["id"], name="Acme add-on", stage="proposal")
    for deal in (acme["deal"], other, acme["deal"]):
        q.made(deal["id"], [])
    org_id = acme["org"]["id"]
    message = "Acme Corp can't be deleted, because it has 3 quotes."
    assert q.get(f"/organizations/{org_id}/delete-preview")["blocked"] == message
    refused(q.c.delete(f"/api/organizations/{org_id}"), 409, message)


def test_a_deal_and_organization_without_quotes_can_still_be_deleted(q, acme):
    q.made(acme["deal"]["id"], [])
    globex = q.org("Globex")
    deal = q.deal(globex["id"], name="Globex rollout")
    assert "blocked" not in q.get(f"/deals/{deal['id']}/delete-preview")
    q.ok(q.c.delete(f"/api/deals/{deal['id']}"))
    q.ok(q.c.delete(f"/api/organizations/{globex['id']}"))
