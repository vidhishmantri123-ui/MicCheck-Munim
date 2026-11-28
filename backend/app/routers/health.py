"""Health router (extended with customer/item counts)."""
from fastapi import APIRouter

from app.db import db_session, get_db_path

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health() -> dict:
    db_ok = False
    customers = 0
    items = 0
    try:
        with db_session() as conn:
            conn.execute("SELECT 1 FROM meta LIMIT 1")
            db_ok = True
            r = conn.execute("SELECT COUNT(*) FROM customers").fetchone()
            customers = r[0]
            r2 = conn.execute("SELECT COUNT(*) FROM items").fetchone()
            items = r2[0]
    except Exception:
        db_ok = False

    return {
        "status": "ok",
        "db": db_ok,
        "version": "0.2.0",
        "customers": customers,
        "items": items,
    }
