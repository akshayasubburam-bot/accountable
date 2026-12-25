import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    Numeric,
    String,
    Table,
    Text,
    create_engine,
    event,
)

metadata = MetaData()
organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(160), nullable=False),
    Column("website", String(255)),
    Column("industry", String(100)),
    Column("notes", Text),
)
contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(160), nullable=False),
    Column("email", String(255)),
    Column("phone", String(80)),
    Column("job_title", String(120)),
    Column("status", String(20), nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="RESTRICT")),
    CheckConstraint("status IN ('Lead','Qualified','Customer')"),
)
deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(180), nullable=False),
    Column(
        "organization_id",
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("contact_id", ForeignKey("contacts.id", ondelete="RESTRICT")),
    Column("stage", String(30), nullable=False),
    Column("value_usd", Numeric(12, 2), nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date, nullable=False),
    Column("actual_close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    CheckConstraint(
        "stage IN ('New','Qualified','Proposal','Negotiation','Won','Lost')"
    ),
    CheckConstraint("value_usd >= 0"),
    CheckConstraint("probability BETWEEN 0 AND 100"),
)
activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="RESTRICT")),
    Column("deal_id", ForeignKey("deals.id", ondelete="RESTRICT")),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    CheckConstraint("type IN ('Note','Call','Email')"),
    CheckConstraint("(contact_id IS NOT NULL) + (deal_id IS NOT NULL) = 1"),
)
stage_events = Table(
    "stage_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
    Column("from_stage", String(30), nullable=False),
    Column("to_stage", String(30), nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
)


def database_url() -> str:
    path = Path(os.getenv("ACCOUNTABLE_DB_PATH", "data/accountable.db"))
    if not path.is_absolute():
        path = Path.cwd() / path
    path.parent.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{path.as_posix()}"


engine = create_engine(database_url(), connect_args={"check_same_thread": False})


@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, _record):
    cursor = connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def initialize_database(seed_if_empty: bool = True) -> None:
    metadata.create_all(engine)
    with engine.begin() as connection:
        empty = connection.execute(organizations.select().limit(1)).first() is None
    if seed_if_empty and empty:
        from backend.seed import seed_database

        seed_database(engine)
