from typing import Any, Dict, List, Union
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


DEFAULT_JWT_SECRET_KEY = "visioncart_super_secret_jwt_key_change_in_production_99881122"
DEFAULT_SQLITE_ASYNC_URL = "sqlite+aiosqlite:///./visioncart.db"
DEFAULT_SQLITE_SYNC_URL = "sqlite:///./visioncart.db"


def _strip_asyncpg_incompatible_params(url: str) -> tuple[str, bool]:
    """Strip libpq query params unsupported by asyncpg and report if SSL is requested."""
    parsed = urlparse(url)
    if not parsed.query:
        return url, False
    query = parse_qs(parsed.query, keep_blank_values=True)
    ssl_modes = [v.lower() for v in query.get("sslmode", [])]
    requires_ssl = any(m in ("require", "verify-ca", "verify-full", "prefer") for m in ssl_modes)
    changed = False
    for unsupported in ("sslmode", "channel_binding"):
        if unsupported in query:
            query.pop(unsupported, None)
            changed = True
    if not changed:
        return url, requires_ssl
    new_query = urlencode([(k, val) for k, vals in query.items() for val in vals])
    return urlunparse(parsed._replace(query=new_query)), requires_ssl


def normalize_async_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use the asyncpg driver while preserving SQLite URLs."""
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        cleaned = "postgresql+asyncpg://" + cleaned[len("postgres://"):]
    elif cleaned.startswith("postgresql+psycopg2://"):
        cleaned = "postgresql+asyncpg://" + cleaned[len("postgresql+psycopg2://"):]
    elif cleaned.startswith("postgresql+psycopg://"):
        cleaned = "postgresql+asyncpg://" + cleaned[len("postgresql+psycopg://"):]
    elif cleaned.startswith("postgresql://"):
        cleaned = "postgresql+asyncpg://" + cleaned[len("postgresql://"):]

    if cleaned.startswith("postgresql+asyncpg://"):
        cleaned, _ = _strip_asyncpg_incompatible_params(cleaned)
    return cleaned


def normalize_sync_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use the sync psycopg2 driver while preserving SQLite URLs."""
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg2://" + cleaned[len("postgres://"):]
    if cleaned.startswith("postgresql+asyncpg://"):
        return "postgresql+psycopg2://" + cleaned[len("postgresql+asyncpg://"):]
    if cleaned.startswith("postgresql+psycopg://"):
        return "postgresql+psycopg2://" + cleaned[len("postgresql+psycopg://"):]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg2://" + cleaned[len("postgresql://"):]
    return cleaned


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    PORT: int = 8000
    HOST: str = "0.0.0.0"

    @field_validator("DEBUG", mode="before")
    @classmethod
    def assemble_debug(cls, v):
        if isinstance(v, str):
            return v.lower() in ("true", "1", "t", "yes", "y", "debug", "dev")
        return bool(v)

    # Security & Auth
    JWT_SECRET_KEY: str = DEFAULT_JWT_SECRET_KEY
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    # Database URLs
    DATABASE_URL: str = DEFAULT_SQLITE_ASYNC_URL
    SYNC_DATABASE_URL: str = DEFAULT_SQLITE_SYNC_URL
    DATABASE_SSL_REQUIRE: bool = False

    # Detector Service
    DETECTOR_MODE: str = "mock"  # "mock", "yolo", or "client"
    MODEL_PATH: str = "computer_vision/models/VisionCart_18SKU_V2_best.pt"
    CONFIDENCE_THRESHOLD: float = 0.35
    DETECTOR_DEVICE: str = "cpu"

    # Detection Confidence Thresholds (Correction Flow)
    ACCEPT_CONF: float = 0.50
    REVIEW_CONF: float = 0.25

    # Corrections Storage
    CORRECTIONS_DIR: str = "backend/data/corrections"
    CORRECTIONS_MAX_MB: int = 2

    # Temporal Smoothing (N frames consecutive appearance confirms item; items never auto-remove)
    SMOOTHING_N_FRAMES: int = 3

    # Seed Admin & Cashier
    SEED_ADMIN_EMAIL: str = "admin@visioncart.local"
    SEED_ADMIN_PASSWORD: str = "Admin@1234"
    SEED_CASHIER_EMAIL: str = "cashier@visioncart.local"
    SEED_CASHIER_PASSWORD: str = "Cashier@1234"

    # CORS Settings
    CORS_ORIGINS: Union[str, List[str]] = (
        "http://localhost:5173,http://localhost:3000,http://localhost:80,http://localhost,"
        "http://127.0.0.1:5173,http://127.0.0.1:3000,http://127.0.0.1:80"
    )

    @model_validator(mode="after")
    def normalize_database_urls(self) -> "Settings":
        raw_async_url = self.DATABASE_URL.strip()
        _, url_requires_ssl = _strip_asyncpg_incompatible_params(raw_async_url)
        if url_requires_ssl:
            self.DATABASE_SSL_REQUIRE = True

        self.DATABASE_URL = normalize_async_database_url(raw_async_url)
        # If SYNC_DATABASE_URL was left at the SQLite default while DATABASE_URL points elsewhere
        # (for example, Railway/Neon PostgreSQL DATABASE_URL), derive SYNC_DATABASE_URL from it.
        if (
            self.SYNC_DATABASE_URL == DEFAULT_SQLITE_SYNC_URL
            and self.DATABASE_URL != DEFAULT_SQLITE_ASYNC_URL
        ):
            self.SYNC_DATABASE_URL = normalize_sync_database_url(raw_async_url)
        else:
            self.SYNC_DATABASE_URL = normalize_sync_database_url(self.SYNC_DATABASE_URL)
        return self

    @property
    def async_database_connect_args(self) -> Dict[str, Any]:
        if self.DATABASE_URL.startswith("sqlite"):
            return {"check_same_thread": False}
        if self.DATABASE_SSL_REQUIRE or "neon.tech" in self.DATABASE_URL:
            return {"ssl": "require"}
        return {}

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.strip().lower() == "production"

    def validate_production_security(self) -> None:
        """Ensure production deployments do not boot with development JWT placeholders."""
        if not self.is_production:
            return
        if not self.JWT_SECRET_KEY or self.JWT_SECRET_KEY == DEFAULT_JWT_SECRET_KEY:
            raise RuntimeError(
                "Unsafe JWT_SECRET_KEY in production. Set a unique random JWT_SECRET_KEY (32+ chars)."
            )
        if len(self.JWT_SECRET_KEY) < 32:
            raise RuntimeError(
                "JWT_SECRET_KEY is too short for production. Use at least 32 characters."
            )

    @property
    def cors_origins_list(self) -> List[str]:
        if isinstance(self.CORS_ORIGINS, list):
            return self.CORS_ORIGINS
        return [i.strip() for i in self.CORS_ORIGINS.split(",") if i.strip()]

    # Rate Limiting
    DETECTION_RATE_LIMIT: int = 300


settings = Settings()
