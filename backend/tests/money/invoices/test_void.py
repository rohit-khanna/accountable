from .conftest import line


def test_voiding_keeps_the_number_and_marks_it_void(inv):
    issued = inv.issued(inv.won_deal()["id"], [line(inv.product())])
    void = inv.ok(inv.c.post(f"/api/invoices/{issued['id']}/void"))
    assert (void["status"], void["number"], void["document"]["mark"]) == ("void", "INV-0001", "VOID")
    assert (void["document"]["paid"], void["owed_cents"]) == (None, None)
    assert inv.c.post(f"/api/invoices/{issued['id']}/void").status_code == 409


def test_an_invoice_with_payments_or_a_draft_cant_be_voided(inv):
    deal = inv.won_deal()
    issued = inv.issued(deal["id"], [line(inv.product(price_cents=1000))])
    inv.ok(inv.pay(issued, 100), 201)
    refused = inv.c.post(f"/api/invoices/{issued['id']}/void")
    assert refused.status_code == 409
    assert refused.json()["detail"] == "INV-0001 has payments, so it can't be voided. Delete its payments first."
    draft = inv.draft(deal["id"])
    assert inv.c.post(f"/api/invoices/{draft['id']}/void").json()["detail"] == "Only an issued invoice can be voided."


def test_a_void_invoice_frees_the_deal_value(inv):
    product = inv.product(price_cents=1_000_000)
    deal = inv.won_deal(value=10000)
    issued = inv.issued(deal["id"], [line(product)])
    inv.ok(inv.c.post(f"/api/invoices/{issued['id']}/void"))
    inv.issued(deal["id"], [line(product)])
