"""
Commit endpoint tests: idempotency, udhaar, repayment, overpaid, stock_clamped.
"""
from __future__ import annotations

import os
import tempfile
import uuid

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as f:
        db_path = f.name
    os.environ["DB_PATH"] = db_path
    # Reload app with new DB path
    from app.db import init_db
    init_db(db_path)
    from app.main import app
    with TestClient(app) as c:
        yield c
    os.unlink(db_path)


def _commit(client, intent: str, params: dict, req_id: str | None = None):
    return client.post(
        "/api/commit",
        json={"request_id": req_id or str(uuid.uuid4()), "intent": intent, "params": params},
    )


def test_udhaar_creates_customer(client):
    r = _commit(client, "udhaar", {"customer": {"name": "TestUser", "spoken_name": "TestUser", "is_new": True}, "amount": 500})
    assert r.status_code == 200
    data = r.json()
    assert data["ok"] is True
    assert data["result"]["balance"] == 500


def test_repayment_reduces_balance(client):
    cname = {"name": "PayUser", "spoken_name": "PayUser", "is_new": True}
    _commit(client, "udhaar", {"customer": cname, "amount": 500})
    r = _commit(client, "repayment", {"customer": {**cname, "is_new": False}, "amount": 200})
    assert r.status_code == 200
    assert r.json()["result"]["balance"] == 300


def test_repayment_overpaid_warning(client):
    # Overpayment no longer creates an advance: the balance is clamped at 0 and
    # no "overpaid" warning is emitted; the payment is just recorded.
    cname = {"name": "OverUser", "spoken_name": "OverUser", "is_new": True}
    _commit(client, "udhaar", {"customer": cname, "amount": 100})
    r = _commit(client, "repayment", {"customer": {**cname, "is_new": False}, "amount": 500})
    assert r.status_code == 200
    data = r.json()
    assert data["warning"] is None
    assert data["result"]["balance"] == 0


def test_repayment_counts_as_collected(client):
    cname = {"name": "PayUser", "spoken_name": "PayUser", "is_new": True}
    _commit(client, "udhaar", {"customer": cname, "amount": 300})
    _commit(client, "repayment", {"customer": {**cname, "is_new": False}, "amount": 500})
    summary = client.get("/api/summary/today").json()
    assert summary["collected"] == 500


def test_idempotency(client):
    req_id = str(uuid.uuid4())
    cname = {"name": "IdemUser", "spoken_name": "IdemUser", "is_new": True}
    r1 = _commit(client, "udhaar", {"customer": cname, "amount": 100}, req_id)
    r2 = _commit(client, "udhaar", {"customer": cname, "amount": 100}, req_id)
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r2.json()["duplicate"] is True


def test_stock_in_and_out(client):
    # Add stock
    r = _commit(client, "stock_in", {"item": {"name": "Rice", "is_new": True}, "quantity": 10, "unit": "kg"})
    assert r.status_code == 200
    assert r.json()["result"]["quantity"] == 10

    # Remove some
    r2 = _commit(client, "stock_out", {"item": {"name": "Rice", "is_new": False}, "quantity": 3, "unit": "kg"})
    assert r2.status_code == 200
    assert r2.json()["result"]["quantity"] == 7


def test_stock_out_clamped(client):
    _commit(client, "stock_in", {"item": {"name": "Salt", "is_new": True}, "quantity": 2, "unit": "kg"})
    r = _commit(client, "stock_out", {"item": {"name": "Salt", "is_new": False}, "quantity": 10, "unit": "kg"})
    assert r.status_code == 200
    data = r.json()
    assert data["warning"] == "stock_clamped"
    assert data["result"]["quantity"] == 0


def test_expense(client):
    r = _commit(client, "expense", {"label": "Electricity", "amount": 500})
    assert r.status_code == 200
    data = r.json()
    assert data["ok"] is True
    assert data["result"]["label"] == "Electricity"
