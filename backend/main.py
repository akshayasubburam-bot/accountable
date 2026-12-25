from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import and_, delete, func, insert, or_, select, update

from backend.db import (
    activities,
    contacts,
    deals,
    engine,
    initialize_database,
    organizations,
    stage_events,
)
from backend.seed import PROBABILITIES, seed_database

STAGES = list(PROBABILITIES)
app = FastAPI(title="Accountable CRM API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    initialize_database()


class OrganizationIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class ContactIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    status: Literal["Lead", "Qualified", "Customer"] = "Lead"
    organization_id: int | None = None


class DealIn(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    organization_id: int
    contact_id: int | None = None
    stage: Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] = "New"
    value_usd: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    probability: int = Field(ge=0, le=100)
    expected_close_date: date
    actual_close_date: date | None = None
    position: int = 0


class DealCreate(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    organization_id: int
    contact_id: int | None = None
    stage: Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] = "New"
    value_usd: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    expected_close_date: date


class ActivityIn(BaseModel):
    type: Literal["Note", "Call", "Email"]
    description: str = Field(min_length=1)
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    done: bool = False


def rows(table, query=None):
    with engine.connect() as connection:
        result = (
            connection.execute(query if query is not None else select(table))
            .mappings()
            .all()
        )
    return [dict(row) for row in result]


def plain(row):
    result = dict(row)
    for key, value in result.items():
        if isinstance(value, Decimal):
            result[key] = float(value)
    return result


def record_or_404(table, record_id: int):
    record = rows(table, select(table).where(table.c.id == record_id))
    if not record:
        raise HTTPException(404, "Record not found")
    return record[0]


def insert_one(table, values):
    with engine.begin() as connection:
        result = connection.execute(insert(table).values(**values))
        record_id = result.inserted_primary_key[0]
    return plain(record_or_404(table, record_id))


def patch_one(table, record_id, values):
    record_or_404(table, record_id)
    with engine.begin() as connection:
        connection.execute(
            update(table).where(table.c.id == record_id).values(**values)
        )
    return plain(record_or_404(table, record_id))


def find_records(table, q: str | None, order: str, direction: str):
    allowed = {column.name for column in table.columns}
    sort_column = table.c[order] if order in allowed else table.c.name
    statement = select(table)
    if q:
        searchable = [
            table.c[column]
            for column in ("name", "email", "industry", "website", "job_title")
            if column in allowed
        ]
        if searchable:
            statement = statement.where(
                or_(*(column.ilike(f"%{q}%") for column in searchable))
            )
    statement = statement.order_by(
        sort_column.desc() if direction == "desc" else sort_column.asc(),
        table.c.id.asc(),
    )
    return [plain(row) for row in rows(table, statement)]


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/organizations")
def list_organizations(
    q: str | None = None, order: str = "name", direction: str = "asc"
):
    return find_records(organizations, q, order, direction)


@app.get("/api/organizations/{record_id}")
def get_organization(record_id: int):
    organization = plain(record_or_404(organizations, record_id))
    organization["contacts"] = [
        plain(r)
        for r in rows(
            contacts,
            select(contacts)
            .where(contacts.c.organization_id == record_id)
            .order_by(contacts.c.name),
        )
    ]
    organization["deals"] = [
        plain(r)
        for r in rows(
            deals,
            select(deals)
            .where(deals.c.organization_id == record_id)
            .order_by(deals.c.name),
        )
    ]
    return organization


@app.post("/api/organizations", status_code=201)
def create_organization(payload: OrganizationIn):
    return insert_one(organizations, payload.model_dump())


@app.put("/api/organizations/{record_id}")
def update_organization(record_id: int, payload: OrganizationIn):
    return patch_one(organizations, record_id, payload.model_dump())


@app.delete("/api/organizations/{record_id}", status_code=204)
def delete_organization(record_id: int):
    record_or_404(organizations, record_id)
    with engine.connect() as connection:
        linked = (
            connection.execute(
                select(contacts.c.id).where(contacts.c.organization_id == record_id)
            ).first()
            or connection.execute(
                select(deals.c.id).where(deals.c.organization_id == record_id)
            ).first()
        )
    if linked:
        raise HTTPException(
            409,
            "This organization has linked contacts or deals. Move or delete them first.",
        )
    with engine.begin() as connection:
        connection.execute(delete(organizations).where(organizations.c.id == record_id))


@app.get("/api/contacts")
def list_contacts(
    q: str | None = None,
    status: str | None = None,
    order: str = "name",
    direction: str = "asc",
):
    statement = select(
        contacts, organizations.c.name.label("organization_name")
    ).outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    if q:
        statement = statement.where(
            or_(
                contacts.c.name.ilike(f"%{q}%"),
                contacts.c.email.ilike(f"%{q}%"),
                organizations.c.name.ilike(f"%{q}%"),
            )
        )
    if status in ("Lead", "Qualified", "Customer"):
        statement = statement.where(contacts.c.status == status)
    column = (
        contacts.c[order]
        if order in {c.name for c in contacts.columns}
        else contacts.c.name
    )
    statement = statement.order_by(
        column.desc() if direction == "desc" else column.asc(), contacts.c.id
    )
    return [plain(row) for row in rows(contacts, statement)]


@app.get("/api/contacts/{record_id}")
def get_contact(record_id: int):
    contact = plain(record_or_404(contacts, record_id))
    org = (
        rows(
            organizations,
            select(organizations).where(
                organizations.c.id == contact["organization_id"]
            ),
        )
        if contact["organization_id"]
        else []
    )
    contact["organization"] = plain(org[0]) if org else None
    contact["deals"] = [
        plain(r)
        for r in rows(deals, select(deals).where(deals.c.contact_id == record_id))
    ]
    contact["timeline"] = timeline(contact_id=record_id)
    return contact


@app.post("/api/contacts", status_code=201)
def create_contact(payload: ContactIn):
    return insert_one(contacts, payload.model_dump())


@app.put("/api/contacts/{record_id}")
def update_contact(record_id: int, payload: ContactIn):
    return patch_one(contacts, record_id, payload.model_dump())


@app.delete("/api/contacts/{record_id}", status_code=204)
def delete_contact(record_id: int):
    record_or_404(contacts, record_id)
    if rows(deals, select(deals.c.id).where(deals.c.contact_id == record_id)) or rows(
        activities, select(activities.c.id).where(activities.c.contact_id == record_id)
    ):
        raise HTTPException(
            409,
            "This contact has linked deals or activities. Move or delete them first.",
        )
    with engine.begin() as connection:
        connection.execute(delete(contacts).where(contacts.c.id == record_id))


@app.get("/api/deals")
def list_deals(q: str | None = None, order: str = "name", direction: str = "asc"):
    statement = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    )
    if q:
        statement = statement.where(
            or_(
                deals.c.name.ilike(f"%{q}%"),
                organizations.c.name.ilike(f"%{q}%"),
                contacts.c.name.ilike(f"%{q}%"),
            )
        )
    column = (
        deals.c[order] if order in {c.name for c in deals.columns} else deals.c.name
    )
    statement = statement.order_by(
        column.desc() if direction == "desc" else column.asc(), deals.c.id
    )
    return [plain(row) for row in rows(deals, statement)]


