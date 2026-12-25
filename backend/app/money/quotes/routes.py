from datetime import date

from fastapi import APIRouter, Response
from sqlalchemy import Connection, delete, insert

from ... import checks, timezones
from ...auth import CurrentUser
from ...checks import Edit
from ...db import DbConn
from ...hooks import hooks
from ...records import ApiError, check_version, now_naive, save_change
from ..amounts import line_amount
from ..lines import line_from_product
from ..numbers import QUOTE, format_number, next_number
from ..pdf import render_pdf
from . import rules
from .records import (
    build_document,
    get_quote,
    kept_details,
    quote_details,
    quote_list,
    quote_row,
    saved_lines,
    strip_totals,
)
from .schemas import CopyIn, LineIn, PreviewIn, QuoteEdit, QuoteIn
from .tables import quote_lines, quotes

router = APIRouter(prefix="/quotes", tags=["quotes"])

NOT_ON_QUOTE_MESSAGE = "This line isn't on this quote. Remove it and add it again."


# Lines


def _line_values(conn: Connection, index: int, line: LineIn, saved: dict | None) -> dict:
    """A line as it will be saved. A saved line that keeps its product isn't checked again, so a product archived
    since stays on it. Any other line's product must be active."""
    if saved is not None and saved["product_id"] == line.product_id:
        return line.model_dump(exclude={"id"})
    try:
        return line_from_product(
            conn, line.product_id, line.quantity, line.name, line.description, line.unit_price_cents
        )
    except ApiError as refused:
        raise ApiError(refused.status, refused.message, f"lines.{index}.product_id") from refused


def checked_lines(conn: Connection, lines: list[LineIn], saved: list[dict]) -> list[dict]:
    saved_by_id = {line["id"]: line for line in saved}
    result = []
    for index, line in enumerate(lines):
        # The id must be one of this quote's own lines, or a line could be taken from another quote.
        if line.id is not None and line.id not in saved_by_id:
            raise ApiError(422, NOT_ON_QUOTE_MESSAGE, f"lines.{index}.product_id")
        result.append(_line_values(conn, index, line, saved_by_id.get(line.id) if line.id else None))
    return result


def _subtotal(lines: list[dict]) -> int:
    return sum(line_amount(line["quantity"], line["unit_price_cents"]) for line in lines)


def _replace_lines(conn: Connection, quote_id: int, lines: list[dict]) -> None:
    conn.execute(delete(quote_lines).where(quote_lines.c.quote_id == quote_id))
    if lines:
        rows = [
            {
                "quote_id": quote_id,
                "position": position,
                "product_id": line["product_id"],
                "name": line["name"],
                "description": line["description"],
                "unit_price_cents": line["unit_price_cents"],
                "quantity": line["quantity"],
            }
            for position, line in enumerate(lines)
        ]
        conn.execute(insert(quote_lines), rows)


# Checks


def _refuse(message: str | None, status: int = 409, field: str | None = None) -> None:
    if message:
        raise ApiError(status, message, field)


def _open_deal(conn: Connection, deal_id: int) -> dict:
    deal = hooks.lookups.deal(conn, deal_id)
    _refuse(rules.new_quote_refusal(deal["name"], deal["stage"]))
    return deal


def _shown(row, deal: dict) -> str:
    return rules.shown_status(row["status"], row["valid_until"], deal["time_zone"])


# Making a draft


def _create_draft(conn: Connection, deal: dict, lines: list[dict], note: str | None, valid_until, person: str) -> int:
    created_on = timezones.today_in(deal["time_zone"])
    valid_until = valid_until or rules.default_valid_until(created_on)
    _refuse(rules.valid_until_refusal(valid_until, created_on), 422, "valid_until")
    number = format_number(hooks.lookups.company(conn)["quote_prefix"], next_number(conn, QUOTE))
    quote_id = conn.execute(
        insert(quotes)
        .values(
            number=number,
            number_key=checks.normalize_key(number),
            deal_id=deal["id"],
            status=rules.DRAFT,
            created_on=created_on,
            valid_until=valid_until,
            note=note,
            subtotal_cents=_subtotal(lines),
            kept=None,
            created_at=now_naive(),
            added_by=person,
            changed_by=person,
        )
        .returning(quotes.c.id)
    ).scalar_one()
    _replace_lines(conn, quote_id, lines)
    return quote_id


