"""What products offer other areas through the shared hooks. See backend/app/hooks.py."""

from sqlalchemy import Connection, select

from ..hooks import Hooks
from ..records import ApiError
from .tables import products

PICK_MESSAGE = "Pick a product from the list."


def active_product(conn: Connection, product_id: int, field: str = "product_id") -> dict:
    """A product that can be added to a document. An archived or missing one is refused, beside the given field."""
    query = select(products.c.id, products.c.name, products.c.description, products.c.price_cents, products.c.archived)
    row = conn.execute(query.where(products.c.id == product_id)).mappings().first()
    if row is None or row["archived"]:
        raise ApiError(422, PICK_MESSAGE, field)
    return {name: row[name] for name in ("id", "name", "description", "price_cents")}


def active_products(conn: Connection) -> list[dict]:
    query = select(products.c.id, products.c.name, products.c.description, products.c.price_cents)
    rows = conn.execute(query.where(products.c.archived.is_(False)).order_by(products.c.name_key)).mappings()
    return [dict(row) for row in rows]


def offer(hooks: Hooks) -> None:
    hooks.lookups.active_product = active_product
    hooks.lookups.active_products = active_products