@app.get("/api/deals/{record_id}")
def get_deal(record_id: int):
    deal = plain(record_or_404(deals, record_id))
    org = rows(
        organizations,
        select(organizations).where(organizations.c.id == deal["organization_id"]),
    )
    contact = (
        rows(contacts, select(contacts).where(contacts.c.id == deal["contact_id"]))
        if deal["contact_id"]
        else []
    )
    deal["organization"] = plain(org[0])
    deal["contact"] = plain(contact[0]) if contact else None
    deal["timeline"] = timeline(deal_id=record_id)
    return deal


@app.post("/api/deals", status_code=201)
def create_deal(payload: DealCreate):
    values = payload.model_dump()
    values.update(
        probability=PROBABILITIES[values["stage"]],
        actual_close_date=date.today() if values["stage"] == "Won" else None,
    )
    with engine.begin() as connection:
        values["position"] = connection.execute(
            select(func.count())
            .select_from(deals)
            .where(deals.c.stage == values["stage"])
        ).scalar_one()
    return insert_one(deals, values)


@app.put("/api/deals/{record_id}")
def update_deal(record_id: int, payload: DealIn):
    old = record_or_404(deals, record_id)
    values = payload.model_dump()
    if values["stage"] != old["stage"]:
        values["probability"] = PROBABILITIES[values["stage"]]
        if values["stage"] == "Won" and values["actual_close_date"] is None:
            values["actual_close_date"] = date.today()
        with engine.begin() as connection:
            connection.execute(
                insert(stage_events).values(
                    deal_id=record_id,
                    from_stage=old["stage"],
                    to_stage=values["stage"],
                    occurred_at=datetime.now(UTC).replace(tzinfo=None),
                )
            )
    return patch_one(deals, record_id, values)


