import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.bootstrap_users import ensure_user
from app.core.config import (
    DEFAULT_JWT_SECRET_KEY,
    Settings,
    normalize_async_database_url,
    normalize_sync_database_url,
)
from app.core.database import Base
from app.main import app
from app.models.product import Product
from app.models.user import User, UserRole
from app.seed_yolo_v2_products import PRODUCTS, load_model_classes, prepare_plan


def test_database_url_normalization_for_railway_postgres_and_sqlite(monkeypatch):
    assert (
        normalize_async_database_url("postgres://u:p@host:5432/db")
        == "postgresql+asyncpg://u:p@host:5432/db"
    )
    assert (
        normalize_async_database_url("postgresql://u:p@host:5432/db")
        == "postgresql+asyncpg://u:p@host:5432/db"
    )
    assert (
        normalize_sync_database_url("postgresql+asyncpg://u:p@host:5432/db")
        == "postgresql+psycopg2://u:p@host:5432/db"
    )
    assert (
        normalize_sync_database_url("postgresql://u:p@host:5432/db")
        == "postgresql+psycopg2://u:p@host:5432/db"
    )
    assert (
        normalize_async_database_url("sqlite+aiosqlite:///./visioncart.db")
        == "sqlite+aiosqlite:///./visioncart.db"
    )

    monkeypatch.delenv("SYNC_DATABASE_URL", raising=False)
    railway_settings = Settings(
        _env_file=None,
        DATABASE_URL="postgresql://postgres:pw@postgres.railway.internal:5432/railway",
    )
    assert (
        railway_settings.DATABASE_URL
        == "postgresql+asyncpg://postgres:pw@postgres.railway.internal:5432/railway"
    )
    assert (
        railway_settings.SYNC_DATABASE_URL
        == "postgresql+psycopg2://postgres:pw@postgres.railway.internal:5432/railway"
    )

    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("SYNC_DATABASE_URL", raising=False)
    local_settings = Settings(_env_file=None)
    assert local_settings.DATABASE_URL == "sqlite+aiosqlite:///./visioncart.db"
    assert local_settings.SYNC_DATABASE_URL == "sqlite:///./visioncart.db"


def test_production_jwt_validation():
    prod_default = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        JWT_SECRET_KEY=DEFAULT_JWT_SECRET_KEY,
    )
    with pytest.raises(RuntimeError, match="Unsafe JWT_SECRET_KEY"):
        prod_default.validate_production_security()

    prod_short = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        JWT_SECRET_KEY="too-short-secret",
    )
    with pytest.raises(RuntimeError, match="too short"):
        prod_short.validate_production_security()

    prod_valid = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        JWT_SECRET_KEY="a" * 48,
    )
    prod_valid.validate_production_security()


def test_bootstrap_users_idempotency_and_password_rules():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine)

    with SessionLocal() as db:
        with pytest.raises(ValueError, match="disallowed development default"):
            ensure_user(
                db=db,
                email="admin@example.com",
                password="Admin@1234",
                full_name="Admin",
                role=UserRole.ADMIN,
            )

        res1 = ensure_user(
            db=db,
            email="Admin@Example.com",
            password="StrongAdminPassword!99",
            full_name="Admin User",
            role=UserRole.ADMIN,
        )
        db.commit()
        assert res1.startswith("CREATE email=admin@example.com")

        res2 = ensure_user(
            db=db,
            email="admin@example.com",
            password=None,
            full_name="Admin User",
            role=UserRole.ADMIN,
        )
        assert res2.startswith("KEEP email=admin@example.com")
        assert db.query(User).count() == 1

    engine.dispose()


def test_yolo_v2_weights_and_18_product_seeder_idempotent():
    classes = load_model_classes()
    assert len(classes) == 18
    assert len({row[3] for row in PRODUCTS}) == 18

    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine)

    with SessionLocal() as db:
        plan, matched = prepare_plan(db, classes)
        assert len(plan) == 18
        assert len(matched) == 0

        for product in plan:
            db.add(product)
        db.commit()

        plan_second, matched_second = prepare_plan(db, classes)
        assert len(plan_second) == 0
        assert len(matched_second) == 18
        assert db.query(Product).count() == 18

    engine.dispose()


@pytest.mark.asyncio
async def test_readiness_endpoint():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/health/ready")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ready"
        assert data["database"] == "connected"
