"""Document numbers: a prefix and a sequence, such as QT-0001, with no gaps or repeats."""

from sqlalchemy import Connection, insert, update

from .tables import document_counters

QUOTE = "quote"
INVOICE = "invoice"
KINDS = (QUOTE, INVOICE)
# Numbers are padded to four digits, and grow to five after 9999.
DIGITS = 4


def next_number(conn: Connection, kind: str) -> int:
    """The next number for a kind of document, inside the request's transaction.
    The UPDATE locks the kind's row until the request is saved, so two requests never get the same number,
    and a request that fails rolls the number back, so none is lost."""
    query = (
        update(document_counters)
        .where(document_counters.c.kind == kind)
        .values(last_number=document_counters.c.last_number + 1)
        .returning(document_counters.c.last_number)
    )
    number = conn.execute(query).scalar()
    if number is None:
        # `npm run empty` deletes the counters too, so the first number after it starts the kind's row.
        # Two requests doing this at once collide on the key, and one is told to try again.
        conn.execute(insert(document_counters).values(kind=kind, last_number=1))
        number = 1
    return number


def format_number(prefix: str, number: int) -> str:
    return f"{prefix}{number:0{DIGITS}d}"
