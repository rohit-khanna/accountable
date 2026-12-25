"""Two people at the same moment: numbers stay in order, and a deal never gets two accepted quotes."""

import threading

from ...conftest import JANE, OMAR, client_for
from .conftest import Quotes


def at_once(*calls):
    """Run each call in its own thread, all at once, and return their replies in order."""
    replies = [None] * len(calls)

    def run(index, call):
        replies[index] = call()

    threads = [threading.Thread(target=run, args=(i, call)) for i, call in enumerate(calls)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return replies


def test_two_quotes_created_at_once_get_different_numbers_with_no_gap(acme):
    jane, omar = Quotes(client_for(JANE)), Quotes(client_for(OMAR))
    deal_id = acme["deal"]["id"]
    replies = at_once(lambda: jane.create(deal_id, []), lambda: omar.create(deal_id, []))
    assert [reply.status_code for reply in replies] == [201, 201]
    assert sorted(reply.json()["number"] for reply in replies) == ["QT-0001", "QT-0002"]


def test_two_accepts_at_once_leave_one_accepted_quote(q, acme):
    first = q.done(q.made(acme["deal"]["id"], [q.line(acme["seat"])]), "send")
    second = q.done(q.made(acme["deal"]["id"], [q.line(acme["training"])]), "send")
    jane, omar = Quotes(client_for(JANE)), Quotes(client_for(OMAR))

    replies = at_once(lambda: jane.act(first, "accept"), lambda: omar.act(second, "accept"))

    assert sorted(reply.status_code for reply in replies) == [200, 409]
    refused = next(reply for reply in replies if reply.status_code == 409)
    assert refused.json()["detail"] == "Acme renewal is Won, so this quote can't be accepted."
    statuses = sorted(q.quote(quote["id"])["status"] for quote in (first, second))
    assert statuses == ["accepted", "declined"]
