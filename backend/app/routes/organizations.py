from fastapi import APIRouter, Depends
from sqlalchemy import Connection, delete, func, insert, select, update

from .. import rules
from ..db import activities, contacts, deals, get_conn, organizations
from ..records import (
    ApiError,
    add_entry,
    contact_list,
    deal_list,
    get_organization,
    now_naive,
    organization_list,
    organization_timeline,
)
from ..schemas import OrganizationIn
from .deals import unlink_reopened

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _check_unique(conn: Connection, name: str, org_id: int | None = None) -> None:
    query = select(organizations.c.name).where(organizations.c.name_key == rules.normalize_key(name))
    if org_id is not None:
        query = query.where(organizations.c.id != org_id)
    existing = conn.execute(query).scalar()
    if existing:
        raise ApiError(409, f"An organization called {existing} already exists.", "name")


@router.get("")
def list_organizations(conn: Connection = Depends(get_conn)):
    return organization_list(conn)


@router.get("/{org_id}")
def read_organization(org_id: int, conn: Connection = Depends(get_conn)):
    org = get_organization(conn, org_id)
    return {
        **org,
        "contacts": contact_list(conn, contacts.c.organization_id == org_id),
        "deals": deal_list(conn, deals.c.organization_id == org_id),
        "timeline": organization_timeline(conn, org_id),
    }


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, conn: Connection = Depends(get_conn)):
    _check_unique(conn, body.name)
    org_id = conn.execute(insert(organizations).values(
        **body.model_dump(), name_key=rules.normalize_key(body.name), created_at=now_naive(),
    )).inserted_primary_key[0]
    return get_organization(conn, org_id)


@router.put("/{org_id}")
def update_organization(org_id: int, body: OrganizationIn, conn: Connection = Depends(get_conn)):
    get_organization(conn, org_id)
    _check_unique(conn, body.name, org_id)
    conn.execute(update(organizations).where(organizations.c.id == org_id).values(
        **body.model_dump(), name_key=rules.normalize_key(body.name),
    ))
    return get_organization(conn, org_id)


def _preview(conn: Connection, org_id: int) -> dict:
    deal_ids = select(deals.c.id).where(deals.c.organization_id == org_id)
    count = lambda query: conn.execute(query).scalar()  # noqa: E731
    return {
        "contacts": count(select(func.count()).where(contacts.c.organization_id == org_id)),
        "deals": count(select(func.count()).where(deals.c.organization_id == org_id)),
        "activities": count(select(func.count()).where(
            activities.c.deal_id.in_(deal_ids), activities.c.kind != rules.SYSTEM_KIND)),
    }


@router.get("/{org_id}/delete-preview")
def delete_preview(org_id: int, conn: Connection = Depends(get_conn)):
    get_organization(conn, org_id)
    return _preview(conn, org_id)


@router.delete("/{org_id}")
def delete_organization(org_id: int, conn: Connection = Depends(get_conn)):
    org = get_organization(conn, org_id)
    for contact_id in conn.execute(select(contacts.c.id).where(contacts.c.organization_id == org_id)).scalars():
        add_entry(conn, f"Organization {org['name']} was deleted", contact_id=contact_id)
    deal_ids = list(conn.execute(select(deals.c.id).where(deals.c.organization_id == org_id)).scalars())
    for deal_id in deal_ids:
        unlink_reopened(conn, deal_id, skip=deal_ids)
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
    return {"ok": True}
