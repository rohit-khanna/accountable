"""Creating, saving and reading a quote."""

from .conftest import IN_30_DAYS, TODAY, refused


def test_a_new_quote_is_a_draft_with_a_number_and_30_days_to_run(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["training"])])
    assert (quote["number"], quote["status"], quote["shown_status"]) == ("QT-0001", "draft", "draft")
    assert (quote["created_on"], quote["valid_until"]) == (TODAY, IN_30_DAYS)
    assert (quote["deal_name"], quote["organization_name"], quote["added_by"]) == (
        "Acme renewal",
        "Acme Corp",
        "jane.doe@example.com",
    )
    assert q.made(acme["deal"]["id"], [])["number"] == "QT-0002"


def test_three_lines_add_up_exactly_with_tax(q, acme):
    q.settings(tax_label="Sales tax", tax_rate_thousandths=6_250)
    lines = [
        q.line(acme["training"], 2),
        q.line(acme["seat"], 3),
        q.line(acme["seat"], 1, name="Extra seat", unit_price_cents=1_999),
    ]
    quote = q.made(acme["deal"]["id"], lines)
    # 370,000 + 14,850 + 1,999 = 386,849. Tax at 6.25% is 24,178.0625, so 24,178.
    assert (quote["subtotal_cents"], quote["total_cents"]) == (386_849, 411_027)
    totals = quote["document"]["totals"]
    assert totals == {
        "subtotal_cents": 386_849,
        "tax_text": "Sales tax (6.25%)",
        "tax_cents": 24_178,
        "total_cents": 411_027,
    }
    assert [line["amount_cents"] for line in quote["document"]["lines"]] == [370_000, 14_850, 1_999]


def test_the_browser_cant_set_a_total(q, acme):
    line = {**q.line(acme["seat"]), "amount_cents": 1}
    quote = q.made(acme["deal"]["id"], [line], subtotal_cents=1)
    assert quote["subtotal_cents"] == 4_950


def test_a_draft_saves_its_lines_note_and_date(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["training"])])
    lines = [{**quote["lines"][0], "quantity": 2}, q.line(acme["seat"])]
    saved = q.ok(q.save(quote, lines=lines, note="Prices in US dollars.", valid_until="2027-01-20"))
    assert [(line["name"], line["quantity"]) for line in saved["lines"]] == [("Training day", 2), ("Webinar seat", 1)]
    assert (saved["note"], saved["valid_until"], saved["subtotal_cents"]) == (
        "Prices in US dollars.",
        "2027-01-20",
        374_950,
    )
    assert saved["document"]["footer"] == "Prices in US dollars."
    assert saved["version"] == quote["version"] + 1


def test_a_sent_quote_cant_be_changed(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["training"])])
    sent = q.done(quote, "send")
    message = "QT-0001 is Sent, so it can't be changed. Copy it to make a new quote."
    refused(q.save(sent, note="Changed"), 409, message)


def test_an_archived_product_is_refused_on_a_new_line_but_kept_on_a_saved_one(q, acme):
    quote = q.made(acme["deal"]["id"], [q.line(acme["training"])])
    q.ok(q.c.post(f"/api/products/{acme['training']['id']}/archive"))

    refused(
        q.create(acme["deal"]["id"], [q.line(acme["training"])]),
        422,
        "Pick a product from the list.",
        "lines.0.product_id",
    )
    new_line = q.save(quote, lines=[*quote["lines"], q.line(acme["training"])])
    refused(new_line, 422, "Pick a product from the list.", "lines.1.product_id")

    kept = q.ok(q.save(quote, lines=[{**quote["lines"][0], "unit_price_cents": 150_000}]))
    assert [(line["product_id"], line["unit_price_cents"]) for line in kept["lines"]] == [
        (acme["training"]["id"], 150_000)
    ]


def test_a_line_from_another_quote_is_refused(q, acme):
    other = q.made(acme["deal"]["id"], [q.line(acme["seat"])])
    quote = q.made(acme["deal"]["id"], [])
    refused(q.save(quote, lines=other["lines"]), 422, "This line isn't on this quote. Remove it and add it again.")


def test_a_valid_until_date_before_the_created_date_is_refused(q, acme):
    message = "Enter a date on or after the quote's created date, Dec 10, 2026."
    refused(q.create(acme["deal"]["id"], [], valid_until="2026-12-09"), 422, message, "valid_until")
    quote = q.made(acme["deal"]["id"], [])
    refused(q.save(quote, valid_until="2026-12-09"), 422, message, "valid_until")


def test_a_closed_deal_cant_have_a_new_quote(q, acme):
    q.ok(q.move(acme["deal"]["id"], "lost"))
    refused(q.create(acme["deal"]["id"], []), 409, "Acme renewal is Lost, so it can't have a new quote.")


def test_field_checks_name_the_line(q, acme):
    reply = q.create(acme["deal"]["id"], [q.line(acme["seat"]), q.line(acme["seat"], 0)])
    refused(reply, 422, "Enter a whole number from 1 to 100,000.", "lines.1.quantity")
    refused(
        q.create(acme["deal"]["id"], [], note="x" * 1001), 422, "Enter a note of 1,000 characters or fewer.", "note"
    )
    lines = [q.line(acme["seat"])] * 101
    refused(q.create(acme["deal"]["id"], lines), 422, "A quote can have up to 100 lines.", "lines")


def test_a_save_on_an_old_version_is_refused(q, acme):
    quote = q.made(acme["deal"]["id"], [])
    q.ok(q.save(quote, note="First"))
    reply = q.save(quote, note="Second")
    refused(reply, 409, "This record has changed since you opened it.")
    assert reply.json()["latest"]["note"] == "First"


def test_the_preview_shows_the_document_for_a_form_not_saved(q, acme):
    body = {"deal_id": acme["deal"]["id"], "lines": [q.line(acme["seat"], 2)], "note": "Thanks"}
    document = q.ok(q.c.post("/api/quotes/preview", json=body))
    assert (document["number"], document["mark"], document["footer"]) == (None, "DRAFT", "Thanks")
    assert document["customer"] == {"name": "Acme Corp", "detail": "Wile Coyote · wile@acme.example"}
    assert document["dates"] == [
        {"label": "Date", "value": "Dec 10, 2026"},
        {"label": "Valid until", "value": "Jan 9, 2027"},
    ]
    assert document["totals"]["subtotal_cents"] == 9_900
    assert q.get("/quotes")["quotes"] == []

    quote = q.made(acme["deal"]["id"], [q.line(acme["training"])])
    q.ok(q.c.post(f"/api/products/{acme['training']['id']}/archive"))
    body = {"quote_id": quote["id"], "lines": quote["lines"], "valid_until": quote["valid_until"]}
    assert q.ok(q.c.post("/api/quotes/preview", json=body))["number"] == "QT-0001"
    body["lines"] = [*quote["lines"], q.line(acme["training"])]
    refused(q.c.post("/api/quotes/preview", json=body), 422, "Pick a product from the list.", "lines.1.product_id")
