from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, select, update

from .. import rules
from ..db import DbConn, activities, contacts, deals, organizations
from ..records import ApiError, add_entry, deal_list, deal_timeline, get_deal, not_found, now_naive
from ..schemas import DealIn, MoveIn, ReopenIn

router = APIRouter(prefix="/deals", tags=["deals"])


# Places in a column


def _column(conn: Connection, stage: str, leave_out: int) -> list[int]:
    return list(
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage, deals.c.id != leave_out)
            .order_by(deals.c.position, deals.c.id)
        ).scalars()
    )


def place(conn: Connection, deal_id: int, stage: str, index: int = 0) -> None:
    """Put a deal at an index in its stage's column and number the column again."""
    ids = _column(conn, stage, deal_id)
    ids.insert(max(0, min(index, len(ids))), deal_id)
    for position, other in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == other).values(position=position))


# Checks


def _org_zone(conn: Connection, org_id: int) -> str:
    zone = conn.execute(select(organizations.c.time_zone).where(organizations.c.id == org_id)).scalar()
    if zone is None:
        raise ApiError(422, "Pick an organization from the list.", "organization_id")
    return zone


def _check(conn: Connection, body: DealIn) -> str:
    zone = _org_zone(conn, body.organization_id)
    if body.main_contact_id is not None:
        exists = conn.execute(select(contacts.c.id).where(contacts.c.id == body.main_contact_id)).scalar()
        if not exists:
            raise ApiError(422, "Pick a main contact from the list.", "main_contact_id")
    return zone


def _row(conn: Connection, deal_id: int):
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise not_found("deal")
    return row


# The one function that changes a deal's stage


def change_stage(
    conn: Connection,
    deal_id: int,
    new_stage: str,
    index: int | None = None,
    values: DealIn | None = None,
    confirmed_reopen: bool = False,
) -> int:
    """Change a deal's stage by the rules. Returns the id of the deal now at that stage,
    which is a new deal when a closed one is reopened."""
    deal = _row(conn, deal_id)
    old_stage = deal["stage"]
    kind = rules.move_kind(old_stage, new_stage)

    if kind == "same":
        if index is not None:
            place(conn, deal_id, new_stage, index)
        return deal_id

    if kind == "refused":
        raise ApiError(409, rules.refused_message(old_stage, new_stage), "stage")

    if kind == "reopen":
        if not confirmed_reopen:
            raise ApiError(409, f"{deal['name']} is {rules.STAGE_LABELS[old_stage]}. Confirm to reopen it.", "stage")
        source = values.model_dump() if values else dict(deal)
        if values:
            _check(conn, values)
        now = now_naive()
        new_id = conn.execute(
            insert(deals)
            .values(
                name=source["name"],
                organization_id=source["organization_id"],
                main_contact_id=source["main_contact_id"],
                value=source["value"],
                stage=new_stage,
                probability=rules.USUAL_PROBABILITY[new_stage],
                planned_close_date=None,
                actual_close_date=None,
                reopened_from_id=deal_id,
                position=0,
                stage_changed_at=None,
                furthest_stage=new_stage,
                created_at=now,
            )
            .returning(deals.c.id)
        ).scalar_one()
        place(conn, new_id, new_stage, 0)
        add_entry(conn, f"Reopened from {deal['name']}", deal_id=new_id)
        return new_id

    # An open deal moves to any other stage.
    today = rules.today_in(_org_zone(conn, deal["organization_id"]))
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            stage=new_stage,
            probability=rules.USUAL_PROBABILITY[new_stage],
            stage_changed_at=now_naive(),
            furthest_stage=rules.furthest(deal["furthest_stage"], new_stage),
            actual_close_date=today if not rules.is_open(new_stage) else None,
        )
    )
    place(conn, deal_id, new_stage, index if index is not None else 0)
    add_entry(conn, f"Moved from {rules.STAGE_LABELS[old_stage]} to {rules.STAGE_LABELS[new_stage]}", deal_id=deal_id)
    if new_stage == "won":
        _make_customer(conn, deal["main_contact_id"], deal["name"])
    return deal_id


def _make_customer(conn: Connection, contact_id: int | None, deal_name: str) -> None:
    """A won deal makes its main contact a customer, with an entry on their timeline."""
    if contact_id is None:
        return
    status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar()
    if status != "customer":
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer"))
        add_entry(conn, f"Became a customer when {deal_name} was won", contact_id=contact_id)


