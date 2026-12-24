"""The request model for the company settings, with field checks. Messages are shown beside form fields."""

import re

from pydantic import StrictInt, field_validator

from ..checks import Edit, blank_to_none, is_valid_email

MAX_NAME = 200
MAX_ADDRESS = 500
MAX_PHONE = 50
MAX_TAX_LABEL = 50
# 100%, in thousandths of a percent.
MAX_TAX_RATE_THOUSANDTHS = 100_000
MAX_PAYMENT_TERMS_DAYS = 365
# Up to 10 letters, digits and hyphens.
PREFIX = re.compile(r"^[A-Za-z0-9-]{1,10}$")

TAX_RATE_MESSAGE = "Enter a tax rate from 0 to 100, with up to three decimal places, such as 8.875."
TERMS_MESSAGE = "Enter a whole number of days from 0 to 365."
QUOTE_PREFIX_MESSAGE = "Enter up to 10 letters, digits or hyphens, such as QT-."
INVOICE_PREFIX_MESSAGE = "Enter up to 10 letters, digits or hyphens, such as INV-."
EMAIL_MESSAGE = "Enter a valid email address, such as jane@example.com."

# Messages for checks pydantic does itself (missing field, wrong type), for these fields.
FRIENDLY = {
    "tax_rate_thousandths": TAX_RATE_MESSAGE,
    "payment_terms_days": TERMS_MESSAGE,
    "quote_prefix": QUOTE_PREFIX_MESSAGE,
    "invoice_prefix": INVOICE_PREFIX_MESSAGE,
}


def _company_name(value):
    """Required text. Anything else, a number too, gets the same message, not pydantic's own."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Enter a company name.")
    return value.strip()


def _at_most(limit: int, message: str):
    def check(value):
        if value is not None and len(value) > limit:
            raise ValueError(message)
        return value

    return check


def _prefix(message: str):
    def check(value):
        value = value.strip() if isinstance(value, str) else value
        if not isinstance(value, str) or not PREFIX.match(value):
            raise ValueError(message)
        return value

    return check


def _in_range(highest: int, message: str):
    def check(value: int) -> int:
        if not 0 <= value <= highest:
            raise ValueError(message)
        return value

    return check


class CompanySettingsEdit(Edit):
    name: str
    address: str | None = None
    email: str | None = None
    phone: str | None = None
    tax_label: str | None = None
    # Strict, so only a whole number is taken: not 8.875, "8875" or true.
    tax_rate_thousandths: StrictInt
    payment_terms_days: StrictInt
    quote_prefix: str
    invoice_prefix: str

    _required = field_validator("name", mode="before")(_company_name)
    _optional = field_validator("address", "email", "phone", "tax_label", mode="before")(blank_to_none)
    _name = field_validator("name")(_at_most(MAX_NAME, "Enter a company name of 200 characters or fewer."))
    _address = field_validator("address")(_at_most(MAX_ADDRESS, "Enter an address of 500 characters or fewer."))
    _phone = field_validator("phone")(_at_most(MAX_PHONE, "Enter a phone number of 50 characters or fewer."))
    _label = field_validator("tax_label")(_at_most(MAX_TAX_LABEL, "Enter a tax label of 50 characters or fewer."))
    _rate = field_validator("tax_rate_thousandths")(_in_range(MAX_TAX_RATE_THOUSANDTHS, TAX_RATE_MESSAGE))
    _terms = field_validator("payment_terms_days")(_in_range(MAX_PAYMENT_TERMS_DAYS, TERMS_MESSAGE))
    _quote = field_validator("quote_prefix", mode="before")(_prefix(QUOTE_PREFIX_MESSAGE))
    _invoice = field_validator("invoice_prefix", mode="before")(_prefix(INVOICE_PREFIX_MESSAGE))

    @field_validator("email")
    @classmethod
    def email_format(cls, value):
        if value is not None and not is_valid_email(value):
            raise ValueError(EMAIL_MESSAGE)
        return value
