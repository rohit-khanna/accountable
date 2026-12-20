"""Request models with field checks. Messages are shown beside form fields."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from . import rules
from .timezones import DEFAULT_ZONE, ZONE_NAMES

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
Kind = Literal["note", "call", "email"]

# Messages for checks pydantic does itself (missing field, wrong type, out of range).
FRIENDLY = {
    "name": "Enter a name.",
    "value": "Enter a whole number of dollars, zero or more.",
    "probability": "Enter a whole number from 0 to 100.",
    "organization_id": "Pick an organization.",
    "stage": "Pick a stage.",
    "status": "Pick a status.",
    "kind": "Pick a type.",
    "description": "Enter a description.",
    "happened_at": "Enter when it happened.",
    "follow_up_date": "Enter a valid date.",
    "planned_close_date": "Enter a valid date.",
    "actual_close_date": "Enter a valid date.",
    "version": "This page is out of date. Refresh it and try again.",
}


def _blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _required(message: str):
    def check(value):
        if value is None or (isinstance(value, str) and not value.strip()):
            raise ValueError(message)
        return value.strip() if isinstance(value, str) else value

    return check


class OrganizationIn(BaseModel):
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None
    time_zone: str = DEFAULT_ZONE

    _name = field_validator("name", mode="before")(_required("Enter a name."))
    _optional = field_validator("website", "industry", "notes", mode="before")(_blank_to_none)

    @field_validator("time_zone", mode="before")
    @classmethod
    def zone_in_list(cls, value):
        value = value or DEFAULT_ZONE
        if value not in ZONE_NAMES:
            raise ValueError("Pick a time zone from the list.")
        return value


class ContactIn(BaseModel):
    name: str
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status = "lead"

    _name = field_validator("name", mode="before")(_required("Enter a name."))
    _optional = field_validator("email", "phone", "job_title", "organization_id", mode="before")(_blank_to_none)

    @field_validator("email")
    @classmethod
    def email_format(cls, value):
        if value is not None and not rules.is_valid_email(value):
            raise ValueError("Enter a valid email address, such as jane@example.com.")
        return value


class DealIn(BaseModel):
    name: str
    organization_id: int
    stage: Stage
    value: int = Field(ge=0)
    # None means "the stage's usual probability".
    probability: int | None = Field(default=None, ge=0, le=100)
    planned_close_date: date | None = None
    actual_close_date: date | None = None
    main_contact_id: int | None = None

    _name = field_validator("name", mode="before")(_required("Enter a name."))
    _optional = field_validator(
        "probability", "planned_close_date", "actual_close_date", "main_contact_id", mode="before"
    )(_blank_to_none)

    @field_validator("value", mode="before")
    @classmethod
    def whole_dollars(cls, value):
        if isinstance(value, float) and not value.is_integer():
            raise ValueError(FRIENDLY["value"])
        return value


class ActivityIn(BaseModel):
    kind: Kind
    contact_id: int | None = None
    deal_id: int | None = None
    description: str
    # A time with no offset is read in the related record's time zone.
    happened_at: datetime
    follow_up_date: date | None = None
    done: bool = False

    _description = field_validator("description", mode="before")(_required("Enter a description."))
    _optional = field_validator("follow_up_date", mode="before")(_blank_to_none)


class Edit(BaseModel):
    """An edit says which version the form opened with. None means "save anyway"."""

    version: int | None


class OrganizationEdit(OrganizationIn, Edit):
    pass


class ContactEdit(ContactIn, Edit):
    pass


class DealEdit(DealIn, Edit):
    pass


class ActivityEdit(ActivityIn, Edit):
    pass


class MoveIn(BaseModel):
    stage: Stage
    index: int | None = Field(default=None, ge=0)


class ReopenIn(BaseModel):
    stage: Stage
    values: DealIn | None = None


class DoneIn(BaseModel):
    done: bool
