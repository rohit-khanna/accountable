"""The CRM's sample data, with dates relative to the day it is loaded. `npm run seed` loads it (see commands.py)."""

import random
from datetime import datetime, time, timedelta

from sqlalchemy import Connection, delete, insert, inspect, update

from .. import checks, timezones
from ..sample import PEOPLE
from . import rules
from .tables import activities, contacts, deals, organizations

ORGS = [
    # name, industry, website, zone
    ("Acme Corp", "Manufacturing", "acme.example.com", "America/New_York"),
    ("Globex", "Logistics", "globex.example.com", "America/Chicago"),
    ("Initech", "Software", "initech.example.com", "America/Los_Angeles"),
    ("Umbrella Health", "Healthcare", "umbrella.example.com", "America/New_York"),
    ("Stark Supplies", "Wholesale", "starksupplies.example.com", "America/Denver"),
    ("Wayne Foods", "Food and drink", "waynefoods.example.com", "America/New_York"),
    ("Hooli", "Software", "hooli.example.com", "America/Los_Angeles"),
    ("Northwind Traders", "Retail", "northwind.example.com", "Europe/London"),
    ("Brightline Energy", "Energy", "brightline.example.com", "America/Phoenix"),
    ("Kessler Maschinenbau", "Manufacturing", "kessler.example.de", "Europe/Berlin"),
    ("Lotus Analytics", "Consulting", "lotus.example.in", "Asia/Kolkata"),
    ("Harbor Freight Lines", "Logistics", "harborlines.example.com", "Pacific/Honolulu"),
    ("Sakura Design", "Design", "sakura.example.jp", "Asia/Tokyo"),
    ("Pinecrest Realty", "Real estate", "pinecrest.example.com", "America/Anchorage"),
    ("Coastal Credit Union", "Finance", "coastalcu.example.com", "America/New_York"),
]

# Organizations that send us bills, added after the rest so the random sample data above stays the same.
SUPPLIERS = [
    # name, industry, website, zone
    ("Cloudnine Software", "Software", "cloudnine.example.com", "America/Los_Angeles"),
    ("Kestrel Contracting", "Contracting", "kestrel.example.co.uk", "Europe/London"),
    ("Elm Street Offices", "Real estate", "elmstreet.example.com", "America/New_York"),
    ("Wayfare Travel", "Travel", "wayfare.example.com", "America/Chicago"),
    ("Bold Ink Marketing", "Marketing", "boldink.example.com", "America/New_York"),
]
# A customer that also sends us bills.
BOTH = "Stark Supplies"
SUPPLIER_AGE_DAYS = 400

FIRST = [
    "Jane",
    "Omar",
    "Priya",
    "Lucas",
    "Mei",
    "Daniel",
    "Sofia",
    "Marcus",
    "Hannah",
    "Kenji",
    "Aisha",
    "Tom",
    "Elena",
    "Ravi",
    "Grace",
    "Felix",
    "Nora",
    "Samuel",
    "Chloe",
    "Diego",
    "Ingrid",
    "Yusuf",
    "Laura",
    "Ben",
    "Fatima",
    "Oliver",
    "Rosa",
    "Theo",
    "Amara",
    "Jonas",
    "Leah",
    "Victor",
    "Zoe",
    "Arjun",
    "Clara",
    "Mateo",
    "Ella",
    "Hugo",
    "Maya",
    "Noah",
]
LAST = [
    "Doe",
    "Haddad",
    "Raman",
    "Meyer",
    "Chen",
    "Brooks",
    "Rossi",
    "Allen",
    "Weber",
    "Sato",
    "Khan",
    "Fletcher",
    "Petrova",
    "Iyer",
    "Kim",
    "Schmidt",
    "Lund",
    "Okafor",
    "Martin",
    "Lopez",
    "Berg",
    "Demir",
    "Novak",
    "Carter",
    "Aziz",
    "Hughes",
    "Silva",
    "Fischer",
    "Nwosu",
    "Wolf",
    "Price",
    "Moreau",
    "Taylor",
    "Menon",
    "Vogel",
    "Ruiz",
    "Ward",
    "Laurent",
    "Patel",
    "Evans",
]
TITLES = [
    "Operations Manager",
    "Head of Purchasing",
    "CFO",
    "IT Director",
    "Office Manager",
    "Procurement Lead",
    "COO",
    "Sales Director",
    "Founder",
    "Facilities Manager",
]

