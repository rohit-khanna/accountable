from fastapi import APIRouter
from sqlalchemy import Connection, bindparam, delete, func, insert, or_, select, update

from ... import checks, timezones
from ...auth import CurrentUser
from ...db import DbConn
from ...hooks import hooks
from ...records import ApiError, check_version, not_found, now_naive, save_change
from .. import rules
from ..records import add_entry, deal_list, deal_timeline, get_contact, get_deal
from ..schemas import DealEdit, DealIn, MoveIn, ReopenIn
from ..tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/deals", tags=["deals"])


# Places in a column


def _lock(conn: Connection, stage: str, deal_id: int | None = None) -> None:
    """Hold a deal and the column it is going to until the request is saved, so two moves can't mix.
    Always locked in id order: two requests that lock the same rows in different orders would block each other."""
    rows = or_(deals.c.stage == stage, deals.c.id == deal_id)
    conn.execute(select(deals.c.id).where(rows).order_by(deals.c.id).with_for_update())


def place(conn: Connection, deal_id: int, stage: str, index: int = 0) -> None:
    """Put a deal at an index in its stage's column and number the column again."""
    query = select(deals.c.id, deals.c.position).where(deals.c.stage == stage)
    old_positions = {row.id: row.position for row in conn.execute(query.order_by(deals.c.position, deals.c.id))}
    ids = [other for other in old_positions if other != deal_id]
    ids.insert(max(0, min(index, len(ids))), deal_id)
    moved = [
        {"moved_id": other, "new_position": position}
        for position, other in enumerate(ids)
        if old_positions.get(other) != position
    ]
    if moved:
        # One batch, so a long column doesn't take one trip to the database for each card.
        conn.execute(
            update(deals).where(deals.c.id == bindparam("moved_id")).values(position=bindparam("new_position")), moved
        )


# Checks


def _org_zone(conn: Connection, org_id: int) -> str:
    org = conn.execute(
        select(organizations.c.time_zone, organizations.c.type).where(organizations.c.id == org_id)
    ).first()
    if org is None:
        raise ApiError(422, "Pick an organization from the list.", "organization_id")
    if org.type not in rules.DEAL_ORGANIZATION_TYPES:
        raise ApiError(422, "Pick a customer from the list.", "organization_id")
    return org.time_zone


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


# Stage changes


def _refusal(deal, new_stage: str) -> ApiError:
    """Why a closed deal can't simply move to a stage."""
    if rules.move_kind(deal["stage"], new_stage) == "reopen":
        return ApiError(409, f"{deal['name']} is {rules.STAGE_LABELS[deal['stage']]}. Confirm to reopen it.", "stage")
    return ApiError(409, rules.refused_message(deal["stage"], new_stage), "stage")


def _move(
    conn: Connection,
    deal,
    new_stage: str,
    person: str,
    index: int = 0,
    edits: dict | None = None,
    version: int | None = None,
) -> None:
    """Move an open deal to another stage, with any edits made in the form at the same time."""
    edits = edits or {}
    after = {**deal, **edits}
    today = timezones.today_in(_org_zone(conn, after["organization_id"]))
    values = {
        "stage": new_stage,
        "probability": rules.USUAL_PROBABILITY[new_stage],
        "stage_changed_at": now_naive(),
        "furthest_stage": rules.furthest(deal["furthest_stage"], new_stage),
        "actual_close_date": today if not rules.is_open(new_stage) else None,
        **edits,
    }
    save_change(conn, deals, deal["id"], person, values, get_deal, version)
    place(conn, deal["id"], new_stage, index)
    labels = rules.STAGE_LABELS
    add_entry(conn, f"Moved from {labels[deal['stage']]} to {labels[new_stage]}", person, deal_id=deal["id"])
    if new_stage == "won":
        _make_customer(conn, after["main_contact_id"], after["name"], person)
    if not rules.is_open(new_stage):
        hooks.close_deal(conn, dict(deal), person)


def lock_deal(conn: Connection, deal_id: int) -> None:
    """Hold one deal until the request is saved, for another area that checks a rule on it."""
    conn.execute(select(deals.c.id).where(deals.c.id == deal_id).with_for_update())


def move_open_deal(conn: Connection, deal_id: int, stage: str, person: str, edits: dict | None = None) -> None:
    """Move an open deal for another area, by the same rules as the board. A closed deal is refused."""
    _lock(conn, stage, deal_id)
    deal = _row(conn, deal_id)
    if rules.move_kind(deal["stage"], stage) != "move":
        raise _refusal(deal, stage)
    _move(conn, deal, stage, person, edits=edits)


