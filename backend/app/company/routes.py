from fastapi import APIRouter

from ..auth import CurrentUser
from ..db import DbConn
from ..records import check_version, now_naive, save_change
from .records import get_settings
from .schemas import CompanySettingsEdit
from .tables import SETTINGS_ID, company_settings

router = APIRouter(prefix="/company-settings", tags=["company settings"])


@router.get("")
def read_settings(conn: DbConn):
    return get_settings(conn)


@router.put("")
def update_settings(body: CompanySettingsEdit, conn: DbConn, person: CurrentUser):
    check_version(conn, get_settings(conn), body.version, get_settings)
    values = {**body.model_dump(exclude={"version"}), "changed_at": now_naive()}
    save_change(conn, company_settings, SETTINGS_ID, person, values, get_settings, body.version)
    return get_settings(conn)