@app.patch("/api/deals/{record_id}/stage")
def move_deal(
    record_id: int,
    stage: Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"],
):
    old = record_or_404(deals, record_id)
    if stage == old["stage"]:
        return plain(old)
    with engine.begin() as connection:
        pos = connection.execute(
            select(func.count()).select_from(deals).where(deals.c.stage == stage)
        ).scalar_one()
        values = {"stage": stage, "probability": PROBABILITIES[stage], "position": pos}
        if stage == "Won" and old["actual_close_date"] is None:
            values["actual_close_date"] = date.today()
        connection.execute(
            update(deals).where(deals.c.id == record_id).values(**values)
        )
        connection.execute(
            insert(stage_events).values(
                deal_id=record_id,
                from_stage=old["stage"],
                to_stage=stage,
                occurred_at=datetime.now(UTC).replace(tzinfo=None),
            )
        )
    return plain(record_or_404(deals, record_id))


@app.patch("/api/deals/order")
def reorder_deals(positions: dict[str, list[int]]):
    with engine.begin() as connection:
        for stage, ids in positions.items():
            if stage not in STAGES:
                raise HTTPException(400, "Unknown stage")
            for position, record_id in enumerate(ids):
                connection.execute(
                    update(deals)
                    .where(and_(deals.c.id == record_id, deals.c.stage == stage))
                    .values(position=position)
                )
    return {"ok": True}


@app.delete("/api/deals/{record_id}", status_code=204)
def delete_deal(record_id: int):
    record_or_404(deals, record_id)
    if rows(
        activities, select(activities.c.id).where(activities.c.deal_id == record_id)
    ):
        raise HTTPException(
            409,
            "This deal has linked activities. Delete its activities first; the deal's stage history is removed with the deal.",
        )
    with engine.begin() as connection:
        connection.execute(delete(deals).where(deals.c.id == record_id))


def timeline(contact_id: int | None = None, deal_id: int | None = None):
    query = (
        select(activities).where(activities.c.contact_id == contact_id)
        if contact_id
        else select(activities).where(activities.c.deal_id == deal_id)
    )
    items = [
        {
            **plain(r),
            "kind": "activity",
            "date": r["occurred_at"],
            "text": r["description"],
        }
        for r in rows(activities, query)
    ]
    if deal_id:
        events = rows(
            stage_events, select(stage_events).where(stage_events.c.deal_id == deal_id)
        )
        items += [
            {
                **plain(r),
                "kind": "stage",
                "date": r["occurred_at"],
                "text": f"Moved from {r['from_stage']} to {r['to_stage']}",
            }
            for r in events
        ]
    return sorted(items, key=lambda item: item["date"], reverse=True)


