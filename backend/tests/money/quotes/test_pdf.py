"""The PDF, made when it is downloaded."""

import io

from pypdf import PdfReader


def test_the_pdf_shows_the_company_lines_and_totals_with_markup_as_typed(q, acme):
    q.settings(name="Lumen Works", email="billing@lumen.example", tax_label="Sales tax", tax_rate_thousandths=6_250)
    lines = [
        q.line(acme["training"], 2),
        q.line(acme["seat"], 3, name="<b>Seat</b>"),
        q.line(acme["seat"], 1, name="Extra seat", unit_price_cents=1_999),
    ]
    quote = q.made(acme["deal"]["id"], lines, note="<script>alert(1)</script>")

    reply = q.c.get(f"/api/quotes/{quote['id']}/pdf")
    assert reply.status_code == 200
    assert reply.headers["content-type"] == "application/pdf"
    assert reply.headers["content-disposition"] == 'attachment; filename="QT-0001.pdf"'

    text = PdfReader(io.BytesIO(reply.content)).pages[0].extract_text()
    expected = ["Lumen Works", "billing@lumen.example", "QUOTE", "QT-0001", "Acme Corp", "VALID UNTIL", "Jan 9, 2027"]
    expected += ["<b>Seat</b>", "<script>alert(1)</script>", "$3,868.49", "Sales tax (6.25%)", "$241.78"]
    expected += ["$4,110.27", "DRAFT"]
    for part in expected:
        assert part in text, part
