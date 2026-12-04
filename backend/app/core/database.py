from typing import AsyncGenerator
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

# Determine if running with SQLite
is_sqlite = settings.DATABASE_URL.startswith("sqlite")

# Async Engine for FastAPI Request Lifecycle
connect_args = settings.async_database_connect_args
async_engine_kwargs = {"pool_pre_ping": True} if not is_sqlite else {}
async_engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    connect_args=connect_args,
    future=True,
    **async_engine_kwargs,
)

AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

# Sync Engine for Alembic migrations and CLI seed scripts
is_sync_sqlite = settings.SYNC_DATABASE_URL.startswith("sqlite")
sync_connect_args = {"check_same_thread": False} if is_sync_sqlite else {}
sync_engine_kwargs = {"pool_pre_ping": True} if not is_sync_sqlite else {}
sync_engine = create_engine(
    settings.SYNC_DATABASE_URL,
    echo=False,
    connect_args=sync_connect_args,
    future=True,
    **sync_engine_kwargs,
)

SyncSessionLocal = sessionmaker(
    bind=sync_engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)

Base = declarative_base()


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency yielding an async database session per request."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

