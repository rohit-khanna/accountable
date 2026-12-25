import pytest

from ...conftest import Api


class Invoices(Api):
    """Helpers to make products, won deals, invoices and payments through the API."""

    def product(self, name="Training day", price_cents=300, **fields):
        body = {"name": name, "price_cents": price_cents, **fields}
        return self.ok(self.c.post("/api/products", json=body), 201)

    def won_deal(self, value=10000, org_name="Acme Corp", **fields):
        org = self.org(org_name, **fields.pop("org", {}))
        return self.deal(org["id"], stage="won", value=value, **fields)

    def draft(self, deal_id):
        return self.ok(self.c.post("/api/invoices", json={"deal_id": deal_id}), 201)

    def form(self, invoice, lines, note=None):
        return {"version": invoice["version"], "lines": lines, "note": note}

    def save(self, invoice, lines, note=None):
        return self.c.put(f"/api/invoices/{invoice['id']}", json=self.form(invoice, lines, note))

    def issue(self, invoice, lines, note=None):
        return self.c.post(f"/api/invoices/{invoice['id']}/issue", json=self.form(invoice, lines, note))

    def issued(self, deal_id, lines):
        return self.ok(self.issue(self.draft(deal_id), lines))

    def pay(self, invoice, amount_cents, paid_on="2026-12-10", method="card", **fields):
        body = {"paid_on": paid_on, "amount_cents": amount_cents, "method": method, **fields}
        return self.c.post(f"/api/invoices/{invoice['id']}/payments", json=body)


def line(product, quantity=1, **fields):
    return {"product_id": product["id"], "quantity": quantity, "unit_price_cents": product["price_cents"], **fields}


@pytest.fixture
def inv(client):
    return Invoices(client)
