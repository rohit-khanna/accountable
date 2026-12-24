"""Hands every money feature's pieces to the app, in the order quotes, invoices, bills."""

from fastapi import APIRouter

from ..hooks import Hooks
from ..search import Finder
from . import routes, tables  # noqa: F401  (loads the area's tables onto the metadata)
from .bills.feature import FEATURE as BILLS
from .feature import Feature
from .invoices.feature import FEATURE as INVOICES
from .quotes.feature import FEATURE as QUOTES
from .schemas import FRIENDLY as MONEY_FRIENDLY

FEATURES = [QUOTES, INVOICES, BILLS]


def plug_in(hooks: Hooks, features: list[Feature] = FEATURES) -> None:
    for feature in features:
        hooks.delete_blockers.extend(feature.delete_blockers)
        hooks.deal_closed.extend(feature.deal_closed)
        hooks.deal_checks.extend(feature.deal_checks)
        hooks.organization_checks.extend(feature.organization_checks)


def routers(features: list[Feature] = FEATURES) -> list[APIRouter]:
    return [routes.router, *(router for feature in features for router in feature.routers)]


def search_groups(features: list[Feature] = FEATURES) -> dict[str, Finder]:
    return {kind: find for feature in features for kind, find in feature.search_groups.items()}


def friendly(features: list[Feature] = FEATURES) -> dict[str, str]:
    merged = dict(MONEY_FRIENDLY)
    for feature in features:
        merged.update(feature.friendly)
    return merged
