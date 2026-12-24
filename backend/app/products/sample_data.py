"""The products' sample data: a price list that fits the CRM's sample deals. `npm run seed` loads it."""

from datetime import datetime

from sqlalchemy import Connection, delete, insert

from .. import checks, timezones
from ..sample import PEOPLE
from .tables import products

PRODUCTS = [
    # name, description, price in cents, archived
    ("Platform license, Standard", "One user for one year", 120_000, False),
    ("Platform license, Enterprise", "One user for one year, with single sign-on and audit logs", 216_000, False),
    ("Platform license, Legacy", "Old yearly license, no longer sold", 95_000, True),
    ("Standard support plan", "Email support with a next-day reply, per year", 90_000, False),
    ("Premium support plan", "Phone support and a four-hour reply, per year", 240_000, False),
    ("Training day", "One trainer on site for up to 12 people", 185_000, False),
    ("Online training pack", "Five recorded courses for one user", 60_000, True),
    ("Webinar seat", "One seat at a live online class", 4_950, False),
    ("Implementation package", "Set-up, data import and two weeks of help", 450_000, False),
    ("Analytics add-on", "Dashboards and exports, per user per year", 18_000, False),
    ("Data migration service", "Moving records from an old system, per 10,000 records", 125_000, False),
    ("New site rollout", "Set-up and training for one more office", 350_000, False),
]


def seed(conn: Connection, now: datetime | None = None) -> None:
    """Replace every product with the sample ones."""
    created = (now or timezones.utc_now()).replace(tzinfo=None)
    conn.execute(delete(products))
    for i, (name, description, price_cents, archived) in enumerate(PRODUCTS):
        person = PEOPLE[i % len(PEOPLE)]
        conn.execute(
            insert(products).values(
                name=name,
                name_key=checks.normalize_key(name),
                description=description,
                price_cents=price_cents,
                archived=archived,
                created_at=created,
                added_by=person,
                changed_by=person,
            )
        )
