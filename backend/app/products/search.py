"""The products' group of results for the search box in the top bar."""

from sqlalchemy import Connection, select

from ..search import Finder, find_by_name
from .tables import products


def _find(conn: Connection, key: str) -> dict:
    """Products with the text in their name, archived ones too, with their price and whether they are archived."""
    query = select(products.c.id, products.c.name, products.c.price_cents, products.c.archived)
    return find_by_name(conn, products, query, key)


SEARCH_GROUPS: dict[str, Finder] = {"products": _find}
