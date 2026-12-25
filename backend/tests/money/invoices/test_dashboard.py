from datetime import UTC, date, datetime, timedelta

from sqlalchemy import update

from backend.app import db
from backend.app.money.invoices.dashboard import dashboard_figures
from backend.app.money.invoices.tables import invoices

from .conftest import line

NOW = datetime(2026, 12, 10, 15, tzinfo=UTC)
TODAY = date(2026, 12, 10)


def test_owed_overdue_and_the_groups_at_their_edges(inv):
    product = inv.product(price_cents=100)
    ids = []
    for i, days_late in enumerate([0, 1, 30, 31, 60, 61, 90, 91]):
        invoice = inv.issued(inv.won_deal(org_name=f"Org {i}")["id"], [line(product, i + 1)])
        ids.append((invoice["id"], days_late))
    paid_one = inv.issued(inv.won_deal(org_name="Paid")["id"], [line(product, 50)])
    inv.ok(inv.pay(paid_one, 5_000), 201)
    with db.get_engine().begin() as conn:
        for invoice_id, days_late in ids:
            conn.execute(
                update(invoices).where(invoices.c.id == invoice_id).values(due_date=TODAY - timedelta(days=days_late))
            )
        figures = dashboard_figures(conn, NOW)
    # Invoice i owes (i + 1) dollars.
    assert figures["groups"] == [
        {"key": "not_due", "cents": 100},
        {"key": "days_1_30", "cents": 200 + 300},
        {"key": "days_31_60", "cents": 400 + 500},
        {"key": "days_61_90", "cents": 600 + 700},
        {"key": "over_90", "cents": 800},
    ]
    assert (figures["owed_cents"], figures["overdue_cents"], figures["overdue_count"]) == (3_600, 3_500, 7)


def test_payments_by_month_leave_out_deleted_ones(inv):
    invoice = inv.issued(inv.won_deal()["id"], [line(inv.product(price_cents=10_000))])
    inv.ok(inv.pay(invoice, 1_000, paid_on="2026-12-10"), 201)
    kept = inv.ok(inv.pay(invoice, 2_000, paid_on="2026-12-10"), 201)
    gone = kept["payments"][0]
    inv.ok(inv.c.delete(f"/api/invoices/{invoice['id']}/payments/{gone['id']}"))

    months = inv.get("/invoices/dashboard")["payments"]
    assert len(months) == 12
    assert months[0]["month"] == "2026-01"
    assert months[-1] == {"month": "2026-12", "cents": 2_000}


def test_nothing_owed(inv):
    figures = inv.get("/invoices/dashboard")
    assert figures["owed_cents"] == 0
    assert {month["cents"] for month in figures["payments"]} == {0}
