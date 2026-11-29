"""
Demo seed data – loads a realistic kirana shop scenario.
"""
from __future__ import annotations

import sqlite3

from app.clock import now_utc_str
from app.errors import conflict
from app.services.ledger import (
    add_expense, add_transaction, get_or_create_customer
)
from app.services.stock import get_or_create_item


DEMO_CUSTOMERS = [
    ("Sharma ji", "credit", 50000),     # ₹500 owed
    ("Ramesh Verma", "credit", 120000), # ₹1200 owed
    ("Priya Patel", "repayment", 0),    # settled
    ("Suresh Bhai", "credit", 75000),   # ₹750 owed
    ("Meena Tai", "credit", 20000),     # ₹200 owed
    ("Raju", "credit", 15000),          # ₹150 owed
    ("Kavya Ben", "repayment", 0),
    ("Anil Kaka", "credit", 300000),    # ₹3000 owed
]

DEMO_ITEMS = [
    ("Atta",      "kg",   50.0, 10.0),
    ("Chawal",    "kg",   30.0, 10.0),
    ("Dal",       "kg",   15.0,  5.0),
    ("Chini",     "kg",   20.0,  5.0),
    ("Tel",       "l",    10.0,  3.0),
    ("Namak",     "kg",   10.0,  3.0),
    ("Doodh",     "l",     8.0,  3.0),
    ("Chai Patti","g",   500.0, 100.0),
    ("Biscuit",   "pcs", 24.0,   6.0),
    ("Soap",      "pcs",  12.0,  3.0),
    ("Hing",      "g",    50.0, 20.0),   # asafoetida – will be low
    ("Haldi",     "g",    80.0, 50.0),
    ("Mirchi",    "g",   100.0, 50.0),
    ("Dhaniya",   "g",    30.0, 50.0),   # will be low
    ("Maida",     "kg",    2.0,  5.0),   # will be low
]

DEMO_EXPENSES = [
    ("Electricity bill", 50000),   # ₹500
    ("Shop rent",       200000),   # ₹2000
    ("Packing material", 15000),   # ₹150
    ("Transport",        30000),   # ₹300
    ("Cleaning",          5000),   # ₹50
]

# --- "ai" profile: a busier shop that shows off the AI text-to-data layer ---
# Names mirror the AI example sentences (Sharma, Patil, Meena, Gupta, ...).
DEMO2_CUSTOMERS = [
    ("Sharma ji", "credit", 50000),     # ₹500 owed
    ("Patil bhai", "credit", 120000),   # ₹1200 owed
    ("Meena Tai", "credit", 20000),     # ₹200 owed
    ("Gupta ji", "credit", 90000),      # ₹900 owed
    ("Ramesh", "repayment", 0),         # settled
    ("Suresh", "credit", 15000),        # ₹150 owed
    ("Anil Kaka", "credit", 300000),    # ₹3000 owed
    ("Kavya Ben", "repayment", 0),      # settled
    ("Raju", "credit", 15000),          # ₹150 owed
    ("Priya Patel", "credit", 45000),   # ₹450 owed
]

DEMO2_EXPENSES = [
    ("Electricity bill", 120000),   # ₹1200
    ("Shop rent",       200000),   # ₹2000
    ("Packing material", 15000),   # ₹150
    ("Transport",        30000),   # ₹300
    ("Doodh purchase",   40000),   # ₹400
    ("Cleaning",          5000),   # ₹50
]


def has_data(conn: sqlite3.Connection) -> bool:
    row = conn.execute("SELECT COUNT(*) FROM customers").fetchone()
    return row[0] > 0


def wipe_all(conn: sqlite3.Connection) -> None:
    for tbl in ("expenses", "stock_movements", "items", "transactions", "customers", "idempotency"):
        conn.execute(f"DELETE FROM {tbl}")


def seed(conn: sqlite3.Connection, replace: bool = False, profile: str = "default") -> dict:
    if has_data(conn) and not replace:
        raise conflict("not_empty", "Database already has data. Use replace=true to overwrite.")

    if replace:
        wipe_all(conn)

    customers = DEMO2_CUSTOMERS if profile == "ai" else DEMO_CUSTOMERS
    expenses = DEMO2_EXPENSES if profile == "ai" else DEMO_EXPENSES

    # Customers + transactions
    for name, tx_type, amount_paise in customers:
        c = get_or_create_customer(conn, name)
        if amount_paise > 0:
            add_transaction(conn, c["id"], tx_type, amount_paise)
        # Add a repayment for settled customers to show activity
        if tx_type == "repayment":
            add_transaction(conn, c["id"], "credit", 50000)
            add_transaction(conn, c["id"], "repayment", 50000)

    # Items + stock
    # A few arrivals carry a purchase cost so they show up as stock expenses.
    stock_costs = {"Atta": 40000, "Chawal": 30000, "Dal": 15000}  # ₹400/₹300/₹150
    for name, unit, qty, threshold in DEMO_ITEMS:
        item = get_or_create_item(conn, name, unit, threshold)
        conn.execute("UPDATE items SET quantity = ? WHERE id = ?", (qty, item["id"]))
        cur = conn.execute(
            "INSERT INTO stock_movements(item_id, delta, reason, created_at) VALUES (?, ?, 'in', ?)",
            (item["id"], qty, now_utc_str()),
        )
        cost = stock_costs.get(name)
        if cost:
            add_expense(
                conn,
                f"Stock: {name} {qty:g} {unit}",
                cost,
                kind="stock",
                stock_movement_id=cur.lastrowid,
            )

    # Expenses
    for label, amount_paise in expenses:
        add_expense(conn, label, amount_paise)

    return {
        "profile": profile,
        "customers": len(customers),
        "items": len(DEMO_ITEMS),
        "expenses": len(expenses),
    }
