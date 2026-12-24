"""The search box in the top bar. Each area gives it groups of results, so this file names no area."""

from collections.abc import Callable

from fastapi import APIRouter
from sqlalchemy import Column, Connection, Select, Table, func

from . import checks
from .db import DbConn

RESULTS_PER_GROUP = 5

# Finds one group's results for a search key, which is already in lower case.
Finder = Callable[[Connection, str], dict]


def find_by_name(conn: Connection, table: Table, query: Select, key: str, column: Column | None = None) -> dict:
    """The first few records of a query with the text in their name, in name order, and how many there are in all.
    A column such as a quote's number_key can stand in for the name. It must be in lower case, as name_key is."""
    column = table.c.name_key if column is None else column
    total = func.count().over().label("total")
    # The key column is already in lower case, so this ignores case the same way on SQLite and Postgres.
    # autoescape makes % and _ match only themselves.
    query = query.add_columns(total).where(column.contains(key, autoescape=True))
    rows = conn.execute(query.order_by(column, table.c.id).limit(RESULTS_PER_GROUP)).mappings().all()
    return {
        "total": rows[0]["total"] if rows else 0,
        "results": [{name: value for name, value in row.items() if name != "total"} for row in rows],
    }


def search_router(groups: dict[str, Finder]) -> APIRouter:
    """The /search route, with one group of results for each finder, in the order given."""
    router = APIRouter(tags=["search"])

    @router.get("/search")
    def search(conn: DbConn, q: str = ""):
        key = checks.normalize_key(q)
        return {kind: find(conn, key) if key else {"total": 0, "results": []} for kind, find in groups.items()}

    return router