def _reopen(conn: Connection, deal, new_stage: str, person: str, values: DealIn | None) -> int:
    """Reopen a closed deal as a new one, and return the new deal's id. The old deal stays as it is."""
    if values:
        _check(conn, values)
    source = values.model_dump() if values else deal
    new_id = conn.execute(
        insert(deals)
        .values(
            name=source["name"],
            name_key=checks.normalize_key(source["name"]),
            organization_id=source["organization_id"],
            main_contact_id=source["main_contact_id"],
            value=source["value"],
            stage=new_stage,
            probability=rules.USUAL_PROBABILITY[new_stage],
            planned_close_date=None,
            actual_close_date=None,
            reopened_from_id=deal["id"],
            position=0,
            stage_changed_at=None,
            furthest_stage=new_stage,
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(deals.c.id)
    ).scalar_one()
    place(conn, new_id, new_stage)
    add_entry(conn, f"Reopened from {deal['name']}", person, deal_id=new_id)
    return new_id


def _make_customer(conn: Connection, contact_id: int | None, deal_name: str, person: str) -> None:
    """A won deal makes its main contact a customer, with an entry on their timeline."""
    if contact_id is None:
        return
    status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar()
    if status != "customer":
        save_change(conn, contacts, contact_id, person, {"status": "customer"}, get_contact)
        add_entry(conn, f"Became a customer when {deal_name} was won", person, contact_id=contact_id)


def unlink_reopened(conn: Connection, deal_id: int, person: str, skip: list[int] | None = None) -> None:
    """Before a deal is deleted: deals reopened from it lose the link and get an entry."""
    name = conn.execute(select(deals.c.name).where(deals.c.id == deal_id)).scalar()
    query = select(deals.c.id).where(deals.c.reopened_from_id == deal_id)
    for other in conn.execute(query).scalars().all():
        if skip and other in skip:
            continue
        save_change(conn, deals, other, person, {"reopened_from_id": None}, get_deal)
        add_entry(conn, f"Original deal {name} was deleted", person, deal_id=other)


# Routes


@router.get("")
def list_deals(conn: DbConn):
    return deal_list(conn)


@router.get("/{deal_id}")
def read_deal(deal_id: int, conn: DbConn):
    return {**get_deal(conn, deal_id), "timeline": deal_timeline(conn, deal_id)}


@router.post("", status_code=201)
def create_deal(body: DealIn, conn: DbConn, person: CurrentUser):
    zone = _check(conn, body)
    _lock(conn, body.stage)
    closed = not rules.is_open(body.stage)
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=body.name,
            name_key=checks.normalize_key(body.name),
            organization_id=body.organization_id,
            stage=body.stage,
            value=body.value,
            probability=body.probability if body.probability is not None else rules.USUAL_PROBABILITY[body.stage],
            planned_close_date=body.planned_close_date,
            actual_close_date=(body.actual_close_date or timezones.today_in(zone)) if closed else None,
            main_contact_id=body.main_contact_id,
            position=0,
            stage_changed_at=None,
            furthest_stage=rules.furthest("new", body.stage),
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(deals.c.id)
    ).scalar_one()
    place(conn, deal_id, body.stage)
    if body.stage == "won":
        _make_customer(conn, body.main_contact_id, body.name, person)
    return get_deal(conn, deal_id)


@router.put("/{deal_id}")
def update_deal(deal_id: int, body: DealEdit, conn: DbConn, person: CurrentUser):
    _lock(conn, body.stage, deal_id)
    deal = _row(conn, deal_id)
    check_version(conn, deal, body.version, get_deal)
    _check(conn, body)
    kind = rules.move_kind(deal["stage"], body.stage)
    if kind not in ("same", "move"):
        raise _refusal(deal, body.stage)

    edits = body.model_dump(exclude={"stage", "probability", "actual_close_date", "version"})
    edits["name_key"] = checks.normalize_key(body.name)
    # A probability given in the form is kept; none means the stage's usual one
    # when the stage changed, or no change otherwise.
    if body.probability is not None:
        edits["probability"] = body.probability
    hooks.check(hooks.deal_checks, conn, dict(deal), {**deal, **edits, "stage": body.stage})
    if kind == "move":
        _move(conn, deal, body.stage, person, edits=edits, version=body.version)
    else:
        if not rules.is_open(body.stage) and body.actual_close_date is not None:
            edits["actual_close_date"] = body.actual_close_date
        save_change(conn, deals, deal_id, person, edits, get_deal, body.version)
    return get_deal(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: MoveIn, conn: DbConn, person: CurrentUser):
    """Move from the pipeline or the card menu. Reopening needs /reopen."""
    _lock(conn, body.stage, deal_id)
    deal = _row(conn, deal_id)
    kind = rules.move_kind(deal["stage"], body.stage)
    if kind == "move":
        _move(conn, deal, body.stage, person, body.index or 0)
    elif kind != "same":
        raise _refusal(deal, body.stage)
    elif body.index is not None:
        place(conn, deal_id, body.stage, body.index)
    return get_deal(conn, deal_id)


@router.post("/{deal_id}/reopen", status_code=201)
def reopen_deal(deal_id: int, body: ReopenIn, conn: DbConn, person: CurrentUser):
    _lock(conn, body.stage, deal_id)
    deal = _row(conn, deal_id)
    if rules.move_kind(deal["stage"], body.stage) != "reopen":
        raise ApiError(409, "Only a Won or Lost deal can be reopened, at an open stage.", "stage")
    return get_deal(conn, _reopen(conn, deal, body.stage, person, body.values))


def _preview(conn: Connection, deal_id: int) -> dict:
    return {
        "activities": conn.execute(
            select(func.count()).where(activities.c.deal_id == deal_id, activities.c.kind != rules.SYSTEM_KIND)
        ).scalar(),
        "reopened": conn.execute(select(func.count()).where(deals.c.reopened_from_id == deal_id)).scalar(),
    }


@router.get("/{deal_id}/delete-preview")
def delete_preview(deal_id: int, conn: DbConn):
    deal = _row(conn, deal_id)
    blocked = hooks.why_blocked(conn, "deal", deal_id, deal["name"])
    # Only there when something blocks the delete, so the reply is as it was before other areas could block it.
    return {**_preview(conn, deal_id), **({"blocked": blocked} if blocked else {})}


@router.delete("/{deal_id}")
def delete_deal(deal_id: int, conn: DbConn, person: CurrentUser):
    deal = _row(conn, deal_id)
    hooks.refuse_blocked_delete(conn, "deal", deal_id, deal["name"])
    unlink_reopened(conn, deal_id, person)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    return {"ok": True}
