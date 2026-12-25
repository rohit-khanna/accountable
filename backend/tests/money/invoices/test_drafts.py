from .conftest import line


def test_a_draft_is_made_only_for_a_won_deal(inv):
    org = inv.org()
    open_deal = inv.deal(org["id"], name="Open one", stage="proposal")
    refused = inv.c.post("/api/invoices", json={"deal_id": open_deal["id"]})
    assert refused.status_code == 409
    assert refused.json()["detail"] == "Only a won deal can have invoices."

    deal = inv.deal(org["id"], name="Won one", stage="won")
    draft = inv.draft(deal["id"])
    assert (draft["status"], draft["number"], draft["lines"], draft["subtotal_cents"]) == ("draft", None, [], 0)
    assert draft["document"]["number"] is None
    assert [d["value"] for d in draft["document"]["dates"]] == ["On issue", "30 days after"]


def test_saving_works_out_the_amounts_and_ignores_totals_from_the_browser(inv):
    product = inv.product(price_cents=300)
    draft = inv.draft(inv.won_deal()["id"])
    body = inv.form(draft, [line(product, 2, amount_cents=1)], note="Thanks")
    body["subtotal_cents"] = 1
    body["total_cents"] = 1
    saved = inv.ok(inv.c.put(f"/api/invoices/{draft['id']}", json=body))
    assert saved["subtotal_cents"] == 600
    assert saved["document"]["totals"]["subtotal_cents"] == 600
    assert saved["note"] == "Thanks"
    assert saved["lines"][0]["name"] == "Training day"


def test_a_line_keeps_its_own_name_and_price(inv):
    product = inv.product(price_cents=300)
    draft = inv.draft(inv.won_deal()["id"])
    saved = inv.ok(inv.save(draft, [line(product, 1, name="Custom", description="Half day", unit_price_cents=150)]))
    assert saved["lines"][0] | {"id": 0} == {
        "id": 0,
        "product_id": product["id"],
        "name": "Custom",
        "description": "Half day",
        "quantity": 1,
        "unit_price_cents": 150,
    }


def test_an_archived_product_is_refused(inv):
    product = inv.product()
    inv.ok(inv.c.post(f"/api/products/{product['id']}/archive"))
    draft = inv.draft(inv.won_deal()["id"])
    refused = inv.save(draft, [line(product)])
    assert refused.status_code == 422
    assert refused.json()["detail"] == "Pick a product from the list."


def test_the_deal_value_is_the_limit_on_save_and_on_issue(inv):
    product = inv.product(price_cents=100_000)
    deal = inv.won_deal(value=3000, name="Acme renewal")
    inv.issued(deal["id"], [line(product, 2)])

    draft = inv.draft(deal["id"])
    refused = inv.save(draft, [line(product, 2)])
    assert refused.status_code == 409
    assert refused.json()["detail"] == (
        "This would take Acme renewal's invoices to $4,000.00, which is more than its value of $3,000. "
        "$1,000.00 is left to invoice."
    )
    assert inv.issue(draft, [line(product, 2)]).status_code == 409
    inv.ok(inv.save(draft, [line(product, 1)]))


def test_a_save_on_an_old_version_is_warned(inv):
    product = inv.product()
    draft = inv.draft(inv.won_deal()["id"])
    inv.ok(inv.save(draft, [line(product)]))
    refused = inv.save(draft, [line(product, 3)])
    assert refused.status_code == 409
    assert refused.json()["latest"]["subtotal_cents"] == 300


def test_the_preview_shows_the_unsaved_form(inv):
    product = inv.product(price_cents=300)
    draft = inv.draft(inv.won_deal()["id"])
    body = {"lines": [line(product, 2)], "note": "Not saved"}
    doc = inv.ok(inv.c.post(f"/api/invoices/{draft['id']}/preview", json=body))
    assert doc["totals"]["subtotal_cents"] == 600
    assert doc["footer"] == "Not saved"
    assert doc["paid"] is None
    assert inv.get(f"/invoices/{draft['id']}")["subtotal_cents"] == 0


def test_deleting_a_draft_hides_it(inv):
    draft = inv.draft(inv.won_deal()["id"])
    inv.ok(inv.c.delete(f"/api/invoices/{draft['id']}"))
    assert inv.c.get(f"/api/invoices/{draft['id']}").status_code == 404
    assert inv.get("/invoices")["invoices"] == []


def test_a_note_over_1000_characters_is_refused(inv):
    draft = inv.draft(inv.won_deal()["id"])
    refused = inv.save(draft, [], note="x" * 1001)
    assert (refused.status_code, refused.json()["field"]) == (422, "note")
