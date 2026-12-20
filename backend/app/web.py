"""Serves the built frontend, so the whole app is one web service."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .records import ApiError

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def add_frontend(app: FastAPI, dist: Path = DIST) -> None:
    """Add this after every other route: it answers any address they don't."""
    app.mount("/assets", StaticFiles(directory=dist / "assets", check_dir=False))
    index = dist / "index.html"

    @app.get("/{path:path}")
    def page(path: str):
        if path == "api" or path.startswith("api/"):
            raise ApiError(404, "There is nothing at this address.")
        if not index.is_file():
            raise ApiError(404, "The frontend isn't built. Run npm run build.")
        # The page names its files by version, so an old copy would ask for files a deploy has removed.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})
