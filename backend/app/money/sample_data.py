"""The money area's sample data: each feature's, in the order quotes, invoices, bills."""

from datetime import datetime
from pathlib import Path

from sqlalchemy import Connection, delete, insert

from .. import timezones
from ..sample import PEOPLE
from .feature import Feature
from .numbers import KINDS
from .plug_in import FEATURES
from .style import DEFAULT_ACCENT, DEFAULT_DESIGN
from .tables import STYLE_ID, document_counters, document_style

# A small made-up mark for the made-up sample company.
SAMPLE_LOGO = Path(__file__).parent / "sample_logo.png"
# Shown as who added and changed the defaults, which no person entered.
APP_NAME = "Accountable"


def clear(conn: Connection, features: list[Feature] = FEATURES) -> None:
    """Delete every money record. Done before the CRM and products replace theirs, since money's records point at
    them. Later features can point at earlier ones, so they go first."""
    for feature in reversed(features):
        for table in feature.tables:
            conn.execute(delete(table))
    reset_counters(conn)


def reset_counters(conn: Connection) -> None:
    """Start every kind of document number again from 1."""
    conn.execute(delete(document_counters))
    conn.execute(insert(document_counters), [{"kind": kind, "last_number": 0} for kind in KINDS])


def reset_style(conn: Connection, logo: bytes | None = None, person: str = APP_NAME) -> None:
    """Put the Documents panel back to the Classic design and the default accent, with the logo given or none."""
    conn.execute(delete(document_style))
    conn.execute(
        insert(document_style).values(
            id=STYLE_ID,
            design=DEFAULT_DESIGN,
            accent=DEFAULT_ACCENT,
            logo=logo,
            logo_type="image/png" if logo else None,
            changed_at=timezones.utc_now().replace(tzinfo=None),
            added_by=person,
            changed_by=person,
        )
    )


def seed(conn: Connection, now: datetime | None = None, features: list[Feature] = FEATURES) -> None:
    """Runs after the CRM, products and company settings. A feature with no sample data yet is skipped."""
    reset_style(conn, SAMPLE_LOGO.read_bytes(), PEOPLE[0])
    for feature in features:
        if feature.seed is not None:
            feature.seed(conn, now)
