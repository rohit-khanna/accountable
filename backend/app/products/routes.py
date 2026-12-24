from fastapi import APIRouter
from sqlalchemy import Connection, insert, select, update

from .. import checks
from ..auth import CurrentUser
from ..db import DbConn
from ..records import ApiError, change_marks, check_version, now_naive, save_change
from .records import get_product, product_list
from .schemas import ProductEdit, ProductIn
from .tables import products

router = APIRouter(prefix="/products", tags=["products"])


def _check_unique(conn: Connection, name: str, product_id: int | None = None) -> None:
    """Archived products count too, so restoring one never makes two with the same name."""
    query = select(products.c.name).where(products.c.name_key == checks.normalize_key(name))
    if product_id is not None:
        query = query.where(products.c.id != product_id)
    existing = conn.execute(query).scalar()
    if existing:
        raise ApiError(409, f"A product called {existing} already exists.", "name")


@router.get("")
def list_products(conn: DbConn):
    return product_list(conn)


@router.get("/{product_id}")
def read_product(product_id: int, conn: DbConn):
    return get_product(conn, product_id)


@router.post("", status_code=201)
def create_product(body: ProductIn, conn: DbConn, person: CurrentUser):
    _check_unique(conn, body.name)
    product_id = conn.execute(
        insert(products)
        .values(
            **body.model_dump(),
            name_key=checks.normalize_key(body.name),
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(products.c.id)
    ).scalar_one()
    return get_product(conn, product_id)


@router.put("/{product_id}")
def update_product(product_id: int, body: ProductEdit, conn: DbConn, person: CurrentUser):
    product = get_product(conn, product_id)
    # Before the version check: if someone archived it meanwhile, this is the real reason the edit can't go through.
    if product["archived"]:
        raise ApiError(409, "Restore this product before you edit it.")
    check_version(conn, product, body.version, get_product)
    _check_unique(conn, body.name, product_id)
    values = {**body.model_dump(exclude={"version"}), "name_key": checks.normalize_key(body.name)}
    save_change(conn, products, product_id, person, values, get_product, body.version)
    return get_product(conn, product_id)


def _set_archived(conn: Connection, product_id: int, person: str, archived: bool) -> dict:
    """Archiving and restoring apply to the product as it is now, so they don't check its version."""
    get_product(conn, product_id)
    conn.execute(
        update(products).where(products.c.id == product_id).values(archived=archived, **change_marks(products, person))
    )
    return get_product(conn, product_id)


@router.post("/{product_id}/archive")
def archive_product(product_id: int, conn: DbConn, person: CurrentUser):
    return _set_archived(conn, product_id, person, True)


@router.post("/{product_id}/restore")
def restore_product(product_id: int, conn: DbConn, person: CurrentUser):
    return _set_archived(conn, product_id, person, False)
