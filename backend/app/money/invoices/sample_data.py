"""The invoices' sample data: invoices and payments for the won deals of the last 12 months, so every panel and
chart looks full from the first visit. Runs after the CRM, products and company settings."""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert

from ... import timezones
from ...hooks import hooks
from ...sample import PEOPLE
from ..amounts import tax_cents
from ..numbers import INVOICE, format_number, next_number
from . import rules
from .rules import CENTS_PER_DOLLAR
from .tables import invoice_lines, invoice_payments, invoices

DAYS_BACK = 366
# How many of the newest won deals are billed in two stages, with the second stage still a draft.
DRAFT_STAGES = 2
# Every few deals, an older one is billed in two stages, both issued.
STAGED_EVERY = 4
# The share of the value billed by the first of two stages.
FIRST_STAGE_SHARE = 0.5
# A part paid invoice has about this share paid.
PART_PAID_SHARE = 0.4
# How often a paid invoice is paid in two payments rather than one.
TWO_PAYMENTS_CHANCE = 0.4
STAGE_GAP_DAYS = 30
ISSUE_HOUR = 10
# A made-up reference for the methods that have one.
REFERENCES = {"bank_transfer": "TR-{:05d}", "check": "Check {:d}"}


class Invoice:
    """One sample invoice before it is saved."""

    def __init__(self, deal: dict, subtotal: int, issue_date: date | None, status: str):
        self.deal = deal
        self.subtotal = subtotal
        self.issue_date = issue_date
        self.status = status
        self.lines: list[dict] = []
        self.payments: list[tuple[date, int]] = []


