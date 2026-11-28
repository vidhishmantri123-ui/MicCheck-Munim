import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from environment variables."""

    db_path: str = os.getenv("DB_PATH", "/data/munim.db")
    cors_origins: str = os.getenv("CORS_ORIGINS", "*")
    app_version: str = "0.1.0"

    def parsed_cors_origins(self) -> list[str]:
        raw = self.cors_origins.strip()
        if not raw or raw == "*":
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]


settings = Settings()