DEAL_KINDS = [
    "renewal",
    "expansion",
    "pilot",
    "annual plan",
    "onboarding",
    "support upgrade",
    "new site rollout",
    "training package",
]

NOTES = [
    "Shared pricing options and next steps.",
    "Asked about delivery times for the second site.",
    "Budget approved for next quarter.",
    "Wants a short demo for the finance team.",
    "Sent the revised proposal.",
    "Discussed contract length and payment terms.",
    "Introduced us to their IT lead.",
    "Checked in after the trial period.",
    "Waiting on legal review of the contract.",
    "Raised a question about onboarding support.",
    "Confirmed the number of seats.",
    "Talked through the implementation timeline.",
]
FOLLOW_UPS = [
    "Send the updated quote",
    "Call to confirm the start date",
    "Email the case study",
    "Book a demo with the team",
    "Check on the signed contract",
    "Share the onboarding plan",
]


def _at(day, zone: str, hour: int, minute: int = 0) -> datetime:
    """A local date and time in a zone, as naive UTC."""
    return timezones.to_utc_naive(datetime.combine(day, time(hour, minute)), zone)


def _closed_deal_dates(rng: random.Random, stage: str, months_ago: int, today):
    """Close day, age in days, stage path and planned close date for a won or lost deal."""
    # A day in the month that is months_ago before this one (not after today).
    year, month = today.year, today.month - months_ago
    if month < 1:
        year, month = year - 1, month + 12
    last_day = today.day if months_ago == 0 else 28
    close_day = today.replace(year=year, month=month, day=rng.randint(1, last_day))
    age = (today - close_day).days + rng.randint(25, 80)
    path = ["new", "qualified", "proposal", "negotiation"][: rng.randint(2, 4)] + [stage]
    planned = close_day + timedelta(days=rng.randint(-10, 10))
    return close_day, age, path, planned


def _open_deal_dates(rng: random.Random, stage: str, today, make_late: bool):
    """Age in days, stage path and planned close date for an open deal."""
    age = rng.randint(8, 150)
    path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(stage) + 1]
    if make_late:
        planned = today - timedelta(days=rng.randint(3, 25))
    else:
        planned = today + timedelta(days=rng.randint(10, 150))
    return age, path, planned


def is_new_database(conn: Connection) -> bool:
    """Whether the CRM's tables are still to be made, so the sample data goes in once they are."""
    return not inspect(conn).has_table(organizations.name)


