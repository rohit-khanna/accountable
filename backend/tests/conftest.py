from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from backend.app import db, rules

# A fixed "now": Thursday Dec 10, 2026, 10:00 in New York.
NOW = datetime(2026, 12, 10, 15, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    """Each test gets its own empty database file and a fixed clock."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setattr(rules, "utc_now", lambda: NOW)
    db.reset_engine()
    db.create_tables()
    yield
    db.reset_engine()


@pytest.fixture
def client():
    from backend.app.main import app

    with TestClient(app) as c:
        yield c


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
