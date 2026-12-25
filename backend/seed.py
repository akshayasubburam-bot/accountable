from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import insert

from backend.db import activities, contacts, deals, organizations, stage_events

PROBABILITIES = {
    "New": 20,
    "Qualified": 40,
    "Proposal": 60,
    "Negotiation": 80,
    "Won": 100,
    "Lost": 0,
}


def seed_database(engine):
    today = date.today()
    org_rows = [
        {
            "id": 1,
            "name": "Fieldwork Co.",
            "website": "fieldwork.example",
            "industry": "Design",
            "notes": "Independent creative studio.",
        },
        {
            "id": 2,
            "name": "Common Thread",
            "website": "commonthread.example",
            "industry": "Technology",
            "notes": "Growing product team.",
        },
        {
            "id": 3,
            "name": "Northstar Studio",
            "website": "northstar.example",
            "industry": "Consulting",
            "notes": "Long-term partner.",
        },
        {
            "id": 4,
            "name": "Atlas Works",
            "website": "atlas.example",
            "industry": "Manufacturing",
            "notes": "Regional manufacturer.",
        },
        {
            "id": 5,
            "name": "Kinfield",
            "website": "kinfield.example",
            "industry": "Health",
            "notes": "New business lead.",
        },
        {
            "id": 6,
            "name": "Juniper Labs",
            "website": "juniper.example",
            "industry": "Software",
            "notes": "Recently renewed.",
        },
    ]
    contact_rows = [
        {
            "id": 1,
            "name": "Ana Ruiz",
            "email": "ana@fieldwork.example",
            "phone": "555-0101",
            "job_title": "Founder",
            "status": "Customer",
            "organization_id": 1,
        },
        {
            "id": 2,
            "name": "Eli Brooks",
            "email": "eli@commonthread.example",
            "phone": "555-0102",
            "job_title": "Operations Lead",
            "status": "Qualified",
            "organization_id": 2,
        },
        {
            "id": 3,
            "name": "Maya Chen",
            "email": "maya@northstar.example",
            "phone": "555-0103",
            "job_title": "Director",
            "status": "Customer",
            "organization_id": 3,
        },
        {
            "id": 4,
            "name": "Sam Patel",
            "email": "sam@atlas.example",
            "phone": "555-0104",
            "job_title": "VP, Sales",
            "status": "Qualified",
            "organization_id": 4,
        },
        {
            "id": 5,
            "name": "Farah Khan",
            "email": "farah@kinfield.example",
            "phone": "555-0105",
            "job_title": "Owner",
            "status": "Lead",
            "organization_id": 5,
        },
        {
            "id": 6,
            "name": "Nora James",
            "email": "nora@juniper.example",
            "phone": "555-0106",
            "job_title": "CEO",
            "status": "Customer",
            "organization_id": 6,
        },
    ]
    source = [
        ("Spring campaign", 1, 1, "New", 24000, 24),
        ("Studio retainer", 5, 5, "New", 18000, 42),
        ("Team expansion", 2, 2, "Qualified", 36000, 40),
        ("Brand refresh", 1, 1, "Qualified", 22000, 32),
        ("Annual partnership", 3, 3, "Proposal", 58000, -3),
        ("Research sprint", 5, 5, "Proposal", 31000, 28),
        ("Atlas renewal", 4, 4, "Negotiation", 72000, 11),
        ("Q4 advisory", 3, 3, "Negotiation", 45000, 21),
        ("Launch support", 6, 6, "Won", 42500, -8),
        ("Website audit", 5, 5, "Lost", 12000, -18),
        ("Content partnership", 1, 1, "Won", 28000, -36),
        ("Planning workshop", 2, 2, "Won", 19500, -66),
        ("Advisory renewal", 3, 3, "Won", 34000, -98),
        ("Sales enablement", 4, 4, "Won", 21500, -128),
        ("Pilot project", 5, 5, "Lost", 14500, -47),
    ]
    deal_rows = [
        {
            "id": i,
            "name": name,
            "organization_id": org_id,
            "contact_id": contact_id,
            "stage": stage,
            "value_usd": Decimal(amount),
            "probability": PROBABILITIES[stage],
            "expected_close_date": today + timedelta(days=offset),
            "actual_close_date": today + timedelta(days=offset)
            if stage == "Won"
            else None,
            "position": i,
        }
        for i, (name, org_id, contact_id, stage, amount, offset) in enumerate(
            source, start=1
        )
    ]
    now = datetime.now(UTC).replace(tzinfo=None)
    activity_rows = [
        {
            "id": 1,
            "type": "Call",
            "description": "Reviewed the onboarding timeline and agreed to share the updated plan.",
            "occurred_at": now - timedelta(hours=2),
            "contact_id": 2,
            "deal_id": None,
            "follow_up_date": today,
            "done": False,
        },
        {
            "id": 2,
            "type": "Email",
            "description": "Send the revised proposal and confirm the scope.",
            "occurred_at": now - timedelta(days=3),
            "contact_id": None,
            "deal_id": 5,
            "follow_up_date": today - timedelta(days=3),
            "done": False,
        },
        {
            "id": 3,
            "type": "Note",
            "description": "Interested in a spring launch campaign.",
            "occurred_at": now - timedelta(days=1),
            "contact_id": 1,
            "deal_id": None,
            "follow_up_date": today + timedelta(days=1),
            "done": False,
        },
        {
            "id": 4,
            "type": "Email",
            "description": "Shared the annual partnership outline.",
            "occurred_at": now - timedelta(days=4),
            "contact_id": None,
            "deal_id": 5,
            "follow_up_date": None,
            "done": False,
        },
    ]
    with engine.begin() as connection:
        connection.execute(insert(organizations), org_rows)
        connection.execute(insert(contacts), contact_rows)
        connection.execute(insert(deals), deal_rows)
        connection.execute(insert(activities), activity_rows)
        connection.execute(
            insert(stage_events),
            [
                {
                    "deal_id": 9,
                    "from_stage": "Negotiation",
                    "to_stage": "Won",
                    "occurred_at": now - timedelta(days=8),
                }
            ],
        )
