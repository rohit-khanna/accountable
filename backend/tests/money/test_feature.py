"""A feature fills in only its own feature.py, and the money area hands its pieces to the app."""

from fastapi import APIRouter

from backend.app.hooks import DeleteBlocker, Hooks
from backend.app.main import app
from backend.app.money import plug_in, sample_data
from backend.app.money.feature import Feature
from backend.app.money.plug_in import FEATURES


def make_feature():
    router = APIRouter(prefix="/test-feature")

    @router.get("")
    def read():
        return {"ok": True}

    def find(_conn, _key):
        return {"total": 0, "results": []}

    seeded = []
    return Feature(
        routers=[router],
        search_groups={"test_records": find},
        friendly={"test_field": "Enter a test value."},
        delete_blockers=[DeleteBlocker("test", "tests", lambda *_args: 0)],
        deal_closed=[lambda *_args: None],
        deal_checks=[lambda *_args: None],
        organization_checks=[lambda *_args: None],
        seed=lambda _conn, _now: seeded.append(1),
    ), seeded


def test_every_piece_of_a_feature_is_handed_to_the_app():
    feature, _seeded = make_feature()
    hooks = Hooks()
    plug_in.plug_in(hooks, [feature])

    assert hooks.delete_blockers == feature.delete_blockers
    assert hooks.deal_closed == feature.deal_closed
    assert hooks.deal_checks == feature.deal_checks
    assert hooks.organization_checks == feature.organization_checks
    assert feature.routers[0] in plug_in.routers([feature])
    assert plug_in.search_groups([feature]) == feature.search_groups
    assert plug_in.friendly([feature])["test_field"] == "Enter a test value."


def test_quotes_invoices_and_bills_are_plugged_in_already():
    assert len(FEATURES) == 3 and all(isinstance(feature, Feature) for feature in FEATURES)
    assert "/api/money/totals" in app.openapi()["paths"]


def test_sample_data_runs_in_order_and_skips_a_feature_without_any(conn):
    order = []
    first = Feature(seed=lambda _conn, _now: order.append("quotes"))
    second = Feature(seed=lambda _conn, _now: order.append("bills"))
    sample_data.seed(conn, None, [first, Feature(), second])
    assert order == ["quotes", "bills"]
