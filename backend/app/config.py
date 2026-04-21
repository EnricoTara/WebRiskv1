"""Application configuration loaded from environment variables.

Semua config harus di sini — TIDAK BOLEH ada hardcoded config di tempat lain.
Ini memastikan project cloud-ready: migrasi ke GCP cukup ubah env vars.
"""
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Application
    APP_NAME: str = "Web Risk Portal API"
    APP_ENV: str = "development"  # development | staging | production
    DEBUG: bool = True
    LOG_LEVEL: str = "INFO"

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # CORS
    FRONTEND_ORIGIN: str = "http://localhost:3000"

    # Database
    DATABASE_URL: str = Field(
        default="postgresql://webrisk:webrisk_dev_password@localhost:5432/webrisk"
    )

    # Google Web Risk
    USE_MOCK_WEBRISK: bool = True
    GOOGLE_APPLICATION_CREDENTIALS: str | None = None
    GOOGLE_WEBRISK_PROJECT_ID: str | None = None

    # Quota
    MONTHLY_SUBMISSION_QUOTA: int = 20000

    # Security (placeholder untuk auth)
    SECRET_KEY: str = "change-me"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @property
    def cors_origins(self) -> list[str]:
        # Bisa multi-origin di-comma-separated
        return [origin.strip() for origin in self.FRONTEND_ORIGIN.split(",")]


@lru_cache
def get_settings() -> Settings:
    """Singleton getter — di-cache supaya tidak re-load env setiap kali."""
    return Settings()


settings = get_settings()
