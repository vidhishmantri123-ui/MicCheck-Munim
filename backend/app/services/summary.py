"""
Summary and activity-feed queries.
"""
from __future__ import annotations

import sqlite3
from typing import Any

from app.clock import today_ist
from app.schemas import paise_to_rupees


def _start_of_day_utc(date_str: str | None = None) -> str:
    """Return ISO UTC string for midnight IST of the given date (or today)."""
    from zoneinfo import ZoneInfo
    from datetime import datetime, timezone
    IST = ZoneInfo("Asia/Kolkata")
    if date_str:
        dt = datetime.fromisoformat(date_str).replace(tzinfo=IST)
    else:
        dt = today_ist()
    utc = dt.astimezone(timezone.utc)
    return utc.isoformat()


def _end_of_day_utc(date_str: str | None = None) -> str:
    """Return ISO UTC string for 23:59:59.999999 IST of the given date (or today)."""
    from zoneinfo import ZoneInfo
    from datetime import datetime, timezone, timedelta
    IST = ZoneInfo("Asia/Kolkata")
    if date_str:
        dt = datetime.fromisoformat(date_str).replace(tzinfo=IST)
    else:
        dt = today_ist()
    dt_end = dt + timedelta(hours=23, minutes=59, seconds=59, microseconds=999999)
    return dt_end.astimezone(timezone.utc).isoformat()


def today_summary(conn: sqlite3.Connection, date_str: str | None = None) -> dict[str, Any]:
    start = _start_of_day_utc(date_str)
    end   = _end_of_day_utc(date_str)

    tx_row = conn.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN type='credit'    THEN amount_paise ELSE 0 END), 0) AS credit,
            COALESCE(SUM(CASE WHEN type='repayment' THEN amount_paise ELSE 0 END), 0) AS collected,
            COUNT(*) as cnt
        FROM transactions
        WHERE created_at BETWEEN ? AND ?
        """,
        (start, end),
    ).fetchone()

    exp_row = conn.execute(
        "SELECT COALESCE(SUM(amount_paise), 0) FROM expenses WHERE created_at BETWEEN ? AND ?",
        (start, end),
    ).fetchone()

    total_outstanding_row = conn.execute(
        """
        SELECT COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE -amount_paise END), 0)
        FROM transactions
        """,
    ).fetchone()

    credit_paise   = tx_row[0]
    collected_paise = tx_row[1]
    exp_paise      = exp_row[0]
    outstanding    = max(0, total_outstanding_row[0])

    display_date = (date_str or today_ist().strftime("%Y-%m-%d"))

    return {
        "date": display_date,
        "credit_given":       paise_to_rupees(credit_paise),
        "collected":          paise_to_rupees(collected_paise),
        "expenses":           paise_to_rupees(exp_paise),
        "net":                paise_to_rupees(collected_paise - exp_paise),
        "transactions_count": tx_row[2],
        "total_outstanding":  paise_to_rupees(outstanding),
    }


def activity_feed(conn: sqlite3.Connection, limit: int = 20) -> list[dict[str, Any]]:
    """Unified newest-first feed of transactions, expenses, stock movements."""
    rows = conn.execute(
        """
        SELECT 'udhaar' AS kind,
               t.id, t.amount_paise, t.created_at,
               c.name AS customer_name, c.id AS customer_id,
               NULL AS label, NULL AS item_name, NULL AS delta, NULL AS reason
        FROM transactions t JOIN customers c ON c.id = t.customer_id
        WHERE t.type = 'credit'

        UNION ALL

        SELECT 'repayment',
               t.id, t.amount_paise, t.created_at,
               c.name, c.id,
               NULL, NULL, NULL, NULL
        FROM transactions t JOIN customers c ON c.id = t.customer_id
        WHERE t.type = 'repayment'

        UNION ALL

        SELECT 'expense',
               e.id, e.amount_paise, e.created_at,
               NULL, NULL, e.label, NULL, NULL, NULL
        FROM expenses e

        UNION ALL

        SELECT CASE sm.reason WHEN 'in' THEN 'stock_in' ELSE 'stock_out' END,
               sm.id, NULL, sm.created_at,
               NULL, NULL, NULL, i.name, sm.delta, sm.reason
        FROM stock_movements sm JOIN items i ON i.id = sm.item_id

        ORDER BY created_at DESC LIMIT ?
        """,
        (limit,),
    ).fetchall()

    feed = []
    for r in rows:
        kind = r[0]
        params: dict = {}
        if kind in ("udhaar", "repayment"):
            params = {"customer": r[4], "customer_id": r[5]}
        elif kind == "expense":
            params = {"label": r[6]}
        elif kind in ("stock_in", "stock_out"):
            params = {"item": r[7], "quantity": r[8]}
        feed.append({
            "id": r[1],
            "kind": kind,
            "params": params,
            "amount": paise_to_rupees(r[2]) if r[2] else None,
            "created_at": r[3],
        })
    return feed


def outstanding_summary(conn: sqlite3.Connection) -> dict[str, Any]:
    """Total outstanding and top-3 debtors."""
    rows = conn.execute(
        """
        SELECT c.id, c.name,
               COALESCE(SUM(CASE WHEN t.type='credit' THEN t.amount_paise ELSE -t.amount_paise END), 0) AS bal
        FROM customers c
        LEFT JOIN transactions t ON t.customer_id = c.id
        GROUP BY c.id
        HAVING bal > 0
        ORDER BY bal DESC
        LIMIT 3
        """
    ).fetchall()

    total_row = conn.execute(
        """
        SELECT COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE -amount_paise END), 0)
        FROM transactions
        """
    ).fetchone()
    total = max(0, total_row[0])

    return {
        "total_outstanding": paise_to_rupees(total),
        "top_debtors": [
            {"id": r[0], "name": r[1], "balance": paise_to_rupees(r[2])}
            for r in rows
        ],
    }