def unlink_reopened(conn: Connection, deal_id: int, skip: list[int] | None = None) -> None:
    """Before a deal is deleted: deals reopened from it lose the link and get an entry."""
    name = conn.execute(select(deals.c.name).where(deals.c.id == deal_id)).scalar()
    query = select(deals.c.id).where(deals.c.reopened_from_id == deal_id)
    for other in conn.execute(query).scalars().all():
        if skip and other in skip:
            continue
        conn.execute(update(deals).where(deals.c.id == other).values(reopened_from_id=None))
        add_entry(conn, f"Original deal {name} was deleted", deal_id=other)


# Routes


@router.get("")
def list_deals(conn: DbConn):
    return deal_list(conn)


@router.get("/{deal_id}")
def read_deal(deal_id: int, conn: DbConn):
    return {**get_deal(conn, deal_id), "timeline": deal_timeline(conn, deal_id)}


@router.post("", status_code=201)
def create_deal(body: DealIn, conn: DbConn):
    zone = _check(conn, body)
    closed = not rules.is_open(body.stage)
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=body.name,
            organization_id=body.organization_id,
            stage=body.stage,
            value=body.value,
            probability=body.probability if body.probability is not None else rules.USUAL_PROBABILITY[body.stage],
            planned_close_date=body.planned_close_date,
            actual_close_date=(body.actual_close_date or rules.today_in(zone)) if closed else None,
            main_contact_id=body.main_contact_id,
            position=0,
            stage_changed_at=None,
            furthest_stage=rules.furthest("new", body.stage),
            created_at=now_naive(),
        )
        .returning(deals.c.id)
    ).scalar_one()
    place(conn, deal_id, body.stage, 0)
    if body.stage == "won":
        _make_customer(conn, body.main_contact_id, body.name)
    return get_deal(conn, deal_id)


@router.put("/{deal_id}")
def update_deal(deal_id: int, body: DealIn, conn: DbConn):
    deal = _row(conn, deal_id)
    _check(conn, body)
    kind = rules.move_kind(deal["stage"], body.stage)
    if kind == "reopen":
        raise ApiError(409, f"{deal['name']} is {rules.STAGE_LABELS[deal['stage']]}. Confirm to reopen it.", "stage")
    if kind == "refused":
        raise ApiError(409, rules.refused_message(deal["stage"], body.stage), "stage")

    fields = body.model_dump(exclude={"stage", "probability", "actual_close_date"})
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**fields))
    change_stage(conn, deal_id, body.stage)

    # A probability given in the form is kept; none means the stage's usual one
    # when the stage changed, or no change otherwise.
    if body.probability is not None:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(probability=body.probability))
    if kind == "same" and not rules.is_open(body.stage) and body.actual_close_date is not None:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(actual_close_date=body.actual_close_date))
    return get_deal(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: MoveIn, conn: DbConn):
    """Move from the pipeline or the card menu. Reopening needs /reopen."""
    return get_deal(conn, change_stage(conn, deal_id, body.stage, body.index))


@router.post("/{deal_id}/reopen", status_code=201)
def reopen_deal(deal_id: int, body: ReopenIn, conn: DbConn):
    deal = _row(conn, deal_id)
    if rules.move_kind(deal["stage"], body.stage) != "reopen":
        raise ApiError(409, "Only a Won or Lost deal can be reopened, at an open stage.", "stage")
    return get_deal(conn, change_stage(conn, deal_id, body.stage, values=body.values, confirmed_reopen=True))


def _preview(conn: Connection, deal_id: int) -> dict:
    return {
        "activities": conn.execute(
            select(func.count()).where(activities.c.deal_id == deal_id, activities.c.kind != rules.SYSTEM_KIND)
        ).scalar(),
        "reopened": conn.execute(select(func.count()).where(deals.c.reopened_from_id == deal_id)).scalar(),
    }


@router.get("/{deal_id}/delete-preview")
def delete_preview(deal_id: int, conn: DbConn):
    _row(conn, deal_id)
    return _preview(conn, deal_id)


@router.delete("/{deal_id}")
def delete_deal(deal_id: int, conn: DbConn):
    _row(conn, deal_id)
    unlink_reopened(conn, deal_id)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    return {"ok": True}
