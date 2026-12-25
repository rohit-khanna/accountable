"""The quotes' sample data, built from the sample deals, products and company settings.

`npm run seed` runs without the hooks offered, so this reads the other areas' records with plain SQL."""

from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert, text

from ... import checks, timezones
from ...sample import PEOPLE
from ..numbers import QUOTE, format_number, next_number
from . import rules
from .tables import quote_lines, quotes

# Won and lost deals closed in this many days get an accepted or declined quote.
RECENT_DAYS = 92
# A quote on a closed deal was made this many days before the deal closed.
DAYS_BEFORE_CLOSE = 20
# Days from making a quote to sending it, and from sending it to a decision when its deal is still open.
# Every sample quote that is sent was made at least this long ago.
DAYS_TO_SEND = 2
# The most product lines an accepted quote has before the line that makes it match the deal's value.
MAX_PRODUCT_LINES = 3
LOCAL_HOUR = 10

DEALS_SQL = """
SELECT d.id, d.stage, d.value, d.actual_close_date, d.main_contact_id, o.name AS organization_name, o.time_zone
FROM deals d JOIN organizations o ON o.id = d.organization_id
ORDER BY d.id
"""
PRODUCTS_SQL = "SELECT id, name, description, price_cents FROM products WHERE archived = :archived ORDER BY id"
CONTACT_SQL = "SELECT name, email FROM contacts WHERE id = :id"
COMPANY_SQL = "SELECT name, address, email, phone, tax_label, tax_rate_thousandths, quote_prefix FROM company_settings"

# The quotes on each deal in Proposal or Negotiation, by its place among them: (status, days ago it was made).
# The first two have a sent quote past its date, so they show as expired.
OPEN_DEAL_QUOTES = [
    [(rules.SENT, 45), (rules.DRAFT, 2)],
    [(rules.SENT, 40)],
    [(rules.DECLINED, 35), (rules.SENT, 6)],
]


def _as_date(value) -> date:
    # SQLite gives dates back as text through plain SQL.
    return date.fromisoformat(value) if isinstance(value, str) else value


def _at(day: date, zone: str) -> datetime:
    return timezones.to_utc_naive(datetime.combine(day, time(LOCAL_HOUR)), zone)


def _product_lines(products: list[dict], start: int, count: int) -> list[dict]:
    return [{**_line(products[(start + i) % len(products)]), "quantity": 1 + (start + i) % 3} for i in range(count)]


def _line(product: dict, price: int | None = None) -> dict:
    return {
        "product_id": product["id"],
        "name": product["name"],
        "description": product["description"],
        "unit_price_cents": product["price_cents"] if price is None else price,
        "quantity": 1,
    }


def matching_lines(products: list[dict], start: int, value_cents: int) -> list[dict]:
    """Lines that add up to exactly a deal's value: products while they fit, then one more priced at what is left."""
    lines: list[dict] = []
    subtotal = 0
    for i in range(MAX_PRODUCT_LINES):
        product = products[(start + i) % len(products)]
        if subtotal + product["price_cents"] < value_cents:
            lines.append(_line(product))
            subtotal += product["price_cents"]
    lines.append(_line(products[(start + MAX_PRODUCT_LINES) % len(products)], value_cents - subtotal))
    return lines


