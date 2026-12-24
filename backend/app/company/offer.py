"""What company settings offer other areas through the shared hooks. See backend/app/hooks.py."""

from ..hooks import Hooks
from .records import get_settings


def offer(hooks: Hooks) -> None:
    hooks.lookups.company = get_settings
