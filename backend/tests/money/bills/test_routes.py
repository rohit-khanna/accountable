import pytest

from backend.tests.conftest import client_for


def test_a_bill_can_be_added_edited_marked_paid_and_unpaid(api, client, bills):
    supplier = bills.supplier(time_zone="America/Los_Angeles")
    bill = bills.add(supplier["id"], notes="  25 seats  ")
    assert bill["supplier_name"] == "Cloudnine Software" and bill["time_zone"] == "America/Los_Angeles"
    assert bill["total_cents"] == 86250 and bill["status"] == "unpaid" and bill["notes"] == "25 seats"
    assert bill["added_by"] == bill["changed_by"] == "jane.doe@example.com"

    edited = api.ok(
        client.put(f"/api/bills/{bill['id']}", json={**bills.body(supplier["id"], tax_cents=0), "version": 1})
    )
    assert edited["total_cents"] == 80000 and edited["version"] == 2

    paid = bills.paid(edited)
    assert paid["status"] == "paid" and paid["paid_date"] == "2026-12-01"
    unpaid = api.ok(client.post(f"/api/bills/{bill['id']}/unpaid", json={"version": paid["version"]}))
    assert unpaid["status"] == "unpaid" and unpaid["paid_date"] is None
    assert api.get(f"/bills/{bill['id']}")["version"] == 4


def test_the_list_and_its_totals(api, bills):
    supplier = bills.supplier()
    bills.add(supplier["id"], number="A", due_date="2026-12-09")  # overdue on December 10
    bills.add(supplier["id"], number="B", due_date="2026-12-10")
    bills.paid(bills.add(supplier["id"], number="C"))
    found = api.get("/bills")
    assert [b["number"] for b in found["bills"]] == ["C", "B", "A"]  # by due date, newest first
    assert [b["status"] for b in found["bills"]] == ["paid", "unpaid", "overdue"]
    assert found["totals"] == {
        "unpaid": {"total_cents": 172500, "count": 2},
        "overdue": {"total_cents": 86250, "count": 1},
        "paid_12_months": {"total_cents": 86250, "count": 1},
    }


def test_the_list_for_one_supplier(api, bills):
    first = bills.supplier()
    second = bills.supplier("Wayfare Travel")
    bills.add(first["id"])
    bills.add(second["id"], number="WT-1")
    assert [b["number"] for b in api.get(f"/bills?organization_id={second['id']}")["bills"]] == ["WT-1"]


def test_suppliers_are_organizations_of_type_supplier_or_both(api, bills):
    api.org("Acme Corp")
    bills.supplier()
    api.org("Stark Supplies", type="both")
    assert [o["name"] for o in api.get("/bills/suppliers")] == ["Cloudnine Software", "Stark Supplies"]


@pytest.mark.parametrize("number", ["CN-1001", "cn-1001", "  CN-1001 "])
def test_a_number_used_twice_by_one_supplier_is_refused(client, bills, number):
    supplier = bills.supplier()
    bills.add(supplier["id"])
    r = client.post("/api/bills", json=bills.body(supplier["id"], number=number))
    assert r.status_code == 409
    assert r.json() == {"detail": "Cloudnine Software already has a bill numbered CN-1001.", "field": "number"}


def test_another_supplier_can_use_the_same_number(bills):
    bills.add(bills.supplier()["id"])
    assert bills.add(bills.supplier("Wayfare Travel")["id"])["number"] == "CN-1001"


def test_a_number_used_twice_is_refused_on_edit(client, bills):
    supplier = bills.supplier()
    bills.add(supplier["id"])
    second = bills.add(supplier["id"], number="CN-1002")
    r = client.put(f"/api/bills/{second['id']}", json={**bills.body(supplier["id"]), "version": 1})
    assert r.status_code == 409 and r.json()["field"] == "number"


def test_editing_a_bill_keeps_its_own_number(api, client, bills):
    supplier = bills.supplier()
    bill = bills.add(supplier["id"])
    api.ok(client.put(f"/api/bills/{bill['id']}", json={**bills.body(supplier["id"], number="cn-1001"), "version": 1}))


@pytest.mark.parametrize("org_type", ["customer", None])
def test_a_bill_from_a_customer_or_a_missing_organization_is_refused(api, client, bills, org_type):
    org_id = api.org("Acme Corp")["id"] if org_type else 999
    r = client.post("/api/bills", json=bills.body(org_id))
    assert r.status_code == 422
    assert r.json() == {"detail": "Pick a supplier from the list.", "field": "organization_id"}


def test_a_bill_from_an_organization_of_both_types_is_allowed(api, bills):
    assert bills.add(api.org("Stark Supplies", type="both")["id"])["status"] == "unpaid"


def test_a_due_date_before_the_bill_date_is_refused(client, bills):
    r = client.post("/api/bills", json=bills.body(bills.supplier()["id"], due_date="2026-11-19"))
    assert r.status_code == 422
    assert r.json() == {"detail": "The due date can't be before the bill date.", "field": "due_date"}


def test_a_due_date_on_the_bill_date_is_allowed(bills):
    assert bills.add(bills.supplier()["id"], due_date="2026-11-20")["due_date"] == "2026-11-20"


