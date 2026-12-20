from datetime import date
from typing import Any

from fastapi import APIRouter
from sqlalchemy import select

from .. import rules
from ..db import DbConn, activities, deals, organizations
from ..records import entries
from ..timezones import DEFAULT_ZONE

router = APIRouter(tags=["dashboard"])


def _months_back(day: date, today: date) -> int:
    """How many months before today's month a day falls: 0 is this month."""
    return (today.year - day.year) * 12 + today.month - day.month


@router.get("/dashboard")
def dashboard(conn: DbConn):
    today = rules.today_in(DEFAULT_ZONE)
    month_keys = rules.last_months(today)

    rows = (
        conn.execute(
            select(
                deals.c.stage,
                deals.c.value,
                deals.c.probability,
                deals.c.actual_close_date,
                deals.c.furthest_stage,
                deals.c.created_at,
                organizations.c.time_zone,
            ).select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
        )
        .mappings()
        .all()
    )

    # Months are counted back from each deal's own "this month", in its organization's zone.
    # The labels are US Eastern months, so near a month's end a deal can count one month ahead of them.
    month_list: list[dict[str, Any]] = [
        {"month": k, "revenue": 0, "lost_value": 0, "won": 0, "lost": 0} for k in month_keys
    ]
    won_last = {"revenue": 0, "count": 0}
    open_value = open_expected = open_count = 0
    funnel: dict[str, dict[str, Any]] = {s: {"stage": s, "count": 0, "value": 0} for s in rules.FUNNEL_STAGES}

    for d in rows:
        deal_today = rules.today_in(d["time_zone"])
        if rules.is_open(d["stage"]):
            open_count += 1
            open_value += d["value"]
            open_expected += rules.expected_revenue(d["value"], d["probability"])
        elif d["actual_close_date"]:
            back = _months_back(d["actual_close_date"], deal_today)
            if 0 <= back < len(month_list):
                month = month_list[-1 - back]
                month[d["stage"]] += 1
                month["revenue" if d["stage"] == "won" else "lost_value"] += d["value"]
            if back == 1 and d["stage"] == "won":
                won_last["revenue"] += d["value"]
                won_last["count"] += 1
        if _months_back(rules.local_date(d["created_at"], d["time_zone"]), deal_today) < len(month_list):
            reached = rules.FUNNEL_STAGES.index(d["furthest_stage"])
            for stage in rules.FUNNEL_STAGES[: reached + 1]:
                funnel[stage]["count"] += 1
                funnel[stage]["value"] += d["value"]

    best = max(month_list, key=lambda m: m["revenue"])

    follow_ups = entries(
        conn,
        (activities.c.follow_up_date.is_not(None))
        & (activities.c.done.is_(False))
        & (activities.c.kind != rules.SYSTEM_KIND),
    )
    follow_ups.sort(key=lambda e: (e["follow_up_date"], e["id"]))

    return {
        "today": today.isoformat(),
        "time_zone": DEFAULT_ZONE,
        "open_value": open_value,
        "open_count": open_count,
        "open_expected": open_expected,
        "won_this_month": {"revenue": month_list[-1]["revenue"], "count": month_list[-1]["won"]},
        "won_last_month": won_last,
        "months": month_list,
        "revenue_total": sum(m["revenue"] for m in month_list),
        "lost_value_total": sum(m["lost_value"] for m in month_list),
        "won_total": sum(m["won"] for m in month_list),
        "lost_total": sum(m["lost"] for m in month_list),
        "best_month": best["month"] if best["revenue"] > 0 else None,
        "funnel": list(funnel.values()),
        "overdue": [e for e in follow_ups if e["follow_up_state"] == "overdue"],
        "upcoming": [e for e in follow_ups if e["follow_up_state"] == "upcoming"],
        "recent": entries(conn, activities.c.id.is_not(None), limit=10),
    }
