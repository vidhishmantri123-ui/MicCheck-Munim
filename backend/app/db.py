import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from app.config import settings


def get_db_path() -> str:
    return os.getenv("DB_PATH", settings.db_path)


def get_connection(db_path: str | None = None) -> sqlite3.Connection:
    target = db_path or get_db_path()
    if target != ":memory:":
        Path(target).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


@contextmanager
def db_session(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Read/query session – auto-commits on exit."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


@contextmanager
def db_write(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Write session – uses BEGIN IMMEDIATE for serialised writes."""
    conn = get_connection(db_path)
    try:
        conn.execute("BEGIN IMMEDIATE;")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _column_names(conn: sqlite3.Connection, table: str) -> set[str]:
    rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return {r[1] for r in rows}


def _migrate(conn: sqlite3.Connection) -> None:
    """Guarded, in-place upgrades so existing Docker volumes survive."""
    # stock_movements.cost_paise
    if "cost_paise" not in _column_names(conn, "stock_movements"):
        conn.execute("ALTER TABLE stock_movements ADD COLUMN cost_paise INTEGER NULL")
    # expenses.kind + expenses.stock_movement_id
    exp_cols = _column_names(conn, "expenses")
    if "kind" not in exp_cols:
        conn.execute(
            "ALTER TABLE expenses ADD COLUMN kind TEXT NOT NULL DEFAULT 'general'"
        )
    if "stock_movement_id" not in exp_cols:
        conn.execute(
            "ALTER TABLE expenses ADD COLUMN stock_movement_id INTEGER NULL"
        )
    conn.execute("PRAGMA user_version = 3;")


def init_db(db_path: str | None = None) -> None:
    """Apply schema.sql to the database (idempotent) and run in-place migrations."""
    schema_path = Path(__file__).parent / "schema.sql"
    sql = schema_path.read_text(encoding="utf-8")

    conn = get_connection(db_path)
    try:
        # Execute each statement separately (sqlite3 doesn't support executescript in WAL mode easily)
        conn.executescript(sql)
        _migrate(conn)
        conn.execute(
            "INSERT OR IGNORE INTO meta(key, value) VALUES ('schema_version', '3');"
        )
        conn.commit()
    finally:
        conn.close()
