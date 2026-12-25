from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, select, update

from ... import checks
from ...auth import CurrentUser
from ...db import DbConn
from ...hooks import hooks
from ...records import ApiError, change_marks, check_version, now_naive, save_change
from .. import rules
from ..records import add_entry, contact_list, deal_list, get_organization, organization_list, organization_timeline
from ..schemas import OrganizationEdit, OrganizationIn
from ..tables import activities, contacts, deals, organizations
from .deals import unlink_reopened

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _check_type_change(conn: Connection, org: dict, new_type: str) -> None:
    """An organization with deals must stay one a deal can belong to."""
    if new_type in rules.DEAL_ORGANIZATION_TYPES:
        return
    has_deals = conn.execute(select(deals.c.id).where(deals.c.organization_id == org["id"]).limit(1)).first()
    if has_deals:
        raise ApiError(409, f"{org['name']} has deals, so it must stay a customer.", "type")


def _check_unique(conn: Connection, name: str, org_id: int | None = None) -> None:
    query = select(organizations.c.name).where(organizations.c.name_key == checks.normalize_key(name))
    if org_id is not None:
        query = query.where(organizations.c.id != org_id)
    existing = conn.execute(query).scalar()
    if existing:
        raise ApiError(409, f"An organization called {existing} already exists.", "name")


@router.get("")
def list_organizations(conn: DbConn):
    return organization_list(conn)


@router.get("/{org_id}")
def read_organization(org_id: int, conn: DbConn):
    org = get_organization(conn, org_id)
    return {
        **org,
        "contacts": contact_list(conn, contacts.c.organization_id == org_id),
        "deals": deal_list(conn, deals.c.organization_id == org_id),
        "timeline": organization_timeline(conn, org_id),
    }


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, conn: DbConn, person: CurrentUser):
    _check_unique(conn, body.name)
    org_id = conn.execute(
        insert(organizations)
        .values(
            **body.model_dump(),
            name_key=checks.normalize_key(body.name),
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(organizations.c.id)
    ).scalar_one()
    return get_organization(conn, org_id)


@router.put("/{org_id}")
def update_organization(org_id: int, body: OrganizationEdit, conn: DbConn, person: CurrentUser):
    org = get_organization(conn, org_id)
    check_version(conn, org, body.version, get_organization)
    _check_unique(conn, body.name, org_id)
    _check_type_change(conn, org, body.type)
    values = {**body.model_dump(exclude={"version"}), "name_key": checks.normalize_key(body.name)}
    hooks.check(hooks.organization_checks, conn, org, {**org, **values})
    save_change(conn, organizations, org_id, person, values, get_organization, body.version)
    return get_organization(conn, org_id)


def _preview(conn: Connection, org_id: int) -> dict:
    deal_ids = select(deals.c.id).where(deals.c.organization_id == org_id)
    count = lambda query: conn.execute(query).scalar()
    return {
        "contacts": count(select(func.count()).where(contacts.c.organization_id == org_id)),
        "deals": count(select(func.count()).where(deals.c.organization_id == org_id)),
        "activities": count(
            select(func.count()).where(activities.c.deal_id.in_(deal_ids), activities.c.kind != rules.SYSTEM_KIND)
        ),
    }


@router.get("/{org_id}/delete-preview")
def delete_preview(org_id: int, conn: DbConn):
    org = get_organization(conn, org_id)
    blocked = hooks.why_blocked(conn, "organization", org_id, org["name"])
    # Only there when something blocks the delete, so the reply is as it was before other areas could block it.
    return {**_preview(conn, org_id), **({"blocked": blocked} if blocked else {})}


@router.delete("/{org_id}")
def delete_organization(org_id: int, conn: DbConn, person: CurrentUser):
    org = get_organization(conn, org_id)
    hooks.refuse_blocked_delete(conn, "organization", org_id, org["name"])
    for contact_id in conn.execute(select(contacts.c.id).where(contacts.c.organization_id == org_id)).scalars():
        add_entry(conn, f"Organization {org['name']} was deleted", person, contact_id=contact_id)
    conn.execute(
        update(contacts)
        .where(contacts.c.organization_id == org_id)
        .values(organization_id=None, **change_marks(contacts, person))
    )
    deal_ids = list(conn.execute(select(deals.c.id).where(deals.c.organization_id == org_id)).scalars())
    for deal_id in deal_ids:
        unlink_reopened(conn, deal_id, person, skip=deal_ids)
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
    return {"ok": True}
