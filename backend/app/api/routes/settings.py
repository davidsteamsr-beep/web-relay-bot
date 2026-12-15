"""Настройки CRM (ADMIN)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.deps import AdminUser, DbSession
from app.db.enums import Role
from app.db.models import User
from app.schemas.settings import SettingsOut, SettingsUpdate
from app.services.settings import get_referral_percent, set_referral_percent

router = APIRouter(prefix="/settings", tags=["Настройки"])


async def _build_settings(session: AsyncSession) -> SettingsOut:
    percent = await get_referral_percent(session)
    admins_count = await session.scalar(select(func.count(User.id)).where(User.role == Role.ADMIN)) or 0
    return SettingsOut(
        referral_percent=float(percent),
        bot_username=settings.normalized_bot_username,
        channel_id=settings.channel_id,
        channel_configured=settings.channel_id_int is not None,
        reports_chat_id=str(settings.reports_chat_id_int or ""),
        reports_topic_id=settings.reports_topic_id,
        reports_configured=settings.reports_configured,
        lead_success_reactions=settings.lead_success_reactions,
        lead_closed_reactions=settings.lead_closed_reactions,
        lead_custom_emoji_count=settings.lead_custom_emoji_count,
        webapp_url=settings.webapp_url,
        admins_count=int(admins_count),
    )


@router.get("", response_model=SettingsOut, summary="Настройки")
async def read_settings(user: AdminUser, session: DbSession) -> SettingsOut:
    return await _build_settings(session)


@router.put("", response_model=SettingsOut, summary="Сохранить настройки")
async def update_settings(
    user: AdminUser,
    session: DbSession,
    payload: SettingsUpdate,
) -> SettingsOut:
    try:
        await set_referral_percent(session, payload.referral_percent, actor_id=user.id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await session.commit()
    return await _build_settings(session)
