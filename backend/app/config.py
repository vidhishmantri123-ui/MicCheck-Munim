import os
from dataclasses import dataclass


def _env_bool(name: str, default: bool) -> bool:
    return os.getenv(name, "true" if default else "false").strip().lower() in (
        "1",
        "true",
        "yes",
        "on",
    )


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from environment variables."""

    db_path: str = os.getenv("DB_PATH", "/data/munim.db")
    cors_origins: str = os.getenv("CORS_ORIGINS", "*")
    app_version: str = "0.1.0"

    # --- Optional AI text-to-data layer (works with all of these unset) ---
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model: str = os.getenv("GEMINI_MODEL", "").strip()
    ai_enabled: bool = _env_bool("AI_ENABLED", True)
    ai_timeout_seconds: float = _env_float("AI_TIMEOUT_SECONDS", 6.0)
    ai_max_calls_per_minute: int = _env_int("AI_MAX_CALLS_PER_MINUTE", 30)
    ai_provider: str = os.getenv("AI_PROVIDER", "gemini").strip().lower() or "gemini"
    # When true, the AI layer is tried for every utterance (not only weak ones).
    ai_force: bool = _env_bool("AI_FORCE", False)
    debug_log_ai: bool = _env_bool("DEBUG_LOG_AI", False)

    def parsed_cors_origins(self) -> list[str]:
        raw = self.cors_origins.strip()
        if not raw or raw == "*":
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]

    @property
    def ai_configured(self) -> bool:
        """True when a provider key is present (model may still be defaulted)."""
        if self.ai_provider == "gemini":
            return bool(self.gemini_api_key)
        return False


settings = Settings()