"""Draws a document as a PDF, laid out like the preview in frontend/src/money/components/DocumentPreview.tsx.
fpdf2 writes every value as text, never as markup, so anything typed into a document shows as typed.

The three designs share the layout. Only the head, the lines' heading and the total differ:
Classic has the title in the accent color, Bold an accent band at the top and the total in an accent box,
and Minimal is black and white with the accent only on the total."""

import io
from pathlib import Path

from fpdf import FPDF
from PIL import Image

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
Color = tuple[int, int, int]
INK: Color = (7, 59, 76)
MINIMAL_INK: Color = (17, 17, 17)
MUTED: Color = (70, 101, 111)
WHITE: Color = (255, 255, 255)
RULE: Color = (205, 216, 219)
TRACK: Color = (227, 234, 236)
HEADING_FILL: Color = (243, 246, 247)
# The marks look the same in every design: paid in dark Sea Green, part paid in grey, the rest in Raspberry.
MARK_COLORS: dict[str, Color] = {"PAID": (3, 107, 80), "PART PAID": MUTED}
ALERT_MARK: Color = (167, 50, 78)

LOGO_MAX_HEIGHT = 40
LOGO_MAX_WIDTH = 160
# Bold's band, from the top of the page: room for the logo, the name and three lines of address and contact.
BAND_HEIGHT = 160
MARK_TOP = 130
MARK_TOP_BOLD = 215
PAID_BAR_HEIGHT = 6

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


def _rgb(color: str) -> Color:
    """#RRGGBB as three numbers from 0 to 255."""
    return (int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16))


class Look:
    """The colors one document is drawn in, from its design and accent."""

    def __init__(self, doc: MoneyDocument):
        style = doc["style"]
        self.design = style["design"]
        self.accent = _rgb(style["accent"])
        self.ink = MINIMAL_INK if self.design == "minimal" else INK
        self.title = {"classic": self.accent, "bold": WHITE, "minimal": MINIMAL_INK}[self.design]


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


def _logo(pdf: FPDF, logo: bytes) -> None:
    """The logo at the current place, at most 40 pt high, keeping its shape, and the place moved below it."""
    width, height = Image.open(io.BytesIO(logo)).size
    scale = min(LOGO_MAX_HEIGHT / height, LOGO_MAX_WIDTH / width, 1)
    pdf.image(io.BytesIO(logo), x=MARGIN_X, y=pdf.get_y(), w=width * scale, h=height * scale)
    pdf.set_y(pdf.get_y() + height * scale + 6)


def _head(pdf: FPDF, doc: MoneyDocument, look: Look, logo: bytes | None) -> None:
    company = doc["company"]
    on_band = look.design == "bold"
    if on_band:
        # Drawn first, at a fixed height, so the text goes on top of it.
        pdf.set_fill_color(*look.accent)
        pdf.rect(0, 0, PAGE_WIDTH, BAND_HEIGHT, style="F")
    top = pdf.get_y()
    if logo:
        _logo(pdf, logo)
    text = WHITE if on_band else look.ink
    _text(pdf, company["name"], 12, "B", text)
    contact = " · ".join(part for part in (company.get("email"), company.get("phone")) if part)
    for part in (company.get("address"), contact):
        if part:
            _text(pdf, part, color=WHITE if on_band else MUTED, w=CONTENT_WIDTH - 160)
    bottom = pdf.get_y()
    pdf.set_xy(MARGIN_X, top)
    _text(pdf, doc["kind"], 18, "B", look.title, align="R")
    if doc["number"]:
        _text(pdf, doc["number"], 10, color=text, font=MONO, align="R")
    bottom = max(bottom, pdf.get_y(), BAND_HEIGHT if on_band else 0)
    pdf.set_y(bottom + 20)


def _meta(pdf: FPDF, doc: MoneyDocument, look: Look) -> None:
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
                _text(pdf, value, 9, color=look.ink, w=width)
        bottom = max(bottom, pdf.get_y())
    pdf.set_y(bottom + 18)


def _mark(pdf: FPDF, mark: str, look: Look) -> None:
    color = MARK_COLORS.get(mark, ALERT_MARK)
    pdf.set_font(SANS, "B", 22)
    pdf.set_text_color(*color)
    pdf.set_draw_color(*color)
    pdf.set_line_width(2)
    # Over the dates, or below Bold's band, where the dates are lower.
    top = MARK_TOP_BOLD if look.design == "bold" else MARK_TOP
    with pdf.rotation(12, x=PAGE_WIDTH - 110, y=top + 16):
        pdf.set_xy(PAGE_WIDTH - 180, top)
        pdf.cell(w=pdf.get_string_width(mark) + 24, h=32, text=mark, border=1, align="C")


