from datetime import timedelta

import pytest

from backend.app import timezones
from backend.app.company.sample_data import APP_NAME, SAMPLE, seed
from backend.app.company.schemas import (
    EMAIL_MESSAGE,
    INVOICE_PREFIX_MESSAGE,
    QUOTE_PREFIX_MESSAGE,
    TAX_RATE_MESSAGE,
    TERMS_MESSAGE,
)
from backend.app.sample import PEOPLE

from ..conftest import JANE, NOW, client_for

CHANGED = "This record has changed since you opened it."
PATH = "/api/company-settings"


def body(settings: dict, **fields) -> dict:
    """What the page sends: every field, with some changed, and the version it opened with."""
    keys = ["name", "address", "email", "phone", "tax_label", "tax_rate_thousandths", "payment_terms_days"]
    keys += ["quote_prefix", "invoice_prefix", "version"]
    return {**{key: settings[key] for key in keys}, **fields}


def save(api, **fields):
    return api.c.put(PATH, json=body(api.get("/company-settings"), **fields))


def refused(reply, field: str, message: str) -> None:
    assert reply.status_code == 422, reply.json()
    assert reply.json()["errors"][field] == message


def test_a_migrated_database_has_the_defaults(api):
    settings = api.get("/company-settings")
    assert settings["name"] == "My company"
    assert (settings["address"], settings["email"], settings["phone"], settings["tax_label"]) == (None,) * 4
    assert (settings["tax_rate_thousandths"], settings["payment_terms_days"]) == (0, 30)
    assert (settings["quote_prefix"], settings["invoice_prefix"]) == ("QT-", "INV-")
    assert settings["added_by"] == settings["changed_by"] == APP_NAME


def test_seed_loads_the_sample_company(api, conn):
    seed(conn, NOW)
    conn.commit()
    settings = api.get("/company-settings")
    assert {key: settings[key] for key in SAMPLE} == SAMPLE
    assert settings["changed_by"] == PEOPLE[0]
    assert settings["changed_at"] == timezones.utc_iso(NOW.replace(tzinfo=None))


def test_a_save_is_kept_for_everyone_and_marks_who_changed_it_and_when(api, omar, monkeypatch):
    later = NOW + timedelta(hours=2)
    monkeypatch.setattr(timezones, "utc_now", lambda: later)
    saved = api.ok(save(api, name="  Lumen Works  ", address="1 Main St\nBoston", tax_rate_thousandths=8_875))
    assert (saved["name"], saved["address"], saved["tax_rate_thousandths"]) == (
        "Lumen Works",
        "1 Main St\nBoston",
        8_875,
    )
    assert (saved["added_by"], saved["changed_by"], saved["version"]) == (APP_NAME, JANE, 2)
    assert saved["changed_at"] == timezones.utc_iso(later.replace(tzinfo=None))
    assert omar.get("/company-settings") == saved


def test_two_saves_in_a_row_each_send_the_latest_version(api):
    api.ok(save(api, name="First"))
    assert api.ok(save(api, name="Second"))["version"] == 3


def test_blank_optional_fields_are_kept_as_blank(api):
    saved = api.ok(save(api, address="  ", email="", phone=" ", tax_label=""))
    assert (saved["address"], saved["email"], saved["phone"], saved["tax_label"]) == (None,) * 4


def test_a_save_on_an_old_version_is_refused_with_the_latest(api, omar):
    opened = api.get("/company-settings")
    omar.ok(save(omar, name="Changed by Omar"))
    reply = api.c.put(PATH, json=body(opened, name="Changed by Jane"))
    assert reply.status_code == 409
    assert reply.json()["detail"] == CHANGED
    assert reply.json()["latest"]["name"] == "Changed by Omar"


def test_save_anyway_overwrites_the_other_change(api, omar):
    opened = api.get("/company-settings")
    omar.ok(save(omar, name="Changed by Omar"))
    saved = api.ok(api.c.put(PATH, json=body(opened, name="Changed by Jane", version=None)))
    assert (saved["name"], saved["changed_by"]) == ("Changed by Jane", JANE)


@pytest.mark.parametrize("days", [0, 365])
def test_payment_terms_at_either_end_are_taken(api, days):
    assert api.ok(save(api, payment_terms_days=days))["payment_terms_days"] == days


@pytest.mark.parametrize("days", [-1, 366, 400, 1.5, "30", True, None])
def test_payment_terms_out_of_range_are_refused(api, days):
    refused(save(api, payment_terms_days=days), "payment_terms_days", TERMS_MESSAGE)


@pytest.mark.parametrize("rate", [0, 8_875, 100_000])
def test_tax_rates_from_0_to_100_are_taken(api, rate):
    assert api.ok(save(api, tax_rate_thousandths=rate))["tax_rate_thousandths"] == rate


@pytest.mark.parametrize("rate", [-1, 100_001, 150_000, 8.875, "8875", None])
def test_tax_rates_out_of_range_are_refused(api, rate):
    refused(save(api, tax_rate_thousandths=rate), "tax_rate_thousandths", TAX_RATE_MESSAGE)


def test_a_rate_and_a_label_do_not_depend_on_each_other(api):
    api.ok(save(api, tax_label="VAT", tax_rate_thousandths=0))
    api.ok(save(api, tax_label=None, tax_rate_thousandths=5_000))


@pytest.mark.parametrize("name", ["", "   ", None, 42, True])
def test_a_company_name_is_required(api, name):
    refused(save(api, name=name), "name", "Enter a company name.")


@pytest.mark.parametrize(
    ("field", "limit", "message"),
    [
        ("name", 200, "Enter a company name of 200 characters or fewer."),
        ("address", 500, "Enter an address of 500 characters or fewer."),
        ("phone", 50, "Enter a phone number of 50 characters or fewer."),
        ("tax_label", 50, "Enter a tax label of 50 characters or fewer."),
    ],
)
def test_text_is_taken_up_to_its_limit_and_refused_over_it(api, field, limit, message):
    assert api.ok(save(api, **{field: "x" * limit}))[field] == "x" * limit
    refused(save(api, **{field: "x" * (limit + 1)}), field, message)


@pytest.mark.parametrize("email", ["billing", "billing@", "a b@example.com"])
def test_a_wrong_email_is_refused(api, email):
    refused(save(api, email=email), "email", EMAIL_MESSAGE)


@pytest.mark.parametrize("prefix", ["Q", "qt-", "INVOICE-26", "A1-B2", "  QT-  "])
def test_prefixes_of_letters_digits_and_hyphens_are_kept_as_typed(api, prefix):
    saved = api.ok(save(api, quote_prefix=prefix, invoice_prefix=prefix))
    assert saved["quote_prefix"] == saved["invoice_prefix"] == prefix.strip()


@pytest.mark.parametrize("prefix", ["", "QT 1", "QT_", "INVOICE-266", "QT#", None])
def test_other_prefixes_are_refused(api, prefix):
    reply = save(api, quote_prefix=prefix, invoice_prefix=prefix)
    refused(reply, "quote_prefix", QUOTE_PREFIX_MESSAGE)
    refused(reply, "invoice_prefix", INVOICE_PREFIX_MESSAGE)


def test_a_refused_save_changes_nothing(api):
    before = api.get("/company-settings")
    save(api, name="New name", payment_terms_days=400)
    assert api.get("/company-settings") == before


@pytest.mark.parametrize("method", ["get", "put"])
def test_signed_out_gets_nothing(method):
    assert getattr(client_for(None), method)(PATH).status_code == 401
