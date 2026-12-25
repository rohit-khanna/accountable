def test_an_organization_with_bills_cant_be_deleted(api, client, bills):
    supplier = bills.supplier()
    bills.add(supplier["id"])
    bills.add(supplier["id"], number="CN-1002")
    reason = "Cloudnine Software can't be deleted, because it has 2 bills."
    assert api.get(f"/organizations/{supplier['id']}/delete-preview")["blocked"] == reason
    r = client.delete(f"/api/organizations/{supplier['id']}")
    assert r.status_code == 409 and r.json()["detail"] == reason


def test_an_organization_with_bills_cant_become_a_customer(api, client, bills):
    supplier = bills.supplier()
    bills.add(supplier["id"])
    body = {"name": "Cloudnine Software", "type": "customer", "version": 1}
    r = client.put(f"/api/organizations/{supplier['id']}", json=body)
    assert r.status_code == 409
    assert r.json() == {"detail": "Cloudnine Software has bills, so it must stay a supplier.", "field": "type"}
    both = api.ok(client.put(f"/api/organizations/{supplier['id']}", json={**body, "type": "both"}))
    assert both["type"] == "both"


def test_a_supplier_without_bills_can_become_a_customer(api, client, bills):
    supplier = bills.supplier()
    body = {"name": "Cloudnine Software", "type": "customer", "version": 1}
    assert api.ok(client.put(f"/api/organizations/{supplier['id']}", json=body))["type"] == "customer"
