"""Draws a document as a PDF, laid out like the preview in frontend/src/money/components/DocumentPreview.tsx.
fpdf2 writes every value as text, never as markup, so anything typed into a document shows as typed."""

from pathlib import Path

from fpdf import FPDF

from .document import MoneyDocument, format_cents

FONTS = Path(__file__).parent / "fonts"

# A4 in points, with the margins the preview has in pixels.
PAGE_WIDTH = 595
MARGIN_X = 44
MARGIN_Y = 40
CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN_X
TOTALS_WIDTH = 230
# Column widths of the lines table: item, quantity, unit price, amount.
COLUMNS = (CONTENT_WIDTH - 210, 50, 80, 80)
ROW_HEIGHT = 16

# The preview's fixed colors, as the document is white paper in both modes.
INK = (7, 59, 76)
MUTED = (70, 101, 111)
ACCENT = (3, 107, 80)
MARK = (167, 50, 78)
RULE = (205, 216, 219)

SANS = "InstrumentSans"
MONO = "JetBrainsMono"


def _pdf() -> FPDF:
    pdf = FPDF(unit="pt", format="A4")
    pdf.set_margins(MARGIN_X, MARGIN_Y, MARGIN_X)
    pdf.set_auto_page_break(auto=True, margin=MARGIN_Y)
    pdf.add_font(SANS, "", FONTS / "InstrumentSans-Regular.ttf")
    pdf.add_font(SANS, "B", FONTS / "InstrumentSans-SemiBold.ttf")
    pdf.add_font(MONO, "", FONTS / "JetBrainsMono-Regular.ttf")
    pdf.add_page()
    return pdf


# Line height, as a multiple of the font size.
LEADING = 1.45


def _text(
    pdf: FPDF,
    text: str,
    size: float = 9,
    style: str = "",
    color: tuple[int, int, int] = INK,
    font: str = SANS,
    w: float = 0,
    align: str = "L",
) -> None:
    """Text over as many lines as it needs. A width of 0 runs to the right margin."""
    pdf.set_font(font, style, size)
    pdf.set_text_color(*color)
    pdf.multi_cell(w=w, h=size * LEADING, text=text, align=align, new_x="LMARGIN", new_y="NEXT")


def _head(pdf: FPDF, doc: MoneyDocument) -> None:
    company = doc["company"]
    top = pdf.get_y()
    _text(pdf, company["name"], 12, "B")
    contact = " · ".join(part for part in (company.get("email"), company.get("phone")) if part)
    for part in (company.get("address"), contact):
        if part:
            _text(pdf, part, color=MUTED, w=CONTENT_WIDTH - 160)
    bottom = pdf.get_y()
    pdf.set_xy(MARGIN_X, top)
    _text(pdf, doc["kind"], 18, "B", ACCENT, align="R")
    if doc["number"]:
        _text(pdf, doc["number"], 10, font=MONO, align="R")
    pdf.set_y(max(bottom, pdf.get_y()) + 20)


def _meta(pdf: FPDF, doc: MoneyDocument) -> None:
    customer = doc["customer"]
    blocks = [("For", [customer["name"], customer.get("detail") or ""])]
    blocks += [(date["label"], [date["value"]]) for date in doc["dates"]]
    width = CONTENT_WIDTH / len(blocks)
    top = pdf.get_y()
    bottom = top
    for i, (label, values) in enumerate(blocks):
        pdf.set_xy(MARGIN_X + i * width, top)
        _text(pdf, label.upper(), 7.5, color=MUTED, w=width)
        for value in values:
            if value:
                pdf.set_x(MARGIN_X + i * width)
                _text(pdf, value, 9, w=width)
        bottom = max(bottom, pdf.get_y())
    pdf.set_y(bottom + 18)


