"""A search group can find records by a column other than the name, such as a number."""

from sqlalchemy import Column, Integer, MetaData, String, Table, insert, select

from backend.app.search import find_by_name

numbered = Table(
    "numbered_records",
    MetaData(),
    Column("id", Integer, primary_key=True),
    Column("name_key", String, nullable=False),
    Column("number_key", String, nullable=False),
)


def test_a_group_finds_a_record_by_its_number(conn):
    numbered.create(conn)
    conn.execute(
        insert(numbered),
        [{"name_key": "acme", "number_key": "qt-0042"}, {"name_key": "qt-0042 copy", "number_key": "qt-0007"}],
    )
    query = select(numbered.c.id, numbered.c.number_key)
    found = find_by_name(conn, numbered, query, "0042", numbered.c.number_key)
    assert found == {"total": 1, "results": [{"id": 1, "number_key": "qt-0042"}]}
    # Without a column, the name is searched, as for every group today.
    assert find_by_name(conn, numbered, query, "0042")["results"] == [{"id": 2, "number_key": "qt-0007"}]
