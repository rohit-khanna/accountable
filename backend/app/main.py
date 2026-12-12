from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import db
from .records import ApiError
from .routes import activities, contacts, dashboard, deals, organizations
from .schemas import FRIENDLY
from .timezones import DEFAULT_ZONE, ZONES


@asynccontextmanager
async def lifespan(_app: FastAPI):
    is_new = not db.db_path().exists()
    db.create_tables()
    if is_new:
        from .seed import seed

        with db.get_engine().begin() as conn:
            seed(conn)
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)


@app.exception_handler(ApiError)
def api_error(_request: Request, exc: ApiError):
    return JSONResponse({"detail": exc.message, "field": exc.field}, status_code=exc.status)


@app.exception_handler(RequestValidationError)
def validation_error(_request: Request, exc: RequestValidationError):
    """Turn validation errors into one plain message per field."""
    errors: dict[str, str] = {}
    for error in exc.errors():
        loc = [part for part in error["loc"] if part not in ("body", "values")]
        field = str(loc[-1]) if loc else "body"
        if error["type"] == "value_error":
            message = error["msg"].removeprefix("Value error, ")
        else:
            message = FRIENDLY.get(field, "Check this field.")
        errors.setdefault(field, message)
    field, message = next(iter(errors.items()))
    return JSONResponse({"detail": message, "field": field, "errors": errors}, status_code=422)


for router in (organizations.router, contacts.router, deals.router, activities.router, dashboard.router):
    app.include_router(router, prefix="/api")


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/time-zones")
def time_zones():
    return {"default": DEFAULT_ZONE, "zones": [{"name": n, "label": label} for n, label in ZONES]}
