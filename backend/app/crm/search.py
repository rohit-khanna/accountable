"""The CRM's groups of results for the search box in the top bar."""

from sqlalchemy import Connection, Table, select

from ..search import Finder, find_by_name
from .tables import contacts, deals, organizations


def _find(conn: Connection, table: Table, key: str) -> dict:
    """Records with the text in their name. Contacts and deals show their organization, and deals their stage."""
    if table is organizations:
        query = select(table.c.id, table.c.name)
    else:
        linked = table.outerjoin(organizations, table.c.organization_id == organizations.c.id)
        query = select(table.c.id, table.c.name, organizations.c.name.label("organization_name")).select_from(linked)
    if table is deals:
        query = query.add_columns(deals.c.stage)
    found = find_by_name(conn, table, query, key)
    found["results"] = [
        {"id": r["id"], "name": r["name"], "organization_name": r.get("organization_name"), "stage": r.get("stage")}
        for r in found["results"]
    ]
    return found


def _finder(table: Table) -> Finder:
    return lambda conn, key: _find(conn, table, key)


SEARCH_GROUPS: dict[str, Finder] = {table.name: _finder(table) for table in (organizations, contacts, deals)}
