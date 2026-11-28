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


def init_db(db_path: str | None = None) -> None:
    """Apply schema.sql to the database (idempotent)."""
    schema_path = Path(__file__).parent / "schema.sql"
    sql = schema_path.read_text(encoding="utf-8")

    conn = get_connection(db_path)
    try:
        # Execute each statement separately (sqlite3 doesn't support executescript in WAL mode easily)
        conn.executescript(sql)
        conn.execute(
            "INSERT OR IGNORE INTO meta(key, value) VALUES ('schema_version', '2');"
        )
        conn.commit()
    finally:
        conn.close()
