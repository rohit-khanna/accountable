from fastapi import APIRouter
from sqlalchemy import Connection, delete, insert, select

from ... import timezones
from ...auth import CurrentUser
from ...db import DbConn
from ...records import ApiError, check_version, not_found, now_naive, save_change
from .. import rules
from ..records import get_entry
from ..schemas import ActivityEdit, ActivityIn, DoneIn
from ..tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/activities", tags=["activities"])


def _zone(conn: Connection, contact_id: int | None, deal_id: int | None) -> str:
    """The time zone of the contact or deal an activity relates to."""
    if (contact_id is None) == (deal_id is None):
        raise ApiError(422, "An activity relates to one contact or one deal.", "contact_id")
    if contact_id is not None:
        row = conn.execute(
            select(contacts.c.id, organizations.c.time_zone)
            .select_from(contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id))
            .where(contacts.c.id == contact_id)
        ).first()
        if row is None:
            raise not_found("contact")
    else:
        row = conn.execute(
            select(deals.c.id, organizations.c.time_zone)
            .select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
            .where(deals.c.id == deal_id)
        ).first()
        if row is None:
            raise not_found("deal")
    return timezones.zone_or_default(row.time_zone)


def _logged(conn: Connection, activity_id: int):
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise not_found("activity")
    if row["kind"] == rules.SYSTEM_KIND:
        raise ApiError(403, "Entries the app adds can't be changed or deleted.")
    return row


@router.post("", status_code=201)
def create_activity(body: ActivityIn, conn: DbConn, person: CurrentUser):
    zone = _zone(conn, body.contact_id, body.deal_id)
    activity_id = conn.execute(
        insert(activities)
        .values(
            kind=body.kind,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            happened_at=timezones.to_utc_naive(body.happened_at, zone),
            follow_up_date=body.follow_up_date,
            done=body.done and body.follow_up_date is not None,
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return get_entry(conn, activity_id)


@router.put("/{activity_id}")
def update_activity(activity_id: int, body: ActivityEdit, conn: DbConn, person: CurrentUser):
    row = _logged(conn, activity_id)
    check_version(conn, row, body.version, get_entry)
    if (body.contact_id, body.deal_id) != (row["contact_id"], row["deal_id"]):
        raise ApiError(422, "The contact or deal an activity relates to can't be changed.", "contact_id")
    zone = _zone(conn, row["contact_id"], row["deal_id"])
    values = {
        "kind": body.kind,
        "description": body.description,
        "happened_at": timezones.to_utc_naive(body.happened_at, zone),
        "follow_up_date": body.follow_up_date,
        "done": body.done and body.follow_up_date is not None,
    }
    save_change(conn, activities, activity_id, person, values, get_entry, body.version)
    return get_entry(conn, activity_id)


@router.post("/{activity_id}/done")
def mark_done(activity_id: int, body: DoneIn, conn: DbConn, person: CurrentUser):
    row = _logged(conn, activity_id)
    if row["follow_up_date"] is None:
        raise ApiError(422, "Only a follow-up can be marked done.")
    save_change(conn, activities, activity_id, person, {"done": body.done}, get_entry)
    return get_entry(conn, activity_id)


@router.delete("/{activity_id}")
def delete_activity(activity_id: int, conn: DbConn):
    _logged(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    return {"ok": True}
