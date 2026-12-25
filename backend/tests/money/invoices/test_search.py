from .conftest import line


def test_an_invoice_is_found_by_part_of_its_number(inv):
    product = inv.product()
    deal = inv.won_deal()
    inv.issued(deal["id"], [line(product)])
    inv.draft(deal["id"])
    found = inv.get("/search?q=inv-00")["invoices"]
    assert found["total"] == 1
    assert found["results"][0] | {"id": 0} == {
        "id": 0,
        "name": "INV-0001",
        "number": "INV-0001",
        "organization_name": "Acme Corp",
        "status": "issued",
    }
    assert inv.get("/search?q=0001")["invoices"]["total"] == 1
    assert inv.get("/search?q=draft")["invoices"]["total"] == 0
