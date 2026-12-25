"""Request models for bills, with field checks. Messages are shown beside form fields."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, StrictInt, field_validator

from ...checks import Edit, blank_to_none, required
from .rules import MAX_CENTS

Category = Literal["software", "contractors", "travel", "office", "marketing", "other"]

MAX_NUMBER_LENGTH = 50
AMOUNT_MESSAGE = "Enter an amount in dollars and cents, such as 49.50."
TOO_HIGH_MESSAGE = "Enter an amount of $1,000,000.00 or less."

# Messages for checks pydantic does itself (missing field, wrong type), for the bills' fields. The supplier's
# field keeps the CRM's message, since these are merged with every other area's.
FRIENDLY = {
    "number": "Enter the bill number.",
    "bill_date": "Enter the bill date.",
    "due_date": "Enter the due date.",
    "paid_date": "Enter the paid date.",
    "amount_cents": AMOUNT_MESSAGE,
    "tax_cents": AMOUNT_MESSAGE,
    "category": "Pick a category.",
}


def _in_range(value: int, lowest: int, too_low: str) -> int:
    if value < lowest:
        raise ValueError(too_low)
    if value > MAX_CENTS:
        raise ValueError(TOO_HIGH_MESSAGE)
    return value


class BillIn(BaseModel):
    organization_id: StrictInt
    number: str
    bill_date: date
    due_date: date
    # Strict, so only a whole number of cents is taken, as for a product's price.
    amount_cents: StrictInt
    tax_cents: StrictInt = 0
    category: Category
    notes: str | None = None

    _number = field_validator("number", mode="before")(required("Enter the bill number."))
    _optional = field_validator("notes", mode="before")(blank_to_none)

    @field_validator("number")
    @classmethod
    def number_not_too_long(cls, value: str) -> str:
        if len(value) > MAX_NUMBER_LENGTH:
            raise ValueError(f"Enter a bill number of {MAX_NUMBER_LENGTH} characters or less.")
        return value

    @field_validator("amount_cents")
    @classmethod
    def amount_in_range(cls, value: int) -> int:
        return _in_range(value, 1, "Enter an amount of more than $0.00.")

    @field_validator("tax_cents")
    @classmethod
    def tax_in_range(cls, value: int) -> int:
        return _in_range(value, 0, AMOUNT_MESSAGE)


class BillEdit(BillIn, Edit):
    pass


class PaidIn(Edit):
    paid_date: date