@app.post("/api/activities", status_code=201)
def create_activity(payload: ActivityIn):
    values = payload.model_dump()
    values["occurred_at"] = values["occurred_at"] or datetime.now(UTC).replace(
        tzinfo=None
    )
    if (values["contact_id"] is None) == (values["deal_id"] is None):
        raise HTTPException(422, "Choose exactly one contact or deal")
    return insert_one(activities, values)


@app.put("/api/activities/{record_id}")
def update_activity(record_id: int, payload: ActivityIn):
    values = payload.model_dump()
    values["occurred_at"] = values["occurred_at"] or datetime.now(UTC).replace(
        tzinfo=None
    )
    if (values["contact_id"] is None) == (values["deal_id"] is None):
        raise HTTPException(422, "Choose exactly one contact or deal")
    return patch_one(activities, record_id, values)


@app.patch("/api/activities/{record_id}/done")
def complete_activity(record_id: int, done: bool = True):
    return patch_one(activities, record_id, {"done": done})


@app.delete("/api/activities/{record_id}", status_code=204)
def delete_activity(record_id: int):
    record_or_404(activities, record_id)
    with engine.begin() as connection:
        connection.execute(delete(activities).where(activities.c.id == record_id))


@app.get("/api/dashboard")
def dashboard():
    orgs = rows(organizations)
    people = rows(contacts)
    all_deals = rows(deals)
    all_activities = rows(activities)
    events = rows(stage_events)
    active = [d for d in all_deals if d["stage"] not in ("Won", "Lost")]
    stage_totals = [
        {
            "stage": stage,
            "value": sum(float(d["value_usd"]) for d in active if d["stage"] == stage),
            "count": sum(1 for d in active if d["stage"] == stage),
        }
        for stage in STAGES[:4]
    ]
    won = [d for d in all_deals if d["stage"] == "Won"]
    months = []
    for offset in range(5, -1, -1):
        year, month = date.today().year, date.today().month - offset
        while month <= 0:
            year -= 1
            month += 12
        matches = [
            d
            for d in won
            if d["actual_close_date"]
            and d["actual_close_date"].year == year
            and d["actual_close_date"].month == month
        ]
        months.append(
            {
                "month": date(year, month, 1).strftime("%b"),
                "revenue": sum(float(d["value_usd"]) for d in matches),
                "count": len(matches),
            }
        )
    active_tasks = [a for a in all_activities if a["follow_up_date"] and not a["done"]]
    activity_items = [
        {
            **plain(a),
            "kind": "activity",
            "date": a["occurred_at"],
            "text": a["description"],
        }
        for a in all_activities
    ]
    activity_items += [
        {
            **plain(e),
            "kind": "stage",
            "date": e["occurred_at"],
            "text": f"Moved from {e['from_stage']} to {e['to_stage']}",
        }
        for e in events
    ]
    activity_items.sort(key=lambda item: item["date"], reverse=True)
    return {
        "organizations": len(orgs),
        "contacts": len(people),
        "deals": len(all_deals),
        "open_value": sum(float(d["value_usd"]) for d in active),
        "expected_revenue": sum(
            float(d["value_usd"]) * d["probability"] / 100 for d in active
        ),
        "won_this_month": sum(
            float(d["value_usd"])
            for d in won
            if d["actual_close_date"]
            and d["actual_close_date"].year == date.today().year
            and d["actual_close_date"].month == date.today().month
        ),
        "won_count_this_month": sum(
            1
            for d in won
            if d["actual_close_date"]
            and d["actual_close_date"].year == date.today().year
            and d["actual_close_date"].month == date.today().month
        ),
        "monthly_won": months,
        "stage_totals": stage_totals,
        "follow_ups": [
            plain(a) for a in sorted(active_tasks, key=lambda a: a["follow_up_date"])
        ],
        "recent_activity": activity_items[:8],
    }


@app.post("/api/reset", status_code=204)
def reset_database():
    with engine.begin() as connection:
        for table in (stage_events, activities, deals, contacts, organizations):
            connection.execute(delete(table))
    seed_database(engine)
