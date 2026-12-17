"""Сборка API-роутера."""

from __future__ import annotations

from fastapi import APIRouter
from sqlalchemy import text

from app.api.routes import (
    activity,
    auth,
    base,
    community,
    leads,
    me,
    publications,
    referrals,
    settings,
    stats,
    users,
)
from app.core.config import settings as app_settings
from app.core.deps import DbSession
from app.schemas.common import HealthOut

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(me.router)
api_router.include_router(community.router)
api_router.include_router(stats.router)
api_router.include_router(users.router)
api_router.include_router(publications.router)
api_router.include_router(base.router)
api_router.include_router(leads.router)
api_router.include_router(referrals.router)
api_router.include_router(activity.router)
api_router.include_router(settings.router)


@api_router.get("/health", response_model=HealthOut, tags=["Служебные"], summary="Проверка здоровья")
async def health(session: DbSession) -> HealthOut:
    database = "ok"
    try:
        await session.execute(text("SELECT 1"))
    except Exception:
        database = "error"
    return HealthOut(
        status="ok" if database == "ok" else "degraded",
        app=app_settings.app_name,
        env=app_settings.app_env,
        database=database,
        channel_configured=app_settings.channel_id_int is not None,
        bot_configured=bool(app_settings.bot_token),
    )
