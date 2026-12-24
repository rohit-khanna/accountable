import pytest
from sqlalchemy import select

from backend.app.products.sample_data import seed
from backend.app.products.tables import products
from backend.app.sample import PEOPLE

from ..conftest import JANE, NOW, OMAR

PRICE = "Enter a price in dollars and cents, such as 49.50."
TOO_HIGH = "Enter a price of $1,000,000.00 or less."
CHANGED = "This record has changed since you opened it."


def add(api, name="Training day", price_cents=185_000, **fields):
    return api.c.post("/api/products", json={"name": name, "price_cents": price_cents, **fields})


def edit(api, product, version=None, **fields):
    body = {"name": product["name"], "price_cents": product["price_cents"], **fields}
    return api.c.put(f"/api/products/{product['id']}", json={**body, "version": version or product["version"]})


def test_a_product_is_added_with_who_added_it(api):
    product = api.ok(add(api, "  Training day ", description="  On site  "), 201)
    assert product["name"] == "Training day"
    assert product["description"] == "On site"
    assert product["price_cents"] == 185_000
    assert product["archived"] is False
    assert product["added_by"] == product["changed_by"] == JANE
    assert api.get(f"/products/{product['id']}") == product


def test_the_list_has_archived_products_too_in_name_order(api):
    api.ok(add(api, "Webinar seat"), 201)
    training = api.ok(add(api, "training day"), 201)
    api.ok(api.c.post(f"/api/products/{training['id']}/archive"))
    assert [(p["name"], p["archived"]) for p in api.get("/products")] == [
        ("training day", True),
        ("Webinar seat", False),
    ]


def test_an_edit_is_saved_and_marks_who_changed_it(api, omar):
    product = api.ok(add(api), 201)
    edited = omar.ok(edit(omar, product, name="Training day, full", price_cents=4_950, description=""))
    assert (edited["name"], edited["price_cents"], edited["description"]) == ("Training day, full", 4_950, None)
    assert (edited["added_by"], edited["changed_by"], edited["version"]) == (JANE, OMAR, 2)


def test_an_edit_on_an_old_version_is_refused_with_the_latest(api, omar):
    product = api.ok(add(api), 201)
    omar.ok(edit(omar, product, name="Changed by Omar"))
    reply = edit(api, product, name="Changed by Jane")
    assert reply.status_code == 409
    assert reply.json()["detail"] == CHANGED
    assert reply.json()["latest"]["name"] == "Changed by Omar"


@pytest.mark.parametrize("name", ["training day", "TRAINING DAY", "  Training Day  "])
def test_a_name_is_unique_ignoring_case_and_spaces_at_either_end(api, name):
    api.ok(add(api), 201)
    reply = add(api, name)
    assert reply.status_code == 409
    assert reply.json() == {"detail": "A product called Training day already exists.", "field": "name"}


def test_accents_clash_only_in_another_case(api):
    api.ok(add(api, "Café"), 201)
    assert add(api, "CAFÉ").status_code == 409
    assert add(api, "Cafe").status_code == 201
    assert add(api, "Ca fé").status_code == 201


def test_an_archived_product_keeps_its_name_and_an_edit_cannot_take_another_ones(api):
    first = api.ok(add(api, "Training day"), 201)
    api.ok(api.c.post(f"/api/products/{first['id']}/archive"))
    assert add(api, "training day").status_code == 409
    second = api.ok(add(api, "Webinar seat"), 201)
    assert edit(api, second, name="TRAINING DAY").status_code == 409


@pytest.mark.parametrize("price_cents", [0, 1, 4_950, 100_000_000])
def test_prices_from_nothing_to_a_million_dollars_are_taken(api, price_cents):
    assert api.ok(add(api, price_cents=price_cents), 201)["price_cents"] == price_cents


@pytest.mark.parametrize(
    "price_cents,message",
    [(-1, PRICE), (4950.5, PRICE), ("4950", PRICE), (True, PRICE), (None, PRICE), (100_000_001, TOO_HIGH)],
)
def test_other_prices_are_refused(api, price_cents, message):
    reply = add(api, price_cents=price_cents)
    assert reply.status_code == 422
    assert (reply.json()["field"], reply.json()["detail"]) == ("price_cents", message)


def test_a_name_is_required(api):
    reply = add(api, "   ")
    assert (reply.status_code, reply.json()["field"], reply.json()["detail"]) == (422, "name", "Enter a name.")


def test_archive_and_restore_count_as_changes_without_a_version(api, omar):
    product = api.ok(add(api), 201)
    archived = omar.ok(omar.c.post(f"/api/products/{product['id']}/archive"))
    assert (archived["archived"], archived["changed_by"], archived["version"]) == (True, OMAR, 2)
    restored = api.ok(api.c.post(f"/api/products/{product['id']}/restore"))
    assert (restored["archived"], restored["changed_by"], restored["version"]) == (False, JANE, 3)


def test_an_archived_product_cannot_be_edited_until_it_is_restored(api):
    product = api.ok(add(api), 201)
    archived = api.ok(api.c.post(f"/api/products/{product['id']}/archive"))
    reply = edit(api, archived, name="Edited")
    assert (reply.status_code, reply.json()["detail"]) == (409, "Restore this product before you edit it.")
    restored = api.ok(api.c.post(f"/api/products/{product['id']}/restore"))
    assert api.ok(edit(api, restored, name="Edited"))["name"] == "Edited"


def test_an_edit_opened_before_someone_archived_it_says_to_restore_it(api, omar):
    product = api.ok(add(api), 201)
    omar.ok(omar.c.post(f"/api/products/{product['id']}/archive"))
    reply = edit(api, product, name="Edited")
    assert (reply.status_code, reply.json()["detail"]) == (409, "Restore this product before you edit it.")


@pytest.mark.parametrize("request_", ["get", "put", "archive", "restore"])
def test_a_missing_product_is_not_found(api, request_):
    calls = {
        "get": lambda: api.c.get("/api/products/99"),
        "put": lambda: api.c.put("/api/products/99", json={"name": "X", "price_cents": 1, "version": 1}),
        "archive": lambda: api.c.post("/api/products/99/archive"),
        "restore": lambda: api.c.post("/api/products/99/restore"),
    }
    reply = calls[request_]()
    assert (reply.status_code, reply.json()["detail"]) == (404, "This product doesn't exist. It may have been deleted.")


def test_the_sample_data_has_a_dozen_products_with_some_archived(conn):
    seed(conn, NOW)
    rows = conn.execute(select(products)).mappings().all()
    assert 10 <= len(rows) <= 14
    assert any(r["archived"] for r in rows) and not all(r["archived"] for r in rows)
    assert {r["added_by"] for r in rows} == set(PEOPLE)
    assert len({r["name_key"] for r in rows}) == len(rows)
