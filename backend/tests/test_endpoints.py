"""
HTTP-level endpoint tests: health, parse, query, data, admin.
"""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as f:
        db_path = f.name
    os.environ["DB_PATH"] = db_path
    from app.db import init_db
    init_db(db_path)
    from app.main import app
    with TestClient(app) as c:
        yield c
    os.unlink(db_path)


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["db"] is True
    assert "version" in data


def test_parse_udhaar(client):
    r = client.post("/api/parse", json={"text": "Sharma ko 200 rupaye udhaar"})
    assert r.status_code == 200
    data = r.json()
    assert data["intent"] == "udhaar"
    assert data["params"]["amount"] == 200


def test_parse_followup_amount(client):
    r = client.post("/api/parse", json={
        "text": "do sau",
        "expect": "amount",
        "context": {"intent": "udhaar", "params": {"customer": {"name": "Sharma", "spoken_name": "Sharma", "is_new": True}}},
    })
    assert r.status_code == 200
    data = r.json()
    assert data["params"]["amount"] == 200


def test_customers_list_empty(client):
    r = client.get("/api/customers")
    assert r.status_code == 200
    assert r.json()["customers"] == []


def test_stock_list_empty(client):
    r = client.get("/api/stock")
    assert r.status_code == 200
    assert r.json()["items"] == []


def test_seed_and_reset(client):
    r = client.post("/api/seed")
    assert r.status_code == 200
    assert r.json()["ok"] is True

    # Seed again without replace should return 409
    r2 = client.post("/api/seed")
    assert r2.status_code == 409

    # Seed with replace should work
    r3 = client.post("/api/seed?replace=true")
    assert r3.status_code == 200

    # Reset wipes data
    client.post("/api/reset")
    r4 = client.get("/api/customers")
    assert r4.json()["customers"] == []


def test_summary_today_empty(client):
    r = client.get("/api/summary/today")
    assert r.status_code == 200
    data = r.json()
    assert data["credit_given"] == 0
    assert data["expenses"] == 0


def test_activity_empty(client):
    r = client.get("/api/activity")
    assert r.status_code == 200
    assert r.json()["items"] == []


def test_query_balance_unknown_customer(client):
    r = client.post("/api/query", json={"intent": "query_balance", "params": {"customer": {"name": "Nobody"}}})
    assert r.status_code == 200
    assert r.json()["answer"]["key"] == "query.balance.unknown"


def test_query_outstanding_empty(client):
    r = client.post("/api/query", json={"intent": "query_outstanding", "params": {}})
    assert r.status_code == 200
    data = r.json()
    assert data["data"]["total_outstanding"] == 0


def test_parse_item_includes_names(client):
    r = client.post("/api/parse", json={"text": "atta 10 kilo aaya"})
    assert r.status_code == 200
    item = r.json()["params"]["item"]
    assert item["name"] == "Atta"
    assert item["names"] == {"en": "Atta", "hi": "आटा", "mr": "कणिक"}


def test_stock_list_includes_names(client):
    client.post("/api/seed")
    r = client.get("/api/stock")
    assert r.status_code == 200
    items = r.json()["items"]
    atta = next(i for i in items if i["name"] == "Atta")
    assert atta["names"]["hi"] == "आटा"


def _commit(client, intent, params):
    import uuid
    return client.post("/api/commit", json={
        "request_id": str(uuid.uuid4()), "intent": intent, "params": params,
    })


def test_customers_counts(client):
    client.post("/api/seed")
    r = client.get("/api/customers")
    counts = r.json()["counts"]
    # Demo has 8 customers; those with credit > 0 owe money.
    assert counts["customers"] == 8
    assert counts["owing"] >= 1
    # A voice-created new customer appears immediately in the count.
    _commit(client, "udhaar", {"amount": 100, "customer": {"name": "New Person", "spoken_name": "New Person", "is_new": True}})
    counts2 = client.get("/api/customers").json()["counts"]
    assert counts2["customers"] == 9


def test_stock_in_with_cost_creates_expense(client):
    _commit(client, "stock_in", {"item": {"name": "Atta"}, "quantity": 10, "unit": "kg", "cost": 400})
    summary = client.get("/api/summary/today").json()
    assert summary["expenses"] == 400
    activity = client.get("/api/activity").json()["items"]
    assert any(i["kind"] == "expense" and i["params"].get("label", "").startswith("Stock:") for i in activity)


def test_stock_in_without_cost_no_expense(client):
    # An item with no known/default price records no expense.
    _commit(client, "stock_in", {"item": {"name": "Mystery Item"}, "quantity": 10, "unit": "kg"})
    summary = client.get("/api/summary/today").json()
    assert summary["expenses"] == 0


def test_stock_in_uses_default_price(client):
    # A known item with no stated price falls back to its default per-unit cost.
    _commit(client, "stock_in", {"item": {"name": "Atta"}, "quantity": 10, "unit": "kg"})
    summary = client.get("/api/summary/today").json()
    assert summary["expenses"] == 300


def test_stock_in_cost_idempotent(client):
    import uuid
    rid = str(uuid.uuid4())
    body = {"request_id": rid, "intent": "stock_in",
            "params": {"item": {"name": "Atta"}, "quantity": 10, "unit": "kg", "cost": 400}}
    client.post("/api/commit", json=body)
    client.post("/api/commit", json=body)  # duplicate
    summary = client.get("/api/summary/today").json()
    assert summary["expenses"] == 400  # not doubled


def test_batch_commit_atomic(client):
    import uuid
    r = client.post("/api/commit", json={
        "request_id": str(uuid.uuid4()),
        "actions": [
            {"intent": "expense", "params": {"label": "rent", "amount": 1000}},
            {"intent": "expense", "params": {"label": "power", "amount": 500}},
        ],
    })
    assert r.status_code == 200
    assert r.json()["intent"] == "batch"
    assert client.get("/api/summary/today").json()["expenses"] == 1500
