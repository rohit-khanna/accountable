import pytest

from backend.app.db import get_engine
from backend.app.money.lines import line_from_product
from backend.app.records import ApiError


def make_product(api, name="Analytics license", price_cents=30000, description="One seat for a year"):
    body = {"name": name, "description": description, "price_cents": price_cents}
    return api.ok(api.c.post("/api/products", json=body), 201)


def test_a_line_keeps_the_product_as_it_was(api):
    product = make_product(api)
    with get_engine().begin() as conn:
        line = line_from_product(conn, product["id"], 2)
    body = {"name": "Renamed", "description": None, "price_cents": 99, "version": product["version"]}
    api.ok(api.c.put(f"/api/products/{product['id']}", json=body))

    assert line == {
        "product_id": product["id"],
        "name": "Analytics license",
        "description": "One seat for a year",
        "unit_price_cents": 30000,
        "quantity": 2,
    }


def test_a_line_can_change_the_name_description_and_price(api):
    product = make_product(api)
    with get_engine().begin() as conn:
        line = line_from_product(conn, product["id"], 1, name="Seat", description="", unit_price_cents=25000)
    assert (line["name"], line["description"], line["unit_price_cents"]) == ("Seat", "", 25000)


@pytest.mark.parametrize("archived", [True, False])
def test_an_archived_or_missing_product_is_refused(api, archived):
    product = make_product(api)
    if archived:
        api.ok(api.c.post(f"/api/products/{product['id']}/archive"))
    product_id = product["id"] if archived else product["id"] + 100
    with get_engine().begin() as conn, pytest.raises(ApiError) as refused:
        line_from_product(conn, product_id, 1)
    assert (refused.value.status, refused.value.message, refused.value.field) == (
        422,
        "Pick a product from the list.",
        "product_id",
    )
