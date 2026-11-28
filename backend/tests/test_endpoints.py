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
