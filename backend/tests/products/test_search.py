def test_products_are_the_fourth_group_with_their_price_and_archived_ones_too(api):
    for name, price in (("Training day", 185_000), ("Online training pack", 60_000), ("Webinar seat", 4_950)):
        api.ok(api.c.post("/api/products", json={"name": name, "price_cents": price}), 201)
    ids = {p["name"]: p["id"] for p in api.get("/products")}
    api.ok(api.c.post(f"/api/products/{ids['Online training pack']}/archive"))
    reply = api.get("/search?q=TRAINING")
    assert list(reply) == ["organizations", "contacts", "deals", "products", "quotes", "invoices"]
    assert reply["products"] == {
        "total": 2,
        "results": [
            {
                "id": ids["Online training pack"],
                "name": "Online training pack",
                "price_cents": 60_000,
                "archived": True,
            },
            {"id": ids["Training day"], "name": "Training day", "price_cents": 185_000, "archived": False},
        ],
    }
