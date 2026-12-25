"""A quote or invoice, described once for both its live preview and its PDF, so they show the same text and totals.
A feature builds the description, and `pdf.render_pdf` and the frontend's DocumentPreview draw it."""

from datetime import date
from decimal import Decimal
from typing import Literal, TypedDict

from .amounts import totals

# The tax rate is kept in thousandths of a percent, so 6.25% is 6250.
THOUSANDTHS_PER_PERCENT = 1000


class DocumentLine(TypedDict):
    name: str
    description: str | None
    quantity: int
    unit_price_cents: int
    amount_cents: int


class DocumentTotals(TypedDict):
    subtotal_cents: int
    # Such as "Sales tax (6.25%)", or None when there is no tax and no label.
    tax_text: str | None
    tax_cents: int
    total_cents: int


Design = Literal["classic", "bold", "minimal"]


class DocumentStyle(TypedDict):
    design: Design
    accent: str  # Such as "#036B50".
    # A token that changes with each new logo, for the browser to fetch it once, or None with no logo.
    logo: str | None


class MoneyDocument(TypedDict):
    kind: str  # The title, such as QUOTE or INVOICE.
    number: str | None  # None for a draft invoice, which has no number yet.
    dates: list[dict]  # Already written out, such as {"label": "Valid until", "value": "Jan 23, 2027"}.
    company: dict  # name, address, email, phone
    customer: dict  # name, detail
    lines: list[DocumentLine]
    totals: DocumentTotals
    mark: str | None  # A stamp such as EXPIRED, PAID or VOID.
    paid: dict | None  # paid_cents, owed_cents
    style: DocumentStyle
    footer: str | None


def rate_percent(rate_thousandths: int) -> str:
    """A rate as people write it, without trailing zeros: 6250 is "6.25" and 5000 is "5"."""
    percent = Decimal(rate_thousandths) / THOUSANDTHS_PER_PERCENT
    return f"{percent.normalize():f}"


def tax_text(tax_label: str | None, rate_thousandths: int) -> str | None:
    if not tax_label and rate_thousandths == 0:
        return None
    return f"{tax_label or 'Tax'} ({rate_percent(rate_thousandths)}%)"


def lines_and_totals(lines: list[dict], tax_label: str | None, rate_thousandths: int):
    """The lines with their amounts and the document's totals, from lines with a name, description, quantity and
    unit price. The amounts come from money/amounts.py, as everywhere else."""
    worked_out = totals(((line["quantity"], line["unit_price_cents"]) for line in lines), rate_thousandths)
    described: list[DocumentLine] = [
        {
            "name": line["name"],
            "description": line["description"],
            "quantity": line["quantity"],
            "unit_price_cents": line["unit_price_cents"],
            "amount_cents": amount,
        }
        for line, amount in zip(lines, worked_out["amounts"], strict=True)
    ]
    document_totals: DocumentTotals = {
        "subtotal_cents": worked_out["subtotal_cents"],
        "tax_text": tax_text(tax_label, rate_thousandths),
        "tax_cents": worked_out["tax_cents"],
        "total_cents": worked_out["total_cents"],
    }
    return described, document_totals


def format_cents(cents: int) -> str:
    """Money with its cents, as the preview shows it: "$1,234.56"."""
    return f"${cents // 100:,}.{cents % 100:02d}"


def format_date(day: date) -> str:
    """A date as the document shows it: "Dec 15, 2026"."""
    return f"{day:%b} {day.day}, {day.year}"
