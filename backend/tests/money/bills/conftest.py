import pytest


class Bills:
    """Makes suppliers and bills through the API."""

    def __init__(self, api, client):
        self.api = api
        self.c = client

    def supplier(self, name="Cloudnine Software", **fields):
        return self.api.org(name, **{"type": "supplier", **fields})

    def body(self, supplier_id, **fields):
        return {
            "organization_id": supplier_id,
            "number": "CN-1001",
            "bill_date": "2026-11-20",
            "due_date": "2026-12-20",
            "amount_cents": 80000,
            "tax_cents": 6250,
            "category": "software",
            **fields,
        }

    def add(self, supplier_id, **fields):
        return self.api.ok(self.c.post("/api/bills", json=self.body(supplier_id, **fields)), 201)

    def paid(self, bill, paid_date="2026-12-01"):
        response = self.c.post(
            f"/api/bills/{bill['id']}/paid", json={"paid_date": paid_date, "version": bill["version"]}
        )
        return self.api.ok(response)


@pytest.fixture
def bills(api, client):
    return Bills(api, client)
