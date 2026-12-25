"""What the CRM offers other areas through the shared hooks. See backend/app/hooks.py."""

from sqlalchemy import Connection

from ..hooks import Hooks
from .records import add_entry, get_deal, get_organization, organization_list
from .routes.deals import lock_deal, move_open_deal

# Keep these in step with the comments on Lookups in backend/app/hooks.py.
DEAL_FIELDS = ("id", "name", "stage", "value", "organization_id", "time_zone", "version")
ORGANIZATION_FIELDS = ("id", "name", "time_zone", "type")


def deal(conn: Connection, deal_id: int) -> dict:
    found = get_deal(conn, deal_id)
    return {name: found[name] for name in DEAL_FIELDS}


def organization(conn: Connection, org_id: int) -> dict:
    found = get_organization(conn, org_id)
    return {name: found[name] for name in ORGANIZATION_FIELDS}


def all_organizations(conn: Connection) -> list[dict]:
    return [{name: found[name] for name in ORGANIZATION_FIELDS} for found in organization_list(conn)]


def add_deal_entry(conn: Connection, deal_id: int, text: str, person: str) -> None:
    add_entry(conn, text, person, deal_id=deal_id)


def offer(hooks: Hooks) -> None:
    hooks.lookups.deal = deal
    hooks.lookups.organization = organization
    hooks.lookups.organizations = all_organizations
    hooks.lookups.lock_deal = lock_deal
    hooks.lookups.move_deal = move_open_deal
    hooks.lookups.add_deal_entry = add_deal_entry
