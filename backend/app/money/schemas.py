"""Request models for what the money area shares, with field checks. Messages are shown beside form fields."""

from typing import Literal

from pydantic import BaseModel, Field, StrictInt, field_validator

from ..checks import Edit
from .style import check_accent

# $1,000,000.00, the highest price a product can have, so the highest a line's unit price can be.
MAX_UNIT_PRICE_CENTS = 100_000_000
MAX_QUANTITY = 100_000
# 100%, in thousandths of a percent.
MAX_TAX_RATE_THOUSANDTHS = 100_000

QUANTITY_MESSAGE = "Enter a whole number from 1 to 100,000."
PRICE_MESSAGE = "Enter a price from $0.00 to $1,000,000.00."
TAX_RATE_MESSAGE = "Enter a tax rate from 0 to 100, with up to three decimal places, such as 8.875."

# Messages for checks pydantic does itself, for the money area's shared fields.
FRIENDLY = {
    "quantity": QUANTITY_MESSAGE,
    "unit_price_cents": PRICE_MESSAGE,
    "tax_rate_thousandths": TAX_RATE_MESSAGE,
    "design": "Choose Classic, Bold or Minimal.",
    "accent": "Choose a color with a contrast of at least 4.5 to 1 against white, such as #036B50.",
}


class LineAmountIn(BaseModel):
    quantity: StrictInt = Field(ge=1, le=MAX_QUANTITY)
    unit_price_cents: StrictInt = Field(ge=0, le=MAX_UNIT_PRICE_CENTS)


class TotalsIn(BaseModel):
    lines: list[LineAmountIn]
    # None means the rate in the company settings.
    tax_rate_thousandths: StrictInt | None = Field(default=None, ge=0, le=MAX_TAX_RATE_THOUSANDTHS)


class DocumentStyleEdit(Edit):
    design: Literal["classic", "bold", "minimal"]
    accent: str
    # Left out keeps the logo, None takes it off, and base64 text replaces it.
    logo: str | None = None

    _accent = field_validator("accent", mode="before")(check_accent)
