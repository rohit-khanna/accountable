"""Loading records with the figures the backend works out for them."""

from datetime import datetime

from sqlalchemy import Connection, Table, and_, func, insert, or_, select, update

from . import rules
from .db import activities, contacts, deals, organizations


class ApiError(Exception):
    def __init__(self, status: int, message: str, field: str | None = None, latest: dict | None = None):
        self.status = status
        self.message = message
        self.field = field
        self.latest = latest


def not_found(kind: str) -> ApiError:
    return ApiError(404, f"This {kind} doesn't exist. It may have been deleted.")


def now_naive() -> datetime:
    return rules.utc_now().replace(tzinfo=None)


def add_entry(conn: Connection, description: str, person: str, contact_id=None, deal_id=None) -> None:
    """Add a read-only timeline entry made by the app, because of what a person did."""
    now = now_naive()
    conn.execute(
        insert(activities).values(
            kind=rules.SYSTEM_KIND,
            contact_id=contact_id,
            deal_id=deal_id,
            description=description,
            happened_at=now,
            done=False,
            created_at=now,
            added_by=person,
            changed_by=person,
        )
    )


# Changes


def change_marks(table: Table, person: str) -> dict:
    """The values that go with every change to a record."""
    return {"changed_by": person, "version": table.c.version + 1}


def check_version(conn: Connection, table: Table, row, version: int | None) -> None:
    """Refuse an edit made on an old version. Done before any other rule, so the person sees the real reason."""
    if version is not None and version != row["version"]:
        raise _has_changed(conn, table, row["id"])


def save_change(
    conn: Connection, table: Table, record_id: int, person: str, values: dict, version: int | None = None
) -> None:
    """Save a change to a record. With a version, the same UPDATE checks it, so a last-moment change is caught too."""
    query = update(table).where(table.c.id == record_id)
    if version is not None:
        query = query.where(table.c.version == version)
    if conn.execute(query.values(**values, **change_marks(table, person))).rowcount == 0:
        raise _has_changed(conn, table, record_id)


def _has_changed(conn: Connection, table: Table, record_id: int) -> ApiError:
    get_record = {
        "organizations": get_organization,
        "contacts": get_contact,
        "deals": get_deal,
        "activities": get_entry,
    }[table.name]
    message = "This record has changed since you opened it."
    return ApiError(409, message, latest=get_record(conn, record_id))


def _iso(value):
    return value.isoformat() if value is not None else None


# Organizations


def organization_list(conn: Connection, where=None) -> list[dict]:
    contact_count = select(func.count()).where(contacts.c.organization_id == organizations.c.id).scalar_subquery()
    open_count = (
        select(func.count())
        .where(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(rules.OPEN_STAGES))
        .scalar_subquery()
    )
    query = select(organizations, contact_count.label("contact_count"), open_count.label("open_deal_count"))
    if where is not None:
        query = query.where(where)
    rows = conn.execute(query.order_by(organizations.c.name_key)).mappings().all()
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "website": r["website"],
            "industry": r["industry"],
            "notes": r["notes"],
            "time_zone": r["time_zone"],
            "contact_count": r["contact_count"],
            "open_deal_count": r["open_deal_count"],
            "created_at": rules.utc_iso(r["created_at"]),
            "added_by": r["added_by"],
            "version": r["version"],
        }
        for r in rows
    ]


def get_organization(conn: Connection, org_id: int) -> dict:
    rows = organization_list(conn, organizations.c.id == org_id)
    if not rows:
        raise not_found("organization")
    return rows[0]


# Contacts


def contact_list(conn: Connection, where=None) -> list[dict]:
    query = select(contacts, organizations.c.name.label("organization_name"), organizations.c.time_zone).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )
    if where is not None:
        query = query.where(where)
    rows = conn.execute(query.order_by(contacts.c.name_key, contacts.c.id)).mappings().all()
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "email": r["email"],
            "phone": r["phone"],
            "job_title": r["job_title"],
            "organization_id": r["organization_id"],
            "organization_name": r["organization_name"],
            "status": r["status"],
            "time_zone": rules.zone_or_default(r["time_zone"]),
            "created_at": rules.utc_iso(r["created_at"]),
            "added_by": r["added_by"],
            "version": r["version"],
        }
        for r in rows
    ]


def get_contact(conn: Connection, contact_id: int) -> dict:
    rows = contact_list(conn, contacts.c.id == contact_id)
    if not rows:
        raise not_found("contact")
    return rows[0]


# Deals


