"""The money area's sample data: each feature's, in the order quotes, invoices, bills."""

from datetime import datetime

from sqlalchemy import Connection, delete, insert

from .feature import Feature
from .numbers import KINDS
from .plug_in import FEATURES
from .tables import document_counters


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


def seed(conn: Connection, now: datetime | None = None, features: list[Feature] = FEATURES) -> None:
    """Runs after the CRM, products and company settings. A feature with no sample data yet is skipped."""
    for feature in features:
        if feature.seed is not None:
            feature.seed(conn, now)
