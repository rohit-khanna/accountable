def test_the_dashboard_figures_match_the_bills(api, client, bills):
    """December 10 is today. Each bill's total is its amount plus $62.50 tax."""
    tokyo = bills.supplier("Tokyo Paper", time_zone="Asia/Tokyo")["id"]
    london = bills.supplier("Kestrel Contracting", time_zone="Europe/London")["id"]
    bills.add(london, number="L1", due_date="2026-12-09", amount_cents=10000)  # overdue, 1 day late
    bills.add(london, number="L2", due_date="2026-11-30", amount_cents=20000)  # overdue, 10 days late
    bills.add(london, number="L3", due_date="2026-12-10", amount_cents=30000)  # due today
    bills.add(tokyo, number="T1", due_date="2026-12-10", amount_cents=40000)  # overdue: it's December 11 in Tokyo
    bills.add(london, number="L4", due_date="2027-01-09", amount_cents=50000)  # 30 days from today
    bills.add(london, number="L5", due_date="2027-01-10", amount_cents=60000)  # 31 days: left out
    paid = bills.add(london, number="L6", category="travel", amount_cents=70000)
    bills.paid(paid, "2026-11-25")

    figures = api.get("/bills/dashboard")
    assert figures["unpaid"] == {"total_cents": 210000 + 6 * 6250, "count": 6}
    assert figures["overdue"] == {"total_cents": 70000 + 3 * 6250, "count": 3}
    assert [(b["supplier_name"], b["days"]) for b in figures["overdue_bills"]] == [
        ("Tokyo Paper", -1),
        ("Kestrel Contracting", -1),
        ("Kestrel Contracting", -10),
    ]
    assert [(b["total_cents"], b["days"]) for b in figures["due_soon"]] == [(36250, 0), (56250, 30)]

    months = figures["spending"]
    assert len(months) == 12 and months[0]["month"] == "2026-01" and months[-1]["month"] == "2026-12"
    assert months[-2]["travel"] == 76250 and sum(sum(v for k, v in m.items() if k != "month") for m in months) == 76250