def deal_list(conn: Connection, where=None) -> list[dict]:
    main = contacts.alias("main")
    source = deals.alias("source")
    query = select(
        deals,
        organizations.c.name.label("organization_name"),
        organizations.c.time_zone,
        main.c.name.label("main_contact_name"),
        main.c.job_title.label("main_contact_job_title"),
        main.c.organization_id.label("main_contact_organization_id"),
        source.c.name.label("reopened_from_name"),
    ).select_from(
        deals.join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(main, deals.c.main_contact_id == main.c.id)
        .outerjoin(source, deals.c.reopened_from_id == source.c.id)
    )
    if where is not None:
        query = query.where(where)
    rows = conn.execute(query.order_by(deals.c.name_key, deals.c.id)).mappings().all()

    # Last activity and next follow-up, for the pipeline's details panel.
    ids = [r["id"] for r in rows]
    last: dict[int, dict] = {}
    next_up: dict[int, dict] = {}
    if ids:
        acts = (
            conn.execute(
                select(
                    activities.c.deal_id,
                    activities.c.kind,
                    activities.c.happened_at,
                    activities.c.follow_up_date,
                    activities.c.done,
                    activities.c.description,
                )
                .where(activities.c.deal_id.in_(ids), activities.c.kind != rules.SYSTEM_KIND)
                .order_by(activities.c.happened_at, activities.c.id)
            )
            .mappings()
            .all()
        )
        for a in acts:
            last[a["deal_id"]] = a
            if a["follow_up_date"] and not a["done"]:
                current = next_up.get(a["deal_id"])
                if current is None or a["follow_up_date"] < current["follow_up_date"]:
                    next_up[a["deal_id"]] = a

    result = []
    for r in rows:
        zone = r["time_zone"]
        today = rules.today_in(zone)
        is_open = rules.is_open(r["stage"])
        since = r["stage_changed_at"] or r["created_at"]
        follow = next_up.get(r["id"]) if is_open else None
        last_act = last.get(r["id"])
        result.append(
            {
                "id": r["id"],
                "name": r["name"],
                "organization_id": r["organization_id"],
                "organization_name": r["organization_name"],
                "time_zone": zone,
                "stage": r["stage"],
                "value": r["value"],
                "probability": r["probability"],
                "expected_revenue": rules.expected_revenue(r["value"], r["probability"]),
                "planned_close_date": _iso(r["planned_close_date"]),
                "actual_close_date": _iso(r["actual_close_date"]),
                "main_contact_id": r["main_contact_id"],
                "main_contact_name": r["main_contact_name"],
                "main_contact_job_title": r["main_contact_job_title"],
                "main_contact_organization_id": r["main_contact_organization_id"],
                "reopened_from_id": r["reopened_from_id"],
                "reopened_from_name": r["reopened_from_name"],
                "position": r["position"],
                "furthest_stage": r["furthest_stage"],
                "late": rules.is_late(r["stage"], r["planned_close_date"], today),
                "days_in_stage": (today - rules.local_date(since, zone)).days if is_open else None,
                "days_to_close": (
                    (r["actual_close_date"] - rules.local_date(r["created_at"], zone)).days
                    if r["actual_close_date"]
                    else None
                ),
                "last_activity": (
                    {"kind": last_act["kind"], "happened_at": rules.utc_iso(last_act["happened_at"])}
                    if last_act
                    else None
                ),
                "next_follow_up": (
                    {
                        "date": _iso(follow["follow_up_date"]),
                        "description": follow["description"],
                        "overdue": follow["follow_up_date"] < today,
                    }
                    if follow
                    else None
                ),
                "stage_changed_at": rules.utc_iso(r["stage_changed_at"]),
                "created_at": rules.utc_iso(r["created_at"]),
                "added_by": r["added_by"],
                "version": r["version"],
            }
        )
    return result


def get_deal(conn: Connection, deal_id: int) -> dict:
    rows = deal_list(conn, deals.c.id == deal_id)
    if not rows:
        raise not_found("deal")
    return rows[0]


# Timeline entries


def entries(conn: Connection, where, limit: int | None = None) -> list[dict]:
    """Activities and app entries, newest first, with the record they belong to."""
    c = contacts.alias("c")
    d = deals.alias("d")
    corg = organizations.alias("corg")
    dorg = organizations.alias("dorg")
    query = (
        select(
            activities,
            c.c.name.label("contact_name"),
            d.c.name.label("deal_name"),
            func.coalesce(dorg.c.time_zone, corg.c.time_zone).label("time_zone"),
        )
        .select_from(
            activities.outerjoin(c, activities.c.contact_id == c.c.id)
            .outerjoin(corg, c.c.organization_id == corg.c.id)
            .outerjoin(d, activities.c.deal_id == d.c.id)
            .outerjoin(dorg, d.c.organization_id == dorg.c.id)
        )
        .where(where)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
    )
    if limit:
        query = query.limit(limit)
    result = []
    for r in conn.execute(query).mappings().all():
        zone = rules.zone_or_default(r["time_zone"])
        result.append(
            {
                "id": r["id"],
                "kind": r["kind"],
                "description": r["description"],
                "happened_at": rules.utc_iso(r["happened_at"]),
                "follow_up_date": _iso(r["follow_up_date"]),
                "done": r["done"],
                "follow_up_state": rules.follow_up_state(r["follow_up_date"], r["done"], rules.today_in(zone)),
                "editable": r["kind"] != rules.SYSTEM_KIND,
                "contact_id": r["contact_id"],
                "contact_name": r["contact_name"],
                "deal_id": r["deal_id"],
                "deal_name": r["deal_name"],
                "time_zone": zone,
                "added_by": r["added_by"],
                "version": r["version"],
            }
        )
    return result


def get_entry(conn: Connection, activity_id: int) -> dict:
    rows = entries(conn, activities.c.id == activity_id)
    if not rows:
        raise not_found("activity")
    return rows[0]


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    return entries(conn, activities.c.deal_id == deal_id)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """Own entries, plus logged activities on deals where they are the main contact now."""
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return entries(
        conn,
        or_(
            activities.c.contact_id == contact_id,
            and_(activities.c.deal_id.in_(their_deals), activities.c.kind != rules.SYSTEM_KIND),
        ),
    )


def organization_timeline(conn: Connection, org_id: int) -> list[dict]:
    org_contacts = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    org_deals = select(deals.c.id).where(deals.c.organization_id == org_id)
    return entries(conn, or_(activities.c.contact_id.in_(org_contacts), activities.c.deal_id.in_(org_deals)))
