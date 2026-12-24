from sqlalchemy import Column, Integer, MetaData, Table, func, insert, select

from backend.app.money.feature import Feature
from backend.app.money.numbers import INVOICE, QUOTE, next_number
from backend.app.money.sample_data import clear
from backend.app.money.tables import document_counters

records = Table("test_money_records", MetaData(), Column("id", Integer, primary_key=True))


def test_clear_empties_every_feature_table_and_restarts_the_numbers(conn):
    records.create(conn)
    conn.execute(insert(records), [{"id": 1}, {"id": 2}])
    next_number(conn, QUOTE)
    next_number(conn, QUOTE)

    clear(conn, [Feature(tables=[records]), Feature()])

    assert conn.execute(select(func.count()).select_from(records)).scalar() == 0
    counters = dict(conn.execute(select(document_counters.c.kind, document_counters.c.last_number)).all())
    assert counters == {QUOTE: 0, INVOICE: 0}
    assert next_number(conn, QUOTE) == 1
