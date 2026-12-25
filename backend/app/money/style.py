"""How quotes and invoices look: the design, the accent color and the logo, chosen in the Documents panel."""

import io
import re

from PIL import Image, UnidentifiedImageError
from sqlalchemy import Connection, select

from .. import timezones
from ..records import ApiError, not_found
from .document import DocumentStyle
from .tables import STYLE_ID, document_style

DESIGNS = ("classic", "bold", "minimal")
DEFAULT_DESIGN = "classic"
DEFAULT_ACCENT = "#036B50"

HEX_COLOR = re.compile(r"^#[0-9A-Fa-f]{6}$")
# WCAG AA for normal text.
MIN_CONTRAST = 4.5

MAX_LOGO_BYTES = 1024 * 1024
MAX_LOGO_SIDE = 4000
# What Pillow calls each format it may take, and the type it is served as.
LOGO_TYPES = {"PNG": "image/png", "JPEG": "image/jpeg"}

ACCENT_MESSAGE = "Choose a color with a contrast of at least 4.5 to 1 against white, such as #036B50."
LOGO_TYPE_MESSAGE = "Upload a PNG or JPEG file."
LOGO_SIZE_MESSAGE = "Upload a logo of 1 MB or less."
LOGO_SIDE_MESSAGE = "Upload a logo no more than 4,000 px wide or tall."


def _channel(value: int) -> float:
    """One color channel as WCAG's relative luminance needs it: from 0 to 255 to its linear light."""
    c = value / 255
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def contrast_with_white(color: str) -> float:
    """The WCAG contrast ratio of a color written as #RRGGBB against white, from 1 to 21."""
    red, green, blue = (int(color[i : i + 2], 16) for i in (1, 3, 5))
    luminance = 0.2126 * _channel(red) + 0.7152 * _channel(green) + 0.0722 * _channel(blue)
    # White's luminance is 1. Each side gets 0.05 for the light around the screen, as WCAG asks.
    return 1.05 / (luminance + 0.05)


def check_accent(color: str) -> str:
    if not isinstance(color, str) or not HEX_COLOR.match(color) or contrast_with_white(color) < MIN_CONTRAST:
        raise ValueError(ACCENT_MESSAGE)
    return color.upper()


def check_logo(data: bytes) -> str:
    """The logo's type, after looking at what the file holds, whatever its name says. Refuses anything else."""
    if len(data) > MAX_LOGO_BYTES:
        raise ApiError(422, LOGO_SIZE_MESSAGE, "logo")
    try:
        image = Image.open(io.BytesIO(data))
        kind = image.format
        width, height = image.size
        if kind not in LOGO_TYPES:
            raise ApiError(422, LOGO_TYPE_MESSAGE, "logo")
        if max(width, height) > MAX_LOGO_SIDE:
            raise ApiError(422, LOGO_SIDE_MESSAGE, "logo")
        # The sizes are known to be small now, so reading every pixel is safe. A broken file fails here.
        image.load()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as error:
        raise ApiError(422, LOGO_TYPE_MESSAGE, "logo") from error
    return LOGO_TYPES[kind]


def _row(conn: Connection):
    row = conn.execute(select(document_style).where(document_style.c.id == STYLE_ID)).mappings().first()
    if row is None:
        raise not_found("document style")
    return row


def get_style(conn: Connection, _style_id: int = STYLE_ID) -> dict:
    """The Documents panel's values, without the logo's bytes. The id is taken so this can load the latest after
    a refused save, as other records do."""
    row = _row(conn)
    return {
        "id": row["id"],
        "design": row["design"],
        "accent": row["accent"],
        "has_logo": row["logo"] is not None,
        "logo": _logo_token(row),
        "version": row["version"],
        "changed_at": timezones.utc_iso(row["changed_at"]),
        "added_by": row["added_by"],
        "changed_by": row["changed_by"],
    }


def _logo_token(row) -> str | None:
    # The version changes with every save, so the browser fetches a new logo only after one.
    return str(row["version"]) if row["logo"] is not None else None


def document_style_for(conn: Connection) -> DocumentStyle:
    """The style every document is drawn in."""
    row = _row(conn)
    return {"design": row["design"], "accent": row["accent"], "logo": _logo_token(row)}


def logo_bytes(conn: Connection) -> tuple[bytes, str] | None:
    row = _row(conn)
    return (row["logo"], row["logo_type"]) if row["logo"] is not None else None
