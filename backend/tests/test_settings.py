import pytest

from backend.app import settings


@pytest.mark.parametrize(
    "name,read", [("DATABASE_URL", settings.database_url), ("SUPABASE_URL", settings.supabase_url)]
)
@pytest.mark.parametrize("value", [None, "", "  "])
def test_a_missing_setting_is_named(monkeypatch, name, read, value):
    if value is None:
        monkeypatch.delenv(name)
    else:
        monkeypatch.setenv(name, value)
    with pytest.raises(RuntimeError, match=f"{name} is not set"):
        read()


@pytest.mark.parametrize("scheme", ["postgresql", "postgres"])
def test_a_postgres_address_uses_the_new_driver(monkeypatch, scheme):
    monkeypatch.setenv("DATABASE_URL", f"{scheme}://user:secret@host.example.com:5432/postgres")
    url = settings.database_url()
    assert url.drivername == "postgresql+psycopg"
    assert (url.host, url.password, url.database) == ("host.example.com", "secret", "postgres")


def test_other_addresses_are_left_alone(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///data/test.db")
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    assert settings.database_url().drivername == "sqlite"
    assert settings.supabase_url() == "https://abc.supabase.co"
