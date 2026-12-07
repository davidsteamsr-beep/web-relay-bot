"""Асинхронный движок и фабрика сессий."""

from __future__ import annotations

from collections.abc import AsyncIterator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.db.dsn import connect_args, is_pooler_url, is_postgres_url

_engine_kwargs: dict[str, object] = {
    "echo": settings.debug,
    "pool_pre_ping": not settings.database_url.startswith("sqlite"),
}

if is_postgres_url(settings.database_url):
    _engine_kwargs["connect_args"] = connect_args(settings.database_url)
    if is_pooler_url(settings.database_url):
        # Supabase Pooler (порт 6543) сам держит соединения — локальный пул не нужен.
        _engine_kwargs["poolclass"] = NullPool
    else:
        _engine_kwargs["pool_size"] = 5
        _engine_kwargs["max_overflow"] = 5
        _engine_kwargs["pool_recycle"] = 1800

engine = create_async_engine(settings.database_url, **_engine_kwargs)

if settings.database_url.startswith("sqlite"):

    @event.listens_for(engine.sync_engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:  # type: ignore[no-untyped-def]
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


async_session_factory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_session() -> AsyncIterator[AsyncSession]:
    """FastAPI-зависимость: сессия на запрос."""
    async with async_session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
