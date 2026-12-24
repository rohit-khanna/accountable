from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, select, update

from ... import checks
from ...auth import CurrentUser
from ...db import DbConn
from ...records import ApiError, change_marks, check_version, now_naive, save_change
from .. import rules
from ..records import add_entry, contact_list, contact_timeline, deal_list, get_contact
from ..schemas import ContactEdit, ContactIn
from ..tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _check(conn: Connection, body: ContactIn, contact_id: int | None = None) -> None:
    if body.organization_id is not None:
        exists = conn.execute(select(organizations.c.id).where(organizations.c.id == body.organization_id)).scalar()
        if not exists:
            raise ApiError(422, "Pick an organization from the list.", "organization_id")
    if body.email:
        query = select(contacts.c.email).where(contacts.c.email_key == checks.normalize_key(body.email))
        if contact_id is not None:
            query = query.where(contacts.c.id != contact_id)
        existing = conn.execute(query).scalar()
        if existing:
            raise ApiError(409, f"A contact with the email {existing} already exists.", "email")


@router.get("")
def list_contacts(conn: DbConn):
    return contact_list(conn)


@router.get("/{contact_id}")
def read_contact(contact_id: int, conn: DbConn):
    contact = get_contact(conn, contact_id)
    return {
        **contact,
        "deals": deal_list(conn, deals.c.main_contact_id == contact_id),
        "timeline": contact_timeline(conn, contact_id),
    }


@router.post("", status_code=201)
def create_contact(body: ContactIn, conn: DbConn, person: CurrentUser):
    _check(conn, body)
    contact_id = conn.execute(
        insert(contacts)
        .values(
            **body.model_dump(),
            name_key=checks.normalize_key(body.name),
            email_key=checks.normalize_key(body.email),
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(contacts.c.id)
    ).scalar_one()
    return get_contact(conn, contact_id)


@router.put("/{contact_id}")
def update_contact(contact_id: int, body: ContactEdit, conn: DbConn, person: CurrentUser):
    current = get_contact(conn, contact_id)
    check_version(conn, current, body.version, get_contact)
    if not rules.status_can_change(current["status"], body.status):
        raise ApiError(
            422,
            f"A contact's status can't move back from {current['status'].title()} to {body.status.title()}.",
            "status",
        )
    _check(conn, body, contact_id)
    values = {
        **body.model_dump(exclude={"version"}),
        "name_key": checks.normalize_key(body.name),
        "email_key": checks.normalize_key(body.email),
    }
    save_change(conn, contacts, contact_id, person, values, get_contact, body.version)
    return get_contact(conn, contact_id)


def _preview(conn: Connection, contact_id: int) -> dict:
    return {
        "deals": conn.execute(select(func.count()).where(deals.c.main_contact_id == contact_id)).scalar(),
        "activities": conn.execute(
            select(func.count()).where(activities.c.contact_id == contact_id, activities.c.kind != rules.SYSTEM_KIND)
        ).scalar(),
    }


@router.get("/{contact_id}/delete-preview")
def delete_preview(contact_id: int, conn: DbConn):
    get_contact(conn, contact_id)
    return _preview(conn, contact_id)


@router.delete("/{contact_id}")
def delete_contact(contact_id: int, conn: DbConn, person: CurrentUser):
    contact = get_contact(conn, contact_id)
    for deal_id in conn.execute(select(deals.c.id).where(deals.c.main_contact_id == contact_id)).scalars():
        add_entry(conn, f"Main contact {contact['name']} was deleted", person, deal_id=deal_id)
    conn.execute(
        update(deals)
        .where(deals.c.main_contact_id == contact_id)
        .values(main_contact_id=None, **change_marks(deals, person))
    )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return {"ok": True}
