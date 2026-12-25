"""What quotes plug into the app."""

from ...hooks import DeleteBlocker
from ..feature import Feature
from .listeners import count_quotes, decline_open_quotes
from .routes import router
from .sample_data import seed
from .schemas import FRIENDLY
from .search import SEARCH_GROUPS
from .tables import quote_lines, quotes

FEATURE = Feature(
    routers=[router],
    search_groups=SEARCH_GROUPS,
    friendly=FRIENDLY,
    delete_blockers=[DeleteBlocker("quote", "quotes", count_quotes)],
    deal_closed=[decline_open_quotes],
    tables=[quote_lines, quotes],
    seed=seed,
)