def _lines(pdf: FPDF, doc: MoneyDocument, look: Look) -> None:
    minimal = look.design == "minimal"
    pdf.set_draw_color(*(MINIMAL_INK if minimal else RULE))
    pdf.set_line_width(0.5 if minimal else 0.75)
    pdf.set_font(SANS, "B", 8)
    pdf.set_text_color(*(MINIMAL_INK if minimal else MUTED))
    pdf.set_fill_color(*HEADING_FILL)
    for width, title, align in zip(COLUMNS, ("Item", "Qty", "Unit price", "Amount"), "LRRR", strict=True):
        pdf.cell(w=width, h=ROW_HEIGHT, text=title, border="B", align=align, fill=look.design == "bold")
    pdf.ln(ROW_HEIGHT + 4)
    pdf.set_draw_color(*RULE)
    for line in doc["lines"]:
        top = pdf.get_y()
        _text(pdf, line["name"], color=look.ink, w=COLUMNS[0])
        if line["description"]:
            _text(pdf, line["description"], color=MUTED, w=COLUMNS[0])
        bottom = pdf.get_y()
        pdf.set_xy(MARGIN_X + COLUMNS[0], top)
        pdf.set_font(MONO, "", 9)
        pdf.set_text_color(*look.ink)
        values = (str(line["quantity"]), format_cents(line["unit_price_cents"]), format_cents(line["amount_cents"]))
        for width, value in zip(COLUMNS[1:], values, strict=True):
            pdf.cell(w=width, h=13, text=value, align="R")
        pdf.set_y(bottom + 4)
        pdf.line(MARGIN_X, pdf.get_y(), PAGE_WIDTH - MARGIN_X, pdf.get_y())
        pdf.ln(4)


TOTALS_LEFT = PAGE_WIDTH - MARGIN_X - TOTALS_WIDTH


def _total_row(pdf: FPDF, label: str, cents: int, color: Color, size: float = 9, style: str = "") -> None:
    pdf.set_x(TOTALS_LEFT)
    pdf.set_font(SANS, style, size)
    pdf.set_text_color(*color)
    pdf.cell(w=TOTALS_WIDTH / 2, h=size * 1.6, text=label)
    pdf.set_font(MONO, "", size)
    pdf.cell(w=TOTALS_WIDTH / 2, h=size * 1.6, text=format_cents(cents), align="R", new_x="LMARGIN", new_y="NEXT")


def _grand_total(pdf: FPDF, cents: int, look: Look) -> None:
    """The total: under a rule in Classic and Minimal, in an accent box in Bold."""
    size = 11
    if look.design == "bold":
        pdf.ln(4)
        pdf.set_fill_color(*look.accent)
        pdf.rect(TOTALS_LEFT, pdf.get_y(), TOTALS_WIDTH, size * 1.6 + 4, style="F")
        pdf.set_y(pdf.get_y() + 2)
        _total_row(pdf, "Total", cents, WHITE, size, "B")
        pdf.ln(2)
        return
    minimal = look.design == "minimal"
    pdf.set_draw_color(*look.ink)
    pdf.set_line_width(0.5 if minimal else 1.5)
    pdf.line(TOTALS_LEFT, pdf.get_y() + 2, PAGE_WIDTH - MARGIN_X, pdf.get_y() + 2)
    pdf.ln(6)
    _total_row(pdf, "Total", cents, look.accent if minimal else look.ink, size, "B")


def _paid_bar(pdf: FPDF, paid: dict, look: Look) -> None:
    """A bar in the accent color of how much is paid, with what's paid and still owed under it."""
    total = paid["paid_cents"] + paid["owed_cents"]
    share = paid["paid_cents"] / total if total else 0
    pdf.ln(10)
    top = pdf.get_y()
    pdf.set_fill_color(*TRACK)
    pdf.rect(TOTALS_LEFT, top, TOTALS_WIDTH, PAID_BAR_HEIGHT, style="F")
    if share:
        pdf.set_fill_color(*look.accent)
        pdf.rect(TOTALS_LEFT, top, TOTALS_WIDTH * share, PAID_BAR_HEIGHT, style="F")
    pdf.set_xy(TOTALS_LEFT, top + PAID_BAR_HEIGHT + 3)
    pdf.set_font(SANS, "", 8)
    pdf.set_text_color(*MUTED)
    half = TOTALS_WIDTH / 2
    pdf.cell(w=half, h=12, text=f"Paid {format_cents(paid['paid_cents'])}")
    pdf.cell(w=half, h=12, text=f"Still owed {format_cents(paid['owed_cents'])}", align="R")
    pdf.ln(12)


def _totals(pdf: FPDF, doc: MoneyDocument, look: Look) -> None:
    totals = doc["totals"]
    pdf.ln(6)
    _total_row(pdf, "Subtotal", totals["subtotal_cents"], look.ink)
    if totals["tax_text"]:
        _total_row(pdf, totals["tax_text"], totals["tax_cents"], look.ink)
    _grand_total(pdf, totals["total_cents"], look)
    if doc["paid"]:
        _paid_bar(pdf, doc["paid"], look)


def render_pdf(doc: MoneyDocument, logo: bytes | None = None) -> bytes:
    """The document as a PDF, with the logo's bytes when its style has one."""
    look = Look(doc)
    pdf = _pdf()
    _head(pdf, doc, look, logo if doc["style"]["logo"] else None)
    _meta(pdf, doc, look)
    _lines(pdf, doc, look)
    _totals(pdf, doc, look)
    if doc["footer"]:
        pdf.ln(24)
        _text(pdf, doc["footer"], 8, color=MUTED)
    # Drawn last, so it sits on top of the lines.
    if doc["mark"]:
        pdf.page = 1
        _mark(pdf, doc["mark"], look)
    return bytes(pdf.output())
