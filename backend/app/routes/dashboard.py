from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, select

from .. import rules
from ..db import activities, deals, get_conn, organizations
from ..records import entries
from ..timezones import DEFAULT_ZONE

router = APIRouter(tags=["dashboard"])


def _previous_month(key: str) -> str:
    year, month = map(int, key.split("-"))
    return f"{year - 1}-12" if month == 1 else f"{year:04d}-{month - 1:02d}"


@router.get("/dashboard")
def dashboard(conn: Connection = Depends(get_conn)):
    today = rules.today_in(DEFAULT_ZONE)
    month_keys = rules.last_months(today)
    this_month, last_month = month_keys[-1], _previous_month(month_keys[-1])
    window_start = date.fromisoformat(f"{month_keys[0]}-01")

    rows = conn.execute(
        select(deals.c.stage, deals.c.value, deals.c.probability, deals.c.actual_close_date,
               deals.c.furthest_stage, deals.c.created_at, organizations.c.time_zone)
        .select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
    ).mappings().all()

    months = {k: {"month": k, "revenue": 0, "won": 0, "lost": 0} for k in month_keys}
    won_last = {"revenue": 0, "count": 0}
    open_value = open_expected = open_count = 0
    funnel = {s: {"stage": s, "count": 0, "value": 0} for s in rules.FUNNEL_STAGES}

    for d in rows:
        if rules.is_open(d["stage"]):
            open_count += 1
            open_value += d["value"]
            open_expected += rules.expected_revenue(d["value"], d["probability"])
        elif d["actual_close_date"]:
            # The close date was set in the organization's zone, so its month is the deal's month.
            key = rules.month_key(d["actual_close_date"])
            if key in months:
                months[key][d["stage"]] += 1
                if d["stage"] == "won":
                    months[key]["revenue"] += d["value"]
            if key == last_month and d["stage"] == "won":
                won_last["revenue"] += d["value"]
                won_last["count"] += 1
        if rules.local_date(d["created_at"], d["time_zone"]) >= window_start:
            reached = rules.FUNNEL_STAGES.index(d["furthest_stage"])
            for stage in rules.FUNNEL_STAGES[: reached + 1]:
                funnel[stage]["count"] += 1
                funnel[stage]["value"] += d["value"]

    month_list = list(months.values())
    best = max(month_list, key=lambda m: m["revenue"])

    follow_ups = entries(conn, (activities.c.follow_up_date.is_not(None)) & (activities.c.done.is_(False))
                         & (activities.c.kind != rules.SYSTEM_KIND))
    follow_ups.sort(key=lambda e: (e["follow_up_date"], e["id"]))

    return {
        "today": today.isoformat(),
        "time_zone": DEFAULT_ZONE,
        "open_value": open_value,
        "open_count": open_count,
        "open_expected": open_expected,
        "won_this_month": {"revenue": months[this_month]["revenue"], "count": months[this_month]["won"]},
        "won_last_month": won_last,
        "months": month_list,
        "revenue_total": sum(m["revenue"] for m in month_list),
        "won_total": sum(m["won"] for m in month_list),
        "lost_total": sum(m["lost"] for m in month_list),
        "best_month": best["month"] if best["revenue"] > 0 else None,
        "funnel": list(funnel.values()),
        "overdue": [e for e in follow_ups if e["follow_up_state"] == "overdue"],
        "upcoming": [e for e in follow_ups if e["follow_up_state"] == "upcoming"],
        "recent": entries(conn, activities.c.id.is_not(None), limit=10),
    }
