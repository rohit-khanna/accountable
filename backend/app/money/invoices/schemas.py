"""Request models for invoices and payments, with field checks. Messages are shown beside form fields."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, StrictInt, field_validator

from ...checks import Edit, blank_to_none
from ..schemas import MAX_QUANTITY, MAX_UNIT_PRICE_CENTS

MAX_NOTE = 1000
MAX_REFERENCE = 100

NOTE_MESSAGE = "Enter a note of 1,000 characters or fewer."
REFERENCE_MESSAGE = "Enter a reference of 100 characters or fewer."

# Messages for checks pydantic does itself, for the invoices' fields.
FRIENDLY = {
    "deal_id": "Pick a won deal.",
    "product_id": "Pick a product from the list.",
    "paid_on": "Enter a date.",
    "amount_cents": "Enter an amount in dollars and cents, such as 100.00.",
    "method": "Choose a payment method.",
}


def _at_most(limit: int, message: str):
    def check(value):
        if value is not None and len(value) > limit:
            raise ValueError(message)
        return value

    return check


class InvoiceNew(BaseModel):
    deal_id: StrictInt


class InvoiceLineIn(BaseModel):
    product_id: StrictInt
    # None takes the product's name and description.
    name: str | None = None
    description: str | None = None
    quantity: StrictInt = Field(ge=1, le=MAX_QUANTITY)
    unit_price_cents: StrictInt = Field(ge=0, le=MAX_UNIT_PRICE_CENTS)

    _optional = field_validator("name", "description", mode="before")(blank_to_none)


class InvoiceForm(BaseModel):
    """What the draft's form holds. No totals: the backend works them out."""

    lines: list[InvoiceLineIn] = []
    note: str | None = None

    _optional = field_validator("note", mode="before")(blank_to_none)
    _note = field_validator("note")(_at_most(MAX_NOTE, NOTE_MESSAGE))


class InvoiceEdit(InvoiceForm, Edit):
    pass


class PaymentIn(BaseModel):
    paid_on: date
    amount_cents: StrictInt
    method: Literal["bank_transfer", "card", "check", "cash", "other"]
    reference: str | None = None

    _optional = field_validator("reference", mode="before")(blank_to_none)
    _reference = field_validator("reference")(_at_most(MAX_REFERENCE, REFERENCE_MESSAGE))
