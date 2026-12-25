import threading

from ...conftest import JANE, client_for
from .conftest import Invoices, line


def issued_for(inv, price_cents=10_000):
    return inv.issued(inv.won_deal()["id"], [line(inv.product(price_cents=price_cents))])


def test_payments_bring_the_balance_to_zero_and_the_invoice_becomes_paid(inv):
    invoice = issued_for(inv)
    part = inv.ok(inv.pay(invoice, 4_000, reference="TR-1"), 201)
    assert (part["status"], part["display_status"], part["paid_cents"], part["owed_cents"]) == (
        "issued",
        "part_paid",
        4_000,
        6_000,
    )
    assert part["document"]["mark"] == "PART PAID"
    assert part["document"]["paid"] == {"paid_cents": 4_000, "owed_cents": 6_000}
    assert part["payments"][0] | {"id": 0, "created_at": ""} == {
        "id": 0,
        "paid_on": "2026-12-10",
        "amount_cents": 4_000,
        "method": "card",
        "method_label": "Card",
        "reference": "TR-1",
        "added_by": JANE,
        "created_at": "",
    }
    paid = inv.ok(inv.pay(invoice, 6_000, method="bank_transfer"), 201)
    assert (paid["status"], paid["owed_cents"], paid["document"]["mark"]) == ("paid", 0, "PAID")
    # Becoming paid is a change of the invoice, so it says who made it.
    assert (paid["changed_by"], paid["version"]) == (JANE, part["version"] + 1)


def test_an_amount_over_the_balance_or_zero_is_refused(inv):
    invoice = issued_for(inv)
    for amount in (10_001, 0, -5):
        refused = inv.pay(invoice, amount)
        assert refused.status_code == 422
        assert refused.json() | {"errors": None} == {
            "detail": "Enter an amount from $0.01 to $100.00, what's still owed.",
            "field": "amount_cents",
            "errors": None,
        }


def test_a_date_before_the_issue_date_or_in_the_future_is_refused(inv):
    invoice = issued_for(inv)
    for day in ("2026-12-09", "2026-12-11"):
        refused = inv.pay(invoice, 100, paid_on=day)
        assert (refused.status_code, refused.json()["field"]) == (422, "paid_on")
        assert refused.json()["detail"] == "Enter a date from Dec 10, 2026 to today."


def test_a_payment_only_goes_on_an_issued_invoice(inv):
    deal = inv.won_deal()
    draft = inv.draft(deal["id"])
    assert inv.pay(draft, 100).json()["detail"] == "Payments can only be added to an issued invoice."
    issued = inv.issued(deal["id"], [line(inv.product())])
    inv.ok(inv.c.post(f"/api/invoices/{issued['id']}/void"))
    assert inv.pay(issued, 100).status_code == 409


def test_deleting_a_payment_brings_the_balance_back(inv):
    invoice = issued_for(inv)
    paid = inv.ok(inv.pay(invoice, 10_000), 201)
    payment = paid["payments"][0]
    back = inv.ok(inv.c.delete(f"/api/invoices/{invoice['id']}/payments/{payment['id']}"))
    assert (back["status"], back["owed_cents"], back["payments"]) == ("issued", 10_000, [])
    assert inv.c.delete(f"/api/invoices/{invoice['id']}/payments/{payment['id']}").status_code == 404


def test_two_payments_at_once_cant_overpay(inv):
    invoice = issued_for(inv)
    replies = []

    def pay():
        replies.append(Invoices(client_for(JANE)).pay(invoice, 7_000).status_code)

    threads = [threading.Thread(target=pay) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(replies) == [201, 422]
    assert inv.get(f"/invoices/{invoice['id']}")["paid_cents"] == 7_000
