"""Request models for products, with field checks. Messages are shown beside form fields."""

from pydantic import BaseModel, StrictInt, field_validator

from ..checks import Edit, blank_to_none, required

# $1,000,000.00, the highest price a product can have.
MAX_PRICE_CENTS = 100_000_000
PRICE_MESSAGE = "Enter a price in dollars and cents, such as 49.50."
TOO_HIGH_MESSAGE = "Enter a price of $1,000,000.00 or less."

# Messages for checks pydantic does itself (missing field, wrong type), for the products' fields.
FRIENDLY = {
    "price_cents": PRICE_MESSAGE,
}


class ProductIn(BaseModel):
    name: str
    description: str | None = None
    # Strict, so only a whole number of cents is taken: not 49.5, "4950" or true.
    price_cents: StrictInt

    _name = field_validator("name", mode="before")(required("Enter a name."))
    _optional = field_validator("description", mode="before")(blank_to_none)

    @field_validator("price_cents")
    @classmethod
    def price_in_range(cls, value: int) -> int:
        if value < 0:
            raise ValueError(PRICE_MESSAGE)
        if value > MAX_PRICE_CENTS:
            raise ValueError(TOO_HIGH_MESSAGE)
        return value


class ProductEdit(ProductIn, Edit):
    pass
