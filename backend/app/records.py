"""What every record shares: the API's errors, and who added and last changed it."""

from collections.abc import Callable
from datetime import datetime

from sqlalchemy import Connection, Table, update

from . import timezones

# Loads a record as it is now, to send back when an edit was refused because someone else changed it.
LoadRecord = Callable[[Connection, int], dict]


class ApiError(Exception):
    def __init__(self, status: int, message: str, field: str | None = None, latest: dict | None = None):
        self.status = status
        self.message = message
        self.field = field
        self.latest = latest


def not_found(kind: str) -> ApiError:
    return ApiError(404, f"This {kind} doesn't exist. It may have been deleted.")


def now_naive() -> datetime:
    return timezones.utc_now().replace(tzinfo=None)


# Changes


def change_marks(table: Table, person: str) -> dict:
    """The values that go with every change to a record."""
    return {"changed_by": person, "version": table.c.version + 1}


def check_version(conn: Connection, row, version: int | None, load: LoadRecord) -> None:
    """Refuse an edit made on an old version. Done before any other rule, so the person sees the real reason."""
    if version is not None and version != row["version"]:
        raise _has_changed(conn, row["id"], load)


def save_change(
    conn: Connection,
    table: Table,
    record_id: int,
    person: str,
    values: dict,
    load: LoadRecord,
    version: int | None = None,
) -> None:
    """Save a change to a record. With a version, the same UPDATE checks it, so a last-moment change is caught too."""
    query = update(table).where(table.c.id == record_id)
    if version is not None:
        query = query.where(table.c.version == version)
    if conn.execute(query.values(**values, **change_marks(table, person))).rowcount == 0:
        raise _has_changed(conn, record_id, load)


def _has_changed(conn: Connection, record_id: int, load: LoadRecord) -> ApiError:
    message = "This record has changed since you opened it."
    return ApiError(409, message, latest=load(conn, record_id))
