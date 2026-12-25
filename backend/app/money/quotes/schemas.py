"""Request models for quotes, with field checks. Messages are shown beside form fields."""

from datetime import date

from pydantic import BaseModel, Field, StrictInt, field_validator

from ...checks import Edit, blank_to_none, required
from ..schemas import MAX_QUANTITY, MAX_UNIT_PRICE_CENTS

MAX_LINES = 100
MAX_NOTE_LENGTH = 1000

NOTE_MESSAGE = "Enter a note of 1,000 characters or fewer."
LINES_MESSAGE = "A quote can have up to 100 lines."

# Messages for checks pydantic does itself, for the quotes' fields.
FRIENDLY = {
    "valid_until": "Enter a valid-until date.",
    "product_id": "Pick a product from the list.",
    "deal_id": "Pick a deal from the list.",
    "note": NOTE_MESSAGE,
    "lines": LINES_MESSAGE,
}


class LineIn(BaseModel):
    # The id of a line already saved on this quote, which keeps its product even if it was archived since.
    id: StrictInt | None = None
    product_id: StrictInt
    quantity: StrictInt = Field(ge=1, le=MAX_QUANTITY)
    name: str
    description: str | None = None
    unit_price_cents: StrictInt = Field(ge=0, le=MAX_UNIT_PRICE_CENTS)

    _name = field_validator("name", mode="before")(required("Enter a name."))
    _optional = field_validator("description", mode="before")(blank_to_none)


class QuoteBody(BaseModel):
    note: str | None = None
    lines: list[LineIn] = []

    _optional = field_validator("note", mode="before")(blank_to_none)

    @field_validator("note")
    @classmethod
    def note_not_too_long(cls, value: str | None) -> str | None:
        if value is not None and len(value) > MAX_NOTE_LENGTH:
            raise ValueError(NOTE_MESSAGE)
        return value

    @field_validator("lines")
    @classmethod
    def not_too_many_lines(cls, value: list[LineIn]) -> list[LineIn]:
        if len(value) > MAX_LINES:
            raise ValueError(LINES_MESSAGE)
        return value


class QuoteIn(QuoteBody):
    deal_id: StrictInt
    # None means 30 days after the created date.
    valid_until: date | None = None


class QuoteEdit(QuoteBody, Edit):
    valid_until: date


class PreviewIn(QuoteBody):
    """A form not yet saved: a saved draft's id, or the deal a new quote is for."""

    quote_id: StrictInt | None = None
    deal_id: StrictInt | None = None
    valid_until: date | None = None


class CopyIn(BaseModel):
    # The open deal to copy to, when the quote's own deal is closed.
    deal_id: StrictInt | None = None
