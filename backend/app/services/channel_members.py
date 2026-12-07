"""Подписчики канала: попадают в «Новые» и находятся по Telegram ID."""

from __future__ import annotations

import logging

from aiogram.exceptions import TelegramAPIError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import TelegramUser
from app.db.enums import ActionType
from app.db.models import User
from app.services.activity import log_activity
from app.services.telegram_publisher import TelegramNotConfigured, get_bot
from app.services.users import upsert_telegram_user

logger = logging.getLogger(__name__)

# Статусы, при которых человек считается участником канала.
JOINED_STATUSES = frozenset({"member", "administrator", "creator"})


async def remember_channel_member(session: AsyncSession, telegram_user: TelegramUser) -> User | None:
    """Добавляет подписчика в «Новые», если такого пользователя ещё нет."""
    if settings.channel_id_int is None:
        return None
    user, created = await upsert_telegram_user(session, telegram_user, mark_seen=False)
    if created:
        await log_activity(
            session,
            user.id,
            ActionType.CHANNEL_MEMBER_ADDED,
            {"telegram_id": telegram_user.id, "username": telegram_user.username},
        )
        logger.info("Подписчик канала %s добавлен в «Новые»", telegram_user.id)
    return user


async def lookup_channel_member(telegram_id: int) -> TelegramUser | None:
    """Профиль участника канала через getChatMember (бот должен быть админом канала)."""
    if settings.channel_id_int is None or not settings.bot_token:
        return None
    try:
        member = await get_bot().get_chat_member(settings.channel_id_int, telegram_id)
    except (TelegramNotConfigured, TelegramAPIError):
        logger.info("Профиль %s недоступен через канал", telegram_id)
        return None
    tg_user = member.user
    return TelegramUser(
        id=tg_user.id,
        first_name=tg_user.first_name or "",
        last_name=tg_user.last_name,
        username=tg_user.username,
    )
