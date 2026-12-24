"""Loading the company settings as the API sends them."""

from sqlalchemy import Connection, select

from .. import timezones
from ..records import not_found
from .tables import SETTINGS_ID, company_settings


def get_settings(conn: Connection, _settings_id: int = SETTINGS_ID) -> dict:
    """The one row. The id is taken so this can load the latest after a refused save, as other records do."""
    row = conn.execute(select(company_settings).where(company_settings.c.id == SETTINGS_ID)).mappings().first()
    if row is None:
        raise not_found("company settings")
    return {
        **row,
        "created_at": timezones.utc_iso(row["created_at"]),
        "changed_at": timezones.utc_iso(row["changed_at"]),
    }