@pytest.mark.parametrize(
    ("fields", "field", "message"),
    [
        ({"amount_cents": 0}, "amount_cents", "Enter an amount of more than $0.00."),
        ({"amount_cents": 100_000_001}, "amount_cents", "Enter an amount of $1,000,000.00 or less."),
        ({"amount_cents": 49.5}, "amount_cents", "Enter an amount in dollars and cents, such as 49.50."),
        ({"tax_cents": -1}, "tax_cents", "Enter an amount in dollars and cents, such as 49.50."),
        ({"tax_cents": 100_000_001}, "tax_cents", "Enter an amount of $1,000,000.00 or less."),
        ({"number": "  "}, "number", "Enter the bill number."),
        ({"number": "X" * 51}, "number", "Enter a bill number of 50 characters or less."),
        ({"category": "food"}, "category", "Pick a category."),
        ({"bill_date": None}, "bill_date", "Enter the bill date."),
    ],
)
def test_bad_fields_are_refused(client, bills, fields, field, message):
    r = client.post("/api/bills", json=bills.body(bills.supplier()["id"], **fields))
    assert r.status_code == 422
    assert r.json()["errors"][field] == message


def test_the_top_amounts_are_allowed(bills):
    bill = bills.add(bills.supplier()["id"], amount_cents=100_000_000, tax_cents=100_000_000)
    assert bill["total_cents"] == 200_000_000


def test_tax_is_zero_unless_given(client, api, bills):
    body = bills.body(bills.supplier()["id"])
    del body["tax_cents"]
    assert api.ok(client.post("/api/bills", json=body), 201)["tax_cents"] == 0


@pytest.mark.parametrize(
    ("paid_date", "message"),
    [
        ("2026-12-11", "The paid date can't be in the future."),
        ("2026-11-19", "The paid date can't be before the bill date."),
    ],
)
def test_a_paid_date_in_the_future_or_before_the_bill_date_is_refused(client, bills, paid_date, message):
    bill = bills.add(bills.supplier()["id"])
    r = client.post(f"/api/bills/{bill['id']}/paid", json={"paid_date": paid_date, "version": 1})
    assert r.status_code == 422 and r.json() == {"detail": message, "field": "paid_date"}


def test_the_paid_date_can_be_today_or_the_bill_date(bills):
    first = bills.add(bills.supplier()["id"])
    assert bills.paid(first, "2026-12-10")["status"] == "paid"
    second = bills.add(bills.supplier("Wayfare Travel")["id"])
    assert bills.paid(second, "2026-11-20")["status"] == "paid"


def test_today_for_the_paid_date_is_in_the_suppliers_zone(bills):
    """At 15:00 UTC on December 10 it is already December 11 in Tokyo."""
    bill = bills.add(bills.supplier(time_zone="Asia/Tokyo")["id"])
    assert bills.paid(bill, "2026-12-11")["paid_date"] == "2026-12-11"


def test_a_paid_bill_cant_be_edited_or_paid_again(client, bills):
    supplier = bills.supplier()
    paid = bills.paid(bills.add(supplier["id"]))
    r = client.put(f"/api/bills/{paid['id']}", json={**bills.body(supplier["id"]), "version": paid["version"]})
    assert r.status_code == 409 and r.json()["detail"] == "Mark this bill unpaid before you edit it."
    again = client.post(f"/api/bills/{paid['id']}/paid", json={"paid_date": "2026-12-02", "version": paid["version"]})
    assert again.status_code == 409 and again.json()["detail"] == "This bill is already paid."


def test_an_edit_or_a_payment_on_an_old_version_is_refused(client, api, bills):
    supplier = bills.supplier()
    bill = bills.add(supplier["id"])
    api.ok(client.put(f"/api/bills/{bill['id']}", json={**bills.body(supplier["id"]), "version": 1}))
    r = client.put(f"/api/bills/{bill['id']}", json={**bills.body(supplier["id"]), "version": 1})
    assert r.status_code == 409 and r.json()["latest"]["version"] == 2
    paid = client.post(f"/api/bills/{bill['id']}/paid", json={"paid_date": "2026-12-01", "version": 1})
    assert paid.status_code == 409


def test_marking_an_unpaid_bill_unpaid_changes_nothing(api, client, bills):
    bill = bills.add(bills.supplier()["id"])
    assert api.ok(client.post(f"/api/bills/{bill['id']}/unpaid", json={"version": 1}))["version"] == 1


def test_a_bill_cant_be_deleted(client, bills):
    bill = bills.add(bills.supplier()["id"])
    assert client.delete(f"/api/bills/{bill['id']}").status_code == 405
    assert client.get(f"/api/bills/{bill['id']}").status_code == 200


def test_a_missing_bill_is_not_found(client):
    assert client.get("/api/bills/99").json()["detail"] == "This bill doesn't exist. It may have been deleted."


def test_signed_out_requests_are_refused(bills):
    bill = bills.add(bills.supplier()["id"])
    signed_out = client_for(None)
    for method, path in [("get", "/api/bills"), ("get", "/api/bills/dashboard"), ("get", f"/api/bills/{bill['id']}")]:
        assert getattr(signed_out, method)(path).status_code == 401
    assert (
        signed_out.post(f"/api/bills/{bill['id']}/paid", json={"paid_date": "2026-12-01", "version": 1}).status_code
        == 401
    )
