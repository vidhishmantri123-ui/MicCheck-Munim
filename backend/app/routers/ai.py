"""AI status router – never exposes the key."""
from __future__ import annotations

from fastapi import APIRouter

from app.config import settings

router = APIRouter(prefix="/api", tags=["ai"])


@router.get("/ai/status")
def ai_status() -> dict:
    return {
        "configured": settings.ai_configured,
        "enabled": settings.ai_enabled,
        "provider": settings.ai_provider,
    }