def seed(conn: Connection, now: datetime | None = None) -> None:
    now = now or timezones.utc_now()
    rng = random.Random(7)

    for table in (activities, deals, contacts, organizations):
        conn.execute(delete(table))

    def ago(days: int, zone: str, hour: int | None = None) -> datetime:
        day = timezones.today_in(zone, now) - timedelta(days=days)
        return _at(day, zone, hour if hour is not None else rng.randint(9, 17), rng.choice([0, 15, 30, 45]))

    activity_rows = []

    def add_activity(
        kind, description, happened_at, person, contact_id=None, deal_id=None, follow_up_date=None, done=False
    ):
        activity_rows.append(
            {
                "kind": kind,
                "contact_id": contact_id,
                "deal_id": deal_id,
                "description": description,
                "happened_at": min(happened_at, now.replace(tzinfo=None)),
                "follow_up_date": follow_up_date,
                "done": done,
                "created_at": happened_at,
                "added_by": person,
                "changed_by": person,
            }
        )

    # Organizations
    org_rows = []
    for i, (name, industry, website, zone) in enumerate(ORGS):
        person = PEOPLE[i % len(PEOPLE)]
        created = ago(rng.randint(300, 420), zone)
        org_id = conn.execute(
            insert(organizations)
            .values(
                name=name,
                name_key=checks.normalize_key(name),
                website=website,
                industry=industry,
                notes=f"{industry} customer. Main office in the {zone.split('/')[-1].replace('_', ' ')} area.",
                time_zone=zone,
                created_at=created,
                added_by=person,
                changed_by=person,
            )
            .returning(organizations.c.id)
        ).scalar_one()
        org_rows.append({"id": org_id, "name": name, "zone": zone})

    # Contacts: 40, the last 4 without an organization. Statuses are set later
    # (won deals make their main contact a customer).
    contact_rows = []
    for i in range(40):
        person = PEOPLE[i % len(PEOPLE)]
        org = org_rows[i % 15] if i < 36 else None
        zone = org["zone"] if org else None
        name = f"{FIRST[i]} {LAST[i]}"
        email = f"{FIRST[i].lower()}.{LAST[i].lower()}@{'example.com' if not org else ORGS[i % 15][2]}"
        status = ["lead", "lead", "qualified"][i % 3]
        if i in (5, 17, 29):
            status = "customer"
        contact_id = conn.execute(
            insert(contacts)
            .values(
                name=name,
                name_key=checks.normalize_key(name),
                email=email,
                email_key=checks.normalize_key(email),
                phone=f"+1 555 01{i:02d}",
                job_title=TITLES[i % len(TITLES)],
                organization_id=org["id"] if org else None,
                status=status,
                created_at=ago(rng.randint(200, 360), timezones.zone_or_default(zone)),
                added_by=person,
                changed_by=person,
            )
            .returning(contacts.c.id)
        ).scalar_one()
        contact_rows.append(
            {"id": contact_id, "name": name, "org": org, "status": status, "zone": timezones.zone_or_default(zone)}
        )

    def org_contacts(org):
        return [c for c in contact_rows if c["org"] is org]

    # Deals: 12 won (one each month), 4 lost, 13 open (3 late), 1 reopened from a won deal.
    plan = (
        [("won", m) for m in range(11, -1, -1)]
        + [("lost", m) for m in (10, 7, 4, 1)]
        + [("new", None)] * 3
        + [("qualified", None)] * 3
        + [("proposal", None)] * 4
        + [("negotiation", None)] * 3
    )
    positions = {stage: 0 for stage in rules.STAGES}
    deal_rows = []
    late_left = 3
    for i, (stage, months_ago) in enumerate(plan):
        person = PEOPLE[i % len(PEOPLE)]
        org = org_rows[i % 15]
        zone = org["zone"]
        today = timezones.today_in(zone, now)
        people = org_contacts(org)
        contact = people[i % len(people)] if people else None
        value = rng.choice([4, 6, 8, 12, 15, 18, 24, 30, 36, 45, 60]) * 1000 + rng.choice([0, 500])
        name = f"{org['name']} {DEAL_KINDS[i % len(DEAL_KINDS)]}"

        if stage in rules.CLOSED_STAGES:
            assert months_ago is not None, "closed deals in the plan always have months_ago"
            close_day, age, path, planned = _closed_deal_dates(rng, stage, months_ago, today)
            actual = close_day
        else:
            make_late = late_left > 0 and stage in ("proposal", "negotiation", "qualified") and i % 2 == 0
            age, path, planned = _open_deal_dates(rng, stage, today, make_late)
            if make_late:
                late_left -= 1
            actual = None
            close_day = None

        created = ago(age, zone)
        # Spread the stage changes between creation and the close day (or today).
        end_days_ago = (today - close_day).days if close_day else rng.randint(1, max(2, age // 3))
        steps = len(path) - 1
        change_times = (
            [ago(age - round((age - end_days_ago) * (n + 1) / steps), zone) for n in range(steps)] if steps else []
        )
        furthest = "new"
        for s in path:
            furthest = rules.furthest(furthest, s)

        deal_id = conn.execute(
            insert(deals)
            .values(
                name=name,
                name_key=checks.normalize_key(name),
                organization_id=org["id"],
                stage=stage,
                value=value,
                probability=rules.USUAL_PROBABILITY[stage],
                planned_close_date=planned,
                actual_close_date=actual,
                main_contact_id=contact["id"] if contact else None,
                position=positions[stage],
                stage_changed_at=change_times[-1] if change_times else None,
                furthest_stage=furthest,
                created_at=created,
                added_by=person,
                changed_by=person,
            )
            .returning(deals.c.id)
        ).scalar_one()
        positions[stage] += 1
        for n, when in enumerate(change_times):
            add_activity(
                rules.SYSTEM_KIND,
                f"Moved from {rules.STAGE_LABELS[path[n]]} to {rules.STAGE_LABELS[path[n + 1]]}",
                when,
                person,
                deal_id=deal_id,
            )
        if stage == "won" and contact and contact["status"] != "customer":
            contact["status"] = "customer"
            conn.execute(
                contacts.update().where(contacts.c.id == contact["id"]).values(status="customer", changed_by=person)
            )
            add_activity(
                rules.SYSTEM_KIND,
                f"Became a customer when {name} was won",
                change_times[-1],
                person,
                contact_id=contact["id"],
            )
        deal_rows.append(
            {
                "id": deal_id,
                "name": name,
                "org": org,
                "contact": contact,
                "stage": stage,
                "value": value,
                "zone": zone,
                "created": created,
            }
        )

    # One deal reopened from a won deal, at Qualified.
    source = deal_rows[3]
    zone = source["zone"]
    reopened_at = ago(12, zone)
    reopened_id = conn.execute(
        insert(deals)
        .values(
            name=source["name"],
            name_key=checks.normalize_key(source["name"]),
            organization_id=source["org"]["id"],
            stage="qualified",
            value=source["value"],
            probability=rules.USUAL_PROBABILITY["qualified"],
            planned_close_date=timezones.today_in(zone, now) + timedelta(days=45),
            main_contact_id=source["contact"]["id"] if source["contact"] else None,
            reopened_from_id=source["id"],
            position=positions["qualified"],
            stage_changed_at=None,
            furthest_stage="qualified",
            created_at=reopened_at,
            added_by=PEOPLE[0],
            changed_by=PEOPLE[0],
        )
        .returning(deals.c.id)
    ).scalar_one()
    positions["qualified"] += 1
    add_activity(rules.SYSTEM_KIND, f"Reopened from {source['name']}", reopened_at, PEOPLE[0], deal_id=reopened_id)
    deal_rows.append(
        {
            "id": reopened_id,
            "name": source["name"],
            "org": source["org"],
            "contact": source["contact"],
            "stage": "qualified",
            "value": source["value"],
            "zone": zone,
            "created": reopened_at,
        }
    )

    _seed_logged_activities(rng, now, contact_rows, deal_rows, ago, add_activity)
    conn.execute(insert(activities), activity_rows)
    _seed_suppliers(conn, now)


def _seed_suppliers(conn: Connection, now: datetime) -> None:
    conn.execute(update(organizations).where(organizations.c.name == BOTH).values(type="both"))
    for i, (name, industry, website, zone) in enumerate(SUPPLIERS):
        person = PEOPLE[i % len(PEOPLE)]
        conn.execute(
            insert(organizations).values(
                name=name,
                name_key=checks.normalize_key(name),
                website=website,
                industry=industry,
                notes=f"{industry} supplier.",
                time_zone=zone,
                type="supplier",
                created_at=_at(timezones.today_in(zone, now) - timedelta(days=SUPPLIER_AGE_DAYS), zone, 10),
                added_by=person,
                changed_by=person,
            )
        )


def _seed_logged_activities(rng, now, contact_rows, deal_rows, ago, add_activity) -> None:
    # Logged activities: 80, half on contacts and half on deals. Follow-ups: some
    # overdue, some upcoming, some done, some later.
    follow_plan = [-9, -4, -2, -1, 0, 1, 3, 5, 8, 10, 20, 35]
    for i in range(80):
        kind = rules.ACTIVITY_KINDS[i % 3]
        if i % 2 == 0:
            target = contact_rows[(i * 7) % 40]
            ids = {"contact_id": target["id"]}
        else:
            target = deal_rows[(i * 5) % len(deal_rows)]
            ids = {"deal_id": target["id"]}
        zone = target["zone"]
        days_back = rng.randint(0, 120) if i % 4 else rng.randint(0, 20)
        happened = ago(days_back, zone)
        follow_up = None
        done = False
        description = NOTES[i % len(NOTES)]
        if i < len(follow_plan):
            happened = ago(rng.randint(1, 6) if follow_plan[i] >= 0 else rng.randint(10, 20), zone)
            follow_up = timezones.today_in(zone, now) + timedelta(days=follow_plan[i])
            description = FOLLOW_UPS[i % len(FOLLOW_UPS)]
        elif i < len(follow_plan) + 6:
            happened = ago(rng.randint(15, 40), zone)
            follow_up = timezones.local_date(happened, zone) + timedelta(days=5)
            done = True
            description = FOLLOW_UPS[i % len(FOLLOW_UPS)]
        person = PEOPLE[i % len(PEOPLE)]
        add_activity(kind, description, happened, person, follow_up_date=follow_up, done=done, **ids)
