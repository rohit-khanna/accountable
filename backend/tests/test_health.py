from .conftest import client_for


def test_health_needs_no_sign_in():
    assert client_for(None).get("/health").json() == {"ok": True}
