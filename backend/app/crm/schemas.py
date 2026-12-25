"""Request models with field checks. Messages are shown beside form fields."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from .. import checks
from ..checks import Edit, blank_to_none, required
from ..timezones import DEFAULT_ZONE, ZONE_NAMES

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
OrganizationType = Literal["customer", "supplier", "both"]
Kind = Literal["note", "call", "email"]

# Messages for checks pydantic does itself (missing field, wrong type, out of range), for the CRM's fields.
FRIENDLY = {
    "name": "Enter a name.",
    "value": "Enter a whole number of dollars, zero or more.",
    "probability": "Enter a whole number from 0 to 100.",
    "organization_id": "Pick an organization.",
    "stage": "Pick a stage.",
    "status": "Pick a status.",
    "type": "Pick a type from the list.",
    "kind": "Pick a type.",
    "description": "Enter a description.",
    "happened_at": "Enter when it happened.",
    "follow_up_date": "Enter a valid date.",
    "planned_close_date": "Enter a valid date.",
    "actual_close_date": "Enter a valid date.",
}


class OrganizationIn(BaseModel):
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None
    time_zone: str = DEFAULT_ZONE
    type: OrganizationType = "customer"

    _name = field_validator("name", mode="before")(required("Enter a name."))
    _optional = field_validator("website", "industry", "notes", mode="before")(blank_to_none)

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

    _name = field_validator("name", mode="before")(required("Enter a name."))
    _optional = field_validator("email", "phone", "job_title", "organization_id", mode="before")(blank_to_none)

    @field_validator("email")
    @classmethod
    def email_format(cls, value):
        if value is not None and not checks.is_valid_email(value):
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

    _name = field_validator("name", mode="before")(required("Enter a name."))
    _optional = field_validator(
        "probability", "planned_close_date", "actual_close_date", "main_contact_id", mode="before"
    )(blank_to_none)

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

    _description = field_validator("description", mode="before")(required("Enter a description."))
    _optional = field_validator("follow_up_date", mode="before")(blank_to_none)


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
