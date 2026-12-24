"""Document lines, which keep a product's name, description and price as they were when the line was added."""

from sqlalchemy import BigInteger, Column, Connection, ForeignKey, Integer, String, Text

from ..hooks import hooks


def line_columns() -> tuple[Column, ...]:
    """The columns every table of document lines has, beside the id and the link to its document."""
    return (
        Column("position", Integer, nullable=False),
        # RESTRICT: a product is archived, never deleted, so a line never loses it.
        Column("product_id", ForeignKey("products.id", ondelete="RESTRICT"), nullable=False),
        Column("name", String, nullable=False),
        Column("description", Text),
        Column("unit_price_cents", BigInteger, nullable=False),
        Column("quantity", Integer, nullable=False),
    )


def line_from_product(
    conn: Connection,
    product_id: int,
    quantity: int,
    name: str | None = None,
    description: str | None = None,
    unit_price_cents: int | None = None,
) -> dict:
    """A line's values. What isn't given comes from the product, which must be active."""
    product = hooks.lookups.active_product(conn, product_id)
    return {
        "product_id": product["id"],
        "name": name if name is not None else product["name"],
        "description": description if description is not None else product["description"],
        "unit_price_cents": unit_price_cents if unit_price_cents is not None else product["price_cents"],
        "quantity": quantity,
    }
