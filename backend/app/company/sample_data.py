"""The company settings' sample data and defaults. `npm run seed` loads the sample, `npm run empty` the defaults."""

from datetime import datetime

from sqlalchemy import Connection, delete, insert

from .. import timezones
from ..sample import PEOPLE
from .tables import SETTINGS_ID, company_settings

# Shown as who added and changed the defaults, which no person entered.
APP_NAME = "Accountable"

DEFAULTS = {
    "name": "My company",
    "address": None,
    "email": None,
    "phone": None,
    "tax_label": None,
    "tax_rate_thousandths": 0,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
}

# A made-up software company that sells the sample products.
SAMPLE = {
    "name": "Lumen Works Software Inc.",
    "address": "200 Summer Street, Suite 400\nBoston, MA 02210",
    "email": "billing@lumenworks.example.com",
    "phone": "(617) 555-0142",
    "tax_label": "Sales tax",
    "tax_rate_thousandths": 6_250,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
}


def _replace(conn: Connection, values: dict, person: str, now: datetime | None) -> None:
    moment = (now or timezones.utc_now()).replace(tzinfo=None)
    conn.execute(delete(company_settings))
    conn.execute(
        insert(company_settings).values(
            id=SETTINGS_ID,
            **values,
            created_at=moment,
            changed_at=moment,
            added_by=person,
            changed_by=person,
        )
    )


def seed(conn: Connection, now: datetime | None = None) -> None:
    """Replace the settings with the sample company's."""
    _replace(conn, SAMPLE, PEOPLE[0], now)


def reset(conn: Connection) -> None:
    """Put the defaults back."""
    _replace(conn, DEFAULTS, APP_NAME, None)
