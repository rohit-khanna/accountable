import threading

from ...conftest import JANE, client_for
from .conftest import Invoices, line

SETTINGS = {
    "name": "Lumen Works",
    "address": "200 Main St",
    "email": None,
    "phone": None,
    "tax_label": "Sales tax",
    "tax_rate_thousandths": 5_000,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
}


def set_settings(inv, **changes):
    inv.ok(inv.c.put("/api/company-settings", json={**SETTINGS, **changes, "version": None}))


def three_lines(inv):
    """The $10.61 example: 2 x $3.00, 1 x $2.50 and 1 x $1.60 at 5%."""
    return [
        line(inv.product("License", 300), 2),
        line(inv.product("Setup", 250), 1),
        line(inv.product("Training hour", 160), 1),
    ]


def test_issuing_gives_the_number_dates_and_keeps_the_tax(inv):
    set_settings(inv)
    deal = inv.won_deal(org={"time_zone": "Asia/Tokyo"})
    issued = inv.issued(deal["id"], three_lines(inv))
    assert issued["status"] == "issued"
    assert issued["number"] == "INV-0001"
    # 15:00 UTC on Dec 10 is already Dec 11 in Tokyo.
    assert (issued["issue_date"], issued["due_date"]) == ("2026-12-11", "2027-01-10")
    assert issued["document"]["totals"] == {
        "subtotal_cents": 1010,
        "tax_text": "Sales tax (5%)",
        "tax_cents": 51,
        "total_cents": 1061,
    }
    assert (issued["total_cents"], issued["owed_cents"], issued["paid_cents"]) == (1061, 1061, 0)
    assert [d["value"] for d in issued["document"]["dates"]] == ["Dec 11, 2026", "Jan 10, 2027"]


def test_a_later_change_in_settings_changes_nothing(inv):
    set_settings(inv)
    issued = inv.issued(inv.won_deal()["id"], three_lines(inv))
    set_settings(inv, name="Renamed Inc.", tax_rate_thousandths=20_000, tax_label="VAT", invoice_prefix="BILL-")
    after = inv.get(f"/invoices/{issued['id']}")
    assert after["document"] == issued["document"]
    assert after["number"] == "INV-0001"
    # The sequence keeps counting with the new prefix.
    lines = [{key: value for key, value in saved.items() if key != "id"} for saved in issued["lines"]]
    assert inv.issued(inv.won_deal(org_name="Globex")["id"], lines)["number"] == "BILL-0002"


def test_an_issued_invoice_cant_be_changed_or_deleted(inv):
    product = inv.product()
    issued = inv.issued(inv.won_deal()["id"], [line(product)])
    for refused in (
        inv.save(issued, [line(product, 2)]),
        inv.issue(issued, [line(product, 2)]),
        inv.c.delete(f"/api/invoices/{issued['id']}"),
    ):
        assert refused.status_code == 409
        assert refused.json()["detail"] == "Only a draft invoice can be changed."


def test_no_lines_or_a_zero_total_cant_be_issued(inv):
    deal = inv.won_deal()
    draft = inv.draft(deal["id"])
    assert inv.issue(draft, []).json()["detail"] == "Add at least one line before issuing."
    free = inv.product("Free", 0)
    draft = inv.get(f"/invoices/{draft['id']}")
    assert inv.issue(draft, [line(free)]).json()["detail"] == "An invoice of $0.00 can't be issued."
    # Neither refusal gave a number away.
    assert inv.issued(deal["id"], [line(inv.product())])["number"] == "INV-0001"


def test_two_issues_at_once_get_different_numbers_with_no_gap(inv):
    product = inv.product()
    drafts = [inv.draft(inv.won_deal(org_name=f"Org {i}")["id"]) for i in range(2)]
    replies = []

    def issue(draft):
        replies.append(Invoices(client_for(JANE)).issue(draft, [line(product)]))

    threads = [threading.Thread(target=issue, args=(draft,)) for draft in drafts]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(reply.json()["number"] for reply in replies) == ["INV-0001", "INV-0002"]


def test_the_pdf_is_named_after_the_number(inv):
    product = inv.product()
    deal = inv.won_deal()
    draft = inv.draft(deal["id"])
    response = inv.c.get(f"/api/invoices/{draft['id']}/pdf")
    assert response.headers["content-disposition"] == 'attachment; filename="draft-invoice.pdf"'
    issued = inv.issued(deal["id"], [line(product)])
    response = inv.c.get(f"/api/invoices/{issued['id']}/pdf")
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == 'attachment; filename="INV-0001.pdf"'
    assert response.content.startswith(b"%PDF")
