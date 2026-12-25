"""The PDF shows the same text and totals as the description the preview draws."""

import io

import pytest
from PIL import Image
from pypdf import PdfReader

from backend.app.money.document import Design, MoneyDocument, lines_and_totals, rate_percent, tax_text
from backend.app.money.pdf import render_pdf

LINES = [
    {"name": "Analytics license", "description": None, "quantity": 2, "unit_price_cents": 300},
    {"name": "Setup", "description": "<b>bold</b> & <script>", "quantity": 1, "unit_price_cents": 250},
    {"name": "Training hour", "description": None, "quantity": 1, "unit_price_cents": 160},
]


def sample(
    mark: str | None = "EXPIRED", paid: dict | None = None, design: Design = "classic", logo: str | None = None
) -> MoneyDocument:
    lines, totals = lines_and_totals(LINES, "Sales tax", 5_000)
    return {
        "kind": "QUOTE",
        "number": "QT-0042",
        "dates": [{"label": "Date", "value": "Dec 24, 2026"}, {"label": "Valid until", "value": "Jan 23, 2027"}],
        "company": {
            "name": "Lumen Works Software Inc.",
            "address": "200 Atlantic Ave\nBoston, MA",
            "email": None,
            "phone": None,
        },
        "customer": {"name": "Acme Corp", "detail": "Acme renewal"},
        "lines": lines,
        "totals": totals,
        "mark": mark,
        "paid": paid,
        "style": {"design": design, "accent": "#0D6E8F", "logo": logo},
        "footer": "Prices in US dollars.",
    }


def text_of(pdf: bytes) -> str:
    return "\n".join(page.extract_text() for page in PdfReader(io.BytesIO(pdf)).pages)


def tiny_logo() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (8, 4), (3, 107, 80)).save(buffer, format="PNG")
    return buffer.getvalue()


@pytest.fixture(scope="module")
def pdf_text() -> str:
    """Made once, since embedding the fonts takes a moment."""
    return text_of(render_pdf(sample(paid={"paid_cents": 500, "owed_cents": 561})))


@pytest.fixture(scope="module", params=["classic", "bold", "minimal"])
def design_pdf(request) -> tuple[str, bytes]:
    """One PDF for each design, with an accent, a logo and the paid bar, made once per test session."""
    doc = sample("PAID", {"paid_cents": 1061, "owed_cents": 0}, request.param, logo="3")
    return request.param, render_pdf(doc, tiny_logo())


def test_the_description_holds_the_amounts():
    doc = sample()
    assert [line["amount_cents"] for line in doc["lines"]] == [600, 250, 160]
    assert doc["totals"] == {"subtotal_cents": 1010, "tax_text": "Sales tax (5%)", "tax_cents": 51, "total_cents": 1061}


def test_the_pdf_shows_the_same_text_and_totals(pdf_text):
    for text in [
        "Lumen Works Software Inc.",
        "QUOTE",
        "QT-0042",
        "Acme Corp",
        "Valid until".upper(),
        "Jan 23, 2027",
        "Analytics license",
        "Training hour",
        "$10.10",
        "Sales tax (5%)",
        "$0.51",
        "$10.61",
        "Paid $5.00",
        "Still owed $5.61",
        "EXPIRED",
        "Prices in US dollars.",
    ]:
        assert text in pdf_text, text


def test_typed_markup_shows_as_text(pdf_text):
    assert "<b>bold</b> & <script>" in pdf_text


def test_rates_and_tax_text_without_trailing_zeros():
    assert [rate_percent(rate) for rate in (6_250, 5_000, 8_875, 0)] == ["6.25", "5", "8.875", "0"]
    assert tax_text(None, 0) is None
    assert tax_text("VAT", 0) == "VAT (0%)"
    assert tax_text(None, 6_250) == "Tax (6.25%)"


def test_each_design_shows_the_same_text_with_its_logo_and_mark(design_pdf):
    _design, pdf = design_pdf
    text = text_of(pdf)
    for expected in ("QUOTE", "QT-0042", "$10.61", "Sales tax (5%)", "PAID", "Still owed $0.00"):
        assert expected in text, expected
    assert len(PdfReader(io.BytesIO(pdf)).pages[0].images) == 1


def test_no_logo_is_drawn_when_the_style_has_none():
    pdf = render_pdf(sample(design="bold"), tiny_logo())
    assert len(PdfReader(io.BytesIO(pdf)).pages[0].images) == 0
