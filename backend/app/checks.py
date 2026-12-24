"""Checks on what's sent to the API that any area's request models use. Messages are shown beside form fields."""

import re

from pydantic import BaseModel

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# Messages for checks pydantic does itself, for the fields every area has. Each area adds its own.
FRIENDLY = {
    "version": "This page is out of date. Refresh it and try again.",
}


def blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def required(message: str):
    def check(value):
        if value is None or (isinstance(value, str) and not value.strip()):
            raise ValueError(message)
        return value.strip() if isinstance(value, str) else value

    return check


def normalize_key(text: str | None) -> str | None:
    """Key used for duplicate checks: no spaces at either end, lower case."""
    if text is None:
        return None
    text = text.strip()
    return text.casefold() if text else None


def is_valid_email(email: str) -> bool:
    return bool(_EMAIL.match(email.strip()))


class Edit(BaseModel):
    """An edit says which version the form opened with. None means "save anyway"."""

    version: int | None