# Routes


@router.get("")
def list_quotes(conn: DbConn, deal_id: int | None = None, organization_id: int | None = None):
    where = quotes.c.deal_id == deal_id if deal_id is not None else None
    found = quote_list(conn, where, organization_id)
    return {"quotes": found, "totals": strip_totals(found)}


def _preview_draft(conn: Connection, body: PreviewIn) -> tuple[dict, dict, list[dict]]:
    """The saved draft being edited, or a new one on the deal given: the quote, its deal and its saved lines."""
    if body.quote_id is not None:
        row = quote_row(conn, body.quote_id)
        return dict(row), hooks.lookups.deal(conn, row["deal_id"]), saved_lines(conn, row["id"])
    if body.deal_id is None:
        raise ApiError(422, "Pick a deal from the list.", "deal_id")
    deal = _open_deal(conn, body.deal_id)
    created_on: date = timezones.today_in(deal["time_zone"])
    return {"number": None, "status": rules.DRAFT, "created_on": created_on, "kept": None}, deal, []


@router.post("/preview")
def preview(body: PreviewIn, conn: DbConn):
    """The document for a form not yet saved, checked as a save would be. Nothing is saved."""
    quote, deal, saved = _preview_draft(conn, body)
    lines = checked_lines(conn, body.lines, saved)
    quote["note"] = body.note
    quote["valid_until"] = body.valid_until or rules.default_valid_until(quote["created_on"])
    quote["shown_status"] = _shown(quote, deal)
    return build_document(conn, quote_details(conn, quote, deal), quote, lines)


@router.get("/{quote_id}")
def read_quote(quote_id: int, conn: DbConn):
    return get_quote(conn, quote_id)


@router.post("", status_code=201)
def create_quote(body: QuoteIn, conn: DbConn, person: CurrentUser):
    deal = _open_deal(conn, body.deal_id)
    lines = checked_lines(conn, body.lines, [])
    return get_quote(conn, _create_draft(conn, deal, lines, body.note, body.valid_until, person))


@router.put("/{quote_id}")
def update_quote(quote_id: int, body: QuoteEdit, conn: DbConn, person: CurrentUser):
    row = quote_row(conn, quote_id, lock=True)
    deal = hooks.lookups.deal(conn, row["deal_id"])
    # The status first, so the person sees the real reason when someone else sent it meanwhile.
    _refuse(rules.change_refusal(row["number"], _shown(row, deal)))
    check_version(conn, row, body.version, get_quote)
    _refuse(rules.valid_until_refusal(body.valid_until, row["created_on"]), 422, "valid_until")
    lines = checked_lines(conn, body.lines, saved_lines(conn, quote_id))
    values = {"valid_until": body.valid_until, "note": body.note, "subtotal_cents": _subtotal(lines)}
    save_change(conn, quotes, quote_id, person, values, get_quote, body.version)
    _replace_lines(conn, quote_id, lines)
    return get_quote(conn, quote_id)


@router.post("/{quote_id}/send")
def send_quote(quote_id: int, body: Edit, conn: DbConn, person: CurrentUser):
    row = quote_row(conn, quote_id, lock=True)
    deal = hooks.lookups.deal(conn, row["deal_id"])
    line_count = len(saved_lines(conn, quote_id))
    _refuse(rules.send_refusal(row["number"], _shown(row, deal), line_count, row["valid_until"], deal["time_zone"]))
    check_version(conn, row, body.version, get_quote)
    values = {"status": rules.SENT, "sent_at": now_naive(), "sent_by": person, "kept": kept_details(conn, deal)}
    save_change(conn, quotes, quote_id, person, values, get_quote, body.version)
    return get_quote(conn, quote_id)


