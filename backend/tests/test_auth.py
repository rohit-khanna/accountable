import re
import time
from urllib.error import URLError

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from backend.app import auth
from backend.app.main import app

from .conftest import JANE, SUPABASE_URL, client_for
from .tokens import KEY_ID, READ_ONLY_METADATA, make_token

PLAIN_SECRET = "a-shared-secret-that-is-long-enough-for-hs256"


def api_routes() -> list[tuple[str, str]]:
    """Every method and address under /api, read from the app itself."""
    paths = app.openapi()["paths"]
    return [(method, path) for path, methods in paths.items() if path.startswith("/api") for method in methods]


def status(token: str) -> int:
    return client_for(None).get("/api/organizations", headers={"Authorization": f"Bearer {token}"}).status_code


def test_every_api_route_needs_a_sign_in():
    routes = api_routes()
    assert len(routes) > 20
    client = client_for(None)
    for method, path in routes:
        address = re.sub(r"{\w+}", "1", path)
        response = client.request(method.upper(), address, json={})
        assert response.status_code == 401, f"{method} {address}"
        assert response.json() == {"detail": "Sign in to continue.", "field": None}


@pytest.mark.parametrize(
    "claims",
    [
        {"exp": int(time.time()) - 60},
        {"exp": None},
        {"iss": "https://another-project.supabase.co/auth/v1"},
        {"aud": "anon"},
        {"aud": None},
        {"email": None},
        {"email": ""},
    ],
    ids=["expired", "no expiry", "other issuer", "other audience", "no audience", "no email", "blank email"],
)
def test_token_with_wrong_claims_is_refused(claims):
    assert status(make_token(JANE, SUPABASE_URL, **claims)) == 401


def test_token_signed_by_another_key_is_refused():
    assert status(make_token(JANE, SUPABASE_URL, key=ec.generate_private_key(ec.SECP256R1()))) == 401


def test_other_algorithms_and_nonsense_are_refused():
    good = jwt.decode(make_token(JANE, SUPABASE_URL), options={"verify_signature": False})
    unsigned = jwt.encode(good, "", algorithm="none", headers={"kid": KEY_ID})
    shared_secret = jwt.encode(good, PLAIN_SECRET, algorithm="HS256", headers={"kid": KEY_ID})
    for token in (unsigned, shared_secret, "not-a-token"):
        assert status(token) == 401


def test_a_good_token_gives_the_email_and_nothing_else_can(api, client):
    body = {"name": "Acme", "added_by": "boss@example.com", "changed_by": "boss@example.com", "email": "x@example.com"}
    headers = {"X-User-Email": "boss@example.com"}
    org = api.ok(client.post("/api/organizations", json=body, headers=headers), 201)
    assert org["added_by"] == JANE


def test_503_when_the_public_keys_cannot_be_fetched(monkeypatch):
    def no_network(*_args, **_kwargs):
        raise URLError("no network")

    monkeypatch.undo()  # put back the real fetch, with the network cut off below it
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("SUPABASE_URL", "https://unreachable.test")
    monkeypatch.setattr("urllib.request.urlopen", no_network)
    auth._public_keys.cache_clear()
    assert status(make_token(JANE, "https://unreachable.test")) == 503


def can_add(token: str) -> int:
    headers = {"Authorization": f"Bearer {token}"}
    return client_for(None).post("/api/organizations", json={"name": "Acme"}, headers=headers).status_code


def test_the_read_only_role_comes_from_app_metadata_only():
    read_only = make_token(JANE, SUPABASE_URL, app_metadata=READ_ONLY_METADATA)
    assert status(read_only) == 200
    assert can_add(read_only) == 403
    assert can_add(make_token(JANE, SUPABASE_URL, user_metadata=READ_ONLY_METADATA)) == 201


@pytest.mark.parametrize("app_metadata", [None, {}, {"role": "admin"}, {"role": "READONLY"}, "readonly"])
def test_no_role_or_another_role_keeps_full_access(app_metadata):
    assert can_add(make_token(JANE, SUPABASE_URL, app_metadata=app_metadata)) == 201
