from fastapi import APIRouter
from sqlalchemy import Connection, Table, func, select

from ... import checks
from ...db import DbConn
from ..tables import contacts, deals, organizations

router = APIRouter(tags=["search"])

RESULTS_PER_GROUP = 5


def _find(conn: Connection, table: Table, key: str | None) -> dict:
    """The first few records with the text in their name, in name order, and how many there are in all."""
    if key is None:
        return {"total": 0, "results": []}
    total = func.count().over().label("total")
    if table is organizations:
        query = select(table.c.id, table.c.name, total)
    else:
        linked = table.outerjoin(organizations, table.c.organization_id == organizations.c.id)
        organization_name = organizations.c.name.label("organization_name")
        query = select(table.c.id, table.c.name, organization_name, total).select_from(linked)
    if table is deals:
        query = query.add_columns(deals.c.stage)
    # name_key is already in lower case, so this ignores case the same way on SQLite and Postgres.
    # autoescape makes % and _ match only themselves.
    query = query.where(table.c.name_key.contains(key, autoescape=True))
    rows = conn.execute(query.order_by(table.c.name_key, table.c.id).limit(RESULTS_PER_GROUP)).mappings().all()
    return {
        "total": rows[0]["total"] if rows else 0,
        "results": [
            {
                "id": r["id"],
                "name": r["name"],
                "organization_name": r.get("organization_name"),
                "stage": r.get("stage"),
            }
            for r in rows
        ],
    }


@router.get("/search")
def search(conn: DbConn, q: str = ""):
    key = checks.normalize_key(q)
    return {table.name: _find(conn, table, key) for table in (organizations, contacts, deals)}
