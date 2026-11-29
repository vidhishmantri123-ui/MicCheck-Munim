"""
Stock service – items and movements.
"""
from __future__ import annotations

import sqlite3
from typing import Any

from app.clock import now_utc_str
from app.errors import not_found
from app.lexicon.units import canonical_unit, convert


def _normalize_name(name: str) -> str:
    return " ".join(name.strip().lower().split())


def get_item(conn: sqlite3.Connection, item_id: int) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM items WHERE id = ?", (item_id,)).fetchone()
    if not row:
        raise not_found("Item", str(item_id))
    return dict(row)


def get_or_create_item(
    conn: sqlite3.Connection, name: str, unit: str = "unit", low_threshold: float = 5.0
) -> dict[str, Any]:
    normalized = _normalize_name(name)
    row = conn.execute("SELECT * FROM items WHERE normalized_name = ?", (normalized,)).fetchone()
    if row:
        return dict(row)
    ts = now_utc_str()
    cur = conn.execute(
        "INSERT INTO items(name, normalized_name, quantity, unit, low_threshold, created_at) VALUES (?, ?, 0, ?, ?, ?)",
        (name.strip(), normalized, canonical_unit(unit), low_threshold, ts),
    )
    return {"id": cur.lastrowid, "name": name.strip(), "normalized_name": normalized,
            "quantity": 0.0, "unit": canonical_unit(unit), "low_threshold": low_threshold, "created_at": ts}


def list_items(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM items ORDER BY name").fetchall()
    return [dict(r) for r in rows]


def add_stock(
    conn: sqlite3.Connection,
    item_id: int,
    qty: float,
    spoken_unit: str,
    cost_paise: int | None = None,
) -> tuple[dict[str, Any], str | None]:
    """
    Add stock to an item.
    Returns (updated_item, warning_or_None).
    The created movement id is attached to the item dict as "_movement_id".
    Converts units if possible; otherwise keeps item's unit and warns.
    """
    item = get_item(conn, item_id)
    item_unit = item["unit"]
    canon_spoken = canonical_unit(spoken_unit)

    warning = None
    delta = qty
    if canon_spoken != item_unit:
        converted = convert(qty, canon_spoken, item_unit)
        if converted is not None:
            delta = converted
        else:
            warning = "unit_mismatch"
            # Keep item's unit and use qty as-is

    ts = now_utc_str()
    new_qty = item["quantity"] + delta
    conn.execute("UPDATE items SET quantity = ? WHERE id = ?", (new_qty, item_id))
    cur = conn.execute(
        "INSERT INTO stock_movements(item_id, delta, reason, cost_paise, created_at) VALUES (?, ?, 'in', ?, ?)",
        (item_id, delta, cost_paise, ts),
    )
    item["quantity"] = new_qty
    item["_movement_id"] = cur.lastrowid
    return item, warning


def remove_stock(
    conn: sqlite3.Connection,
    item_id: int,
    qty: float,
    spoken_unit: str,
) -> tuple[dict[str, Any], str | None]:
    """
    Remove stock from an item (clamped at 0).
    Returns (updated_item, warning_or_None).
    """
    item = get_item(conn, item_id)
    item_unit = item["unit"]
    canon_spoken = canonical_unit(spoken_unit)

    warning = None
    delta = qty
    if canon_spoken != item_unit:
        converted = convert(qty, canon_spoken, item_unit)
        if converted is not None:
            delta = converted
        else:
            warning = "unit_mismatch"

    actual_delta = min(delta, item["quantity"])
    clamped = delta > item["quantity"]
    if clamped:
        warning = "stock_clamped"

    ts = now_utc_str()
    new_qty = max(0.0, item["quantity"] - delta)
    conn.execute("UPDATE items SET quantity = ? WHERE id = ?", (new_qty, item_id))
    conn.execute(
        "INSERT INTO stock_movements(item_id, delta, reason, created_at) VALUES (?, ?, 'out', ?)",
        (item_id, actual_delta, ts),
    )
    item["quantity"] = new_qty
    return item, warning
