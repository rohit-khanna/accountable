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
SUMMARY_FIELDS = ("id", "name", "stage", "organization_id", "organization_name", "time_zone")


def deal(conn: Connection, deal_id: int) -> dict:
    found = get_deal(conn, deal_id)
    return {name: found[name] for name in DEAL_FIELDS}


def deal_summaries(conn: Connection, deal_ids: list[int]) -> dict[int, dict]:
    """The names, stage and time zone of many deals at once, for a list of records that point at them."""
    if not deal_ids:
        return {}
    query = (
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.organization_id,
            organizations.c.name.label("organization_name"),
            organizations.c.time_zone,
        )
        .select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
        .where(deals.c.id.in_(set(deal_ids)))
    )
    return {row["id"]: {name: row[name] for name in SUMMARY_FIELDS} for row in conn.execute(query).mappings()}


def won_deals(conn: Connection) -> list[dict]:
    query = (
        select(
            deals.c.id,
            deals.c.name,
            deals.c.value,
            deals.c.organization_id,
            organizations.c.name.label("organization_name"),
            organizations.c.time_zone,
            deals.c.actual_close_date,
        )
        .select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
        .where(deals.c.stage == "won")
        .order_by(deals.c.actual_close_date, deals.c.id)
    )
    return [dict(row) for row in conn.execute(query).mappings()]


def organization(conn: Connection, org_id: int) -> dict:
    found = get_organization(conn, org_id)
    return {name: found[name] for name in ORGANIZATION_FIELDS}


def all_organizations(conn: Connection) -> list[dict]:
    return [{name: found[name] for name in ORGANIZATION_FIELDS} for found in organization_list(conn)]


def contact(conn: Connection, contact_id: int) -> dict:
    found = get_contact(conn, contact_id)
    return {name: found[name] for name in CONTACT_FIELDS}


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
    hooks.lookups.deal_summaries = deal_summaries
    hooks.lookups.won_deals = won_deals
    hooks.lookups.organization = organization
    hooks.lookups.organizations = all_organizations
    hooks.lookups.contact = contact
    hooks.lookups.open_deals = open_deals
    hooks.lookups.lock_deal = lock_deal
    hooks.lookups.move_deal = move_open_deal
    hooks.lookups.add_deal_entry = add_deal_entry
