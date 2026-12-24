"""Working out a document's amounts. Every amount is in whole cents, and only the backend works them out."""

from collections.abc import Iterable

# 100%, in thousandths of a percent, the unit the company settings keep the tax rate in.
WHOLE_PERCENT_THOUSANDTHS = 100_000


def line_amount(quantity: int, unit_price_cents: int) -> int:
    return quantity * unit_price_cents


def tax_cents(subtotal_cents: int, rate_thousandths: int) -> int:
    """The tax on a subtotal, rounded to the nearest cent with halves up. Adding half the divisor before the
    whole-number division does the rounding, so $10.10 at 5% is 50.5 cents, which becomes 51."""
    return (subtotal_cents * rate_thousandths + WHOLE_PERCENT_THOUSANDTHS // 2) // WHOLE_PERCENT_THOUSANDTHS


def totals(lines: Iterable[tuple[int, int]], rate_thousandths: int) -> dict:
    """Each line's amount, the subtotal, the tax and the total, for (quantity, unit price) pairs."""
    amounts = [line_amount(quantity, price) for quantity, price in lines]
    subtotal = sum(amounts)
    tax = tax_cents(subtotal, rate_thousandths)
    return {"amounts": amounts, "subtotal_cents": subtotal, "tax_cents": tax, "total_cents": subtotal + tax}
