import pytest

from ...conftest import Api

SETTINGS_KEYS = [
    "name",
    "address",
    "email",
    "phone",
    "tax_label",
    "tax_rate_thousandths",
    "payment_terms_days",
    "quote_prefix",
    "invoice_prefix",
    "version",
]
# Today in New York, from the fixed clock in backend/tests/conftest.py, and 30 days after it.
TODAY = "2026-12-10"
IN_30_DAYS = "2027-01-09"


class Quotes(Api):
    """Helpers to make quotes and what they need through the API."""

    def product(self, name="Training day", price_cents=120_000, description="One trainer on site"):
        body = {"name": name, "price_cents": price_cents, "description": description}
        return self.ok(self.c.post("/api/products", json=body), 201)

    def line(self, product, quantity=1, **fields):
        """A line as the form sends it: filled in from the product, with any field changed."""
        return {
            "product_id": product["id"],
            "quantity": quantity,
            "name": product["name"],
            "description": product["description"],
            "unit_price_cents": product["price_cents"],
            **fields,
        }

    def create(self, deal_id, lines, **fields):
        return self.c.post("/api/quotes", json={"deal_id": deal_id, "lines": lines, **fields})

    def made(self, deal_id, lines, **fields):
        return self.ok(self.create(deal_id, lines, **fields), 201)

    def save(self, quote, **fields):
        body = {
            "valid_until": quote["valid_until"],
            "note": quote["note"],
            "lines": quote["lines"],
            "version": quote["version"],
            **fields,
        }
        return self.c.put(f"/api/quotes/{quote['id']}", json=body)

    def act(self, quote, action, **body):
        return self.c.post(f"/api/quotes/{quote['id']}/{action}", json={"version": quote["version"], **body})

    def done(self, quote, action, status=200, **body):
        return self.ok(self.act(quote, action, **body), status)

    def quote(self, quote_id):
        return self.get(f"/quotes/{quote_id}")

    def settings(self, **fields):
        current = self.get("/company-settings")
        body = {**{key: current[key] for key in SETTINGS_KEYS}, **fields}
        return self.ok(self.c.put("/api/company-settings", json=body))


@pytest.fixture
def q(client):
    return Quotes(client)


@pytest.fixture
def acme(q):
    """Acme Corp with its main contact, a deal at Negotiation and two products."""
    org = q.org("Acme Corp")
    contact = q.contact("Wile Coyote", email="wile@acme.example", organization_id=org["id"])
    deal = q.deal(org["id"], name="Acme renewal", stage="negotiation", value=10_000, main_contact_id=contact["id"])
    training = q.product("Training day", 185_000, "One trainer on site")
    seat = q.product("Webinar seat", 4_950, None)
    return {"org": org, "contact": contact, "deal": deal, "training": training, "seat": seat}


def refused(reply, status: int, message: str, field: str | None = None) -> None:
    assert reply.status_code == status, reply.json()
    assert reply.json()["detail"] == message
    if field is not None:
        assert reply.json()["field"] == field