@router.post("/{quote_id}/accept")
def accept_quote(quote_id: int, body: Edit, conn: DbConn, person: CurrentUser):
    # The deal is locked first, so a second accept on the same deal waits, then finds it Won.
    hooks.lookups.lock_deal(conn, quote_row(conn, quote_id)["deal_id"])
    row = quote_row(conn, quote_id, lock=True)
    deal = hooks.lookups.deal(conn, row["deal_id"])
    shown = _shown(row, deal)
    _refuse(rules.accept_refusal(row["number"], shown, row["valid_until"], deal["name"], deal["stage"]))
    check_version(conn, row, body.version, get_quote)
    values = {"status": rules.ACCEPTED, "decided_at": now_naive(), "decided_by": person}
    save_change(conn, quotes, quote_id, person, values, get_quote, body.version)
    # Accepted before the deal moves, so the deal-closed listener declines only the deal's other quotes.
    value = rules.deal_value_dollars(row["subtotal_cents"])
    hooks.lookups.move_deal(conn, row["deal_id"], "won", person, {"value": value})
    return get_quote(conn, quote_id)


@router.post("/{quote_id}/decline")
def decline_quote(quote_id: int, body: Edit, conn: DbConn, person: CurrentUser):
    # The deal is locked before the quote, in the same order as a deal move, so the two can't wait for each other.
    hooks.lookups.lock_deal(conn, quote_row(conn, quote_id)["deal_id"])
    row = quote_row(conn, quote_id, lock=True)
    deal = hooks.lookups.deal(conn, row["deal_id"])
    _refuse(rules.decline_refusal(row["number"], _shown(row, deal)))
    check_version(conn, row, body.version, get_quote)
    values = {"status": rules.DECLINED, "decided_at": now_naive(), "decided_by": person}
    save_change(conn, quotes, quote_id, person, values, get_quote, body.version)
    hooks.lookups.add_deal_entry(conn, row["deal_id"], f"{row['number']} declined", person)
    return get_quote(conn, quote_id)


def _copy_target(conn: Connection, deal: dict, chosen_id: int | None) -> dict:
    """The quote's own deal when it is open, or the open deal of the same organization that was picked."""
    if rules.is_deal_open(deal["stage"]):
        return deal
    if chosen_id is None:
        if not hooks.lookups.open_deals(conn, deal["organization_id"]):
            organization = hooks.lookups.organization(conn, deal["organization_id"])
            raise ApiError(409, f"{organization['name']} has no open deal to copy this quote to.")
        raise ApiError(422, "Pick an open deal to copy this quote to.", "deal_id")
    open_ids = {other["id"] for other in hooks.lookups.open_deals(conn, deal["organization_id"])}
    if chosen_id not in open_ids:
        raise ApiError(422, "Pick an open deal of the same organization.", "deal_id")
    return hooks.lookups.deal(conn, chosen_id)


@router.get("/{quote_id}/copy-targets")
def copy_targets(quote_id: int, conn: DbConn):
    deal = hooks.lookups.deal(conn, quote_row(conn, quote_id)["deal_id"])
    organization = hooks.lookups.organization(conn, deal["organization_id"])
    return {
        "deal_open": rules.is_deal_open(deal["stage"]),
        "organization_name": organization["name"],
        "deals": hooks.lookups.open_deals(conn, deal["organization_id"]),
    }


@router.post("/{quote_id}/copy", status_code=201)
def copy_quote(quote_id: int, body: CopyIn, conn: DbConn, person: CurrentUser):
    """A new draft with the original's lines and note. Its lines keep their products, archived or not."""
    row = quote_row(conn, quote_id)
    target = _copy_target(conn, hooks.lookups.deal(conn, row["deal_id"]), body.deal_id)
    lines = [{key: value for key, value in line.items() if key != "id"} for line in saved_lines(conn, quote_id)]
    return get_quote(conn, _create_draft(conn, target, lines, row["note"], None, person))


@router.get("/{quote_id}/pdf")
def quote_pdf(quote_id: int, conn: DbConn):
    """Made when it is downloaded, from the same document as the preview."""
    quote = get_quote(conn, quote_id)
    headers = {"Content-Disposition": f'attachment; filename="{quote["number"]}.pdf"'}
    return Response(render_pdf(quote["document"]), media_type="application/pdf", headers=headers)
