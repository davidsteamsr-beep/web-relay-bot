"""Авторизация через Telegram WebApp и dev-режим."""

from __future__ import annotations

import hmac
import logging

from fastapi import APIRouter, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.deps import DbSession
from app.core.security import InitDataError, TelegramUser, create_access_token, validate_init_data
from app.db.enums import ActionType
from app.db.models import User
from app.schemas.users import AuthOut, DevAuthIn, TelegramAuthIn
from app.services.activity import log_activity
from app.services.users import referral_link_for, referrals_count_map, upsert_telegram_user, user_out

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Авторизация"])


async def _build_auth_response(session: AsyncSession, user: User, method: str) -> AuthOut:
    if user.is_blocked:
        await log_activity(
            session,
            user.id,
            ActionType.LOGIN,
            {"method": method, "blocked": True, "telegram_id": user.telegram_id},
        )
        await session.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Аккаунт заблокирован администратором")

    await log_activity(
        session,
        user.id,
        ActionType.LOGIN,
        {"method": method, "telegram_id": user.telegram_id, "role": user.role.value},
    )
    counts = await referrals_count_map(session, [user.id])
    await session.commit()
    return AuthOut(
        access_token=create_access_token(user.id),
        expires_in=settings.jwt_expire_minutes * 60,
        user=user_out(user, counts.get(user.id, 0)),
        referral_link=referral_link_for(user),
    )


@router.post("/telegram", response_model=AuthOut, summary="Вход по initData из Telegram")
async def auth_telegram(payload: TelegramAuthIn, session: DbSession) -> AuthOut:
    if not settings.bot_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="BOT_TOKEN не настроен на сервере",
        )
    try:
        telegram_user = validate_init_data(
            payload.init_data,
            settings.bot_token,
            settings.initdata_max_age_seconds,
        )
    except InitDataError as exc:
        logger.warning("Отклонена авторизация initData: %s", exc)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc

    user, _created = await upsert_telegram_user(session, telegram_user)
    return await _build_auth_response(session, user, "telegram")


@router.post(
    "/dev",
    response_model=AuthOut,
    summary="Локальный вход без Telegram (только development)",
    include_in_schema=settings.dev_auth_enabled,
)
async def auth_dev(
    payload: DevAuthIn,
    session: DbSession,
    x_dev_secret: str | None = Header(default=None, alias="X-Dev-Secret"),
) -> AuthOut:
    if not settings.dev_auth_enabled:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    if not x_dev_secret or not hmac.compare_digest(x_dev_secret, settings.dev_auth_secret):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Неверный dev-секрет")

    telegram_user = TelegramUser(
        id=payload.telegram_id,
        first_name=f"Dev {payload.telegram_id}",
        username=f"dev_{payload.telegram_id}",
        language_code="ru",
    )
    user, _created = await upsert_telegram_user(session, telegram_user)
    return await _build_auth_response(session, user, "dev")
