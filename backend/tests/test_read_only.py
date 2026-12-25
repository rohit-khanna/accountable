"""A read-only person can see everything and change nothing (see docs/specs/sign-in.md)."""

import re

from backend.app.auth import READ_ONLY_POSTS, READING_METHODS
from backend.app.main import app

from .conftest import SUPABASE_URL, client_for
from .money.invoices.conftest import Invoices, line
from .money.quotes.conftest import Quotes
from .tokens import READ_ONLY_EMAIL, READ_ONLY_METADATA, make_token

REFUSED = {"detail": "This account is read-only.", "field": None}


def change_routes() -> list[tuple[str, str]]:
    """Every route under /api that could change data, read from the app itself."""
    paths = app.openapi()["paths"]
    return [
        (method.upper(), path)
        for path, methods in paths.items()
        if path.startswith("/api")
        for method in methods
        if method.upper() not in READING_METHODS and not (method.upper() == "POST" and path in READ_ONLY_POSTS)
    ]


def read_only_client():
    """The API, signed in as a person with the read-only role in their app_metadata."""
    client = client_for(None)
    token = make_token(READ_ONLY_EMAIL, SUPABASE_URL, app_metadata=READ_ONLY_METADATA)
    client.headers["Authorization"] = f"Bearer {token}"
    return client


def test_every_route_that_changes_data_refuses_a_read_only_person(api):
    org = api.org("Acme Corp")
    routes = change_routes()
    assert len(routes) > 30
    reader = read_only_client()
    for method, path in routes:
        address = re.sub(r"{\w+}", str(org["id"]), path)
        response = reader.request(method, address, json={"name": "Changed"})
        assert response.status_code == 403, f"{method} {address}"
        assert response.json() == REFUSED
    assert api.get(f"/organizations/{org['id']}")["name"] == "Acme Corp"


def test_the_posts_that_only_read_are_real_routes():
    paths = app.openapi()["paths"]
    for path in READ_ONLY_POSTS:
        assert "post" in paths[path], path


def test_a_read_only_person_can_read_everything(api):
    api.org("Acme Corp")
    reader = read_only_client()
    for path in ("/api/organizations", "/api/contacts", "/api/deals", "/api/dashboard", "/api/company-settings"):
        assert reader.get(path).status_code == 200, path
    assert reader.get("/api/search", params={"q": "acme"}).status_code == 200


def test_a_read_only_person_can_see_the_previews_totals_and_pdfs(client):
    q = Quotes(client)
    org = q.org("Acme Corp")
    deal = q.deal(org["id"], stage="negotiation", value=10_000)
    product = q.product()
    quote = q.made(deal["id"], [q.line(product)])
    inv = Invoices(client)
    won = inv.won_deal(org_name="Beta Inc")
    draft = inv.draft(won["id"])

    reader = read_only_client()
    previews = [
        ("/api/money/totals", {"lines": [{"quantity": 1, "unit_price_cents": 100}]}),
        ("/api/quotes/preview", {"deal_id": deal["id"], "lines": [q.line(product)]}),
        (f"/api/invoices/{draft['id']}/preview", {"lines": [line(product)], "note": None}),
    ]
    for path, body in previews:
        assert reader.post(path, json=body).status_code == 200, path
    for path in (f"/api/quotes/{quote['id']}/pdf", f"/api/invoices/{draft['id']}/pdf"):
        assert reader.get(path).status_code == 200, path
