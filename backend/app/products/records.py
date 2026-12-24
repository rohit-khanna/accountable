"""Loading products as the API sends them."""

from sqlalchemy import Connection, select

from .. import timezones
from ..records import not_found
from .tables import products


def product_list(conn: Connection, where=None) -> list[dict]:
    """Every product, archived ones too, in name order."""
    query = select(products)
    if where is not None:
        query = query.where(where)
    rows = conn.execute(query.order_by(products.c.name_key)).mappings().all()
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "description": r["description"],
            "price_cents": r["price_cents"],
            "archived": r["archived"],
            "created_at": timezones.utc_iso(r["created_at"]),
            "added_by": r["added_by"],
            "changed_by": r["changed_by"],
            "version": r["version"],
        }
        for r in rows
    ]


def get_product(conn: Connection, product_id: int) -> dict:
    rows = product_list(conn, products.c.id == product_id)
    if not rows:
        raise not_found("product")
    return rows[0]