def _plans(deals: list[dict], products: list[dict], today_of) -> list[dict]:
    """What each sample quote is: its deal, status, the day it was made and its lines."""
    plans = []
    open_deals = [deal for deal in deals if deal["stage"] in ("proposal", "negotiation")]
    for i, deal in enumerate(open_deals):
        today = today_of(deal)
        default = [(rules.DRAFT if i % 2 else rules.SENT, 3 + i)]
        for j, (status, days_ago) in enumerate(OPEN_DEAL_QUOTES[i] if i < len(OPEN_DEAL_QUOTES) else default):
            created = today - timedelta(days=days_ago)
            plans.append(
                {"deal": deal, "status": status, "created": created, "lines": _product_lines(products, i + j, 2)}
            )
    for i, deal in enumerate(deals):
        closed_on = _as_date(deal["actual_close_date"]) if deal["actual_close_date"] else None
        if closed_on is None or (today_of(deal) - closed_on).days > RECENT_DAYS:
            continue
        created = closed_on - timedelta(days=DAYS_BEFORE_CLOSE)
        if deal["stage"] == "won":
            lines = matching_lines(products, i, deal["value"] * rules.CENTS_PER_DOLLAR)
            plans.append(
                {"deal": deal, "status": rules.ACCEPTED, "created": created, "lines": lines, "closed": closed_on}
            )
        elif deal["stage"] == "lost":
            lines = _product_lines(products, i, 1)
            plans.append(
                {"deal": deal, "status": rules.DECLINED, "created": created, "lines": lines, "closed": closed_on}
            )
    return plans


def _kept(conn: Connection, deal: dict, company: dict) -> dict:
    contact = None
    if deal["main_contact_id"]:
        found = conn.execute(text(CONTACT_SQL), {"id": deal["main_contact_id"]}).mappings().first()
        contact = {"name": found["name"], "email": found["email"]} if found else None
    return {
        "tax_label": company["tax_label"],
        "tax_rate_thousandths": company["tax_rate_thousandths"],
        "company": {name: company[name] for name in ("name", "address", "email", "phone")},
        "organization_name": deal["organization_name"],
        "contact": contact,
    }


def _insert(conn: Connection, plan: dict, number: str, company: dict, person: str) -> None:
    deal, status, created = plan["deal"], plan["status"], plan["created"]
    zone = deal["time_zone"]
    sent_on = created + timedelta(days=DAYS_TO_SEND) if status != rules.DRAFT else None
    decided_on = None
    if sent_on and status in (rules.ACCEPTED, rules.DECLINED):
        decided_on = plan.get("closed", sent_on + timedelta(days=DAYS_TO_SEND))
    quote_id = conn.execute(
        insert(quotes)
        .values(
            number=number,
            number_key=checks.normalize_key(number),
            deal_id=deal["id"],
            status=status,
            created_on=created,
            valid_until=rules.default_valid_until(created),
            note="Prices are in US dollars." if len(plan["lines"]) > 1 else None,
            subtotal_cents=sum(line["quantity"] * line["unit_price_cents"] for line in plan["lines"]),
            sent_at=_at(sent_on, zone) if sent_on else None,
            sent_by=person if sent_on else None,
            decided_at=_at(decided_on, zone) if decided_on else None,
            decided_by=person if decided_on else None,
            kept=_kept(conn, deal, company) if status != rules.DRAFT else None,
            created_at=_at(created, zone),
            added_by=person,
            changed_by=person,
        )
        .returning(quotes.c.id)
    ).scalar_one()
    conn.execute(
        insert(quote_lines), [{"quote_id": quote_id, "position": i, **line} for i, line in enumerate(plan["lines"])]
    )


def seed(conn: Connection, now: datetime | None = None) -> None:
    """Runs after the CRM, products and company settings, once money's records are cleared."""
    deals = [dict(row) for row in conn.execute(text(DEALS_SQL)).mappings()]
    products = [dict(row) for row in conn.execute(text(PRODUCTS_SQL), {"archived": False}).mappings()]
    company = dict(conn.execute(text(COMPANY_SQL)).mappings().one())
    if not deals or not products:
        return
    plans = _plans(deals, products, lambda deal: timezones.today_in(deal["time_zone"], now))
    # Numbers follow the order the quotes were made in, as they would have been given.
    plans.sort(key=lambda plan: (plan["created"], plan["deal"]["id"]))
    for i, plan in enumerate(plans):
        number = format_number(company["quote_prefix"], next_number(conn, QUOTE))
        _insert(conn, plan, number, company, PEOPLE[i % len(PEOPLE)])
