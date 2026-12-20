"""Settings, read from the environment. The npm scripts fill it from `.env`; Render sets it itself."""

import os

from sqlalchemy import URL, make_url


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"{name} is not set. Add it to .env, or to the service's settings on Render.")
    return value


def database_url() -> URL:
    url = make_url(_required("DATABASE_URL"))
    # Supabase gives a plain Postgres address, which SQLAlchemy would open with a driver the app doesn't have.
    if url.drivername in ("postgres", "postgresql"):
        url = url.set(drivername="postgresql+psycopg")
    return url


def supabase_url() -> str:
    return _required("SUPABASE_URL").rstrip("/")
