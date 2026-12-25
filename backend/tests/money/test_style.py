"""The Documents panel's checks: the accent's contrast and the logo's type and size."""

import base64
import io

import pytest
from PIL import Image

from backend.app.money import style
from backend.app.money.style import check_accent, check_logo, contrast_with_white
from backend.app.records import ApiError


def image(kind: str, size=(4, 3)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (3, 107, 80)).save(buffer, format=kind)
    return buffer.getvalue()


def test_contrast_against_white():
    assert contrast_with_white("#FFFFFF") == pytest.approx(1)
    assert contrast_with_white("#000000") == pytest.approx(21)
    assert contrast_with_white("#036B50") == pytest.approx(6.52, abs=0.01)
    # #767676 is the lightest grey that passes, at about 4.54 to 1, and #777777 just fails.
    assert check_accent("#767676") == "#767676"
    with pytest.raises(ValueError, match="at least 4.5 to 1"):
        check_accent("#777777")


@pytest.mark.parametrize("color", ["036B50", "#036B5", "#GGGGGG", "red", 12, None])
def test_a_bad_color_is_refused(color):
    with pytest.raises(ValueError, match="at least 4.5 to 1"):
        check_accent(color)


def test_a_png_and_a_jpeg_are_taken():
    assert check_logo(image("PNG")) == "image/png"
    assert check_logo(image("JPEG")) == "image/jpeg"


@pytest.mark.parametrize(
    "data",
    [
        b"just some text, renamed to logo.png",
        b'<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"></svg>',
        image("GIF"),
        image("PNG")[:40],
    ],
    ids=["text", "svg", "gif", "broken png"],
)
def test_anything_else_is_refused(data):
    with pytest.raises(ApiError, match="Upload a PNG or JPEG file."):
        check_logo(data)


def test_a_logo_over_1_mb_or_4000_px_is_refused(monkeypatch):
    data = image("PNG")
    # Padding after the image's end keeps it a valid PNG of exactly the size wanted.
    assert check_logo(data + b"\0" * (style.MAX_LOGO_BYTES - len(data))) == "image/png"
    with pytest.raises(ApiError, match="1 MB or less"):
        check_logo(data + b"\0" * (style.MAX_LOGO_BYTES - len(data) + 1))
    with pytest.raises(ApiError, match="4,000 px"):
        check_logo(image("PNG", (4001, 1)))


def test_the_documents_panel_saves_and_refuses(api):
    before = api.get("/money/document-style")
    assert (before["design"], before["accent"], before["has_logo"], before["logo"]) == (
        "classic",
        "#036B50",
        False,
        None,
    )
    logo = base64.b64encode(image("PNG")).decode()
    body = {"design": "bold", "accent": "#0d6e8f", "logo": logo, "version": before["version"]}
    saved = api.ok(api.c.put("/api/money/document-style", json=body))
    assert (saved["design"], saved["accent"], saved["has_logo"]) == ("bold", "#0D6E8F", True)
    served = api.c.get("/api/money/document-style/logo")
    assert (served.headers["content-type"], served.content) == ("image/png", image("PNG"))
    assert api.get("/money/document-style/sample")["style"] == {
        "design": "bold",
        "accent": "#0D6E8F",
        "logo": saved["logo"],
    }

    # Left out keeps the logo, None takes it off.
    kept = api.ok(
        api.c.put("/api/money/document-style", json={"design": "minimal", "accent": "#000000", "version": None})
    )
    assert kept["has_logo"] is True
    removed = api.ok(api.c.put("/api/money/document-style", json={**body, "logo": None, "version": None}))
    assert removed["has_logo"] is False
    assert api.c.get("/api/money/document-style/logo").status_code == 404

    renamed = base64.b64encode(b"not an image").decode()
    refused = api.c.put("/api/money/document-style", json={**body, "logo": renamed, "version": None})
    assert (refused.status_code, refused.json()["detail"], refused.json()["field"]) == (
        422,
        "Upload a PNG or JPEG file.",
        "logo",
    )
    low = api.c.put("/api/money/document-style", json={**body, "accent": "#06D6A0", "version": None})
    assert (low.status_code, low.json()["field"]) == (422, "accent")
    stale = api.c.put("/api/money/document-style", json={**body, "version": before["version"]})
    assert stale.status_code == 409
