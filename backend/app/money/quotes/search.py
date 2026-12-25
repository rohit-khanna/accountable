"""The quotes' group of results for the search box in the top bar."""

from sqlalchemy import Connection, select

from ...hooks import hooks
from ...search import Finder, find_by_name
from . import rules
from .tables import quotes


def _find(conn: Connection, key: str) -> dict:
    """Quotes with the text in their number, with their shown status, deal and organization. The number is sent as
    the name, which the search box shows for every kind of record."""
    query = select(quotes.c.id, quotes.c.number, quotes.c.status, quotes.c.valid_until, quotes.c.deal_id)
    found = find_by_name(conn, quotes, query, key, column=quotes.c.number_key)
    deals = hooks.lookups.deal_summaries(conn, list({row["deal_id"] for row in found["results"]}))
    results = []
    for row in found["results"]:
        deal = deals[row["deal_id"]]
        results.append(
            {
                "id": row["id"],
                "name": row["number"],
                "shown_status": rules.shown_status(row["status"], row["valid_until"], deal["time_zone"]),
                "deal_name": deal["name"],
                "organization_name": deal["organization_name"],
            }
        )
    return {"total": found["total"], "results": results}


SEARCH_GROUPS: dict[str, Finder] = {"quotes": _find}
