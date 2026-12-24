import threading

import pytest
from sqlalchemy import delete

from backend.app.db import get_engine
from backend.app.money.numbers import INVOICE, QUOTE, format_number, next_number
from backend.app.money.tables import document_counters


def take(kind):
    with get_engine().begin() as conn:
        return next_number(conn, kind)


def test_numbers_come_in_order_and_each_kind_counts_alone():
    assert [take(QUOTE), take(QUOTE), take(INVOICE), take(QUOTE)] == [1, 2, 1, 3]


def test_a_failed_request_gives_its_number_back():
    take(QUOTE)
    with pytest.raises(RuntimeError), get_engine().begin() as conn:
        next_number(conn, QUOTE)
        raise RuntimeError("the save failed")
    assert take(QUOTE) == 2


def test_numbers_start_again_after_the_counters_are_deleted():
    take(QUOTE)
    with get_engine().begin() as conn:
        conn.execute(delete(document_counters))
    assert take(QUOTE) == 1
    assert take(QUOTE) == 2


def test_two_requests_at_once_get_different_numbers_with_no_gap():
    numbers = []
    threads = [threading.Thread(target=lambda: numbers.append(take(QUOTE))) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(numbers) == [1, 2]


def test_the_format_keeps_the_prefix_and_grows_after_9999():
    assert format_number("QT-", 1) == "QT-0001"
    assert format_number("qt", 42) == "qt0042"
    assert format_number("QT-", 9999) == "QT-9999"
    assert format_number("Q-", 10000) == "Q-10000"
