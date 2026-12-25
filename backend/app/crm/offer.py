"""What the CRM offers other areas through the shared hooks. See backend/app/hooks.py."""

from sqlalchemy import Connection, select

from ..hooks import Hooks
from . import rules
from .records import add_entry, get_contact, get_deal, get_organization, organization_list
from .routes.deals import lock_deal, move_open_deal
from .tables import deals, organizations

# Keep these in step with the comments on Lookups in backend/app/hooks.py.
DEAL_FIELDS = ("id", "name", "stage", "value", "organization_id", "main_contact_id", "time_zone", "version")
ORGANIZATION_FIELDS = ("id", "name", "time_zone", "type")
CONTACT_FIELDS = ("id", "name", "email")


def deal(conn: Connection, deal_id: int) -> dict:
    found = get_deal(conn, deal_id)
    return {name: found[name] for name in DEAL_FIELDS}


def organization(conn: Connection, org_id: int) -> dict:
    found = get_organization(conn, org_id)
    return {name: found[name] for name in ORGANIZATION_FIELDS}


def all_organizations(conn: Connection) -> list[dict]:
    return [{name: found[name] for name in ORGANIZATION_FIELDS} for found in organization_list(conn)]


def contact(conn: Connection, contact_id: int) -> dict:
    found = get_contact(conn, contact_id)
    return {name: found[name] for name in CONTACT_FIELDS}


def deal_summaries(conn: Connection, deal_ids: list[int]) -> dict[int, dict]:
    query = select(
        deals.c.id,
        deals.c.name,
        deals.c.stage,
        deals.c.organization_id,
        organizations.c.name.label("organization_name"),
        organizations.c.time_zone,
    ).select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
    rows = conn.execute(query.where(deals.c.id.in_(deal_ids))).mappings()
    return {row["id"]: dict(row) for row in rows}


def open_deals(conn: Connection, org_id: int) -> list[dict]:
    query = (
        select(deals.c.id, deals.c.name, deals.c.stage)
        .where(deals.c.organization_id == org_id, deals.c.stage.in_(rules.OPEN_STAGES))
        .order_by(deals.c.name_key, deals.c.id)
    )
    return [dict(row) for row in conn.execute(query).mappings()]


def add_deal_entry(conn: Connection, deal_id: int, text: str, person: str) -> None:
    add_entry(conn, text, person, deal_id=deal_id)


def offer(hooks: Hooks) -> None:
    hooks.lookups.deal = deal
    hooks.lookups.organization = organization
    hooks.lookups.organizations = all_organizations
    hooks.lookups.contact = contact
    hooks.lookups.deal_summaries = deal_summaries
    hooks.lookups.open_deals = open_deals
    hooks.lookups.lock_deal = lock_deal
    hooks.lookups.move_deal = move_open_deal
    hooks.lookups.add_deal_entry = add_deal_entry