def _mark(pdf: FPDF, mark: str, top: float) -> None:
    """The stamp, left of the totals that start at `top`, where it never covers any text."""
    pdf.set_font(SANS, "B", 22)
    pdf.set_text_color(*MARK)
    pdf.set_draw_color(*MARK)
    pdf.set_line_width(2)
    with pdf.rotation(12, x=MARGIN_X + 70, y=top + 30):
        pdf.set_xy(MARGIN_X + 12, top + 14)
        pdf.cell(w=pdf.get_string_width(mark) + 24, h=32, text=mark, border=1, align="C")


def _lines(pdf: FPDF, doc: MoneyDocument) -> None:
    pdf.set_draw_color(*RULE)
    pdf.set_line_width(0.75)
    pdf.set_font(SANS, "B", 8)
    pdf.set_text_color(*MUTED)
    for width, title, align in zip(COLUMNS, ("Item", "Qty", "Unit price", "Amount"), "LRRR", strict=True):
        pdf.cell(w=width, h=ROW_HEIGHT, text=title, border="B", align=align)
    pdf.ln(ROW_HEIGHT + 4)
    for line in doc["lines"]:
        top = pdf.get_y()
        _text(pdf, line["name"], w=COLUMNS[0])
        if line["description"]:
            _text(pdf, line["description"], color=MUTED, w=COLUMNS[0])
        bottom = pdf.get_y()
        pdf.set_xy(MARGIN_X + COLUMNS[0], top)
        pdf.set_font(MONO, "", 9)
        pdf.set_text_color(*INK)
        values = (str(line["quantity"]), format_cents(line["unit_price_cents"]), format_cents(line["amount_cents"]))
        for width, value in zip(COLUMNS[1:], values, strict=True):
            pdf.cell(w=width, h=13, text=value, align="R")
        pdf.set_y(bottom + 4)
        pdf.line(MARGIN_X, pdf.get_y(), PAGE_WIDTH - MARGIN_X, pdf.get_y())
        pdf.ln(4)


def _total_row(pdf: FPDF, label: str, cents: int, grand: bool = False) -> None:
    left = PAGE_WIDTH - MARGIN_X - TOTALS_WIDTH
    if grand:
        pdf.set_draw_color(*INK)
        pdf.set_line_width(1.5)
        pdf.line(left, pdf.get_y() + 2, PAGE_WIDTH - MARGIN_X, pdf.get_y() + 2)
        pdf.ln(6)
    size = 11 if grand else 9
    pdf.set_x(left)
    pdf.set_font(SANS, "B" if grand else "", size)
    pdf.set_text_color(*INK)
    pdf.cell(w=TOTALS_WIDTH / 2, h=size * 1.6, text=label)
    pdf.set_font(MONO, "", size)
    pdf.cell(w=TOTALS_WIDTH / 2, h=size * 1.6, text=format_cents(cents), align="R", new_x="LMARGIN", new_y="NEXT")


def _totals(pdf: FPDF, doc: MoneyDocument) -> None:
    totals = doc["totals"]
    pdf.ln(6)
    _total_row(pdf, "Subtotal", totals["subtotal_cents"])
    if totals["tax_text"]:
        _total_row(pdf, totals["tax_text"], totals["tax_cents"])
    _total_row(pdf, "Total", totals["total_cents"], grand=True)
    if doc["paid"]:
        _total_row(pdf, "Paid", doc["paid"]["paid_cents"])
        _total_row(pdf, "Still owed", doc["paid"]["owed_cents"], grand=True)


def render_pdf(doc: MoneyDocument) -> bytes:
    pdf = _pdf()
    _head(pdf, doc)
    _meta(pdf, doc)
    _lines(pdf, doc)
    totals_top, totals_page = pdf.get_y(), pdf.page
    _totals(pdf, doc)
    if doc["footer"]:
        pdf.ln(24)
        _text(pdf, doc["footer"], 8, color=MUTED)
    # Drawn last, so it sits on top of the lines.
    if doc["mark"]:
        pdf.page = totals_page
        _mark(pdf, doc["mark"], totals_top)
    return bytes(pdf.output())
