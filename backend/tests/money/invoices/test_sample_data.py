from collections import defaultdict
from datetime import timedelta

from sqlalchemy import select

from backend.app.commands import seed
from backend.app.hooks import hooks
from backend.app.money.invoices.dashboard import dashboard_figures
from backend.app.money.invoices.tables import invoice_lines, invoice_payments, invoices
from backend.app.money.tables import document_style

from ...conftest import NOW


def test_the_sample_invoices_fill_every_panel(conn):
    seed(conn, NOW)
    rows = conn.execute(select(invoices)).mappings().all()
    by_deal = defaultdict(int)
    for row in rows:
        if row["status"] != "void":
            by_deal[row["deal_id"]] += row["subtotal_cents"]
    values = {deal["id"]: deal["value"] * 100 for deal in hooks.lookups.won_deals(conn)}
    assert by_deal and all(by_deal[deal_id] == values[deal_id] for deal_id in by_deal)

    statuses = {row["status"] for row in rows}
    assert statuses == {"draft", "issued", "paid", "void"}

    figures = dashboard_figures(conn, NOW)
    assert all(group["cents"] > 0 for group in figures["groups"]), figures["groups"]
    assert sum(1 for month in figures["payments"] if month["cents"]) >= 8

    for row in rows:
        lines = conn.execute(select(invoice_lines).where(invoice_lines.c.invoice_id == row["id"])).mappings().all()
        assert sum(line["quantity"] * line["unit_price_cents"] for line in lines) == row["subtotal_cents"]

    paid_on = conn.execute(select(invoice_payments.c.paid_on)).scalars().all()
    # No payment is in the future, in any organization's zone. The furthest ahead, Sydney, is a day ahead at most.
    assert paid_on and max(paid_on) <= NOW.date() + timedelta(days=1)
    methods = set(conn.execute(select(invoice_payments.c.method)).scalars())
    assert methods == {"bank_transfer", "card", "check", "cash", "other"}
    assert conn.execute(select(document_style.c.logo)).scalar() is not None
