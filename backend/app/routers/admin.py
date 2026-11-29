"""Admin router: seed and reset endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Query

from app.db import db_write
from app.services.seed import seed, wipe_all

router = APIRouter(prefix="/api", tags=["admin"])


@router.post("/seed")
def seed_db(replace: bool = Query(default=False), profile: str = Query(default="default")) -> dict:
    with db_write() as conn:
        result = seed(conn, replace=replace, profile=profile)
    return {"ok": True, "seeded": result}


@router.post("/reset")
def reset_db() -> dict:
    with db_write() as conn:
        wipe_all(conn)
    return {"ok": True, "message": "All data wiped"}
