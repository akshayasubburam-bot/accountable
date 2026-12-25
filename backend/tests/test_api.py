from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from backend import main
from backend.db import metadata
from backend.seed import seed_database


@pytest.fixture
def client(tmp_path, monkeypatch):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False}
    )
    metadata.create_all(engine)
    seed_database(engine)
    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setattr(main, "initialize_database", lambda: None)
    with TestClient(main.app) as test_client:
        yield test_client
    engine.dispose()


def test_crud_search_and_contact_filter(client):
    created = client.post(
        "/api/organizations", json={"name": "Lantern House", "industry": "Design"}
    )
    assert created.status_code == 201
    assert (
        client.get("/api/organizations?q=lantern").json()[0]["name"] == "Lantern House"
    )
    assert len(client.get("/api/contacts?status=Lead").json()) == 1
    person = client.post(
        "/api/contacts",
        json={
            "name": "New Person",
            "organization_id": created.json()["id"],
            "status": "Lead",
        },
    )
    assert person.status_code == 201
    assert (
        client.put(
            f"/api/contacts/{person.json()['id']}",
            json={
                "name": "New Person Updated",
                "organization_id": created.json()["id"],
                "status": "Qualified",
            },
        ).json()["status"]
        == "Qualified"
    )


def test_stage_transition_probability_event_and_pipeline_totals(client):
    deal_id = 1
    moved = client.patch(f"/api/deals/{deal_id}/stage?stage=Proposal")
    assert moved.json()["probability"] == 60
    detail = client.get(f"/api/deals/{deal_id}").json()
    assert any(
        item["text"] == "Moved from New to Proposal" for item in detail["timeline"]
    )
    manually_set = dict(detail, probability=35)
    assert (
        client.put(f"/api/deals/{deal_id}", json=manually_set).json()["probability"]
        == 35
    )
    assert (
        client.patch(f"/api/deals/{deal_id}/stage?stage=Negotiation").json()[
            "probability"
        ]
        == 80
    )


def test_deletion_is_restricted_for_linked_records(client):
    assert client.delete("/api/organizations/1").status_code == 409
    assert client.delete("/api/contacts/2").status_code == 409
    assert client.delete("/api/deals/5").status_code == 409


def test_dashboard_aggregations_and_follow_up_completion(client):
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["open_value"] > 0
    assert dashboard["expected_revenue"] > 0
    assert len(dashboard["monthly_won"]) == 6
    assert dashboard["follow_ups"]
    activity_id = dashboard["follow_ups"][0]["id"]
    assert (
        client.patch(f"/api/activities/{activity_id}/done?done=true").json()["done"]
        is True
    )
    assert all(
        item["id"] != activity_id
        for item in client.get("/api/dashboard").json()["follow_ups"]
    )


def test_create_deal_uses_stage_probability_and_won_date(client):
    org_id = client.get("/api/organizations").json()[0]["id"]
    result = client.post(
        "/api/deals",
        json={
            "name": "Closed project",
            "organization_id": org_id,
            "stage": "Won",
            "value_usd": "1234.50",
            "expected_close_date": (date.today() - timedelta(days=3)).isoformat(),
        },
    )
    assert result.status_code == 201
    assert result.json()["probability"] == 100
    assert result.json()["actual_close_date"] == date.today().isoformat()


def test_activity_requires_exactly_one_target(client):
    result = client.post(
        "/api/activities",
        json={"type": "Note", "description": "Bad", "contact_id": 1, "deal_id": 1},
    )
    assert result.status_code == 422


def test_pipeline_order_is_persisted(client):
    response = client.patch("/api/deals/order", json={"New": [2, 1]})
    assert response.status_code == 200
    new_deals = [d for d in client.get("/api/deals").json() if d["stage"] == "New"]
    assert [d["id"] for d in sorted(new_deals, key=lambda d: d["position"])] == [2, 1]


def test_record_relationships_search_sort_and_timeline(client):
    organization = client.get("/api/organizations/1").json()
    assert organization["contacts"] and organization["deals"]
    person = client.get("/api/contacts/1").json()
    assert person["organization"]["id"] == 1
    assert person["deals"]
    assert client.get("/api/contacts?q=ANA").json()[0]["name"] == "Ana Ruiz"
    ordered = client.get("/api/deals?order=value_usd&direction=desc").json()
    assert ordered[0]["value_usd"] == 72000
    detail = client.get("/api/deals/9").json()
    assert detail["timeline"][0]["kind"] == "stage"


def test_validation_exact_money_and_deletion_policy(client):
    org_id = client.get("/api/organizations").json()[0]["id"]
    rejected = client.post(
        "/api/deals",
        json={
            "name": "Invalid",
            "organization_id": org_id,
            "value_usd": "-0.01",
            "expected_close_date": date.today().isoformat(),
        },
    )
    assert rejected.status_code == 422
    created = client.post(
        "/api/deals",
        json={
            "name": "Exact cents",
            "organization_id": org_id,
            "value_usd": "1234.56",
            "expected_close_date": date.today().isoformat(),
        },
    )
    assert created.status_code == 201
    assert created.json()["value_usd"] == 1234.56
    # An unlinked organization can be removed, while a removed activity also removes its follow-up.
    standalone = client.post("/api/organizations", json={"name": "Standalone"}).json()
    assert client.delete(f"/api/organizations/{standalone['id']}").status_code == 204
    activity_id = client.get("/api/dashboard").json()["follow_ups"][0]["id"]
    assert client.delete(f"/api/activities/{activity_id}").status_code == 204
    assert all(
        item["id"] != activity_id
        for item in client.get("/api/dashboard").json()["follow_ups"]
    )


def test_reset_restores_seeded_records_without_using_local_database(client):
    before = client.get("/api/dashboard").json()["organizations"]
    client.post("/api/organizations", json={"name": "Temporary"})
    assert client.get("/api/dashboard").json()["organizations"] == before + 1
    assert client.post("/api/reset").status_code == 204
    assert client.get("/api/dashboard").json()["organizations"] == before
    assert all(
        item["name"] != "Temporary" for item in client.get("/api/organizations").json()
    )
