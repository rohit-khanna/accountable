from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, IntegrityError

from . import checks, db, settings
from .auth import current_user, refuse_read_only_changes
from .commands import seed
from .company import routes as company
from .company import schemas as company_schemas
from .company.offer import offer as company_offer
from .crm import schemas as crm_schemas
from .crm.offer import offer as crm_offer
from .crm.routes import activities, contacts, dashboard, deals, organizations
from .crm.sample_data import is_new_database
from .crm.search import SEARCH_GROUPS as CRM_SEARCH_GROUPS
from .hooks import hooks
from .money import plug_in as money
from .products import routes as products
from .products import schemas as products_schemas
from .products.offer import offer as products_offer
from .products.search import SEARCH_GROUPS as PRODUCTS_SEARCH_GROUPS
from .records import ApiError
from .search import search_router
from .timezones import DEFAULT_ZONE, ZONES
from .web import add_frontend

# The friendly message for each field that pydantic checks itself, from every area.
FRIENDLY = {
    **checks.FRIENDLY,
    **crm_schemas.FRIENDLY,
    **products_schemas.FRIENDLY,
    **company_schemas.FRIENDLY,
    **money.friendly(),
}

# Each area offers the others its data, and the money features plug in. See backend/app/hooks.py.
crm_offer(hooks)
products_offer(hooks)
company_offer(hooks)
money.plug_in(hooks)

# Postgres error codes that start with this mean two transactions blocked each other.
ROLLBACK_CLASS = "40"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.supabase_url()  # stop now if it is missing, not at the first request
    # One transaction: if the sample data fails to load, the tables go too, and the next start tries again.
    with db.get_engine().begin() as conn:
        is_new = is_new_database(conn)
        db.migrate(conn)
        if is_new:
            seed(conn)
    yield


# The app is on the open web, so FastAPI's own pages describing the API are off.
app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.exception_handler(ApiError)
def api_error(_request: Request, exc: ApiError):
    content = {"detail": exc.message, "field": exc.field}
    if exc.latest is not None:
        content["latest"] = exc.latest
    return JSONResponse(content, status_code=exc.status)


@app.exception_handler(DBAPIError)
def database_error(_request: Request, exc: DBAPIError):
    """The rules are checked before saving, so a refusal by the database itself means two saves collided."""
    code = getattr(exc.orig, "sqlstate", None) or ""
    if isinstance(exc, IntegrityError) or code.startswith(ROLLBACK_CLASS):
        detail = "Someone else changed this at the same time. Try again."
        return JSONResponse({"detail": detail, "field": None}, status_code=409)
    raise exc


@app.exception_handler(RequestValidationError)
def validation_error(_request: Request, exc: RequestValidationError):
    """Turn validation errors into one plain message per field."""
    errors: dict[str, str] = {}
    for error in exc.errors():
        loc = [part for part in error["loc"] if part not in ("body", "values")]
        # A field in a list is named by its path, such as lines.2.quantity, so the form can show it on its line.
        field = ".".join(str(part) for part in loc) if loc else "body"
        if error["type"] == "value_error":
            message = error["msg"].removeprefix("Value error, ")
        else:
            message = FRIENDLY.get(str(loc[-1]) if loc else field, "Check this field.")
        errors.setdefault(field, message)
    field, message = next(iter(errors.items()))
    return JSONResponse({"detail": message, "field": field, "errors": errors}, status_code=422)


# Every route added here needs a sign-in.
# A read-only person is refused any change on every route too.
api = APIRouter(prefix="/api", dependencies=[Depends(current_user), Depends(refuse_read_only_changes)])

for router in (
    organizations.router,
    contacts.router,
    deals.router,
    activities.router,
    dashboard.router,
    products.router,
    company.router,
    *money.routers(),
):
    api.include_router(router)
# The groups of search results, in the order the search box shows them.
api.include_router(search_router({**CRM_SEARCH_GROUPS, **PRODUCTS_SEARCH_GROUPS, **money.search_groups()}))


@api.get("/time-zones")
def time_zones():
    return {"default": DEFAULT_ZONE, "zones": [{"name": n, "label": label} for n, label in ZONES]}


app.include_router(api)


@app.get("/health")
def health():
    return {"ok": True}


add_frontend(app)
