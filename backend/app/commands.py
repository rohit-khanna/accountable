"""The commands that reset the data: `npm run seed` and `npm run empty`. Both ask first, unless it is SQLite.

Run as `python -m backend.app.commands seed` or `python -m backend.app.commands empty`.
"""

import sys
from collections.abc import Callable
from datetime import datetime

from sqlalchemy import Connection, delete

from .company import sample_data as company_sample_data
from .crm import sample_data as crm_sample_data
from .db import get_engine, metadata, migrate
from .money import sample_data as money_sample_data
from .products import sample_data as products_sample_data
from .sample import confirm_wipe
from .settings import database_url

WHAT_IS_DELETED = (
    "This deletes every organization, contact, deal, activity, product, quote, bill, invoice and payment in this "
    "database, for everyone,"
)


def seed(conn: Connection, now: datetime | None = None) -> None:
    """Replace every area's records with its sample data. Money's records point at the others', so they are
    cleared first and loaded last."""
    money_sample_data.clear(conn)
    crm_sample_data.seed(conn, now)
    products_sample_data.seed(conn, now)
    company_sample_data.seed(conn, now)
    money_sample_data.seed(conn, now)


def empty(conn: Connection) -> None:
    """Delete every area's records. The migrations' own table isn't one of them, so the tables stay as they are.
    The company settings and the document style always exist, so they go back to their defaults."""
    # Children before parents, so no row is left pointing at one that is gone.
    for table in reversed(metadata.sorted_tables):
        conn.execute(delete(table))
    company_sample_data.reset(conn)
    money_sample_data.reset_style(conn)


# For each command: the warning, what it does, and what it says once done.
COMMANDS: dict[str, tuple[str, Callable[[Connection], None], str]] = {
    "seed": (f"{WHAT_IS_DELETED}\nand loads the sample data instead:", seed, "Sample data loaded into"),
    "empty": (
        f"{WHAT_IS_DELETED}\nand sets the company settings back to their defaults:",
        empty,
        "Every record deleted from",
    ),
}


def main(args: list[str]) -> None:
    if len(args) != 1 or args[0] not in COMMANDS:
        sys.exit("Use: python -m backend.app.commands seed|empty")
    warning, run, done = COMMANDS[args[0]]
    if not confirm_wipe(database_url(), warning):
        sys.exit("\nStopped. Nothing was changed.")
    with get_engine().begin() as conn:
        migrate(conn)
        run(conn)
    print(f"{done} {get_engine().url.database}")


if __name__ == "__main__":
    main(sys.argv[1:])
