"""
Ledger service – customers and transactions.
"""
from __future__ import annotations

import sqlite3
from typing import Any

from app.clock import now_utc_str
from app.errors import AppError, not_found


def _normalize_name(name: str) -> str:
    return " ".join(name.strip().lower().split())


# ---------------------------------------------------------------------------
# Customer CRUD
# ---------------------------------------------------------------------------

def create_customer(conn: sqlite3.Connection, name: str) -> dict[str, Any]:
    normalized = _normalize_name(name)
    ts = now_utc_str()
    cur = conn.execute(
        "INSERT INTO customers(name, normalized_name, created_at) VALUES (?, ?, ?)",
        (name.strip(), normalized, ts),
    )
    return {"id": cur.lastrowid, "name": name.strip(), "normalized_name": normalized, "created_at": ts}


def get_customer(conn: sqlite3.Connection, customer_id: int) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
    if not row:
        raise not_found("Customer", str(customer_id))
    return dict(row)


def get_or_create_customer(conn: sqlite3.Connection, name: str, is_new: bool = False) -> dict[str, Any]:
    normalized = _normalize_name(name)
    row = conn.execute(
        "SELECT * FROM customers WHERE normalized_name = ?", (normalized,)
    ).fetchone()
    if row:
        return dict(row)
    return create_customer(conn, name)


def list_customers(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM customers ORDER BY name").fetchall()
    return [dict(r) for r in rows]


# ---------------------------------------------------------------------------
# Balance
# ---------------------------------------------------------------------------

def customer_balance_paise(conn: sqlite3.Connection, customer_id: int) -> int:
    """Sum credits minus repayments in paise (positive = owed TO shop, negative = advance)."""
    row = conn.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE 0 END), 0) -
            COALESCE(SUM(CASE WHEN type='repayment' THEN amount_paise ELSE 0 END), 0)
        FROM transactions WHERE customer_id = ?
        """,
        (customer_id,),
    ).fetchone()
    return row[0]


def customer_last_activity(conn: sqlite3.Connection, customer_id: int) -> str | None:
    row = conn.execute(
        "SELECT created_at FROM transactions WHERE customer_id = ? ORDER BY created_at DESC LIMIT 1",
        (customer_id,),
    ).fetchone()
    return row[0] if row else None


# ---------------------------------------------------------------------------
# Transactions
# ---------------------------------------------------------------------------

def add_transaction(
    conn: sqlite3.Connection,
    customer_id: int,
    tx_type: str,
    amount_paise: int,
    note: str = "",
) -> dict[str, Any]:
    ts = now_utc_str()
    cur = conn.execute(
        "INSERT INTO transactions(customer_id, type, amount_paise, note, created_at) VALUES (?, ?, ?, ?, ?)",
        (customer_id, tx_type, amount_paise, note, ts),
    )
    return {"id": cur.lastrowid, "customer_id": customer_id, "type": tx_type,
            "amount_paise": amount_paise, "note": note, "created_at": ts}


# ---------------------------------------------------------------------------
# Expenses
# ---------------------------------------------------------------------------

def add_expense(
    conn: sqlite3.Connection,
    label: str,
    amount_paise: int,
    kind: str = "general",
    stock_movement_id: int | None = None,
) -> dict[str, Any]:
    normalized = _normalize_name(label)
    ts = now_utc_str()
    cur = conn.execute(
        "INSERT INTO expenses(label, normalized_label, amount_paise, kind, stock_movement_id, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (label.strip(), normalized, amount_paise, kind, stock_movement_id, ts),
    )
    return {"id": cur.lastrowid, "label": label.strip(), "amount_paise": amount_paise,
            "kind": kind, "stock_movement_id": stock_movement_id, "created_at": ts}