def _lines(rng: random.Random, products: list[dict], subtotal: int) -> list[dict]:
    """One or two lines from the price list, with the last line's price set so the lines add up exactly."""
    first = rng.choice(products)
    last = rng.choice([product for product in products if product is not first])
    quantity = min(rng.randint(1, 10), int(subtotal * 0.6) // first["price_cents"])
    lines = []
    if quantity >= 1:
        lines.append({**_line(first), "quantity": quantity})
    rest = subtotal - quantity * first["price_cents"] if quantity >= 1 else subtotal
    lines.append({**_line(last), "quantity": 1, "unit_price_cents": rest})
    return lines


def _line(product: dict) -> dict:
    return {
        "product_id": product["id"],
        "name": product["name"],
        "description": product["description"],
        "unit_price_cents": product["price_cents"],
    }


def _plan(conn: Connection, now: datetime) -> list[Invoice]:
    """Which invoices each won deal of the last 12 months gets, with their subtotals and issue dates."""
    deals = [
        deal
        for deal in hooks.lookups.won_deals(conn)
        if deal["actual_close_date"] >= timezones.today_in(deal["time_zone"], now) - timedelta(days=DAYS_BACK)
    ]
    planned: list[Invoice] = []
    for i, deal in enumerate(deals):
        value = deal["value"] * CENTS_PER_DOLLAR
        closed = deal["actual_close_date"]
        is_newest = i >= len(deals) - DRAFT_STAGES
        if not is_newest and i % STAGED_EVERY != 1:
            planned.append(Invoice(deal, value, closed, rules.ISSUED))
            continue
        first = round(value * FIRST_STAGE_SHARE)
        planned.append(Invoice(deal, first, closed, rules.ISSUED))
        second_date = closed + timedelta(days=STAGE_GAP_DAYS)
        is_draft = is_newest or second_date > timezones.today_in(deal["time_zone"], now)
        planned.append(
            Invoice(deal, value - first, None if is_draft else second_date, rules.DRAFT if is_draft else rules.ISSUED)
        )
    if planned:
        # One invoice issued by mistake and voided, on the oldest deal. Void invoices don't count to its value.
        oldest = planned[0]
        planned.append(Invoice(oldest.deal, oldest.subtotal, oldest.issue_date, rules.VOID))
    return planned


def _payments(rng: random.Random, invoices_due: list[tuple[Invoice, date, int, date]], now: datetime) -> None:
    """Most invoices are paid in one or two payments. Of those not yet due, every other one is unpaid or part paid.
    One overdue invoice in each group of days late is kept unpaid or part paid, so every group shows."""
    kept_groups: set[str] = set()
    not_due = 0
    for invoice, issued_on, total, due in invoices_due:
        zone = invoice.deal["time_zone"]
        today = timezones.today_in(zone, now)
        group = rules.aging_group(due, zone, now)
        if group == "not_due":
            not_due += 1
            share = (0, PART_PAID_SHARE)[not_due % 2]
        elif group not in kept_groups:
            kept_groups.add(group)
            share = PART_PAID_SHARE if len(kept_groups) % 2 else 0
        else:
            share = 1
        if share == 0:
            continue
        amount = total if share == 1 else round(total * share)
        latest = min(due, today)
        span = max((latest - issued_on).days, 0)
        if share == 1 and amount > 1 and rng.random() < TWO_PAYMENTS_CHANCE:
            half = amount // 2
            invoice.payments.append((issued_on + timedelta(days=rng.randint(0, span // 2)), half))
            invoice.payments.append((issued_on + timedelta(days=rng.randint(span // 2, span)), amount - half))
        else:
            invoice.payments.append((issued_on + timedelta(days=rng.randint(0, span)), amount))
        if share == 1:
            invoice.status = rules.PAID


def seed(conn: Connection, now: datetime | None = None) -> None:
    now = now or timezones.utc_now()
    rng = random.Random(11)
    company = hooks.lookups.company(conn)
    products = hooks.lookups.active_products(conn)
    planned = _plan(conn, now)
    rate = company["tax_rate_thousandths"]
    for invoice in planned:
        invoice.lines = _lines(rng, products, invoice.subtotal)

    issued = sorted((inv for inv in planned if inv.issue_date is not None), key=lambda inv: inv.issue_date or date.min)
    terms = timedelta(days=company["payment_terms_days"])
    _payments(
        rng,
        [
            (inv, issued_on, inv.subtotal + tax_cents(inv.subtotal, rate), issued_on + terms)
            for inv in issued
            if inv.status == rules.ISSUED and (issued_on := inv.issue_date) is not None
        ],
        now,
    )

    methods = list(rules.PAYMENT_METHODS)
    for n, invoice in enumerate([*issued, *(inv for inv in planned if inv.issue_date is None)]):
        _save(conn, invoice, company, PEOPLE[n % len(PEOPLE)], methods, now)


def _save(conn: Connection, invoice: Invoice, company: dict, person: str, methods: list[str], now: datetime) -> None:
    deal = invoice.deal
    zone = deal["time_zone"]
    values: dict = {
        "deal_id": deal["id"],
        "organization_id": deal["organization_id"],
        "status": invoice.status,
        "subtotal_cents": invoice.subtotal,
        "added_by": person,
        "changed_by": person,
    }
    if invoice.issue_date is None:
        values["created_at"] = now.replace(tzinfo=None)
    else:
        # Numbered in date order, as they would have been.
        number = format_number(company["invoice_prefix"], next_number(conn, INVOICE))
        rate = company["tax_rate_thousandths"]
        tax = tax_cents(invoice.subtotal, rate)
        values |= {
            "created_at": timezones.to_utc_naive(datetime.combine(invoice.issue_date, time(ISSUE_HOUR)), zone),
            "number": number,
            "number_key": number.casefold(),
            "issue_date": invoice.issue_date,
            "due_date": invoice.issue_date + timedelta(days=company["payment_terms_days"]),
            "tax_label": company["tax_label"],
            "tax_rate_thousandths": rate,
            "tax_cents": tax,
            "total_cents": invoice.subtotal + tax,
            "company_name": company["name"],
            "company_address": company["address"],
            "company_email": company["email"],
            "company_phone": company["phone"],
            "organization_name": deal["organization_name"],
            "deal_name": deal["name"],
        }
    invoice_id = conn.execute(insert(invoices).values(**values).returning(invoices.c.id)).scalar_one()
    conn.execute(
        insert(invoice_lines),
        [{**line, "invoice_id": invoice_id, "position": i} for i, line in enumerate(invoice.lines)],
    )
    for paid_on, amount in invoice.payments:
        # Every method is used in turn.
        methods.append(methods.pop(0))
        conn.execute(
            insert(invoice_payments).values(
                invoice_id=invoice_id,
                paid_on=paid_on,
                amount_cents=amount,
                method=methods[-1],
                reference=REFERENCES.get(methods[-1], "").format(invoice_id) or None,
                created_at=timezones.to_utc_naive(datetime.combine(paid_on, time(ISSUE_HOUR)), zone),
                added_by=person,
                changed_by=person,
            )
        )
