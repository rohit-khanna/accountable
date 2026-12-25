"""The bills API. There is no delete route: a bill is never deleted."""

from fastapi import APIRouter
from sqlalchemy import Connection, insert, select

from ... import checks, timezones
from ...auth import CurrentUser
from ...checks import Edit
from ...db import DbConn
from ...hooks import hooks
from ...records import ApiError, check_version, now_naive, save_change
from . import rules
from .records import bill_list, get_bill, latest_bill, totals
from .schemas import BillEdit, BillIn, PaidIn
from .tables import bills

router = APIRouter(prefix="/bills", tags=["bills"])


def _supplier(conn: Connection, org_id: int) -> dict:
    try:
        org = hooks.lookups.organization(conn, org_id)
    except ApiError:
        org = None
    if org is None or org["type"] not in rules.SUPPLIER_TYPES:
        raise ApiError(422, "Pick a supplier from the list.", "organization_id")
    return org


def _check(conn: Connection, body: BillIn, bill_id: int | None = None) -> None:
    supplier = _supplier(conn, body.organization_id)
    if body.due_date < body.bill_date:
        raise ApiError(422, "The due date can't be before the bill date.", "due_date")
    query = select(bills.c.number).where(
        bills.c.organization_id == body.organization_id, bills.c.number_key == checks.normalize_key(body.number)
    )
    if bill_id is not None:
        query = query.where(bills.c.id != bill_id)
    existing = conn.execute(query).scalar()
    if existing:
        raise ApiError(409, f"{supplier['name']} already has a bill numbered {existing}.", "number")


def _values(body: BillIn) -> dict:
    return {**body.model_dump(exclude={"version"}), "number_key": checks.normalize_key(body.number)}


@router.get("")
def list_bills(conn: DbConn, organization_id: int | None = None):
    rows = bill_list(conn, organization_id)
    return {"bills": rows, "totals": totals(rows)}


@router.get("/suppliers")
def list_suppliers(conn: DbConn):
    """The organizations a bill can be from, for the form."""
    return [o for o in hooks.lookups.organizations(conn) if o["type"] in rules.SUPPLIER_TYPES]


@router.get("/dashboard")
def dashboard(conn: DbConn):
    rows = bill_list(conn)
    unpaid = [b for b in rows if b["status"] != "paid"]
    overdue = [b for b in rows if b["status"] == "overdue"]
    due_soon = sorted((b for b in rows if rules.is_due_soon(b)), key=lambda b: b["due_date"])
    months = timezones.last_months(timezones.today_in(timezones.DEFAULT_ZONE))

    def brief(bill: dict) -> dict:
        return {
            "id": bill["id"],
            "supplier_name": bill["supplier_name"],
            "total_cents": bill["total_cents"],
            "due_date": bill["due_date"],
            "time_zone": bill["time_zone"],
            "days": rules.days_until(bill["due_date"], bill["time_zone"]),
        }

    return {
        "unpaid": {"total_cents": sum(b["total_cents"] for b in unpaid), "count": len(unpaid)},
        "overdue": {"total_cents": sum(b["total_cents"] for b in overdue), "count": len(overdue)},
        "due_soon": [brief(b) for b in due_soon],
        # Most recently due first, as the dashboard lists them.
        "overdue_bills": [brief(b) for b in sorted(overdue, key=lambda b: b["due_date"], reverse=True)],
        "spending": rules.spending(rows, months),
    }


@router.get("/{bill_id}")
def read_bill(bill_id: int, conn: DbConn):
    return get_bill(conn, bill_id)


@router.post("", status_code=201)
def create_bill(body: BillIn, conn: DbConn, person: CurrentUser):
    _check(conn, body)
    bill_id = conn.execute(
        insert(bills)
        .values(**_values(body), created_at=now_naive(), added_by=person, changed_by=person)
        .returning(bills.c.id)
    ).scalar_one()
    return get_bill(conn, bill_id)


@router.put("/{bill_id}")
def update_bill(bill_id: int, body: BillEdit, conn: DbConn, person: CurrentUser):
    bill = get_bill(conn, bill_id)
    # Before the version check: if someone marked it paid meanwhile, this is the real reason the edit can't go through.
    if bill["paid_date"] is not None:
        raise ApiError(409, "Mark this bill unpaid before you edit it.")
    check_version(conn, bill, body.version, latest_bill)
    _check(conn, body, bill_id)
    save_change(conn, bills, bill_id, person, _values(body), latest_bill, body.version)
    return get_bill(conn, bill_id)


@router.post("/{bill_id}/paid")
def mark_paid(bill_id: int, body: PaidIn, conn: DbConn, person: CurrentUser):
    bill = get_bill(conn, bill_id)
    check_version(conn, bill, body.version, latest_bill)
    if bill["paid_date"] is not None:
        raise ApiError(409, "This bill is already paid.")
    if body.paid_date > timezones.today_in(bill["time_zone"]):
        raise ApiError(422, "The paid date can't be in the future.", "paid_date")
    if body.paid_date < bill["bill_date"]:
        raise ApiError(422, "The paid date can't be before the bill date.", "paid_date")
    save_change(conn, bills, bill_id, person, {"paid_date": body.paid_date}, latest_bill, body.version)
    return get_bill(conn, bill_id)


@router.post("/{bill_id}/unpaid")
def mark_unpaid(bill_id: int, body: Edit, conn: DbConn, person: CurrentUser):
    bill = get_bill(conn, bill_id)
    check_version(conn, bill, body.version, latest_bill)
    if bill["paid_date"] is None:
        return bill
    save_change(conn, bills, bill_id, person, {"paid_date": None}, latest_bill, body.version)
    return get_bill(conn, bill_id)
