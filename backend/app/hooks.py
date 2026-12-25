"""How areas work together without importing each other. See "Code areas" in docs/specs/data.md.

The files that put the app together fill in `hooks` once, at start: the CRM, products and company settings offer
their data and actions as `lookups`, and the money area plugs in its blockers, listeners and checks. Shared code
and areas use `hooks` and never name another area.

A feature whose records point at deals or organizations must block their deletes, including an organization whose
deals have its records. Otherwise the database refuses the delete, and the person sees the wrong reason.
"""

from collections.abc import Callable
from dataclasses import dataclass, field

from sqlalchemy import Connection

from .records import ApiError

# Counts the records that stop a delete, for kind "organization" or "deal" and the record's id.
CountBlocking = Callable[[Connection, str, int], int]
# Called after an existing deal moves to Won or Lost, with the deal as it was before and who moved it. A deal created
# as Won or Lost isn't heard, since nothing can be linked to it yet.
DealClosed = Callable[[Connection, dict, str], None]
# Raises ApiError to refuse a save, given the record before and the values it will have after.
SaveCheck = Callable[[Connection, dict, dict], None]


def _not_offered(*_args, **_kwargs):
    raise RuntimeError("This lookup has not been offered. Check main.py.")


@dataclass
class Lookups:
    """Data and actions one area offers others. Each returns a plain dict or raises ApiError."""

    # (conn, deal_id) -> {id, name, stage, value, organization_id, main_contact_id, time_zone, version}
    deal: Callable[..., dict] = _not_offered
    # (conn, deal_ids) -> {deal_id: {id, name, stage, organization_id, organization_name, time_zone}}, in one query.
    deal_summaries: Callable[..., dict[int, dict]] = _not_offered
    # (conn) -> won deals, oldest close first: [{id, name, value, organization_id, organization_name, time_zone,
    # actual_close_date}]. For sample data.
    won_deals: Callable[..., list] = _not_offered
    # (conn, org_id) -> {id, name, time_zone, type}
    organization: Callable[..., dict] = _not_offered
    # (conn) -> every organization, as organization gives it, in name order.
    organizations: Callable[..., list[dict]] = _not_offered
    # (conn, contact_id) -> {id, name, email}
    contact: Callable[..., dict] = _not_offered
    # (conn, org_id) -> [{id, name, stage}], the organization's open deals in name order.
    open_deals: Callable[..., list[dict]] = _not_offered
    # (conn, product_id) -> {id, name, description, price_cents}. Refuses an archived or missing product.
    active_product: Callable[..., dict] = _not_offered
    # (conn) -> every active product, in name order, as active_product gives one. For sample data.
    active_products: Callable[..., list] = _not_offered
    # (conn) -> the company settings, as the Settings page gets them.
    company: Callable[..., dict] = _not_offered
    # (conn, deal_id): holds the deal until the request is saved, so two requests can't break a rule together.
    lock_deal: Callable[..., None] = _not_offered
    # (conn, deal_id, stage, person, edits=None): moves an open deal by the board's rules.
    move_deal: Callable[..., None] = _not_offered
    # (conn, deal_id, text, person): adds an entry to the deal's timeline.
    add_deal_entry: Callable[..., None] = _not_offered


@dataclass
class DeleteBlocker:
    one: str
    many: str
    count: CountBlocking


@dataclass
class Hooks:
    lookups: Lookups = field(default_factory=Lookups)
    delete_blockers: list[DeleteBlocker] = field(default_factory=list)
    deal_closed: list[DealClosed] = field(default_factory=list)
    deal_checks: list[SaveCheck] = field(default_factory=list)
    organization_checks: list[SaveCheck] = field(default_factory=list)

    def blocking(self, conn: Connection, kind: str, record_id: int) -> list[str]:
        """What stops a record from being deleted, such as ["2 quotes", "1 invoice"]."""
        found = []
        for blocker in self.delete_blockers:
            count = blocker.count(conn, kind, record_id)
            if count:
                found.append(f"{count} {blocker.one if count == 1 else blocker.many}")
        return found

    def why_blocked(self, conn: Connection, kind: str, record_id: int, name: str) -> str | None:
        """Why a record can't be deleted, for its delete dialog, or None when it can."""
        found = self.blocking(conn, kind, record_id)
        return blocked_message(name, found) if found else None

    def refuse_blocked_delete(self, conn: Connection, kind: str, record_id: int, name: str) -> None:
        reason = self.why_blocked(conn, kind, record_id, name)
        if reason:
            raise ApiError(409, reason)

    def check(self, checks: list[SaveCheck], conn: Connection, before: dict, after: dict) -> None:
        for check in checks:
            check(conn, before, after)

    def close_deal(self, conn: Connection, deal: dict, person: str) -> None:
        for listener in self.deal_closed:
            listener(conn, deal, person)


def blocked_message(name: str, found: list[str]) -> str:
    """ "Acme Corp can't be deleted, because it has 2 quotes and 1 invoice." """
    things = found[0] if len(found) == 1 else f"{', '.join(found[:-1])} and {found[-1]}"
    return f"{name} can't be deleted, because it has {things}."


hooks = Hooks()
