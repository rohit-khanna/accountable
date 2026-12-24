"""What one money feature, such as quotes, plugs into the app. Each feature fills in the FEATURE in its own
feature.py, and money/plug_in.py hands every feature's pieces to the app, so a feature edits only its own folder."""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime

from fastapi import APIRouter
from sqlalchemy import Connection, Table

from ..hooks import DealClosed, DeleteBlocker, SaveCheck
from ..search import Finder

Seed = Callable[[Connection, datetime | None], None]


@dataclass
class Feature:
    routers: list[APIRouter] = field(default_factory=list)
    # Groups of results for the search box, in the order it shows them.
    search_groups: dict[str, Finder] = field(default_factory=dict)
    # The friendly message for each field that pydantic checks itself.
    friendly: dict[str, str] = field(default_factory=dict)
    delete_blockers: list[DeleteBlocker] = field(default_factory=list)
    deal_closed: list[DealClosed] = field(default_factory=list)
    deal_checks: list[SaveCheck] = field(default_factory=list)
    organization_checks: list[SaveCheck] = field(default_factory=list)
    # The feature's tables, children before parents, so `npm run seed` can clear them before the CRM's.
    tables: list[Table] = field(default_factory=list)
    # Loads the feature's sample data, after the CRM, products, company settings and the features before it.
    seed: Seed | None = None
