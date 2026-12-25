"""What quotes do when a deal closes, and what stops a deal or organization from being deleted."""

from sqlalchemy import Connection, func, select, update

from ...hooks import hooks
from ...records import now_naive
from . import rules
from .tables import quotes

OPEN_STATUSES = (rules.DRAFT, rules.SENT)


def decline_open_quotes(conn: Connection, deal: dict, person: str) -> None:
    """A deal moved to Won or Lost: its draft and sent quotes, expired ones too, are declined, each with an entry."""
    stage = hooks.lookups.deal(conn, deal["id"])["stage"]
    query = select(quotes.c.id, quotes.c.number).where(
        quotes.c.deal_id == deal["id"], quotes.c.status.in_(OPEN_STATUSES)
    )
    for quote_id, number in conn.execute(query.order_by(quotes.c.id)).all():
        conn.execute(
            update(quotes)
            .where(quotes.c.id == quote_id)
            .values(
                status=rules.DECLINED,
                decided_at=now_naive(),
                decided_by=person,
                changed_by=person,
                version=quotes.c.version + 1,
            )
        )
        hooks.lookups.add_deal_entry(conn, deal["id"], f"{number} declined because the deal was {stage}", person)


def count_quotes(conn: Connection, kind: str, record_id: int) -> int:
    """The quotes on a deal, or on all of an organization's deals."""
    if kind == "deal":
        return conn.execute(select(func.count()).where(quotes.c.deal_id == record_id)).scalar() or 0
    deal_ids = conn.execute(select(quotes.c.deal_id).distinct()).scalars().all()
    org_deals = [
        deal_id
        for deal_id, deal in hooks.lookups.deal_summaries(conn, list(deal_ids)).items()
        if deal["organization_id"] == record_id
    ]
    if not org_deals:
        return 0
    return conn.execute(select(func.count()).where(quotes.c.deal_id.in_(org_deals))).scalar() or 0
