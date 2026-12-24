import shutil
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from jwt import PyJWKClient

from backend.app import db, timezones

from .tokens import JWKS, make_token

# A fixed "now": Thursday Dec 10, 2026, 10:00 in New York.
NOW = datetime(2026, 12, 10, 15, 0, tzinfo=UTC)


SUPABASE_URL = "https://supabase.test"
JANE = "jane.doe@example.com"
OMAR = "omar@example.com"


@pytest.fixture(scope="session")
def migrated_db(tmp_path_factory):
    """One empty database with its tables, copied for each test because migrating takes longer."""
    path = tmp_path_factory.mktemp("db") / "migrated.db"
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("DATABASE_URL", f"sqlite:///{path}")
        db.reset_engine()
        with db.get_engine().begin() as conn:
            db.migrate(conn)
        db.reset_engine()
    return path


@pytest.fixture(autouse=True)
def fresh_db(migrated_db, tmp_path, monkeypatch):
    """Each test gets its own empty database file, a fixed clock and its own sign-in key.
    These settings replace any real ones in the shell."""
    path = tmp_path / "test.db"
    shutil.copy(migrated_db, path)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{path}")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setattr(timezones, "utc_now", lambda: NOW)
    monkeypatch.setattr(PyJWKClient, "fetch_data", lambda _self: JWKS)
    db.reset_engine()
    yield
    db.reset_engine()


def signed_in(email: str) -> dict[str, str]:
    """The header that signs a request in as a person."""
    return {"Authorization": f"Bearer {make_token(email, SUPABASE_URL)}"}


def client_for(email: str | None) -> TestClient:
    from backend.app.main import app

    return TestClient(app, headers=signed_in(email) if email else None)


@pytest.fixture
def client():
    """The API, signed in as Jane."""
    return client_for(JANE)


@pytest.fixture
def omar():
    """The API, signed in as a second person."""
    return Api(client_for(OMAR))


@pytest.fixture
def conn():
    with db.get_engine().begin() as c:
        yield c


class Api:
    """Small helpers to make records through the API."""

    def __init__(self, client):
        self.c = client

    def ok(self, response, status=200):
        assert response.status_code == status, response.json()
        return response.json()

    def org(self, name="Acme Corp", **fields):
        return self.ok(self.c.post("/api/organizations", json={"name": name, **fields}), 201)

    def contact(self, name="Jane Doe", **fields):
        return self.ok(self.c.post("/api/contacts", json={"name": name, **fields}), 201)

    def deal(self, org_id, name="Acme renewal", stage="new", value=10000, **fields):
        body = {"name": name, "organization_id": org_id, "stage": stage, "value": value, **fields}
        return self.ok(self.c.post("/api/deals", json=body), 201)

    def activity(self, kind="call", description="Called them", happened_at="2026-12-09T10:00", **fields):
        body = {"kind": kind, "description": description, "happened_at": happened_at, **fields}
        return self.ok(self.c.post("/api/activities", json=body), 201)

    def move(self, deal_id, stage, index=None):
        return self.c.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "index": index})

    def get(self, path):
        return self.ok(self.c.get(f"/api{path}"))


@pytest.fixture
def api(client):
    return Api(client)
