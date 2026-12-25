from sqlalchemy import delete

from backend.db import (
    activities,
    contacts,
    deals,
    engine,
    initialize_database,
    organizations,
    stage_events,
)
from backend.seed import seed_database

initialize_database(seed_if_empty=False)
with engine.begin() as connection:
    for table in (stage_events, activities, deals, contacts, organizations):
        connection.execute(delete(table))
seed_database(engine)
print("Sample data restored.")
