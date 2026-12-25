"""A sent quote keeps its tax, the company and who it is for, so later changes don't change it."""

import io

from pypdf import PdfReader


def pdf_text(q, quote_id):
    return PdfReader(io.BytesIO(q.c.get(f"/api/quotes/{quote_id}/pdf").content)).pages[0].extract_text()


def test_later_changes_dont_change_a_sent_quote(q, acme):
    q.settings(name="Lumen Works", address="1 Main St", tax_label="Sales tax", tax_rate_thousandths=5_000)
    draft = q.made(acme["deal"]["id"], [q.line(acme["training"])])
    sent = q.done(q.made(acme["deal"]["id"], [q.line(acme["training"])]), "send")

    q.settings(name="New Name Ltd", address="9 Other Rd", tax_label="VAT", tax_rate_thousandths=20_000)
    org = acme["org"]
    q.ok(
        q.c.put(
            f"/api/organizations/{org['id']}",
            json={"name": "Acme Renamed", "time_zone": org["time_zone"], "version": None},
        )
    )
    contact = acme["contact"]
    body = {"name": "Road Runner", "email": "beep@acme.example", "organization_id": org["id"], "version": None}
    q.ok(q.c.put(f"/api/contacts/{contact['id']}", json=body))
    product = acme["training"]
    q.ok(q.c.put(f"/api/products/{product['id']}", json={"name": "Training day v2", "price_cents": 1, "version": None}))

    kept = q.quote(sent["id"])
    assert kept["document"] == sent["document"]
    assert kept["total_cents"] == sent["total_cents"] == 194_250
    text = pdf_text(q, sent["id"])
    for expected in ("Lumen Works", "1 Main St", "Acme Corp", "Wile Coyote", "Sales tax (5%)", "Training day"):
        assert expected in text
    assert "New Name" not in text and "Road Runner" not in text

    live = q.quote(draft["id"])["document"]
    assert (live["company"]["name"], live["customer"]["name"], live["totals"]["tax_text"]) == (
        "New Name Ltd",
        "Acme Renamed",
        "VAT (20%)",
    )
    assert live["customer"]["detail"] == "Road Runner · beep@acme.example"
    assert live["lines"][0]["name"] == "Training day"
