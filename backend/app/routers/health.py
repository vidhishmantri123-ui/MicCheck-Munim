from fastapi import APIRouter

from app.config import settings
from app.db import db_session

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check() -> dict[str, object]:
    """Verify service and SQLite database connectivity."""
    db_ok = False
    try:
        with db_session() as conn:
            row = conn.execute("SELECT value FROM meta WHERE key = 'schema_version'").fetchone()
            db_ok = row is not None
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "db": db_ok,
        "version": settings.app_version,
    }
