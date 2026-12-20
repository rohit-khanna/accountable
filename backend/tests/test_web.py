import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.app import main
from backend.app.records import ApiError
from backend.app.web import add_frontend


@pytest.fixture
def dist(tmp_path):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<title>Accountable</title>")
    (folder / "assets" / "app.js").write_text("run()")
    (tmp_path / "secret.txt").write_text("secret")
    return folder


@pytest.fixture
def site(dist):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.exception_handler(ApiError)(main.api_error)
    add_frontend(app, dist)
    return TestClient(app)


@pytest.mark.parametrize("path", ["/", "/deals/5", "/nowhere"])
def test_any_page_address_gives_the_app(site, path):
    response = site.get(path)
    assert response.status_code == 200 and "Accountable" in response.text
    assert response.headers["cache-control"] == "no-cache"


def test_assets_are_served(site):
    assert site.get("/assets/app.js").text == "run()"
    assert site.get("/assets/old.js").status_code == 404


@pytest.mark.parametrize("path", ["/api", "/api/nothing", "/api/deals/5/nothing"])
def test_an_unknown_api_address_is_a_404_in_json(client, path):
    response = client.get(path)
    assert response.status_code == 404
    assert response.json() == {"detail": "There is nothing at this address.", "field": None}


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_the_api_is_not_described_to_the_public(client, path):
    text = client.get(path).text.lower()
    assert "swagger" not in text and "openapi" not in text and "/api/" not in text


@pytest.mark.parametrize("path", ["/assets/../../secret.txt", "/assets/%2e%2e/%2e%2e/secret.txt", "/..%2fsecret.txt"])
def test_an_address_cannot_reach_other_files(site, path):
    assert "secret" not in site.get(path).text


def test_without_a_build_it_says_how_to_make_one(tmp_path):
    app = FastAPI()
    app.exception_handler(ApiError)(main.api_error)
    add_frontend(app, tmp_path / "missing")
    response = TestClient(app).get("/")
    assert response.status_code == 404 and "npm run build" in response.json()["detail"]
